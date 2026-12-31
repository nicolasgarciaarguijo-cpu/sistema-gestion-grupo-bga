import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MovimientosInternosTab } from "./MovimientosInternos";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Nicolas, 31/12/2026: "necesito que Joaquin pueda ver la solapa de movimientos internos pero no pueda editarla, solo verla".
const cambios = jest.fn();
const EMPRESA = "BGA";
const E = "efectivo|BGA|blanco|ARS";
const B = "banco|BGA|santander|ARS";
const props = (soloVer: boolean): any => ({
  soloVer,
  companyScope: "__ALL__",
  setCompanyScope: () => {},
  COMPANY_OPTIONS: [{ value: "BGA", short: "BGA", label: "BGA" }],
  getCompanyMeta: () => ({ short: "BGA" }),
  updateArrayItem: cambios,
  internalTransfers: [{ id: 1, company: EMPRESA, date: "2026-11-10", direction: "efectivo_a_banco", currency: "ARS", color: "blanco", amount: 500000, bank: "", description: "Depósito", notes: "", cuentaId: E, cuentaDestinoId: B }],
  setInternalTransfers: cambios,
  onGuardarPase: cambios,
  cuentas: [
    { id: E, company: EMPRESA, tipo: "efectivo", nombre: "Efectivo blanco", moneda: "ARS", color: "blanco", saldoApertura: 0, fechaApertura: "2026-01-01", activa: true },
    { id: B, company: EMPRESA, tipo: "banco", nombre: "Santander", moneda: "ARS", color: "blanco", saldoApertura: 0, fechaApertura: "2026-01-01", activa: true },
  ],
  removeInternalTransfer: cambios,
  cashHoldings: [{ id: 2, company: EMPRESA, date: "2026-11-11", description: "Caja de seguridad", currency: "ARS", color: "negro", kind: "ingreso", amount: 300000, notes: "" }],
  setCashHoldings: cambios,
  addCashHolding: cambios,
  removeCashHolding: cambios,
  capitalEntries: [{ id: 3, company: EMPRESA, date: "2026-11-12", origin: "Nicolás", kind: "aporte", direction: "recibido", color: "blanco", amount: 1000000, notes: "", cuentaId: B }],
  setCapitalEntries: cambios,
  addCapitalEntry: cambios,
  removeCapitalEntry: cambios,
  calendarLoans: [],
  personLedger: {
    accounts: [{ person: "Persona", debe: 50000, haber: 0, saldo: 50000, movements: [{ key: "m1", entryId: 4, kind: "debe", date: "2026-11-13", description: "Puso plata", amount: 50000, company: EMPRESA, source: "manual" }] }],
    total: 50000,
    aFavorTotal: 0,
  },
  personLedgerEntries: [{ id: 4, company: EMPRESA, person: "Persona", date: "2026-11-13", kind: "debe", amount: 50000, color: "blanco", description: "Puso plata", notes: "" }],
  setPersonLedgerEntries: cambios,
  addPersonLedgerEntry: cambios,
  removePersonLedgerEntry: cambios,
  intercompanyAccount: { transfers: [], summary: { totalTransferred: 0, pairs: [] }, posicion: [] },
  facturasEntreEmpresas: [{ id: 5, company: EMPRESA, date: "2026-11-14", total: 100 }],
  addFacturaEntreEmpresas: cambios,
  removeFacturaEntreEmpresas: cambios,
  updateFacturaEntreEmpresas: cambios,
  onAbrirDeuda: () => {},
  onMigrarADesendeudamiento: cambios,
  ventaUsdPedida: { company: EMPRESA, cuentaId: "" },
});
const render = (soloVer: boolean) => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(<MovimientosInternosTab {...props(soloVer)} />));
  return { div, cerrar: () => { act(() => root.unmount()); div.remove(); } };
};
const ACCIONES = ["Vender U$S", "Agregar pase", "Agregar movimiento", "Puso plata (DEBE)", "Le devolví (HABER)", "Agregar factura", "Migrar a Desendeudamiento", "🗑", "Guardar pase"];
const botones = (div: HTMLElement) => Array.from(div.querySelectorAll("button")).map((b) => (b.textContent || "").trim());

describe("Movimientos internos con permiso de solo ver", () => {
  beforeEach(() => {
    cambios.mockClear();
    window.confirm = () => true;
  });

  it("con el permiso completo estan todas las acciones (si no, la prueba de abajo no diria nada)", () => {
    const { div, cerrar } = render(false);
    ACCIONES.forEach((a) => expect(botones(div)).toContain(a));
    cerrar();
  });

  it("no hay botones para cargar ni borrar, y se ven los datos", () => {
    const { div, cerrar } = render(true);
    ACCIONES.forEach((a) => expect(botones(div)).not.toContain(a));
    expect(div.textContent).toContain("Solo para ver");
    expect(div.textContent).toContain("Depósito");
    cerrar();
  });

  it("el click derecho no borra y las fichas abren con todo trabado", () => {
    const { div, cerrar } = render(true);
    const filas = Array.from(div.querySelectorAll("tbody tr")).filter((f) => (f.getAttribute("title") || "").startsWith("Click: abrir la ficha")) as HTMLElement[];
    expect(filas.length).toBe(5);
    filas.forEach((fila) => {
      expect(fila.title).not.toContain("quitar");
      act(() => { fila.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); });
      act(() => { fila.click(); });
      const campos = Array.from(div.querySelectorAll("[role=dialog] input, [role=dialog] select, [role=dialog] textarea, fieldset input, fieldset select")) as any[];
      expect(campos.length).toBeGreaterThan(0);
      campos.forEach((c) => expect(c.disabled || c.readOnly || c.matches(":disabled")).toBe(true));
    });
    expect(cambios).not.toHaveBeenCalled();
    cerrar();
  });
});
