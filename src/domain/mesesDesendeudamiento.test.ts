import { correrMes, lineasDeDeudas, mesesDesde, totalDe } from "./mesesDesendeudamiento";

const base = { company: "BGA", active: true, nextDueDate: "", remainingInstallments: 0, nextInstallmentAmount: 0 };
const cuota = (id: string, numero: number, fecha: string, monto: number, pago: number | null = null) => ({ id, numero, fecha, monto, pagoCostEntryId: pago });
const deudas: any[] = [
  { ...base, id: 1, concept: "Préstamo Banco", acreedor: "Banco", cuotas: [cuota("a", 1, "2026-11-10", 100, 9), cuota("b", 2, "2026-12-10", 100), cuota("c", 3, "2027-01-10", 100)] },
  { ...base, id: 2, concept: "Plan AFIP", acreedor: "AFIP", tipo: "plan_pago", cuotas: [cuota("a", 1, "2026-12-28", 50)] },
  { ...base, id: 3, concept: "Equipo", currency: "USD", cuotas: [cuota("a", 1, "2026-12-05", 7), cuota("b", 2, "2026-12-06", 7, 10)] },
  { ...base, id: 4, concept: "Dada de baja", active: false, cuotas: [cuota("a", 1, "2026-12-15", 999)] },
];
const pagos: Record<number, { date: string; amount: number }> = { 9: { date: "2026-12-02", amount: 110 }, 10: { date: "2026-12-06", amount: 9000 } };
const pagoDe = (id: number) => pagos[id] || null;

test("junta prestamos y cuentas corrientes; lo pagado va al mes y con el importe en que salio", () => {
  const dic = lineasDeDeudas(deudas, "2026-12-21", pagoDe).filter((l) => l.fecha.startsWith("2026-12"));
  expect(dic.map((l) => [l.proveedor, l.fecha, l.monto, l.moneda])).toEqual([
    ["Banco", "2026-12-02", 110, "ARS"],
    ["Equipo", "2026-12-05", 7, "USD"],
    ["Equipo", "2026-12-06", 9000, "ARS"],
    ["Banco", "2026-12-10", 100, "ARS"],
    ["AFIP", "2026-12-28", 50, "ARS"],
  ]);
  expect(totalDe(dic, "ARS")).toEqual({ total: 9260, pagado: 9110, falta: 150 });
  expect(totalDe(dic, "USD")).toEqual({ total: 7, pagado: 0, falta: 7 });
  expect(dic.filter((l) => l.vencida).map((l) => l.fecha)).toEqual(["2026-12-05", "2026-12-10"]);
});

test("lo pagado en un ejercicio cerrado no se ve; lo impago sigue", () => {
  const ls = lineasDeDeudas(deudas, "2026-12-21", pagoDe, "2026-12-31");
  expect(ls.some((l) => l.pagada)).toBe(false);
  expect(ls.some((l) => l.fecha === "2026-12-10")).toBe(true);
});

test("los meses cruzan el año", () => {
  expect(mesesDesde("2026-11", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  expect(correrMes("2027-01", -1)).toBe("2026-12");
});
