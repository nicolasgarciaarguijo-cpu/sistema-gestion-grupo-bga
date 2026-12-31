import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { GruposFabrica } from "./GruposFabrica";
import { compararTareas, textoDelGrupo, grupoDe, grupoNuevo, ordenarPorGrupo } from "../domain/gruposFabrica";
import { puestosDelEmpleado } from "../domain/fichaMueble";
import { fichasVigentes, type FichaFabrica } from "../domain/procesosFabrica";

const gente = [
  { id: 1, name: "Ana", tareas: ["Corte", "Armado"], categoria: "Oficial" },
  { id: 2, name: "Beto", tareas: ["Corte"], categoria: "Ayudante" },
  { id: 3, name: "Caro", tareas: [] },
];
const elegir = (el: HTMLSelectElement, v: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, v);
  el.dispatchEvent(new Event("change", { bubbles: true }));
});

it("arma un grupo, no deja repetir gente y al quitarlo la libera", () => {
  let fichas: FichaFabrica[] = [];
  let id = 1000;
  function Con() {
    const [fs, setFs] = useState<FichaFabrica[]>([]);
    fichas = fs;
    return <GruposFabrica fichas={fichasVigentes(fs)} empleados={gente} nuevoId={() => ++id} onGuardar={(f) => setFs((p) => (p.some((x) => x.id === f.id) ? p.map((x) => (x.id === f.id ? f : x)) : [...p, f]))} />;
  }
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(<Con />));
  const boton = (t: string) => Array.from(div.querySelectorAll("button")).find((b) => b.textContent?.includes(t))!;
  const rol = (r: string) => div.querySelector(`[data-rol="${r}"]`) as HTMLSelectElement;
  act(() => boton("+ Grupo").click());
  elegir(rol("encargado"), "1");
  expect(Array.from(rol("subordinado").options).map((o) => o.value)).toEqual(["", "2", "3"]);
  elegir(rol("subordinado"), "2");
  expect(div.querySelector("[data-nivelar]")!.textContent).toContain("Beto todavía no hace (1)Armado");
  const comodines = () => Array.from(div.querySelectorAll("[data-comodin]")).map((x) => x.getAttribute("data-comodin"));
  expect(comodines()).toEqual(["3"]);
  expect(fichas).toHaveLength(1);
  act(() => (div.querySelector("[data-invertir]") as HTMLButtonElement).click());
  expect(fichas[0]).toMatchObject({ encargadoId: 2, subordinadoId: 1 });
  window.confirm = jest.fn(() => true);
  act(() => boton("Quitar el grupo").click());
  // Los que menos saben van primero.
  expect(comodines()).toEqual(["3", "2", "1"]);
  // Quien no es de fabrica deja de ser comodin y no se ofrece; se puede volver atras.
  act(() => (div.querySelector('[data-comodin="1"]') as HTMLButtonElement).click());
  act(() => (div.querySelector("[data-fuera-de-fabrica]") as HTMLInputElement).click());
  expect(comodines()).toEqual(["3", "2"]);
  expect(div.querySelector("[data-fuera]")!.textContent).toContain("Ana");
  act(() => (div.querySelector("[data-fuera-de-fabrica]") as HTMLInputElement).click());
  expect(comodines()).toHaveLength(3);
  act(() => root.unmount());
});

it("orden, etiqueta y puesto según el grupo", () => {
  const fs = fichasVigentes([{ id: 9, tipo: "grupo", orden: 1, nombre: "Grupo 1", encargadoId: 3, subordinadoId: 1 }]);
  expect(ordenarPorGrupo(gente, fs).map((x) => x.id)).toEqual([3, 1, 2]);
  expect(textoDelGrupo(fs, 3)).toBe("Grupo 1 · encargado de grupo");
  expect(textoDelGrupo(fs, 2)).toBe("Comodín");
  expect(grupoDe(fs, 2)).toBeUndefined();
  expect(grupoNuevo(fs, 5).nombre).toBe("Grupo 2");
  // En los procesos, el encargado de grupo y su subordinado ya ocupan su puesto sin cargarlo aparte.
  expect(puestosDelEmpleado(fs, 3)).toEqual(["encargado de grupo"]);
  expect(puestosDelEmpleado(fs, 1)).toEqual(["ayudante de encargado"]);
  expect(compararTareas(["a", "b"], ["b", "c"])).toEqual({ losDos: ["b"], aprender: ["a"], soloSubordinado: ["c"] });
});
