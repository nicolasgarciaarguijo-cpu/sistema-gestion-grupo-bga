import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { CajaChicaListado } from "./CajaChicaListado";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Nicolas, 03/12/2026: la caja de Lucas cerro en negativo, se le pago la deuda desde su ficha y el listado
// seguia diciendo "deuda con Lucas".
const fondo = {
  id: 1,
  company: "De raiz s.r.l",
  responsible: "LUCAS RUIZ MANSILLA",
  assignedAmount: 348000,
  assignedBlack: 348000,
  assignedWhite: 0,
  deliveredDate: "2026-11-03",
  closed: true,
  closedDate: "2026-11-12",
};
const gastos = [{ id: 10, fundId: 1, date: "2026-11-05", amount: 500000, administration: "negro" as const }];

function montar(deudaSaldada?: () => boolean, hasta?: string, hoy = "2026-12-03") {
  const div = document.createElement("div");
  document.body.appendChild(div);
  act(() =>
    createRoot(div).render(
      <CajaChicaListado
        fondos={[fondo]}
        gastos={gastos}
        tipos={["General"]}
        viaticos={[]}
        companyShort={(c) => c}
        money={(n) => `$${n}`}
        onNuevaCaja={() => {}}
        onAbrirFicha={() => {}}
        onEditarCaja={() => {}}
        onEliminarCaja={() => {}}
        onAgregarTipo={() => {}}
        onRenombrarTipo={() => {}}
        onQuitarTipo={() => {}}
        deudaSaldada={deudaSaldada}
        saldadaVisibleHasta={() => hasta}
        hoy={hoy}
      />
    )
  );
  return div;
}

describe("caja chica cerrada en negativo", () => {
  it("sin pagar la deuda sigue a la vista como deuda con la persona", () => {
    const div = montar(() => false);
    expect(div.querySelector("[data-deuda-caja]")!.textContent).toContain("LUCAS");
  });

  it("con la deuda pagada desde la ficha deja de figurar como deuda", () => {
    const div = montar(() => true);
    expect(div.querySelector("[data-deuda-caja]")).toBeNull();
  });

  it("saldada, se ve con la leyenda hasta fin de mes y despues se esconde", () => {
    const div = montar(() => true, "2026-12-31", "2026-12-20");
    expect(div.querySelector("[data-deuda-saldada]")!.textContent).toContain("saldada");
    const despues = montar(() => true, "2026-12-31", "2027-01-02");
    expect(despues.querySelector("[data-deuda-saldada]")).toBeNull();
  });
});
