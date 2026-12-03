import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { PagoEnConjuntoModal, type PagoEnConjuntoGuardar } from "./PagoEnConjuntoModal";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Nicolas, 30/11/2026: "que se paguen varias facturas con pagos dividiendo el total en X cantidades [...] que sume los
// totales para ir descontando del pago en conjunto".
const facturas = [
  { id: 1, company: "De Raiz", fecha: "2026-11-10", numero: "A 52220", total: 500, saldo: 500 },
  { id: 2, company: "De Raiz", fecha: "2026-11-12", numero: "A 52223", total: 300, saldo: 300 },
  { id: 3, company: "De Raiz", fecha: "2026-11-20", numero: "A 52347", total: 200, saldo: 200 },
];
const cuentas = [{ id: "banco|De Raiz|patagonia|ARS", company: "De Raiz", nombre: "Patagonia $ · De Raíz" }];

const montar = () => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const guardados: PagoEnConjuntoGuardar[] = [];
  act(() =>
    createRoot(div).render(
      <PagoEnConjuntoModal proveedor="Dac" facturas={facturas} cuentas={cuentas} hoy="2026-12-01" money={(n) => `$${n}`} empresaCorta={(c) => c} onGuardar={(d) => guardados.push(d)} onCerrar={() => {}} />
    )
  );
  return { div, guardados };
};
const escribir = (el: HTMLInputElement | HTMLSelectElement, valor: string) =>
  act(() => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
const click = (el: Element) => act(() => (el as HTMLElement).click());

describe("ventana de pago en conjunto", () => {
  it("suma las facturas elegidas y no deja guardar sin importe ni cuenta", () => {
    const { div } = montar();
    expect(div.querySelector("[data-totales]")!.textContent).toContain("Total de las facturas elegidas: $1000");
    expect((div.querySelector("[data-guardar]") as HTMLButtonElement).disabled).toBe(true);
    escribir(div.querySelector("[data-monto]") as HTMLInputElement, "650");
    expect(div.querySelector("[data-motivo]")!.textContent).toContain("de qué cuenta");
    expect((div.querySelector("[data-guardar]") as HTMLButtonElement).disabled).toBe(true);
  });

  it("muestra cómo queda cada factura: las primeras canceladas y la que sigue con su saldo", () => {
    const { div } = montar();
    escribir(div.querySelector("[data-monto]") as HTMLInputElement, "650");
    const fila = (id: number) => div.querySelector(`tr[data-factura="${id}"]`)!.textContent || "";
    expect(fila(1)).toContain("✓ cancelada");
    expect(fila(2)).toContain("$150");
    expect(fila(3)).toContain("$200");
    expect(div.querySelector("[data-totales]")!.textContent).toContain("queda por pagar $350");
  });

  it("con varios pagos que completan el total, guarda las facturas elegidas y los pagos", () => {
    const { div, guardados } = montar();
    escribir(div.querySelector("[data-monto]") as HTMLInputElement, "650");
    escribir(div.querySelector("[data-cuenta]") as HTMLSelectElement, cuentas[0].id);
    click(div.querySelector("[data-agregar-pago]")!);
    click(div.querySelector("[data-completar]")!);
    expect(div.querySelector("[data-totales]")!.textContent).toContain("se cancela todo");
    click(div.querySelector("[data-guardar]")!);
    expect(guardados).toHaveLength(1);
    expect(guardados[0].facturaIds).toEqual([1, 2, 3]);
    expect(guardados[0].pagos.map((p) => [p.monto, p.cuentaId])).toEqual([[650, cuentas[0].id], [350, cuentas[0].id]]);
  });

  it("si los pagos pasan del total, avisa y no deja guardar", () => {
    const { div } = montar();
    escribir(div.querySelector("[data-monto]") as HTMLInputElement, "1200");
    escribir(div.querySelector("[data-cuenta]") as HTMLSelectElement, cuentas[0].id);
    expect(div.querySelector("[data-totales]")!.textContent).toContain("sobran $200");
    expect((div.querySelector("[data-guardar]") as HTMLButtonElement).disabled).toBe(true);
  });

  it("destildar una factura la saca del total", () => {
    const { div } = montar();
    click(div.querySelector('tr[data-factura="3"] input')!);
    expect(div.querySelector("[data-totales]")!.textContent).toContain("Total de las facturas elegidas: $800");
  });

  // Nicolas, 03/12/2026: el conjunto de facturas se pago con la tarjeta de credito, en cuotas.
  it("desde el resumen de la tarjeta llega armada: tarjeta, cuotas y total, y se guarda sin pedir cuenta", () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const guardados: PagoEnConjuntoGuardar[] = [];
    const tarjetas = [{ id: 7, name: "Visa", company: "De Raiz", bank: "Patagonia", cuentaId: cuentas[0].id, cuentaNombre: "Patagonia $" }];
    act(() =>
      createRoot(div).render(
        <PagoEnConjuntoModal
          proveedor="Dac"
          facturas={facturas}
          cuentas={cuentas}
          tarjetas={tarjetas}
          inicial={{ fecha: "2026-10-20", monto: 1000, metodo: "tarjeta_credito", tarjetaId: 7, cuentaId: cuentas[0].id, cuotas: 3 }}
          aviso="Desde el resumen: DAC · cuota 02/03"
          hoy="2026-12-01"
          money={(n) => `$${n}`}
          empresaCorta={(c) => c}
          onGuardar={(d) => guardados.push(d)}
          onCerrar={() => {}}
        />
      )
    );
    expect(div.querySelector("[data-aviso]")!.textContent).toContain("cuota 02/03");
    expect(div.querySelector("[data-cuenta]")).toBeNull();
    expect(div.querySelector("[data-totales]")!.textContent).toContain("se cancela todo");
    click(div.querySelector("[data-guardar]")!);
    expect(guardados[0].pagos[0]).toMatchObject({ metodo: "tarjeta_credito", tarjetaId: 7, cuotas: 3, monto: 1000 });
  });

  it("con tarjeta de crédito y sin elegir la tarjeta, no deja guardar", () => {
    const { div } = montar();
    escribir(div.querySelector("[data-monto]") as HTMLInputElement, "1000");
    escribir(div.querySelector('[data-pago="p1"] select') as HTMLSelectElement, "tarjeta_credito");
    expect(div.querySelector("[data-motivo]")!.textContent).toContain("tarjeta");
    expect((div.querySelector("[data-guardar]") as HTMLButtonElement).disabled).toBe(true);
  });
});
