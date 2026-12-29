import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { ListaReintegros, ReintegroModal, type ReintegroForm } from "./ReintegroModal";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const montar = (nodo: React.ReactElement) => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  act(() => createRoot(div).render(nodo));
  return div;
};
const inicial: ReintegroForm = { company: "BGA", fecha: "2026-11-10", monto: 10, donde: "cuenta", motivo: "Promoción" };
const modal = (f: Partial<ReintegroForm>, onGuardar = jest.fn()) => ({
  onGuardar,
  div: montar(
    <ReintegroModal
      inicial={{ ...inicial, ...f }}
      companyOptions={[{ value: "BGA" }, { value: "De Raiz" }]}
      cuentas={[{ id: "c1", company: "BGA", nombre: "Santander", tipo: "banco" }, { id: "c2", company: "De Raiz", nombre: "Patagonia", tipo: "banco" }]}
      tarjetas={[{ id: 9, company: "BGA", name: "Visa", bank: "Patagonia" }]}
      onGuardar={onGuardar}
      onCerrar={() => {}}
    />
  ),
});

describe("ficha del reintegro", () => {
  it("no deja guardar sin cuenta y solo muestra las de la empresa", () => {
    const { div } = modal({});
    expect((div.querySelector("[data-guardar-reintegro]") as HTMLButtonElement).disabled).toBe(true);
    expect(div.querySelector("[data-cuenta-reintegro]")!.textContent).toContain("Santander");
    expect(div.querySelector("[data-cuenta-reintegro]")!.textContent).not.toContain("Patagonia");
  });

  it("completo, guarda; y al pasar a tarjeta vuelve a pedir la tarjeta", () => {
    const { div, onGuardar } = modal({ cuentaId: "c1" });
    act(() => (div.querySelector("[data-guardar-reintegro]") as HTMLButtonElement).click());
    expect(onGuardar).toHaveBeenCalledWith(expect.objectContaining({ cuentaId: "c1", monto: 10 }));
    act(() => (div.querySelector('[data-donde="tarjeta"]') as HTMLButtonElement).click());
    expect(div.textContent).toContain("Falta elegir la tarjeta");
  });

  it("desde un renglon, el lugar queda fijo", () => {
    const { div } = modal({ cuentaId: "c1", movId: 5, origen: "Devolucion" });
    expect((div.querySelector('[data-donde="tarjeta"]') as HTMLButtonElement).disabled).toBe(true);
    expect(div.textContent).toContain("Queda linkeado con: Devolucion");
  });

  it("la lista abre la ficha y no suma pesos con dolares", () => {
    const onAbrir = jest.fn();
    const fila = { fecha: "2026-11-10", motivo: "Promo", monto: 10, lugar: "Santander", estado: "", ok: false };
    const div = montar(<ListaReintegros filas={[{ ...fila, id: 1 }, { ...fila, id: 2, moneda: "USD" }]} money={(n, m) => `${m || "ARS"}${n}`} onAbrir={onAbrir} onCargar={() => {}} />);
    expect(div.textContent).toContain("ARS10 + USD10");
    act(() => (div.querySelector('[data-reintegro="1"]') as HTMLElement).click());
    expect(onAbrir).toHaveBeenCalledWith(1);
  });
});
