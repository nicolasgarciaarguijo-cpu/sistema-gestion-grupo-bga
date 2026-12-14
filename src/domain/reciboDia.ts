// RECIBO DEL DÍA TRABAJADO PAGADO EN MANO (Nicolas, 09/12/2026): "poder exportar un PDF de recibo, con el monto pagado
// y el acumulado si es que se le fueron pagando todos los días. También quiero que figure el acuerdo con el empleado,
// aclarando la parte blanco y la parte en negro si existiese. Donde exija la firma y aclaración del empleado. Y un
// espacio para poder subir este recibo al sistema así queda guardado".
//
// Puro y testeable: arma las filas del recibo (este pago y los anteriores del mismo mes) y el acuerdo de la persona.
// El pago del día es un pago de haberes con `diasPagados` (ver domain/pagoDeDia.ts); si se dividió en varios medios
// son varios renglones con los mismos días, y en el recibo cuentan como UN pago.

import { DIAS_BASE_NEGRO } from "./recibo";

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const r2 = (x: number) => Math.round(x * 100) / 100;

export type Circuito = "blanco" | "negro";
export type PagoDiaLike = {
  id: number;
  employeeId?: number;
  diasPagados?: string[];
  date: string;
  amount: number;
  administration?: string;
  periodoHaber?: string;
};
export type ParteRecibo = { monto: number; administration: Circuito };
export type FilaReciboDia = { dias: string[]; fechaPago: string; blanco: number; negro: number; total: number; esEste: boolean };
export type ReciboDia = {
  periodo: string;
  este: FilaReciboDia;
  filas: FilaReciboDia[]; // todos los días pagados del mes hasta este pago, en orden
  acumulado: { blanco: number; negro: number; total: number };
};

const circuito = (adm: unknown): Circuito => (adm === "negro" ? "negro" : "blanco");
const periodoDe = (p: PagoDiaLike) => p.periodoHaber || String((p.diasPagados || [])[0] || p.date).slice(0, 7);
const fila = (dias: string[], fechaPago: string, partes: ParteRecibo[], esEste: boolean): FilaReciboDia => {
  const blanco = r2(partes.filter((p) => p.administration === "blanco").reduce((a, p) => a + n(p.monto), 0));
  const negro = r2(partes.filter((p) => p.administration === "negro").reduce((a, p) => a + n(p.monto), 0));
  return { dias: [...dias].sort(), fechaPago, blanco, negro, total: r2(blanco + negro), esEste };
};
// Orden del recibo: por fecha de pago y, el mismo día, por el primer día pagado.
const clave = (f: { fechaPago: string; dias: string[] }) => `${f.fechaPago}|${f.dias[0] || ""}`;

/**
 * Arma el recibo de UN pago de días. `partes` son las partes del pago tal como está en la ventana (la principal y, si
 * es nuevo, las otras de otro medio). Si el pago ya existe (`id`), sus otras partes guardadas (mismos días, otro id)
 * se suman solas. El acumulado son los pagos de días del mismo mes hasta este, incluido.
 */
export function armarReciboDeDias(args: {
  pagos: PagoDiaLike[];
  employeeId: number;
  periodo: string;
  fecha: string;
  dias: string[];
  id?: number;
  partes: ParteRecibo[];
}): ReciboDia {
  const dias = Array.from(new Set(args.dias)).sort();
  const delEmpleado = args.pagos.filter((p) => p.employeeId === args.employeeId && (p.diasPagados || []).length > 0);
  const toca = (p: PagoDiaLike) => (p.diasPagados || []).some((d) => dias.includes(d));
  const hermanas: ParteRecibo[] =
    args.id != null
      ? delEmpleado.filter((p) => p.id !== args.id && toca(p)).map((p) => ({ monto: n(p.amount), administration: circuito(p.administration) }))
      : [];
  const este = fila(dias, args.fecha, [...args.partes, ...hermanas], true);

  // Los anteriores del mes: cada pago (mismos días + misma fecha) es una fila, aunque esté dividido en partes.
  const grupos = new Map<string, { dias: string[]; fecha: string; partes: ParteRecibo[] }>();
  delEmpleado
    .filter((p) => !toca(p) && p.id !== args.id && periodoDe(p) === args.periodo)
    .forEach((p) => {
      const ds = [...(p.diasPagados || [])].sort();
      const k = `${p.date}|${ds.join(",")}`;
      const g = grupos.get(k) || { dias: ds, fecha: p.date, partes: [] };
      g.partes.push({ monto: n(p.amount), administration: circuito(p.administration) });
      grupos.set(k, g);
    });
  const anteriores = Array.from(grupos.values())
    .map((g) => fila(g.dias, g.fecha, g.partes, false))
    .filter((f) => clave(f) < clave(este));
  const filas = [...anteriores, este].sort((a, b) => clave(a).localeCompare(clave(b)));
  const blanco = r2(filas.reduce((a, f) => a + f.blanco, 0));
  const negro = r2(filas.reduce((a, f) => a + f.negro, 0));
  return { periodo: args.periodo, este, filas, acumulado: { blanco, negro, total: r2(blanco + negro) } };
}

export type EmpleadoAcuerdoLike = {
  employmentType?: "convenio" | "temporal" | "fuera_convenio";
  temporalAgreementMode?: "mensual" | "diario" | "hora";
  category?: string;
  agreedSalary?: number;
  agreedDailyRate?: number;
  agreedHourlyRate?: number;
  agreedWhite?: number;
  agreedBlack?: number;
  viaticoFijo?: { blanco: number; negro: number; desde: string };
  negroAcuerdoFijo?: boolean;
};
export type RenglonAcuerdo = { concepto: string; blanco?: number; negro?: number };
export type AcuerdoRecibo = { modalidad: string; renglones: RenglonAcuerdo[] };

/**
 * El acuerdo con la persona, separado en la parte blanco y la parte negro (la que no existe no se muestra).
 * `valorHoraConvenio` es el valor hora de su escala, para el personal de convenio.
 */
export function acuerdoParaRecibo(emp: EmpleadoAcuerdoLike, valorHoraConvenio: number): AcuerdoRecibo {
  const renglones: RenglonAcuerdo[] = [];
  let modalidad: string;
  if (emp.employmentType === "temporal") {
    modalidad = "Temporal · acuerdo entre partes";
    if (emp.temporalAgreementMode === "hora") renglones.push({ concepto: "Valor hora acordado", negro: n(emp.agreedHourlyRate) });
    else if (emp.temporalAgreementMode === "diario") renglones.push({ concepto: "Valor por día acordado", negro: n(emp.agreedDailyRate) });
    else renglones.push({ concepto: "Sueldo mensual acordado", negro: n(emp.agreedSalary) });
  } else if (emp.employmentType === "fuera_convenio") {
    modalidad = "Fuera de convenio · sueldo acordado";
    renglones.push({ concepto: "Sueldo mensual acordado", blanco: n(emp.agreedWhite) || undefined, negro: n(emp.agreedBlack) || undefined });
  } else {
    modalidad = `Convenio${emp.category ? ` · categoría ${emp.category}` : ""}`;
    renglones.push({ concepto: "Valor hora de la escala", blanco: n(valorHoraConvenio) || undefined });
    if (n(emp.agreedBlack) > 0) renglones.push({ concepto: "Acuerdo mensual", negro: n(emp.agreedBlack) });
  }
  // El negro se paga por dia (09/12/2026): el valor diario es el acuerdo mensual / 22 dias habiles. No para el socio
  // (fuera de convenio, cobra el acuerdo entero) ni para el temporal por dia u hora (su valor ya es por dia u hora).
  // 14/12/2026: por dia salvo que tenga tildado "cobra el acuerdo entero fijo"; el temporal por dia u hora ya es por dia.
  const fijo = emp.negroAcuerdoFijo ?? emp.employmentType === "fuera_convenio";
  const porDia = !fijo && !(emp.employmentType === "temporal" && (emp.temporalAgreementMode === "diario" || emp.temporalAgreementMode === "hora"));
  const mensualNegro = renglones.filter((r) => /mensual/i.test(r.concepto)).reduce((a, r) => a + n(r.negro), 0);
  if (fijo && mensualNegro > 0) renglones.push({ concepto: "El acuerdo en negro se cobra entero (fijo, sin importar la asistencia)" });
  if (porDia && mensualNegro > 0) renglones.push({ concepto: `Valor diario en negro (acuerdo ÷ ${DIAS_BASE_NEGRO} días hábiles)`, negro: r2(mensualNegro / DIAS_BASE_NEGRO) });
  const v = emp.viaticoFijo;
  if (v && (n(v.blanco) > 0 || n(v.negro) > 0))
    renglones.push({ concepto: "Viático fijo mensual", blanco: n(v.blanco) || undefined, negro: n(v.negro) || undefined });
  return { modalidad, renglones: renglones.filter((r) => n(r.blanco) > 0 || n(r.negro) > 0 || /entero/.test(r.concepto)) };
}
