import { facturasEmitidas, mesesFacturados, totalFacturado } from "./facturasPorMes";

const f = (id: number, nro: string, fecha: string, neto: number, extra: any = {}) => ({
  id, invoiceType: "1 - Factura A", pointOfSale: "1", invoiceNumber: nro, invoiceDate: fecha, taxId: "30-71221490-9",
  subtotal: neto, vat: neto * 0.21, total: neto * 1.21, ...extra,
});
const trabajos: any[] = [
  { id: 10, company: "BGA", budgetNumber: "3376", client: "Contract", invoices: [f(1, "386", "2026-11-20", 100, { repartida: true }), f(2, "383", "2026-11-10", 200), f(3, "", "", 50), f(4, "9", "0026-11-10", 70)] },
  { id: 11, company: "BGA", budgetNumber: "3259", client: "Contract", invoices: [f(5, "386", "2026-11-20", 300, { repartida: true }), f(6, "12", "2026-12-02", 40, { invoiceType: "3 - Nota de Crédito A" })] },
];
const emitida = (id: number, number: string) => ({
  id, company: "De Raíz", kind: "1 - Factura A", pointOfSale: "1", number, date: number === "383" ? "2026-11-10" : "2026-11-25",
  counterpartyTaxId: "30712214909", net: 1000, vat: 210, total: 1210,
});

const todas = facturasEmitidas(trabajos, [emitida(90, "383"), emitida(91, "50")]);

test("junta trabajos y entre empresas, sin contar dos veces el mismo comprobante", () => {
  const nov = todas.filter((x) => x.fecha.startsWith("2026-11"));
  expect(nov.map((x) => [x.comprobante, x.jobId, x.neto])).toEqual([
    ["1-383", 10, 200],
    ["1-386", 10, 100],
    ["1-386", 11, 300],
    ["1-50", null, 1000],
  ]);
  expect(totalFacturado(nov, "ARS").total).toBeCloseTo(1936);
});

test("la nota de credito resta y lo que no tiene fecha valida queda aparte", () => {
  expect(totalFacturado(todas.filter((x) => x.fecha.startsWith("2026-12")), "ARS").neto).toBe(-40);
  expect(todas.filter((x) => !x.fecha).map((x) => x.id).sort()).toEqual([3, 4]);
});

test("los meses van del arranque del ejercicio a hoy; uno viejo llega hasta su cierre", () => {
  expect(mesesFacturados(todas, "2026-11-01", "2027-10-31", "2027-01-05")).toEqual(["2026-11", "2026-12", "2027-01"]);
  expect(mesesFacturados([], "2025-11-01", "2026-10-31", "2026-12-21")).toHaveLength(12);
});
