import { acuerdoParaRecibo, armarReciboDeDias } from "./reciboDia";

const pagos = [
  { id: 1, employeeId: 7, diasPagados: ["2026-12-01"], date: "2026-12-01", amount: 30000, administration: "negro", periodoHaber: "2026-12" },
  { id: 2, employeeId: 7, diasPagados: ["2026-12-02"], date: "2026-12-02", amount: 20000, administration: "negro", periodoHaber: "2026-12" },
  { id: 3, employeeId: 7, diasPagados: ["2026-12-02"], date: "2026-12-02", amount: 10000, administration: "blanco", periodoHaber: "2026-12" },
  { id: 4, employeeId: 7, diasPagados: ["2026-11-28"], date: "2026-11-28", amount: 99999, administration: "negro", periodoHaber: "2026-11" },
  { id: 5, employeeId: 8, diasPagados: ["2026-12-01"], date: "2026-12-01", amount: 77777, administration: "negro", periodoHaber: "2026-12" },
  { id: 6, employeeId: 7, date: "2026-12-05", amount: 500000, administration: "blanco", periodoHaber: "2026-12" }, // sueldo: no es de dias
];

test("pago nuevo: acumula los dias pagados del mes, junta las partes de un mismo pago y no mezcla otros meses ni personas", () => {
  const r = armarReciboDeDias({ pagos, employeeId: 7, periodo: "2026-12", fecha: "2026-12-03", dias: ["2026-12-03"], partes: [{ monto: 25000, administration: "negro" }] });
  expect(r.este).toMatchObject({ dias: ["2026-12-03"], negro: 25000, blanco: 0, total: 25000, esEste: true });
  expect(r.filas.map((f) => f.dias[0])).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  expect(r.filas[1]).toMatchObject({ blanco: 10000, negro: 20000, total: 30000 });
  expect(r.acumulado).toEqual({ blanco: 10000, negro: 75000, total: 85000 });
});

test("pago ya guardado y dividido: suma sus otras partes y no cuenta los pagos posteriores", () => {
  const r = armarReciboDeDias({ pagos, employeeId: 7, periodo: "2026-12", fecha: "2026-12-02", dias: ["2026-12-02"], id: 2, partes: [{ monto: 20000, administration: "negro" }] });
  expect(r.este).toMatchObject({ blanco: 10000, negro: 20000, total: 30000 });
  expect(r.filas).toHaveLength(2);
  expect(r.acumulado.total).toBe(60000);
});

test("el acuerdo separa blanco y negro y omite lo que no existe", () => {
  expect(acuerdoParaRecibo({ employmentType: "temporal", temporalAgreementMode: "diario", agreedDailyRate: 40000 }, 0)).toEqual({
    modalidad: "Temporal · acuerdo entre partes",
    renglones: [{ concepto: "Valor por día acordado", negro: 40000 }],
  });
  const fc = acuerdoParaRecibo({ employmentType: "fuera_convenio", agreedWhite: 800000, agreedBlack: 400000, viaticoFijo: { blanco: 0, negro: 50000, desde: "2026-01" } }, 0);
  expect(fc.renglones).toEqual([
    { concepto: "Sueldo mensual acordado", blanco: 800000, negro: 400000 },
    { concepto: "El acuerdo en negro se cobra entero (fijo, sin importar la asistencia)" },
    { concepto: "Viático fijo mensual", blanco: undefined, negro: 50000 },
  ]);
  const conv = acuerdoParaRecibo({ employmentType: "convenio", category: "Oficial", agreedBlack: 0 }, 5200);
  expect(conv).toEqual({ modalidad: "Convenio · categoría Oficial", renglones: [{ concepto: "Valor hora de la escala", blanco: 5200, negro: undefined }] });
});

test("por dia salvo la cajita de acuerdo fijo; fuera de convenio sin definir = fijo", () => {
  expect(acuerdoParaRecibo({ employmentType: "temporal", agreedSalary: 660000 }, 0).renglones).toEqual([
    { concepto: "Sueldo mensual acordado", negro: 660000 },
    { concepto: "Valor diario en negro (acuerdo ÷ 22 días hábiles)", negro: 30000 },
  ]);
  expect(acuerdoParaRecibo({ employmentType: "convenio", agreedBlack: 220000 }, 5000).renglones.map((r) => r.negro)).toEqual([undefined, 220000, 10000]);
  expect(acuerdoParaRecibo({ employmentType: "convenio", agreedBlack: 220000, negroAcuerdoFijo: true }, 5000).renglones.map((r) => r.negro)).toEqual([undefined, 220000, undefined]);
  // el socio, sin definir, cobra entero; destildado, por dia
  expect(acuerdoParaRecibo({ employmentType: "fuera_convenio", agreedBlack: 220000 }, 0).renglones.map((r) => r.concepto)).toEqual(["Sueldo mensual acordado", "El acuerdo en negro se cobra entero (fijo, sin importar la asistencia)"]);
  expect(acuerdoParaRecibo({ employmentType: "fuera_convenio", agreedBlack: 220000, negroAcuerdoFijo: false }, 0).renglones[1].negro).toBe(10000);
});
