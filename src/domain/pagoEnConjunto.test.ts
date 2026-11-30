import { ordenDeCancelacion, repartirPagos, type FacturaDelConjunto } from "./pagoEnConjunto";

// Nicolas, 30/11/2026: "que se paguen varias facturas con pagos dividiendo el total en X cantidades [...] que sume los
// totales para ir descontando del pago en conjunto". Las facturas se cancelan de a una, de la mas vieja a la mas nueva.
const facturas: FacturaDelConjunto[] = [
  { id: 3, fecha: "2026-11-20", numero: "52347", saldo: 200 },
  { id: 1, fecha: "2026-11-10", numero: "52220", saldo: 500 },
  { id: 2, fecha: "2026-11-10", numero: "52223", saldo: 300 },
];
const pago = (key: string, monto: number, fecha = "2026-12-01") => ({ key, fecha, monto });

describe("pago en conjunto", () => {
  it("las facturas se cancelan de la más vieja a la más nueva", () => {
    expect(ordenDeCancelacion(facturas).map((f) => f.id)).toEqual([1, 2, 3]);
  });

  it("tres facturas por 1.000 en cuatro pagos: cada pago descuenta del conjunto", () => {
    const r = repartirPagos(facturas, [pago("a", 250), pago("b", 250), pago("c", 250), pago("d", 250)]);
    expect(r.totalFacturas).toBe(1000);
    expect(r.totalPagos).toBe(1000);
    expect(r.falta).toBe(0);
    expect(r.sobra).toBe(0);
    expect(r.facturas.every((f) => f.cancelada)).toBe(true);
    // El tercer pago termina la segunda factura y el cuarto cierra la tercera.
    expect(r.partes).toEqual([
      { pagoKey: "a", facturaId: 1, monto: 250 },
      { pagoKey: "b", facturaId: 1, monto: 250 },
      { pagoKey: "c", facturaId: 2, monto: 250 },
      { pagoKey: "d", facturaId: 2, monto: 50 },
      { pagoKey: "d", facturaId: 3, monto: 200 },
    ]);
  });

  it("un pago que termina una factura y empieza la siguiente se parte, y las partes suman el pago", () => {
    const r = repartirPagos(facturas, [pago("a", 650)]);
    expect(r.partes).toEqual([
      { pagoKey: "a", facturaId: 1, monto: 500 },
      { pagoKey: "a", facturaId: 2, monto: 150 },
    ]);
    expect(r.partes.reduce((a, p) => a + p.monto, 0)).toBe(650);
  });

  it("a medio pagar: las primeras quedan canceladas y la que sigue con su saldo", () => {
    const r = repartirPagos(facturas, [pago("a", 650)]);
    expect(r.falta).toBe(350);
    expect(r.facturas).toEqual([
      { id: 1, saldoAntes: 500, aplicado: 500, saldoDespues: 0, cancelada: true },
      { id: 2, saldoAntes: 300, aplicado: 150, saldoDespues: 150, cancelada: false },
      { id: 3, saldoAntes: 200, aplicado: 0, saldoDespues: 200, cancelada: false },
    ]);
  });

  it("si los pagos pasan del total, avisa cuánto sobra y no lo reparte", () => {
    const r = repartirPagos(facturas, [pago("a", 1200)]);
    expect(r.sobra).toBe(200);
    expect(r.partes.reduce((a, p) => a + p.monto, 0)).toBe(1000);
  });

  it("una factura ya pagada en parte entra por lo que le falta", () => {
    const r = repartirPagos([{ id: 1, fecha: "2026-11-10", numero: "1", saldo: 120.5 }, { id: 2, fecha: "2026-11-11", numero: "2", saldo: 79.5 }], [pago("a", 200)]);
    expect(r.partes).toEqual([{ pagoKey: "a", facturaId: 1, monto: 120.5 }, { pagoKey: "a", facturaId: 2, monto: 79.5 }]);
    expect(r.falta).toBe(0);
  });
});
