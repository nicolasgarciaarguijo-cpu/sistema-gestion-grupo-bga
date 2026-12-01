import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { PagoHaberModal, type PagoHaberForm } from "./PagoHaberModal";
import { etiquetaTipoPagoHaber, fichaDeHaberes, sumarExtras, type CorrespondeHaber } from "../domain/fichaHaberes";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// Nicolas, 01/12/2026: "tengo que tener la posibilidad de hacer pagos intermedios y de poder agregar premios o acuerdos
// desde la ficha, o hacer pagos parciales o dividirlos en distintos medios de pago. Me gustaria que desde esa ficha se
// vayan cargando los anticipos que fue recibiendo el trabajador".
const cuentas = [
  { id: "banco|DR|patagonia|ARS", nombre: "Patagonia $ · De Raíz" },
  { id: "efectivo|DR|negro|ARS", nombre: "Efectivo negro · De Raíz" },
  { id: "persona|DR|lucas|negro", nombre: "Caja de Lucas (negro) · De Raíz" },
];
const inicial: PagoHaberForm = { periodo: "2026-11", fecha: "2026-12-01", monto: 0, administration: "blanco", metodo: "transferencia", cuentaId: cuentas[0].id, notas: "", tipo: "sueldo" };

const montar = (ini: PagoHaberForm = inicial) => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const guardados: PagoHaberForm[] = [];
  act(() =>
    createRoot(div).render(
      <PagoHaberModal inicial={ini} persona="Gerardo" empresaCorta="De Raíz" cuentas={cuentas} sugerido={() => 0} money={(n) => `$${n}`} onGuardar={(f) => guardados.push(f)} onCerrar={() => {}} origenPorCircuito={{ blanco: cuentas[0].id, negro: cuentas[1].id }} />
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
const guardar = (div: HTMLElement) => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Guardar pago") as HTMLButtonElement;

describe("pago de haberes: tipo y varios medios", () => {
  it("se elige qué es: sueldo, anticipo, horas extra...", () => {
    const { div, guardados } = montar({ ...inicial, monto: 300000 });
    escribir(div.querySelector("[data-tipo-haber]") as HTMLSelectElement, "anticipo");
    click(guardar(div));
    expect(guardados[0].tipo).toBe("anticipo");
    expect(etiquetaTipoPagoHaber("anticipo")).toBe("Anticipo");
    expect(etiquetaTipoPagoHaber(undefined)).toBe("Sueldo");
  });

  it("se divide en varios medios: una parte por banco y otra desde la caja de alguien", () => {
    const { div, guardados } = montar({ ...inicial, monto: 1000000 });
    click(div.querySelector("[data-agregar-parte]")!);
    expect(guardar(div).disabled).toBe(false);
    escribir(div.querySelector("[data-monto-parte]") as HTMLInputElement, "300000");
    escribir(div.querySelector("[data-cuenta-parte]") as HTMLSelectElement, cuentas[2].id);
    expect(div.querySelector("[data-total-pago]")!.textContent).toContain("$1300000");
    click(guardar(div));
    expect(guardados[0].monto).toBe(1000000);
    expect(guardados[0].partes).toEqual([expect.objectContaining({ monto: 300000, administration: "negro", metodo: "efectivo", cuentaId: cuentas[2].id })]);
  });

  it("una parte con importe y sin cuenta no deja guardar", () => {
    const { div } = montar({ ...inicial, monto: 1000000 });
    click(div.querySelector("[data-agregar-parte]")!);
    escribir(div.querySelector("[data-cuenta-parte]") as HTMLSelectElement, "");
    escribir(div.querySelector("[data-monto-parte]") as HTMLInputElement, "300000");
    expect(guardar(div).disabled).toBe(true);
  });

  it("al editar un pago ya cargado no se ofrece dividir (se carga otro pago)", () => {
    const { div } = montar({ ...inicial, id: 5, monto: 100 });
    expect(div.querySelector("[data-agregar-parte]")).toBeNull();
  });
});

describe("premios y acuerdos cargados desde la ficha", () => {
  const base: CorrespondeHaber[] = [{ periodo: "2026-11", blanco: 1000, negro: 200, viaticoBlanco: 0, viaticoNegro: 0, conRecibo: true, fechaPrevista: "2026-12-04" }];
  const fecha = (p: string) => `${p}-28`;

  it("suman a lo que corresponde del período, cada uno en su circuito", () => {
    const r = sumarExtras(base, [{ id: 1, periodo: "2026-11", concepto: "premio", monto: 300, administration: "negro" }, { id: 2, periodo: "2026-11", concepto: "acuerdo", monto: 50, administration: "blanco" }], fecha);
    expect(r[0]).toEqual(expect.objectContaining({ blanco: 1050, negro: 500, conRecibo: true }));
    expect(base[0].negro).toBe(200);
  });

  it("un premio de un mes sin liquidación abre ese período", () => {
    const r = sumarExtras(base, [{ id: 1, periodo: "2026-12", concepto: "premio", monto: 300, administration: "negro" }], fecha);
    expect(r.find((x) => x.periodo === "2026-12")).toEqual(expect.objectContaining({ negro: 300, blanco: 0, fechaPrevista: "2026-12-28" }));
  });

  it("el anticipo descuenta de lo que se le debe: el período queda en pago parcial", () => {
    const f = fichaDeHaberes(sumarExtras(base, [{ id: 1, periodo: "2026-11", concepto: "premio", monto: 300, administration: "negro" }], fecha), [{ id: 9, periodo: "2026-11", date: "2026-11-06", amount: 300, administration: "negro" }]);
    expect(f.periodos[0].corresponde).toBe(1500);
    expect(f.periodos[0].pagado).toBe(300);
    expect(f.periodos[0].saldo).toBe(1200);
    expect(f.periodos[0].estado).toBe("parcial");
  });
});
