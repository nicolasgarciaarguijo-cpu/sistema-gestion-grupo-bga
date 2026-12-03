import { agruparConjuntosConTarjeta, compraDelRenglon } from "./conjuntoConTarjeta";
import { cuotasEsperadas } from "./controlTarjetas";
import { sugerirPago, cuotaDelTexto } from "./fichaTarjeta";

// Nicolas, 03/12/2026: con la tarjeta se pago en cuotas un conjunto de facturas. El pago en conjunto lo parte en una
// parte por factura, pero el resumen trae UNA compra en cuotas.
const parte = (id: number, amount: number, extra: object = {}) => ({
  id,
  amount,
  company: "De Raiz",
  tarjetaId: 7,
  date: "2026-10-20",
  cuotasTarjeta: 3,
  supplier: "Dac",
  description: "Factura",
  pagoConjuntoId: 99,
  pagoConjuntoParte: "p1",
  ...extra,
});

describe("agruparConjuntosConTarjeta", () => {
  const pagos = [parte(30, 500), parte(10, 300), parte(20, 100), parte(40, 50, { pagoConjuntoId: undefined, pagoConjuntoParte: undefined })];
  const g = agruparConjuntosConTarjeta(pagos);

  it("las partes de un mismo pago son una sola compra por el total, representada por la de id mas chico", () => {
    expect(g.compras.map((c) => [c.id, c.amount])).toEqual([[10, 900], [40, 50]]);
    expect(g.representante.get(30)).toBe(10);
    expect(g.partes.get(10)).toEqual([30, 10, 20]);
  });

  it("un pago suelto o de una sola parte queda como esta", () => {
    expect(g.representante.has(40)).toBe(false);
    const solo = agruparConjuntosConTarjeta([parte(5, 100)]);
    expect(solo.compras).toEqual([parte(5, 100)]);
  });

  it("dos pagos del mismo conjunto (dos cheques, dos compras) no se mezclan", () => {
    const h = agruparConjuntosConTarjeta([parte(1, 10), parte(2, 20), parte(3, 30, { pagoConjuntoParte: "p2" }), parte(4, 40, { pagoConjuntoParte: "p2" })]);
    expect(h.compras.map((c) => c.amount)).toEqual([30, 70]);
  });

  it("cada resumen espera UNA cuota del paquete entero, y el renglon se sugiere solo", () => {
    const resumenes = [
      { id: 1, company: "De Raiz", cardId: 7, closingDate: "2026-10-29", dueDate: "2026-11-11", totalArs: 0 },
      { id: 2, company: "De Raiz", cardId: 7, closingDate: "2026-11-26", dueDate: "2026-12-10", totalArs: 0 },
      { id: 3, company: "De Raiz", cardId: 7, closingDate: "2026-12-29", dueDate: "2027-01-12", totalArs: 0 },
    ];
    const compras = g.compras.slice(0, 1).map((c) => ({ ...c, cuotas: c.cuotasTarjeta }));
    const cuotas = cuotasEsperadas(compras, resumenes);
    expect(cuotas.map((q) => [q.cuota, q.monto, q.statementId])).toEqual([[1, 300], [2, 300], [3, 300]].map(([c, m], i) => [c, m, i + 1]));

    const renglon = { id: 500, company: "De Raiz", cardId: 7, statementId: 2, date: "2026-10-20", description: "DAC MADERAS", amount: 300, currency: "ARS" as const, installments: "02/03" };
    const tarjetas = [{ id: 7, company: "De Raiz", name: "Visa", bank: "Patagonia", lastDigits: "1234" }];
    const sug = sugerirPago(renglon, 7, compras as any, tarjetas, resumenes, new Set(["10:1"]));
    expect(sug).toMatchObject({ pagoId: 10, cuota: 2 });
  });
});

describe("compraDelRenglon", () => {
  it("el renglon es una cuota: la compra es cuota x cuotas", () => {
    expect(compraDelRenglon(300, cuotaDelTexto("02/03"))).toEqual({ total: 900, cuotas: 3, cuota: 2 });
  });
  it("sin cuotas el renglon es la compra entera", () => {
    expect(compraDelRenglon(1234.5, null)).toEqual({ total: 1234.5, cuotas: 1, cuota: 1 });
  });
});
