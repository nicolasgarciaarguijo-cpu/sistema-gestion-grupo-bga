import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { BasesDeMueble, CantidadesDelProyecto, EtapasFabrica, ProcesosFabrica, PuestosYSectores } from "./ProcesosFabrica";
import { fichasVigentes, type CantidadesProyecto, type FichaFabrica } from "../domain/procesosFabrica";

let guardadas: FichaFabrica[] = [];
let id = 5000;
function Con({ children }: { children: (p: { fichas: FichaFabrica[]; onGuardar: (f: FichaFabrica) => void; nuevoId: () => number }) => React.ReactNode }) {
  const [g, setG] = useState<FichaFabrica[]>([]);
  guardadas = g;
  return <>{children({ fichas: fichasVigentes(g), onGuardar: (f) => setG((p) => (p.some((x) => x.id === f.id) ? p.map((x) => (x.id === f.id ? f : x)) : [...p, f])), nuevoId: () => ++id })}</>;
}
function montar(el: React.ReactElement) {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  const boton = (t: string) => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === t)!;
  const click = (t: string) => act(() => boton(t).click());
  const escribir = (i: Element, v: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(i, v);
    i.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return { div, click, boton, escribir, cerrar: () => act(() => root.unmount()) };
}
beforeEach(() => { guardadas = []; });

it("proceso: se edita un minuto, se agrega un paso, y se guarda solo esa ficha", () => {
  const m = montar(<Con>{(p) => <ProcesosFabrica {...p} />}</Con>);
  expect(m.div.textContent).toContain("4 sin minutos");
  m.click("Laqueado");
  m.escribir(m.div.querySelector('[data-paso] input[aria-label="Minutos"]')!, "12");
  m.click("+ Paso");
  expect(guardadas).toHaveLength(1);
  const f = guardadas[0] as any;
  expect(f.pasos[0].minutos).toBe(12);
  expect(f.pasos[4].orden).toBe("5");
  m.cerrar();
});

it("quitar un proceso con click derecho y recuperarlo", () => {
  const m = montar(<Con>{(p) => <ProcesosFabrica {...p} />}</Con>);
  act(() => { m.boton("Laqueado").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })); });
  m.click("Quitar (se puede recuperar)");
  expect(m.boton("Laqueado")).toBeUndefined();
  m.click("Ver lo quitado (1)");
  expect(m.boton("Laqueado")).toBeTruthy();
  m.cerrar();
});

it("desde la ficha: quitar un paso, vaciar tiempos, armar de cero, volver a la planilla y quitar el proceso", () => {
  const confirmar = jest.spyOn(window, "confirm").mockReturnValue(true);
  const m = montar(<Con>{(p) => <ProcesosFabrica {...p} />}</Con>);
  const pasos = () => (guardadas[0] as any).pasos;
  m.click("Pegado de cantos");
  expect(m.boton("Volver a lo de la planilla")).toBeUndefined();
  act(() => (m.div.querySelector('[aria-label="Quitar el paso"]') as HTMLElement).click());
  expect(pasos()).toHaveLength(7);
  m.click("Vaciar los tiempos");
  expect(pasos().every((s: any) => s.minutos === undefined)).toBe(true);
  m.click("Quitar todos los pasos");
  expect(pasos()).toEqual([]);
  m.click("Volver a lo de la planilla");
  expect(pasos()).toHaveLength(8);
  m.click("Quitar este proceso");
  expect(m.boton("Pegado de cantos")).toBeUndefined();
  confirmar.mockReturnValue(false);
  m.click("Laqueado");
  m.click("Quitar este proceso");
  expect(guardadas).toHaveLength(1); // sin confirmar no cambia nada
  confirmar.mockRestore();
  m.cerrar();
});

it("bases y etapas abren su ficha y se puede agregar", () => {
  const m = montar(<Con>{(p) => <><BasesDeMueble {...p} /><EtapasFabrica {...p} /></>}</Con>);
  m.click("Melamina");
  expect(m.div.querySelector('[data-ficha="Melamina"]')).toBeTruthy();
  m.click("Listo");
  m.click("+ Etapa de instalación");
  expect(guardadas[0]).toMatchObject({ tipo: "etapa", ambito: "Instalación", orden: 11 });
  m.cerrar();
});

it("puestos: se tildan en la ficha de la persona y se ven en el listado", () => {
  const m = montar(<Con>{(p) => <PuestosYSectores {...p} empleados={[{ id: 3, name: "Ana" }]} />}</Con>);
  m.click("Ana");
  act(() => (m.div.querySelector('[data-puestos-persona] input[type="checkbox"]') as HTMLInputElement).click());
  expect(guardadas).toEqual([expect.objectContaining({ tipo: "persona", empleadoId: 3, puestos: [451] })]);
  expect(m.div.querySelector("tbody")!.textContent).toContain("Operador CNC");
  m.cerrar();
});

it("cantidades: solo las que piden los procesos, y los módulos", () => {
  let ultimo: CantidadesProyecto = {};
  function C() { const [c, setC] = useState<CantidadesProyecto>({}); ultimo = c; return <CantidadesDelProyecto claves={["placas"]} conModulos cantidades={c} onCambiar={setC} nuevoId={() => ++id} />; }
  const m = montar(<C />);
  expect(m.div.textContent).toContain("Placas por CNC");
  expect(m.div.textContent).not.toContain("laqueados");
  m.escribir(m.div.querySelector("input")!, "0");
  expect(ultimo.placas).toBe(0);
  m.click("+ Módulo");
  m.escribir(m.div.querySelector('input[aria-label="puertas"]')!, "2");
  expect(ultimo.modulos![0]).toMatchObject({ cantidad: 1, puertas: 2 });
  m.cerrar();
});

it("base: se tilda qué procesos lleva y se recupera uno quitado", () => {
  const m = montar(<Con>{(p) => <><ProcesosFabrica {...p} /><BasesDeMueble {...p} /></>}</Con>);
  act(() => { m.boton("Laqueado").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true })); });
  m.click("Quitar (se puede recuperar)");
  m.click("Laqueado"); // ahora el único con ese nombre es la base
  const ficha = () => m.div.querySelector("[data-procesos-base]")!;
  expect(ficha().textContent).toContain("está quitado");
  m.click("Recuperar");
  expect(ficha().textContent).not.toContain("está quitado");
  act(() => (ficha().querySelector('[aria-label="Pegado de cantos"]') as HTMLElement).click());
  expect(guardadas.find((f) => f.id === 202)).toMatchObject({ procesos: [101, 102, 104, 106] });
  m.cerrar();
});
