import { mesesParaRevisar, saldoAlEmpezarElMes, ventanaDelMes } from "./resumenCuentaMes";

// Nicolas, 03/12/2026: revisar los movimientos de una cuenta del tablero en meses anteriores.
describe("movimientos de una cuenta por mes", () => {
  const movs = [
    { date: "2026-10-20", amount: 100 },
    { date: "2026-11-05", amount: -30 },
    { date: "2026-11-20", amount: 50 },
    { date: "2026-12-02", amount: -10 },
    { date: "2026-09-01", amount: 999, noSuma: true },
  ];

  it("el saldo al empezar un mes viejo se reconstruye desde el saldo de hoy", () => {
    // hoy 1000: diciembre movio -10, noviembre +20
    expect(saldoAlEmpezarElMes(1000, movs, "2026-12", "2026-12-03")).toBe(1010);
    expect(saldoAlEmpezarElMes(1000, movs, "2026-11", "2026-12-03")).toBe(990);
    expect(saldoAlEmpezarElMes(1000, movs, "2026-10", "2026-12-03")).toBe(890);
  });

  it("un mes cerrado va del 1 al ultimo dia; el mes en curso hasta hoy", () => {
    expect(ventanaDelMes("2026-11", "2026-12-03")).toEqual({ desde: "2026-11-01", hasta: "2026-11-30" });
    expect(ventanaDelMes("2026-12", "2026-12-03")).toEqual({ desde: "2026-12-01", hasta: "2026-12-03" });
  });

  it("los meses para elegir no pasan la apertura de la cuenta", () => {
    expect(mesesParaRevisar("2026-12-03", "2026-08-29")).toEqual(["2026-12", "2026-11", "2026-10", "2026-09", "2026-08"]);
    expect(mesesParaRevisar("2026-01-10", "", 3)).toEqual(["2026-01", "2025-12", "2025-11"]);
  });
});
