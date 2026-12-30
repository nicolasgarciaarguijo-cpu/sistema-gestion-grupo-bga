import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { PlataDisponible } from "./PlataDisponible";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const empresa = (extra: any) => ({
  company: "BGA", short: "BGA", primary: "#2563eb", soft: "#bfdbfe", banks: [{ bank: "Santander", currency: "ARS", balance: 5_000_000 }], totalArs: 5_000_000, blancoArs: 0, negroArs: 0,
  bancoArs: 5_000_000, efectivoBlancoArs: 0, efectivoNegroArs: 0, totalUsd: 0, negroUsd: 0, desendeudamientoMes: 0, aCobrarBlanco: 0, aCobrarNegro: 0, ivaDebito: 0, ivaCredito: 0,
  ivaPosicion: 0, deudaConLaGente: 0, deudaConLaGenteCount: 0, deudaProveedores: 0, ...extra,
});
const montar = (companies: any[], ver = jest.fn()) => {
  const div = document.createElement("div");
  act(() => createRoot(div).render(<PlataDisponible companies={companies} onVerMovimientos={ver} />));
  return { div, ver, usd: (c: string, q: string) => div.querySelector(`[data-dolares='${c}'] [data-usd='${q}']`) as HTMLElement };
};

it("muestra los dólares por empresa: total, banco, efectivo blanco y negro", () => {
  const { usd, ver } = montar([
    empresa({ totalUsd: 9_500, efectivoBlancoUsd: 1_500, efectivoNegroUsd: 3_000, banks: [{ bank: "Santander", currency: "ARS", balance: 1 }, { bank: "Santander", currency: "USD", balance: 5_000 }] }),
    empresa({ company: "DR", short: "De Raíz" }),
  ]);
  expect(["total", "banco", "blanco", "negro"].map((q) => usd("BGA", q).textContent!.replace(/[^\d.,]/g, ""))).toEqual(["9.500,00", "5.000,00", "1.500,00", "3.000,00"]);
  expect(usd("DR", "total").textContent).toContain("0,00"); // en cero también se ve
  act(() => usd("BGA", "negro").click());
  expect(ver).toHaveBeenLastCalledWith("BGA", { tipo: "efectivo", color: "negro" }, "USD");
  act(() => usd("BGA", "banco").click());
  expect(ver).toHaveBeenLastCalledWith("BGA", { tipo: "banco", bank: "Santander" }, "USD");
});
