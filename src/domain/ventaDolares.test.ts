// VENTA INTERNA DE DOLARES (29/12/2026): salen U$S y entran pesos, cada uno en su moneda, en el Calendario y en la billetera.
import { entradasMovimientosInternos } from "./movimientosInternosCalendario";
import { internalTransfersToMovements } from "./reservaSources";

const venta = { id: 5, company: "BGA", date: "2026-12-29", direction: "efectivo_a_efectivo", currency: "USD" as const, currencyDestino: "ARS" as const, cotizacion: 1400, amount: 1000, color: "negro" as const };

it("en el Calendario salen los dólares y entran los pesos convertidos, en su renglón", () => {
  const [sale, entra] = entradasMovimientosInternos({ pases: [venta], capital: [], empresas: ["BGA"] });
  expect([sale.currency, sale.amount, sale.statusLabel]).toEqual(["USD", 1000, "debito"]);
  expect([entra.currency, entra.amount, entra.statusLabel, entra.conceptKey]).toEqual(["ARS", 1_400_000, "credito", "iv_venta_dolares"]);
  expect(entra.title).toContain("Venta de U$S");
});
it("un pase común sigue igual", () => {
  const [sale, entra] = entradasMovimientosInternos({ pases: [{ ...venta, currency: "ARS", currencyDestino: undefined, cotizacion: undefined }], capital: [], empresas: ["BGA"] });
  expect([sale.amount, entra.amount, entra.currency, entra.conceptKey]).toEqual([1000, 1000, "ARS", "iv_pasaje_bga"]);
});
it("la billetera de efectivo baja en dólares y sube en pesos; al banco solo salen los dólares", () => {
  expect(internalTransfersToMovements([venta]).map((m) => [m.currency, m.kind, m.amount])).toEqual([["USD", "egreso", 1000], ["ARS", "ingreso", 1_400_000]]);
  expect(internalTransfersToMovements([{ ...venta, direction: "efectivo_a_banco" }]).map((m) => [m.currency, m.kind, m.amount])).toEqual([["USD", "egreso", 1000]]);
});
