// DÍA TRABAJADO QUE SE PAGA EN MANO (Nicolas, 01/12/2026): "el empleado viene a trabajar un día feriado, o sábado o
// domingo, y acuerda con nosotros el pago de ese día en mano. Que en el calendario exista la posibilidad de poner
// PAGADO ese día, que te lleve a la ficha de pago, te calcule el monto por la cantidad de horas, te lo permita editar
// y te deje pagar ese día, así queda asentado que se pagó, desde dónde y cuándo".
//
// Decisiones de Nicolas (mismo día):
//   - las horas de un día pagado aparte SALEN de la liquidación del mes (se siguen viendo en el calendario): no se
//     pagan dos veces;
//   - el monto sugerido se calcula COMO LA LIQUIDACIÓN (valor hora por las horas, con su recargo) y se puede editar;
//   - se marca desde la ficha del empleado (calendario de Presentismo).
//
// Después pidió (mismo día): "que también pueda ser cualquier día de la semana, y que también pueda seleccionar un
// grupo de días si quisiese". Un pago puede cubrir VARIOS días: su importe es el de todos juntos.
//
// El dueño del dato es el PAGO (un pago de haberes con `diasPagados`); el día guarda solo a qué pago quedó atado
// (`pagoAparteId`), que es lo que mira la liquidación para no sumar sus horas. Puro y testeable.
import { MULT_EXTRA_100, MULT_EXTRA_50, RECARGO_NOCTURNO } from "./payroll";

export type HorasDelDia = {
  normalHours?: number;
  extra50Hours?: number;
  extra100Hours?: number;
  night50Hours?: number;
  holidayHours?: number;
  night100Hours?: number;
};

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const r2 = (x: number) => Math.round(x * 100) / 100;

/** ¿El día está pagado aparte? (atado a un pago de haberes). */
export const diaPagadoAparte = (dia: { pagoAparteId?: number | null } | undefined | null): boolean => n(dia?.pagoAparteId) > 0;

/** Total de horas del día, de todos los tipos. */
export const horasDelDia = (dia: HorasDelDia | undefined | null): number =>
  r2(n(dia?.normalHours) + n(dia?.extra50Hours) + n(dia?.extra100Hours) + n(dia?.night50Hours) + n(dia?.holidayHours) + n(dia?.night100Hours));

/**
 * Lo que vale el día. Con recargos (personal de convenio) usa los mismos multiplicadores que la liquidación: extra al
 * 50%, extra y feriado al 100%, y el recargo nocturno. Sin recargos (acuerdo por valor: temporal, fuera de convenio)
 * es el valor hora por las horas trabajadas.
 */
export function montoDelDia(dia: HorasDelDia | undefined | null, valorHora: number, conRecargos: boolean): { horas: number; monto: number; detalle: string } {
  const horas = horasDelDia(dia);
  const v = n(valorHora);
  if (!(horas > 0) || !(v > 0)) return { horas, monto: 0, detalle: horas > 0 ? `${horas} h` : "" };
  if (!conRecargos) return { horas, monto: r2(v * horas), detalle: `${horas} h` };
  const partes: Array<[string, number, number]> = [
    ["normales", n(dia?.normalHours), 1],
    ["al 50%", n(dia?.extra50Hours), MULT_EXTRA_50],
    ["al 100%", n(dia?.extra100Hours), MULT_EXTRA_100],
    ["feriado", n(dia?.holidayHours), MULT_EXTRA_100],
    ["nocturnas 50%", n(dia?.night50Hours), MULT_EXTRA_50 * RECARGO_NOCTURNO],
    ["nocturnas 100%", n(dia?.night100Hours), MULT_EXTRA_100 * RECARGO_NOCTURNO],
  ];
  const monto = partes.reduce((a, [, h, mult]) => a + v * h * mult, 0);
  return {
    horas,
    monto: r2(monto),
    detalle: partes
      .filter(([, h]) => h > 0)
      .map(([nombre, h]) => `${h} h ${nombre}`)
      .join(" + "),
  };
}

export type PagoDeDia = { id: number; employeeId?: number; diasPagados?: string[]; date: string; amount: number; cuentaId?: string; administration?: string };

/**
 * Lo pagado por un día: suma los pagos atados a ese día (un pago dividido en varios medios son varios). Si el pago
 * cubre varios días, `monto` es el de TODOS juntos y `dias` dice cuántos son.
 */
export function pagoDelDia(pagos: PagoDeDia[], employeeId: number, dia: string): { monto: number; fecha: string; cuentaIds: string[]; pagoId: number; dias: number } | null {
  const suyos = pagos.filter((p) => p.employeeId === employeeId && (p.diasPagados || []).includes(dia));
  if (suyos.length === 0) return null;
  return {
    monto: r2(suyos.reduce((a, p) => a + n(p.amount), 0)),
    fecha: suyos.map((p) => p.date).sort()[0] || "",
    cuentaIds: Array.from(new Set(suyos.map((p) => p.cuentaId).filter(Boolean) as string[])),
    pagoId: suyos[0].id,
    dias: Math.max(...suyos.map((p) => (p.diasPagados || []).length)),
  };
}

/** Varios días juntos: la suma de lo que vale cada uno, con el detalle de sus horas. */
export function montoDeDias(dias: Array<HorasDelDia | undefined | null>, valorHora: number, conRecargos: boolean): { horas: number; monto: number } {
  const cada = dias.map((d) => montoDelDia(d, valorHora, conRecargos));
  return { horas: r2(cada.reduce((a, c) => a + c.horas, 0)), monto: r2(cada.reduce((a, c) => a + c.monto, 0)) };
}
