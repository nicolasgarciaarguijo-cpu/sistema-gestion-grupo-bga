// DEVOLUCION AL CLIENTE (Nicolas, 30/12/2026): "para dejar asentado si en medio del camino decidio comprar menos del
// presupuesto y se acuerda una devolucion, que quede asentada la salida de dinero de esa forma". Vive en el trabajo
// (devoluciones) y dice dos cosas: cuanto MENOS compra (baja el valor del trabajo) y cuanto se le DEVUELVE (sale de una
// cuenta y va al cash flow como egreso). No es un gasto: es una venta mas chica. Pesos y dolares NUNCA se suman.
// Puro: no toca React ni Supabase.

export type MonedaDevolucion = "ARS" | "USD";
export type Devolucion = {
  id: number;
  fecha: string; // el dia que salio la plata
  motivo: string;
  notas?: string;
  currency: MonedaDevolucion;
  administration: "blanco" | "negro";
  valorMenos: number; // cuanto menos compra, final (en blanco, con IVA). 0 = ya estaba cargado como descuento
  monto: number; // la plata que se le devuelve
  cuentaId?: string; // de que cuenta sale
  transactionType: "efectivo" | "transferencia" | "cheque" | "otros";
  antesDeApertura?: "suma" | "no";
  bankEntryId?: number | null; // el debito del extracto con el que esta unida
  firmante?: string;
  firmadoEn?: string;
  creadoEn?: string;
};

export const RENGLON_DEVOLUCIONES = "dev_clientes";
export const PREFIJO_DEVOLUCION = "devcliente-";
export const MOTIVOS_DEVOLUCION = ["Compra menos de lo presupuestado", "Dio de baja un mueble", "Cambio de materiales", "Pagó de más"];

const num = (v: unknown) => Number(v || 0) || 0;
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const FECHA_OK = /^(19|20)\d{2}-\d{2}-\d{2}$/;
const monedaDe = (v: unknown): MonedaDevolucion => (v === "USD" ? "USD" : "ARS");
const circuitoDe = (v: unknown) => (v === "negro" ? "negro" : "blanco");

type ConDevoluciones = { devoluciones?: Devolucion[] } | null | undefined;
export const devolucionesDe = (job: ConDevoluciones): Devolucion[] => job?.devoluciones || [];

const sumar = (job: ConDevoluciones, campo: "monto" | "valorMenos", moneda: MonedaDevolucion, circuito?: "blanco" | "negro") =>
  r2(
    devolucionesDe(job)
      .filter((d) => monedaDe(d.currency) === moneda && (!circuito || circuitoDe(d.administration) === circuito))
      .reduce((a, d) => a + num(d[campo]), 0)
  );
export const devueltoAlCliente = (job: ConDevoluciones, moneda: MonedaDevolucion, circuito?: "blanco" | "negro") => sumar(job, "monto", moneda, circuito);
export const valorQueNoCompra = (job: ConDevoluciones, moneda: MonedaDevolucion, circuito?: "blanco" | "negro") => sumar(job, "valorMenos", moneda, circuito);

type CobroMinimo = { id: number; amount: number; paymentDate?: string; currency?: string; administration?: string; transactionType?: string };

/** Los cobros del trabajo con cada devolucion como un cobro en negativo: asi toda cuenta de "lo cobrado" da el neto. */
export function cobrosNetos<T extends CobroMinimo>(job: { payments?: T[]; devoluciones?: Devolucion[] }): T[] {
  const pagos = job.payments || [];
  const devueltas = devolucionesDe(job).filter((d) => num(d.monto) > 0);
  if (!devueltas.length) return pagos;
  return [
    ...pagos,
    ...devueltas.map(
      (d) =>
        ({
          id: d.id,
          paymentDate: d.fecha,
          amount: -num(d.monto),
          currency: monedaDe(d.currency),
          administration: circuitoDe(d.administration),
          transactionType: d.transactionType,
          paymentNumber: "Devolución",
          notes: d.motivo,
          esDevolucion: true,
        } as unknown as T)
    ),
  ];
}
export const esCobroDevuelto = (c: unknown) => !!(c as { esDevolucion?: boolean })?.esDevolucion;

type JobAFacturar = ConDevoluciones & {
  soldNetPrice?: number;
  billedPct?: number;
  invoices?: Array<{ subtotal?: number }>;
  snapshot?: { params?: { vatPct?: number } };
};

/** El neto que falta facturar. Lo que el cliente dejo de comprar en blanco ya no se factura. */
export function netoPorFacturar(job: any): number {
  const j = job as JobAFacturar;
  const iva = Number(j.snapshot?.params?.vatPct ?? 21) / 100;
  const acordado = num(j.soldNetPrice) * (num(j.billedPct) / 100) - valorQueNoCompra(j, "ARS", "blanco") / (1 + iva);
  const facturado = (j.invoices || []).reduce((a, i) => a + num(i?.subtotal), 0);
  return Math.max(0, r2(acordado - facturado));
}

export type SituacionDelTrabajo = { valor: number; cobrado: number }; // en UNA moneda y SIN la devolucion que se esta cargando
export type EfectoDevolucion = { valor: number; cobrado: number; falta: number; aFavor: number };

/** Como queda el trabajo con la devolucion. `aFavor` = plata que el cliente pago de mas y todavia no se le devolvio. */
export function efectoDeDevolucion(s: SituacionDelTrabajo, d: Pick<Devolucion, "valorMenos" | "monto">): EfectoDevolucion {
  const valor = r2(num(s.valor) - num(d.valorMenos));
  const cobrado = r2(num(s.cobrado) - num(d.monto));
  return { valor, cobrado, falta: Math.max(0, r2(valor - cobrado)), aFavor: Math.max(0, r2(cobrado - valor)) };
}

/** Que falta para guardarla. `plataCobrada` = lo que entro del cliente en esa moneda (sin retenciones), menos lo ya devuelto. */
export function faltantesDeDevolucion(d: Devolucion, s: SituacionDelTrabajo & { plataCobrada: number }, hoy: string): string[] {
  const out: string[] = [];
  if (!FECHA_OK.test(d.fecha || "")) out.push("la fecha");
  else if (d.fecha > hoy) out.push("una fecha que no sea futura (se carga cuando la plata salió)");
  if (!String(d.motivo || "").trim()) out.push("el motivo");
  if (num(d.valorMenos) < 0) out.push("un valor positivo en cuánto menos compra");
  else if (num(d.valorMenos) > num(s.valor) + 0.01) out.push("que lo que deja de comprar no supere el valor del trabajo");
  if (!(num(d.monto) > 0)) out.push("cuánto se le devuelve");
  else if (num(d.monto) > num(s.plataCobrada) + 0.01) out.push("que lo devuelto no supere lo que el cliente pagó");
  if (!d.cuentaId) out.push("la cuenta de la que sale");
  return out;
}

type JobConDevoluciones = { company: string; budgetNumber?: string | number; client?: string; project?: string; devoluciones?: Devolucion[] };

/** El renglon de cada devolucion en el cash flow (egreso). Las de dolares van aparte: los totales en pesos no las miran. */
export function entradasDevoluciones(jobs: readonly JobConDevoluciones[], moneda: MonedaDevolucion) {
  return jobs.flatMap((j) =>
    devolucionesDe(j)
      .filter((d) => FECHA_OK.test(d.fecha || "") && num(d.monto) > 0 && monedaDe(d.currency) === moneda)
      .map((d) => ({
        id: `${PREFIJO_DEVOLUCION}${d.id}`,
        date: d.fecha,
        company: j.company,
        title: `Devolución · ${[j.budgetNumber, j.client || j.project || "Cliente"].filter(Boolean).join(" · ")}`,
        kind: "devolucion" as const,
        amount: num(d.monto),
        statusLabel: "debito" as const,
        conceptKey: RENGLON_DEVOLUCIONES,
        administration: circuitoDe(d.administration) as "blanco" | "negro",
        currency: moneda,
      }))
  );
}
