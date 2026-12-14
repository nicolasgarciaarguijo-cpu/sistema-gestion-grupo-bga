// Núcleo del recibo de sueldo (blanco legal + negro interno). Puro y testeable.
import { esFeriado } from "./feriadosArgentina";

// Jornada de lunes a viernes: 07:30 a 17:00 con media hora de almuerzo.
export const HORAS_JORNADA_HABIL = 9;

// Días HÁBILES de un mes: lunes a viernes sin feriados (Nicolás, 05/11/2026). El sábado no cuenta.
export function diasHabilesDelMes(monthKey: string): number {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey || "");
  if (!m) return 0;
  const year = Number(m[1]);
  const month = Number(m[2]); // 1-12
  const daysInMonth = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dow = new Date(year, month - 1, d).getDay(); // 0=Dom ... 6=Sáb
    if (dow === 0 || dow === 6) continue;
    if (esFeriado(`${m[1]}-${m[2]}-${String(d).padStart(2, "0")}`)) continue;
    count += 1;
  }
  return count;
}

// n-ésimo día hábil (Lunes a Viernes) de un mes. month 1-12. Devuelve ISO ("" si no hay).
export function nthBusinessDay(year: number, month: number, n: number): string {
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d += 1) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow !== 0 && dow !== 6) {
      count += 1;
      if (count === n) return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }
  return "";
}

// Fecha de pago del sueldo: SIEMPRE el 4to día hábil del mes SIGUIENTE al período (LCT art. 128).
export function paymentDateForPeriod(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey || "");
  if (!m) return "";
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const ny = mo === 12 ? y + 1 : y;
  const nm = mo === 12 ? 1 : mo + 1;
  return nthBusinessDay(ny, nm, 4);
}

// Prorrateo del negro por HORAS (Nicolás, 05/11/2026): el arreglo dividido las horas laborables del mes
// (días hábiles en horas) por las horas trabajadas. Nunca pasa del arreglo.
// EXCEPCION `sinProrrateo`: el socio / socio gerente cobra su acordado entero, no ficha horas.
export function reciboNegroAmount({
  totalBlack,
  horasLaborables,
  horasTrabajadas,
  sinProrrateo,
}: {
  totalBlack: number;
  horasLaborables: number;
  horasTrabajadas: number;
  // Socio / socio gerente: cobra el acordado COMPLETO, no se prorratea por horas trabajadas.
  sinProrrateo?: boolean;
}): number {
  const t = Number(totalBlack || 0);
  if (!(t > 0)) return 0;
  if (sinProrrateo) return Math.round(t * 100) / 100;
  const laborables = Number(horasLaborables || 0);
  const trabajadas = Math.max(0, Number(horasTrabajadas || 0));
  if (!(laborables > 0)) return 0;
  const raw = (t / laborables) * trabajadas;
  return Math.max(0, Math.min(t, Math.round(raw * 100) / 100));
}

// --- Número a letras (es-AR) para el neto del recibo: "... CON 12/100" ---
const UNIDADES = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
const ESPECIALES: Record<number, string> = {
  10: "DIEZ", 11: "ONCE", 12: "DOCE", 13: "TRECE", 14: "CATORCE", 15: "QUINCE",
  16: "DIECISEIS", 17: "DIECISIETE", 18: "DIECIOCHO", 19: "DIECINUEVE",
  20: "VEINTE", 21: "VEINTIUNO", 22: "VEINTIDOS", 23: "VEINTITRES", 24: "VEINTICUATRO",
  25: "VEINTICINCO", 26: "VEINTISEIS", 27: "VEINTISIETE", 28: "VEINTIOCHO", 29: "VEINTINUEVE",
};
const DECENAS = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const CENTENAS = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];

function trioALetras(n: number): string {
  // n: 0..999
  if (n === 0) return "";
  if (n === 100) return "CIEN";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  let out = CENTENAS[c];
  if (resto > 0) {
    let restoTxt: string;
    if (resto < 10) restoTxt = UNIDADES[resto];
    else if (ESPECIALES[resto]) restoTxt = ESPECIALES[resto];
    else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      restoTxt = DECENAS[d] + (u > 0 ? " Y " + UNIDADES[u] : "");
    }
    out = out ? `${out} ${restoTxt}` : restoTxt;
  }
  return out;
}

export function numeroALetras(value: number): string {
  const n = Math.max(0, Math.floor(Math.abs(Number(value) || 0)));
  const centavos = Math.round((Math.abs(Number(value) || 0) - n) * 100);
  const cent = String(centavos).padStart(2, "0");
  if (n === 0) return `CERO CON ${cent}/100`;

  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;

  const parts: string[] = [];
  if (millones > 0) parts.push(millones === 1 ? "UN MILLON" : `${trioALetras(millones)} MILLONES`);
  if (miles > 0) parts.push(miles === 1 ? "MIL" : `${trioALetras(miles)} MIL`);
  if (resto > 0) parts.push(trioALetras(resto));

  return `${parts.join(" ").trim()} CON ${cent}/100`;
}

// EL NEGRO SE COBRA POR DIA TRABAJADO (Nicolas, 09/12/2026): "los acuerdos en negro no son fijos siempre, son variables
// dependiendo los dias trabajados. Consideremos de base 22 dias habiles para tener un valor diario y poder repartir ese
// monto en los dias habiles". 14/12/2026: es la regla de TODOS, salvo que en la ficha este tildado "cobra el acuerdo
// entero fijo" (ver cobraNegroFijo). Antes (10/12/2026): solo para el temporal ("si el acuerdo en negro es para una persona que esta en
// blanco, cobra todo; si es temporal, ahi ya no cobra feriados, vacaciones ni ausencias"). Para el temporal (mismo dia
// del 09/12): valor diario = acuerdo / 22; cuentan SOLO los dias habiles en que
// estuvo presente (la ausencia justificada, las vacaciones y el feriado no trabajado no suman); TOPE en el acuerdo
// (un mes de 23 habiles no paga de mas: lo extra se paga aparte como dia trabajado). Convenio y fuera de convenio
// cobran el acuerdo en negro entero.
export const DIAS_BASE_NEGRO = 22;

/** ¿Es dia habil? (lunes a viernes, no feriado). */
export function esDiaHabil(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return false;
  const dow = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
  return dow !== 0 && dow !== 6 && !esFeriado(iso);
}

/**
 * ¿Cobra el acuerdo en negro ENTERO, sin importar la presencia? (14/12/2026). Es la cajita de la ficha; sin tildar ni
 * destildar, el fuera de convenio (socios, administrativos) cobra entero como venia, y el resto por dias trabajados.
 */
export const cobraNegroFijo = (emp: { negroAcuerdoFijo?: boolean; employmentType?: string }): boolean =>
  emp.negroAcuerdoFijo ?? emp.employmentType === "fuera_convenio";

/** Valor diario del acuerdo en negro: el acuerdo del mes dividido la base de 22 dias habiles. */
export const valorDiarioNegro = (acuerdo: number): number => Math.round((Math.max(0, Number(acuerdo || 0)) / DIAS_BASE_NEGRO) * 100) / 100;

/**
 * Dias HABILES (lunes a viernes sin feriados) del mes en que la persona estuvo presente (estado "presente" o con
 * fichada de entrada). Un dia pagado aparte, en mano, no cuenta: ya se pago con su recibo.
 */
export function diasHabilesPresentes(
  attendance: ReadonlyArray<{ date?: string; status?: string; checkIn?: string; pagoAparteId?: number | null }>,
  monthKey: string
): number {
  const dias = new Set<string>();
  (attendance || []).forEach((a) => {
    const d = String(a?.date || "");
    if (!d.startsWith(`${monthKey}-`)) return;
    if (Number(a.pagoAparteId) > 0) return;
    if (!(a.status === "presente" || (a.checkIn || "").trim())) return;
    if (!esDiaHabil(d)) return;
    dias.add(d);
  });
  return dias.size;
}

// LO QUE SE ENTREGA EN NEGRO EN EL MES (Nicolas, 2026-10-16): la MISMA regla para el recibo negro y para la
// ficha de pago de haberes, asi no dicen montos distintos.
//   - ACUERDO = lo acordado por el tipo de empleado (fuera de convenio: su negro acordado; temporal: su
//     sueldo) + el acuerdo del mes (cashBonus). Desde el 09/12/2026 se paga por DIA: valor diario (acuerdo / 22) por
//     los dias habiles presentes, con tope en el acuerdo. Salvo el socio / fuera de convenio y el temporal por dia u
//     hora (ese ya sale de tarifa x lo trabajado): entero.
//   - PREMIO = monto fijo, va entero.
export function negroDelMes({
  acordadoPorTipo,
  acuerdoDelMes,
  premio,
  diasTrabajados,
  sinProrrateo,
  tarifaYaPorDia,
}: {
  acordadoPorTipo: number;
  acuerdoDelMes: number;
  premio: number;
  diasTrabajados: number;
  sinProrrateo?: boolean; // socio / fuera de convenio: todo entero
  // Temporal por dia u hora: lo acordado por tipo YA sale de la tarifa por lo trabajado y va entero; solo el acuerdo
  // del mes se reparte por dias.
  tarifaYaPorDia?: boolean;
}): { acuerdoTotal: number; tarifa: number; valorDiario: number; acuerdoAEntregar: number; premio: number; total: number } {
  const porTipo = Math.max(0, Number(acordadoPorTipo || 0));
  const delMes = Math.max(0, Number(acuerdoDelMes || 0));
  const acuerdoTotal = Math.round((porTipo + delMes) * 100) / 100;
  const tarifa = tarifaYaPorDia && !sinProrrateo ? Math.round(porTipo * 100) / 100 : 0;
  const aRepartir = Math.round((acuerdoTotal - tarifa) * 100) / 100;
  const valorDiario = valorDiarioNegro(aRepartir);
  const acuerdoAEntregar = sinProrrateo
    ? acuerdoTotal
    : Math.round((tarifa + Math.max(0, Math.min(aRepartir, Math.round(valorDiario * Math.max(0, Number(diasTrabajados || 0)) * 100) / 100))) * 100) / 100;
  const p = Math.max(0, Number(premio || 0));
  return { acuerdoTotal, tarifa, valorDiario, acuerdoAEntregar, premio: p, total: Math.round((acuerdoAEntregar + p) * 100) / 100 };
}
