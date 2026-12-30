import {
  acordadoConInteres, beneficioDelPlan, estadoDeCuotas, faltaCobrarAlgo, faltantesDelPagoDeCuota, faltantesDelPlan, interesDelAcuerdo,
  cobrosDe, nombreDelPlan, planDelCobro, planesDelTrabajo, repartirCuotas, resumenDelPlan, saldosAFinanciar, saldosConPlanes, sumarMeses, textoSaldo, type Financiacion, type SaldosDelTrabajo,
} from "./financiacion";

const HOY = "2026-12-29";
// $ 10.000.000 de saldo, a U$S con dolar a 1.000 = U$S 10.000 + 12% = U$S 11.200 en 4 cuotas.
const plan = (c: Partial<Financiacion> = {}): Financiacion => ({
  id: 1, fecha: "2026-12-29", moneda: "USD", monedaSaldo: "ARS", saldoFinanciado: 10_000_000, cotizacion: 1000, saldoAcordado: 11_200,
  administration: "negro", cuotas: repartirCuotas({ acordado: 11_200, cantidad: 4, primera: "2027-01-31" }), ...c,
});
const base: SaldosDelTrabajo = { aCobrar: 30_000_000, cobrado: 20_000_000, aCobrarUsd: 0, cobradoUsd: 0, pendienteBlanco: 4_000_000, pendienteNegro: 6_000_000 };

describe("el acuerdo", () => {
  it("interés y saldo acordado son dos formas de decir lo mismo", () => {
    expect(acordadoConInteres(10_000, 12)).toBe(11_200);
    expect(interesDelAcuerdo(10_000, 11_200)).toBe(12);
  });
  it("el beneficio se calcula en la moneda del plan", () => expect(beneficioDelPlan(plan())).toBe(1200));
  it("un acuerdo sin interés no da beneficio, y uno por menos da negativo", () => {
    expect(beneficioDelPlan(plan({ saldoAcordado: 10_000 }))).toBe(0);
    expect(beneficioDelPlan(plan({ saldoAcordado: 9_500 }))).toBe(-500);
  });
});

describe("las cuotas", () => {
  it("se reparten iguales, mes a mes, y los centavos van a la última", () => {
    const c = repartirCuotas({ acordado: 100, cantidad: 3, primera: "2027-01-31" });
    expect(c.map((x) => x.monto)).toEqual([33.33, 33.33, 33.34]);
    expect(c.map((x) => x.vencimiento)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(sumarMeses("2026-12-15", 1)).toBe("2027-01-15");
  });
  it("una cuota con cobros no cambia; el resto se reparte entre las otras", () => {
    const c = repartirCuotas({ acordado: 11_800, cantidad: 3, previas: plan().cuotas, conCobros: new Set([1]) });
    expect(c.map((x) => x.monto)).toEqual([2800, 4500, 4500]);
  });
  it("no se puede bajar la cantidad por debajo de una cuota cobrada", () =>
    expect(repartirCuotas({ acordado: 11_200, cantidad: 1, previas: plan().cuotas, conCobros: new Set([2]) })).toHaveLength(2));
  it("pago parcial, vencida, y lo pagado de más baja la que sigue", () => {
    const p = plan();
    const e = estadoDeCuotas(p, [{ id: 1, amount: 3000, currency: "USD", cuotaFinanciacion: 1 }], "2027-03-01");
    expect(e.map((x) => [x.estado, x.falta])).toEqual([["pagada", 0], ["vencida", 2600], ["pendiente", 2800], ["pendiente", 2800]]);
  });
  it("una cuota en dólares pagada en pesos toma la cotización de ese día", () => {
    const r = resumenDelPlan(plan(), [{ id: 1, amount: 3_080_000, exchangeRate: 1100, cuotaFinanciacion: 1 }], HOY);
    expect([r.cobrado, r.resta, r.pagadas, r.beneficioCobrado]).toEqual([2800, 8400, 1, 300]);
  });
  it("sin cotización ese pago no cancela nada (y no se deja guardar)", () => {
    expect(resumenDelPlan(plan(), [{ id: 1, amount: 3_080_000, cuotaFinanciacion: 1 }], HOY).cobrado).toBe(0);
    expect(faltantesDelPagoDeCuota({ fecha: HOY, monto: 1, moneda: "ARS", cuentaId: "x" }, "USD", HOY)).toEqual(["la cotización"]);
  });
});

describe("el saldo del trabajo", () => {
  it("sin plan no cambia nada", () => expect(saldosConPlanes(base, [], [])).toBe(base));
  it("plan en dólares: el saldo sale de los pesos y entra en dólares con el interés", () => {
    const s = saldosConPlanes(base, [plan()], [{ id: 1, amount: 2800, currency: "USD", cuotaFinanciacion: 1 }]);
    expect(s).toEqual({ aCobrar: 20_000_000, cobrado: 20_000_000, aCobrarUsd: 11_200, cobradoUsd: 2800, pendienteBlanco: 0, pendienteNegro: 0 });
  });
  it("plan en pesos por una parte: suma el interés y respeta el circuito", () => {
    const p = plan({ moneda: "ARS", cotizacion: undefined, saldoFinanciado: 6_000_000, saldoAcordado: 6_600_000 });
    const s = saldosConPlanes(base, [p], [{ id: 1, amount: 600_000, cuotaFinanciacion: 1 }]);
    expect([s.aCobrar, s.cobrado, s.aCobrar - s.cobrado]).toEqual([30_600_000, 20_600_000, 10_000_000]);
    expect([s.pendienteBlanco, s.pendienteNegro]).toEqual([4_000_000, 6_000_000]);
  });
  it("un saldo en dólares también es saldo pendiente", () => {
    expect(faltaCobrarAlgo({ remainingToPay: 0, remainingToPayUsd: 50 })).toBe(true);
    expect(faltaCobrarAlgo({ remainingToPay: 1, remainingToPayUsd: 0 })).toBe(false);
    expect(textoSaldo({ remainingToPay: 10, remainingToPayUsd: 5 }, (n, m) => `${m || "ARS"} ${n}`)).toBe("ARS 10 + USD 5");
  });
});

describe("varias financiaciones en un trabajo: una parte en blanco y otra en negro", () => {
  // Blanco: $ 4.000.000 en pesos con 10%. Negro: $ 6.000.000 a dolar 1.000 = U$S 6.000 con 20%.
  const enBlanco = plan({ id: 1, administration: "blanco", moneda: "ARS", cotizacion: undefined, saldoFinanciado: 4_000_000, saldoAcordado: 4_400_000, cuotas: repartirCuotas({ acordado: 4_400_000, cantidad: 2, primera: "2027-01-10" }) });
  const enNegro = plan({ id: 2, saldoFinanciado: 6_000_000, saldoAcordado: 7_200, cuotas: repartirCuotas({ acordado: 7_200, cantidad: 3, primera: "2027-01-31" }) });
  const planes = [enBlanco, enNegro];
  const cobros = [
    { id: 10, amount: 2_200_000, cuotaFinanciacion: 1, financiacionId: 1 },
    { id: 11, amount: 2_400, currency: "USD", cuotaFinanciacion: 1, financiacionId: 2 },
  ];
  it("cada una lleva su saldo, y los pesos y dólares no se mezclan", () => {
    expect(saldosConPlanes(base, planes, cobros)).toEqual({ aCobrar: 24_400_000, cobrado: 22_200_000, aCobrarUsd: 7_200, cobradoUsd: 2_400, pendienteBlanco: 2_200_000, pendienteNegro: 0 });
    // El orden en que se cargaron no cambia nada.
    expect(saldosConPlanes(base, [enNegro, enBlanco], cobros)).toEqual(saldosConPlanes(base, planes, cobros));
  });
  it("la cuota 1 de una no paga la cuota 1 de la otra", () => {
    expect(resumenDelPlan(enBlanco, cobrosDe(enBlanco, planes, cobros), HOY)).toMatchObject({ cobrado: 2_200_000, pagadas: 1, beneficio: 400_000 });
    expect(resumenDelPlan(enNegro, cobrosDe(enNegro, planes, cobros), HOY)).toMatchObject({ cobrado: 2_400, pagadas: 1, beneficio: 1_200 });
  });
  it("lo que toma una ya no se puede financiar en la otra", () => {
    const total = { ars: 10_000_000, usd: 0, blanco: 4_000_000, negro: 6_000_000 };
    expect(saldosAFinanciar(total, [enBlanco])).toEqual({ ars: 6_000_000, usd: 0, blanco: 0, negro: 6_000_000 });
    expect(saldosAFinanciar(total, planes)).toEqual({ ars: 0, usd: 0, blanco: 0, negro: 0 });
  });
  it("lee la que se guardó cuando había una sola, y sus pagos sin número", () => {
    const viejo = planesDelTrabajo({ financiacion: enNegro });
    expect(viejo).toEqual([enNegro]);
    expect(planDelCobro({ cuotaFinanciacion: 1 }, viejo)).toBe(enNegro);
    expect(planesDelTrabajo({ financiaciones: [], financiacion: enNegro })).toEqual([]);
    expect(planDelCobro({ cuotaFinanciacion: 1, financiacionId: 99 }, planes)).toBeUndefined(); // sin plan: cobro común
  });
  it("con una sola no lleva número", () => expect([nombreDelPlan(enBlanco, [enBlanco]), nombreDelPlan(enNegro, planes)]).toEqual(["Financiación", "Financiación 2 · negro"]));
});

describe("no se guarda a medias", () => {
  it("completo no falta nada", () => expect(faltantesDelPlan(plan(), 10_000_000)).toEqual([]));
  it("no se financia más de lo que debe, ni sin cotización", () => {
    expect(faltantesDelPlan(plan(), 9_000_000)[0]).toContain("no supere");
    expect(faltantesDelPlan(plan({ cotizacion: 0 }), 10_000_000)).toContain("la cotización");
  });
  it("las cuotas tienen que sumar lo acordado", () => expect(faltantesDelPlan(plan({ saldoAcordado: 12_000 }), 10_000_000)).toEqual(["que las cuotas sumen el saldo acordado"]));
  it("no se carga un pago con fecha futura ni sin cuenta", () =>
    expect(faltantesDelPagoDeCuota({ fecha: "2027-01-05", monto: 1, moneda: "USD" }, "USD", HOY)).toHaveLength(2));
});
