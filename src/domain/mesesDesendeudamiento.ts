// LO QUE SE VA CADA MES EN DEUDAS (Nicolas, 21/12/2026): "un calendario mensual donde vea un resumen de lo que se va dentro de
// ese mes, con la fecha de pago pero sin diferenciar por dia: el listado de proveedor, el monto y la fecha, y debajo el total".
// Salen de las cuotas de TODAS las deudas (prestamos y cuentas corrientes con convenio); no se carga nada aparte.
//
// - Cuota PAGADA: va al mes en que se pago, con la fecha y los pesos que salieron de verdad.
// - Cuota SIN pagar: va al mes de su vencimiento, en la moneda de la deuda. Las de deudas inactivas no se cuentan.
// - Pesos y dolares nunca se suman.
import { bloqueDeDeuda, cuotaPagada, cuotasDeDeuda, sumarMesesIso, type BloqueDeuda, type DeudaConBloque } from "./desendeudamiento";

export type Moneda = "ARS" | "USD";
export type LineaMes = {
  clave: string;
  deudaId: number;
  company: string;
  proveedor: string;
  detalle: string; // concepto y numero de cuota
  bloque: BloqueDeuda;
  fecha: string;
  monto: number;
  moneda: Moneda;
  pagada: boolean;
  vencida: boolean;
};
export type TotalMes = { total: number; pagado: number; falta: number };

export function lineasDeDeudas(
  deudas: Array<DeudaConBloque & { currency?: string }>,
  hoy: string,
  pagoDe: (costEntryId: number) => { date: string; amount: number } | null,
  // Lo pagado hasta esta fecha es de un ejercicio cerrado: no se muestra. Lo impago sigue estando.
  cerradoHasta = ""
): LineaMes[] {
  const out: LineaMes[] = [];
  deudas.forEach((d) => {
    const acreedor = (d.acreedor || "").trim();
    const concepto = (d.concept || "").trim();
    cuotasDeDeuda(d).forEach((c) => {
      const pagada = cuotaPagada(c);
      if (!pagada && d.active === false) return;
      const pago = pagada ? pagoDe(Number(c.pagoCostEntryId)) : null;
      const fecha = (pago?.date || c.fecha || "").slice(0, 10);
      if (!fecha) return;
      if (pagada && cerradoHasta && fecha <= cerradoHasta) return;
      const cuota = `cuota ${c.numero}`;
      out.push({
        clave: `${d.id}-${c.id}`,
        deudaId: d.id,
        company: d.company,
        proveedor: acreedor || concepto || "Deuda sin nombre",
        detalle: acreedor && concepto && concepto !== acreedor ? `${concepto} · ${cuota}` : cuota,
        bloque: bloqueDeDeuda(d),
        fecha,
        monto: Number((pago ? pago.amount : c.monto) || 0),
        moneda: !pago && d.currency === "USD" ? "USD" : "ARS",
        pagada,
        vencida: !pagada && fecha < hoy,
      });
    });
  });
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.proveedor.localeCompare(b.proveedor));
}

export function totalDe(lineas: LineaMes[], moneda: Moneda): TotalMes {
  const suma = (xs: LineaMes[]) => xs.reduce((a, l) => a + l.monto, 0);
  const deLaMoneda = lineas.filter((l) => l.moneda === moneda);
  const pagado = suma(deLaMoneda.filter((l) => l.pagada));
  const total = suma(deLaMoneda);
  return { total, pagado, falta: total - pagado };
}

export const correrMes = (mes: string, n: number) => sumarMesesIso(`${mes}-01`, n).slice(0, 7);
export const mesesDesde = (mes: string, cantidad: number) => Array.from({ length: cantidad }, (_, i) => correrMes(mes, i));
