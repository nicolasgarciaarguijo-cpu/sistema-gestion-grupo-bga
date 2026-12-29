// REINTEGROS DEL BANCO Y DE LA TARJETA (Nicolas, 29/12/2026): "hay veces que el banco o tarjetas generaran reintegros
// y no tenemos como cargarlos". Plata que el banco devuelve: una promocion, una comision mal cobrada, una compra anulada.
//
//  - EN LA CUENTA: entra en esa cuenta el dia que se acredito. Se linkea con el credito del extracto (bankEntryId).
//  - EN LA TARJETA: no entra en ninguna cuenta; achica lo que se paga en el resumen donde aparece. El total del resumen
//    ya viene con el reintegro descontado, asi que la cuenta baja por ese total y NO se vuelve a restar. Para el reparto
//    del resumen es una compra en NEGATIVO (domain/pagoResumenTarjeta): compras - reintegros + sin linkear = lo pagado.
//    Se linkea con el renglon en negativo del resumen (CreditCardConsumption.reintegroId).
//
// En el cash flow son un ingreso, en "Reintegros de bancos y tarjetas". Funciones puras.
import { cuotasEsperadas, type CuotaEsperada, type OpcionesCuotas, type ResumenCtrl } from "./controlTarjetas";
import { cuotaBajaLaCuenta, factorPagado, type RepartoResumen } from "./pagoResumenTarjeta";

export const RENGLON_REINTEGROS = "iv_reintegro_banco";
export const PREFIJO_REINTEGRO = "reintbanco-";
export const MOTIVOS_REINTEGRO = ["Promoción / descuento del banco", "Devolución de comisión o impuesto", "Compra anulada o devuelta", "Consumo desconocido devuelto"];

export type ReintegroLike = {
  id: number;
  company: string;
  fecha: string;
  monto: number;
  moneda?: "ARS" | "USD";
  donde: "cuenta" | "tarjeta";
  cuentaId?: string;
  tarjetaId?: number;
  motivo: string;
  bankEntryId?: number | null;
  antesDeApertura?: "suma" | "no";
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const valido = (r: ReintegroLike) => !!r.fecha && Number(r.monto || 0) > 0;

/** Que falta para poder guardarlo (null = nada). */
export function faltaEnReintegro(r: Partial<ReintegroLike>): string | null {
  if (!r.company) return "Falta la empresa";
  if (!r.fecha) return "Falta la fecha";
  if (!(Number(r.monto) > 0)) return "Falta el monto";
  if (r.donde === "tarjeta" ? r.tarjetaId == null : !r.cuentaId) return r.donde === "tarjeta" ? "Falta elegir la tarjeta" : "Falta elegir la cuenta";
  if (!String(r.motivo || "").trim()) return "Falta el motivo";
  return null;
}

/** En que resumen cae cada reintegro de tarjeta: el linkeado, o el primero que cierra desde ese dia. */
export function reintegrosEnResumenes(reintegros: ReintegroLike[], resumenes: ResumenCtrl[], opciones: OpcionesCuotas = {}): CuotaEsperada[] {
  return cuotasEsperadas(
    reintegros
      .filter((r) => r.donde === "tarjeta" && r.tarjetaId != null && valido(r))
      .map((r) => ({ id: r.id, company: r.company, tarjetaId: Number(r.tarjetaId), date: r.fecha, amount: Number(r.monto), cuotas: 1, description: r.motivo, supplier: "Reintegro" })),
    resumenes,
    opciones
  );
}

/** Para el reparto del resumen: el reintegro es una compra en negativo. */
export const enNegativo = (cuotas: CuotaEsperada[]) => cuotas.map((q) => ({ statementId: q.statementId, monto: -q.monto }));

/** El renglon de cada reintegro en el cash flow. Los de tarjeta, el dia que vence su resumen (como las compras). */
export function entradasReintegros(reintegros: ReintegroLike[], enResumen: CuotaEsperada[], reparto: Map<number, RepartoResumen>) {
  const cuota = new Map(enResumen.map((q) => [q.compraId, q]));
  return reintegros.filter(valido).map((r) => {
    const q = r.donde === "tarjeta" ? cuota.get(r.id) : undefined;
    // Resumen pagado por menos que sus compras: todo entra en la misma proporcion.
    const factor = q?.statementId != null ? factorPagado(reparto.get(q.statementId)) : 1;
    return {
      id: `${PREFIJO_REINTEGRO}${r.id}`,
      date: q?.dueDate || r.fecha,
      company: r.company,
      title: `Reintegro · ${r.motivo}${r.donde === "tarjeta" ? " · tarjeta" : ""}`,
      kind: "reintegro" as const,
      amount: r2(Number(r.monto) * factor),
      statusLabel: "credito" as const,
      conceptKey: RENGLON_REINTEGROS,
      administration: "blanco" as const,
      currency: r.moneda === "USD" ? ("USD" as const) : ("ARS" as const),
    };
  });
}

/**
 * Lo que entra en una cuenta: los de cuenta, el dia que se acreditaron. Los de tarjeta no entran (ya estan en el total
 * del resumen), salvo en los resumenes viejos, que bajan la cuenta compra por compra: ahi vuelve el dia del vencimiento.
 */
export function plataDeReintegros(
  reintegros: ReintegroLike[],
  enResumen: CuotaEsperada[],
  resumenPorId: Map<number, { closingDate?: string }>,
  cuentaDeLaTarjeta: (tarjetaId: number, company: string) => string | undefined
) {
  const cuota = new Map(enResumen.map((q) => [q.compraId, q]));
  return reintegros.filter(valido).flatMap((r) => {
    const base = { id: r.id, company: r.company, amount: Number(r.monto), moneda: r.moneda, detalle: r.motivo, antesDeApertura: r.antesDeApertura };
    if (r.donde === "cuenta") return [{ ...base, date: r.fecha, cuentaId: r.cuentaId }];
    const q = cuota.get(r.id);
    if (!q || !q.dueDate || !cuotaBajaLaCuenta(q, resumenPorId)) return [];
    return [{ ...base, date: q.dueDate, cuentaId: cuentaDeLaTarjeta(Number(r.tarjetaId), r.company) }];
  });
}

/** Uno igual ya cargado (mismo lugar, mismo monto y a 5 dias o menos): para preguntar antes de repetirlo. */
export function reintegroRepetido<T extends ReintegroLike>(r: ReintegroLike, cargados: T[]): T | undefined {
  const dia = (f: string) => Date.parse(`${f}T12:00:00Z`) / 86400000;
  return cargados.find(
    (x) =>
      x.id !== r.id &&
      x.company === r.company &&
      x.donde === r.donde &&
      (r.donde === "tarjeta" ? x.tarjetaId === r.tarjetaId : x.cuentaId === r.cuentaId) &&
      Math.abs(Number(x.monto) - Number(r.monto)) <= 1 &&
      Math.abs(dia(x.fecha) - dia(r.fecha)) <= 5
  );
}
