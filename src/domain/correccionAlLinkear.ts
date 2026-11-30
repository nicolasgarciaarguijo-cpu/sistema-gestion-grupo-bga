// CORREGIR AL LINKEAR (Nicolas, 30/11/2026): "cuando vinculo un pago del banco o de tarjeta, si esta mal cargado necesito
// que me sugiera tambien ese cambio". El banco es el que sabe que dia salio la plata, de que cuenta y por cuanto. Si el pago
// cargado dice otra cosa, al linkear se muestra la diferencia y se ofrece corregirla. Nunca se corrige solo: se elige que
// cambiar (sugerir antes que automatizar). Linkear sin corregir sigue siendo posible.
// Puro: compara y arma el texto; el cambio lo aplica el App.
import { pagoEsDeLaCuenta } from "./fichaExtracto";

export type CampoACorregir = "fecha" | "cuenta" | "medio" | "importe";
export type DiferenciaDelPago = {
  campo: CampoACorregir;
  titulo: string; // "Fecha"
  cargado: string; // lo que dice el pago
  banco: string; // lo que dice el banco
  // Si conviene tildarla de entrada. La fecha de un cheque y el importe no: pueden estar bien (el cheque se cobra otro dia,
  // el movimiento puede ser parte de un pago).
  sugerida: boolean;
};

export type PagoParaCorregir = { company: string; date: string; amount: number; paymentMethod?: string; cuentaId?: string; administration?: string };
export type MovParaCorregir = { company: string; bank: string; currency?: string; date: string; amount: number };

const fechaLinda = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "sin fecha");
const MEDIO: Record<string, string> = { efectivo: "efectivo", transferencia: "transferencia", cheque: "cheque", debito: "débito", tarjeta_debito: "tarjeta de débito", tarjeta_credito: "tarjeta de crédito", otros: "otro medio" };

export function diferenciasDelPago(pago: PagoParaCorregir, mov: MovParaCorregir, money: (n: number) => string, nombreCuenta: (cuentaId?: string) => string): DiferenciaDelPago[] {
  const out: DiferenciaDelPago[] = [];
  const enEfectivo = pago.paymentMethod === "efectivo" || pago.administration === "negro";
  const cuentaBanco = `${mov.bank} ${mov.currency === "USD" ? "U$S" : "$"}`;
  // De que cuenta salio: el pago dice otra cuenta (otro banco, una caja, el efectivo) o no dice ninguna.
  const deEstaCuenta = !!pago.cuentaId && pago.cuentaId.startsWith("banco|") && pagoEsDeLaCuenta({ company: pago.company, cuentaId: pago.cuentaId }, mov);
  if (!deEstaCuenta) out.push({ campo: "cuenta", titulo: "Cuenta de donde salió", cargado: pago.cuentaId ? nombreCuenta(pago.cuentaId) || "otra cuenta" : "sin cuenta elegida", banco: cuentaBanco, sugerida: true });
  // Como se pago: figura en efectivo (o en negro) y salio por el banco.
  if (enEfectivo) out.push({ campo: "medio", titulo: "Cómo se pagó", cargado: pago.administration === "negro" ? "efectivo, en negro" : "efectivo", banco: "por el banco (transferencia), en blanco", sugerida: true });
  if (pago.date !== mov.date) {
    const cheque = pago.paymentMethod === "cheque";
    out.push({ campo: "fecha", titulo: "Fecha", cargado: fechaLinda(pago.date), banco: `${fechaLinda(mov.date)}${cheque ? " (es un cheque: la fecha cargada puede ser la de emisión)" : ""}`, sugerida: !cheque });
  }
  const monto = Math.abs(Number(mov.amount || 0));
  if (Math.abs(Number(pago.amount || 0) - monto) > 1) out.push({ campo: "importe", titulo: "Importe", cargado: money(Number(pago.amount || 0)), banco: money(monto), sugerida: false });
  return out;
}

/** El cambio a aplicar al pago, segun lo que se tildo. `cuentaIdDelBanco` es la cuenta de este extracto. */
export function correccionDelPago(campos: CampoACorregir[], pago: PagoParaCorregir, mov: MovParaCorregir, cuentaIdDelBanco: string | undefined): Partial<PagoParaCorregir> {
  const patch: Partial<PagoParaCorregir> = {};
  if (campos.includes("cuenta") && cuentaIdDelBanco) patch.cuentaId = cuentaIdDelBanco;
  if (campos.includes("medio")) {
    patch.paymentMethod = "transferencia";
    patch.administration = "blanco";
    if (cuentaIdDelBanco) patch.cuentaId = cuentaIdDelBanco;
  }
  if (campos.includes("fecha")) patch.date = mov.date;
  if (campos.includes("importe")) patch.amount = Math.abs(Number(mov.amount || 0));
  return patch;
}

/** El texto que queda en la nota del pago: que se cambio y desde que valor. */
export function notaDeCorreccion(difs: DiferenciaDelPago[], campos: CampoACorregir[], hoy: string): string {
  const hechas = difs.filter((d) => campos.includes(d.campo)).map((d) => `${d.titulo.toLowerCase()} ${d.cargado} → ${d.banco.replace(/ \(es un cheque.*\)$/, "")}`);
  return hechas.length ? `Corregido al linkear con el extracto el ${fechaLinda(hoy)}: ${hechas.join("; ")}` : "";
}
