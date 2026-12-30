import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { FichaDevolucion } from "./FichaDevolucion";
import type { Devolucion } from "../domain/devoluciones";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const money = (n: number, m?: string) => `${m || "ARS"} ${n}`;
const cuentas = [
  { id: "c1", company: "BGA", nombre: "Santander", tipo: "banco", moneda: "ARS" },
  { id: "c2", company: "De Raiz", nombre: "Patagonia", tipo: "banco", moneda: "ARS" },
  { id: "c3", company: "BGA", nombre: "Dólares", tipo: "efectivo", moneda: "USD" },
];
const montar = (previa?: Devolucion, onGuardar = jest.fn(() => true)) => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const onCerrar = jest.fn();
  act(() =>
    createRoot(div).render(
      <FichaDevolucion
        titulo="3500 · Cliente" company="BGA" previa={previa} cuentas={cuentas} hoy="2026-12-30" money={money as any}
        situacion={{ ARS: { valor: 1000, cobrado: 900, plataCobrada: 900 }, USD: { valor: 100, cobrado: 100, plataCobrada: 100 } }}
        onGuardar={onGuardar} onBorrar={jest.fn()} onCerrar={onCerrar}
      />
    )
  );
  return { div, onGuardar, onCerrar };
};
const campo = (div: Element, texto: string) =>
  Array.from(div.querySelectorAll("label")).find((l) => (l.textContent || "").trim().startsWith(texto))!.querySelector("input,select")! as HTMLInputElement;
const escribir = (el: any, v: string) =>
  act(() => {
    const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, v);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
    el.dispatchEvent(new Event("focusout", { bubbles: true }));
  });
const guardar = (div: Element) => div.querySelector("[data-guardar]") as HTMLButtonElement;

describe("ficha de la devolución al cliente", () => {
  it("compra menos: ofrece lo que pagó de más, pide la cuenta y guarda", () => {
    const { div, onGuardar, onCerrar } = montar();
    escribir(campo(div, "Cuánto menos compra"), "300");
    expect(div.querySelector("[data-como-queda]")!.textContent).toContain("a favor del cliente ARS 200");
    act(() => (div.querySelector("[data-lo-que-corresponde]") as HTMLButtonElement).click());
    expect(div.querySelector("[data-como-queda]")!.textContent).toContain("queda saldado");
    expect(guardar(div).disabled).toBe(true);
    expect(div.querySelector("[data-falta]")!.textContent).toContain("la cuenta de la que sale");
    const cuenta = campo(div, "Cuenta de la que sale");
    expect(cuenta.textContent).toContain("Santander");
    expect(cuenta.textContent).not.toContain("Patagonia");
    escribir(cuenta, "c1");
    act(() => guardar(div).click());
    expect(onGuardar).toHaveBeenCalledWith(expect.objectContaining({ valorMenos: 300, monto: 200, cuentaId: "c1", currency: "ARS" }));
    expect(onCerrar).toHaveBeenCalled();
  });

  it("no deja devolver más de lo que pagó y avisa si queda debiendo", () => {
    const { div } = montar();
    escribir(campo(div, "Cuenta de la que sale"), "c1");
    escribir(campo(div, "Cuánto se le devuelve"), "950");
    expect(div.querySelector("[data-falta]")!.textContent).toContain("no supere lo que el cliente pagó");
    expect(div.querySelector("[data-como-queda]")!.textContent).toContain("Queda por cobrar ARS 1050");
  });

  it("al pasar a dólares cambia la cuenta y no arrastra los montos en pesos", () => {
    const { div } = montar();
    escribir(campo(div, "Cuánto se le devuelve"), "200");
    escribir(div.querySelector("[data-moneda]"), "USD");
    expect(campo(div, "Cuenta de la que sale").textContent).toContain("Dólares");
    expect(campo(div, "Cuenta de la que sale").textContent).not.toContain("Santander");
    expect(div.querySelector("[data-como-queda]")!.textContent).toContain("USD 100");
  });

  it("en blanco avisa por la nota de crédito; en negro no", () => {
    const { div } = montar();
    expect(div.querySelector("[data-aviso-nota-credito]")).not.toBeNull();
    escribir(div.querySelector("[data-administracion]"), "negro");
    expect(div.querySelector("[data-aviso-nota-credito]")).toBeNull();
  });
});
