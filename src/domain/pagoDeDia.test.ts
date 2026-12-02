import { diaPagadoAparte, horasDelDia, montoDeDias, montoDelDia, pagoDelDia } from "./pagoDeDia";
import { horasDelMesDesdeCalendario, horasTrabajadasEnMes } from "./attendance";
import { sumarExtras, fichaDeHaberes, etiquetaTipoPagoHaber, type CorrespondeHaber } from "./fichaHaberes";

// Nicolas, 01/12/2026: "el empleado viene a trabajar un día feriado, o sábado o domingo, y acuerda con nosotros el pago
// de ese día en mano. Que en el calendario exista la posibilidad de poner PAGADO ese día, que te calcule el monto por la
// cantidad de horas, te lo permita editar y quede asentado que se pagó, desde dónde y cuándo".
describe("día trabajado que se paga en mano", () => {
  it("el monto sale de las horas del día con los recargos de la liquidación", () => {
    // Sábado: 5,5 h normales + 3 h al 100%, a $10.000 la hora.
    const r = montoDelDia({ normalHours: 5.5, extra100Hours: 3 }, 10000, true);
    expect(r.horas).toBe(8.5);
    expect(r.monto).toBe(5.5 * 10000 + 3 * 10000 * 2);
    expect(r.detalle).toBe("5.5 h normales + 3 h al 100%");
  });

  it("el feriado trabajado va doble y la extra al 50% vale una vez y media", () => {
    expect(montoDelDia({ holidayHours: 8 }, 10000, true).monto).toBe(160000);
    expect(montoDelDia({ extra50Hours: 2 }, 10000, true).monto).toBe(30000);
  });

  it("quien cobra por acuerdo (temporal, fuera de convenio): valor hora por las horas, sin recargos", () => {
    const r = montoDelDia({ extra100Hours: 6, holidayHours: 2 }, 9000, false);
    expect(r.monto).toBe(72000);
    expect(r.detalle).toBe("8 h");
  });

  it("sin horas o sin valor hora no inventa un monto (se carga a mano)", () => {
    expect(montoDelDia(undefined, 10000, true).monto).toBe(0);
    expect(montoDelDia({ normalHours: 8 }, 0, true).monto).toBe(0);
    expect(horasDelDia(null)).toBe(0);
  });

  it("lo pagado por el día suma sus pagos (dividido en dos medios) y dice de dónde y cuándo", () => {
    const pagos = [
      { id: 1, employeeId: 7, diasPagados: ["2026-11-28"], date: "2026-11-30", amount: 50000, cuentaId: "efectivo" },
      { id: 2, employeeId: 7, diasPagados: ["2026-11-28"], date: "2026-11-30", amount: 23333, cuentaId: "caja" },
      { id: 3, employeeId: 7, date: "2026-11-30", amount: 999 },
      { id: 4, employeeId: 8, diasPagados: ["2026-11-28"], date: "2026-11-30", amount: 1 },
    ];
    expect(pagoDelDia(pagos, 7, "2026-11-28")).toEqual({ monto: 73333, fecha: "2026-11-30", cuentaIds: ["efectivo", "caja"], pagoId: 1, dias: 1 });
    expect(pagoDelDia(pagos, 7, "2026-11-29")).toBeNull();
  });

  // "Que también pueda seleccionar un grupo de días si quisiese".
  it("varios días en un solo pago: el monto es la suma de cada día y todos quedan pagados", () => {
    const r = montoDeDias([{ normalHours: 8 }, { extra100Hours: 4 }, undefined], 10000, true);
    expect(r).toEqual({ horas: 12, monto: 80000 + 80000 });
    const pagos = [{ id: 9, employeeId: 7, diasPagados: ["2026-11-25", "2026-11-26", "2026-11-27"], date: "2026-11-30", amount: 160000, cuentaId: "efectivo" }];
    expect(pagoDelDia(pagos, 7, "2026-11-26")).toEqual({ monto: 160000, fecha: "2026-11-30", cuentaIds: ["efectivo"], pagoId: 9, dias: 3 });
    expect(pagoDelDia(pagos, 7, "2026-11-28")).toBeNull();
  });
});

describe("las horas del día pagado aparte salen de la liquidación del mes", () => {
  const dia = (date: string, extra: object = {}) => ({ date, status: "presente", normalHours: 8, extra50Hours: 0, extra100Hours: 0, attachmentName: "", notes: "", ...extra } as any);
  const mes = [dia("2026-11-27"), dia("2026-11-28", { normalHours: 5.5, extra100Hours: 3, pagoAparteId: 99 }), dia("2026-11-30", { holidayHours: 8, normalHours: 0 })];

  it("el recibo del mes no suma las horas del día pagado en mano", () => {
    const h = horasDelMesDesdeCalendario(mes, "2026-11", 8);
    expect(h.normalHours).toBe(8);
    expect(h.extra100Hours).toBe(0);
    expect(h.holidayWorkedHours).toBe(8);
  });

  it("si se quita el pago (pagoAparteId en 0) las horas vuelven", () => {
    const h = horasDelMesDesdeCalendario(mes.map((d) => ({ ...d, pagoAparteId: 0 })), "2026-11", 8);
    expect(h.normalHours).toBe(13.5);
    expect(h.extra100Hours).toBe(3);
  });

  it("tampoco cuentan para el temporal que cobra por hora", () => {
    expect(horasTrabajadasEnMes(mes, "2026-11")).toBe(16);
    expect(diaPagadoAparte(mes[1])).toBe(true);
    expect(diaPagadoAparte(mes[0])).toBe(false);
  });
});

describe("la ficha de pago: el día pagado no deja el período a favor", () => {
  it("lo acordado por el día suma a lo que corresponde y su pago lo cancela", () => {
    const base: CorrespondeHaber[] = [{ periodo: "2026-11", blanco: 1000, negro: 0, viaticoBlanco: 0, viaticoNegro: 0, conRecibo: false, fechaPrevista: "2026-12-04" }];
    const corresponde = sumarExtras(base, [{ id: 5, periodo: "2026-11", concepto: "dia", monto: 300, administration: "negro" }], (p) => `${p}-28`);
    const f = fichaDeHaberes(corresponde, [{ id: 5, periodo: "2026-11", date: "2026-11-30", amount: 300, administration: "negro" }]);
    expect(f.periodos[0].corresponde).toBe(1300);
    expect(f.periodos[0].pagado).toBe(300);
    expect(f.periodos[0].saldo).toBe(1000);
    expect(etiquetaTipoPagoHaber("dia")).toBe("Día trabajado");
  });
});
