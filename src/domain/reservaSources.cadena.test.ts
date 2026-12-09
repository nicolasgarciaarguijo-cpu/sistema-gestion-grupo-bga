import { latestBankBalancesByAccount, ultimoPorCadenaDeSaldos } from "./reservaSources";

// Nicolas, 03/12/2026: el Patagonia de De Raiz daba diferencia en la conciliacion. El 01/12 tenia varios
// movimientos y se tomaba el saldo del primero en vez del que cierra el dia.
const co = "De raiz s.r.l";
const r = (id: number, date: string, amount: number, movementType: string, balance: number) => ({ id, company: co, bank: "Patagonia", date, amount, movementType, balance });
const dia = [
  r(9, "2026-12-01", 2500000, "debito", 6830416.17),
  r(1, "2026-12-01", 1517180, "debito", 5313236.17),
  r(30, "2026-12-01", 10000000, "credito", 15313236.17),
  r(2, "2026-12-01", 60000, "debito", 15253236.17),
];

describe("ultimo saldo del dia por la cadena de saldos", () => {
  it("toma el renglon que cierra el dia aunque los ids esten desordenados", () => {
    expect(ultimoPorCadenaDeSaldos(dia)!.balance).toBe(15253236.17);
    const [b] = latestBankBalancesByAccount([r(500, "2026-11-30", 1, "debito", 9330416.17), ...dia]);
    expect(b.balance).toBe(15253236.17);
  });

  it("sin importes no arma la cadena y decide el id como antes", () => {
    expect(ultimoPorCadenaDeSaldos(dia.map(({ amount, ...x }) => x))).toBeUndefined();
  });
});
