// Categorias internas: la planilla muestra las tareas propias y heredadas, el click derecho abre las
// tareas y tildar llega al handler; en la ficha del empleado tildar una categoria suma las incluidas; en
// Fabricacion la cobertura avisa las tareas sin nadie.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { CategoriasInternas, CategoriasDelEmpleado } from "./CategoriasInternas";
import { CoberturaDeTareas, PersonalFabrica } from "./PersonalFabrica";
import { TiposMueble } from "./TiposMueble";
import { Mantenimiento } from "./Mantenimiento";
import type { TipoMueble } from "../domain/tiposMueble";
import type { CategoriaEmpleado } from "../domain/categoriasEmpleado";
import type { TipoTarea } from "../domain/organizacionDiaria";

const tipos: TipoTarea[] = [
  { id: 100, nombre: "Barrer", unidad: "u", activa: true },
  { id: 400, nombre: "Cortar placas", unidad: "m2", horasEstimadas: 0.5, activa: true },
  { id: 900, nombre: "Armar módulo", unidad: "u", horasEstimadas: 2, activa: true },
];
const cats: CategoriaEmpleado[] = [
  { id: 1, nombre: "Aprendiz", nivel: 1, incluye: [], tareaIds: [100] },
  { id: 4, nombre: "Ayudante de fabricación", nivel: 3, incluye: [1], tareaIds: [400] },
  { id: 9, nombre: "Armador general", nivel: 4, incluye: [4], tareaIds: [] },
];

function montar(el: React.ReactElement) {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  return { div, root };
}

describe("CategoriasInternas", () => {
  it("lista propias y heredadas; click derecho → Tareas… y tildar guarda", () => {
    const onGuardar = jest.fn();
    const { div, root } = montar(
      <CategoriasInternas categorias={cats} tipos={tipos} grupos={[]} empleados={[{ id: 1, name: "Juan", categoriasInternas: [4] }]} onGuardar={onGuardar} onBorrar={jest.fn()} nuevoId={() => 77} />
    );
    const filas = Array.from(div.querySelectorAll("tbody tr"));
    const fila4 = filas.find((f) => f.textContent?.includes("Cortar placas"))!;
    expect(fila4.textContent).toContain("Barrer"); // heredada de Aprendiz
    act(() => {
      fila4.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 10, clientY: 10 }));
    });
    const btnTareas = Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Tareas…")!;
    act(() => btnTareas.click());
    const labelArmar = Array.from(document.querySelectorAll("label")).find((l) => l.textContent?.includes("Armar módulo"))!;
    act(() => (labelArmar.querySelector("input") as HTMLInputElement).click());
    expect(onGuardar).toHaveBeenCalledWith(expect.objectContaining({ id: 4, tareaIds: [400, 900] }));
    act(() => root.unmount());
    div.remove();
  });

  it("en la ficha: las dos categorías, click en una muestra sus tareas, tildar lo que domina y avisa el aumento", () => {
    const onCambiar = jest.fn();
    const onDominadas = jest.fn();
    const conGremio = cats.map((c) => (c.id === 4 ? { ...c, categoriaGremio: "Medio oficial" } : c));
    const valor = (c: string) => ({ Ayudante: 100, "Medio oficial": 120 } as Record<string, number>)[c] || 0;
    const { div, root } = montar(
      <CategoriasDelEmpleado
        empleado={{ id: 1, name: "Juan", category: "Ayudante", categoriasInternas: [9], tareasDominadas: [100, 400] }}
        categorias={conGremio}
        tipos={tipos}
        onCambiar={onCambiar}
        onCambiarDominadas={onDominadas}
        valorGremio={valor}
      />
    );
    expect(div.textContent).toContain("Gremio (cobra): Ayudante");
    expect(div.textContent).toContain("Listo para pasar a Medio oficial");
    // Domina 2 de 2 de Ayudante de fabricación; Armador general (incluye todo) también 2/2.
    const chipAyudante = Array.from(div.querySelectorAll("button")).find((b) => b.textContent?.includes("Ayudante de fabricación"))!;
    expect(chipAyudante.textContent).toContain("2/2 ✓");
    act(() => chipAyudante.click());
    const labelCortar = Array.from(div.querySelectorAll("label")).find((l) => l.textContent?.startsWith("Cortar placas"))!;
    act(() => (labelCortar.querySelector("input") as HTMLInputElement).click());
    expect(onDominadas).toHaveBeenCalledWith([100]);
    const labelTiene = Array.from(div.querySelectorAll("label")).find((l) => l.textContent?.includes("Tiene esta categoría"))!;
    act(() => (labelTiene.querySelector("input") as HTMLInputElement).click());
    expect(onCambiar).toHaveBeenCalledWith([9, 4]);
    act(() => root.unmount());
    div.remove();
  });

  it("Fabricacion: el listado abre la ficha y la cobertura arranca vacía", () => {
    const abrir = jest.fn();
    const guardar = jest.fn();
    const gente = [{ id: 1, name: "Juan", company: "De Raíz", categoriasInternas: [4], hoy: "esta" as const }, { id: 2, name: "Pedro", company: "De Raíz", hoy: "no_esta" as const }];
    const { div, root } = montar(
      <>
        <PersonalFabrica empleados={gente} categorias={cats} companyShort={(c) => c} onAbrirFicha={abrir} />
        <CoberturaDeTareas empleados={gente} categorias={cats} tipos={tipos.map((t) => (t.id === 900 ? { ...t, enCobertura: true } : t))} onGuardarTipo={guardar} />
      </>
    );
    act(() => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Pedro")!.click());
    expect(abrir).toHaveBeenCalledWith(2);
    expect(div.querySelectorAll("[data-cobertura]").length).toBe(1);
    expect(div.textContent).toContain("Nadie: puesto a cubrir");
    act(() => root.render(<CoberturaDeTareas empleados={gente} categorias={cats} tipos={tipos} onGuardarTipo={guardar} />));
    expect(div.textContent).toContain("Todavía no hay ninguna tarea elegida");
    act(() => root.unmount());
    div.remove();
  });
});

describe("TiposMueble", () => {
  it("lista la receta por pasos y el editor calcula los tiempos", () => {
    const tareas: TipoTarea[] = [
      { id: 1, nombre: "Cortar placas", unidad: "m2", horasEstimadas: 0.5 },
      { id: 2, nombre: "Cantear", unidad: "ml", horasEstimadas: 0.1 },
      { id: 3, nombre: "Mecanizar", unidad: "u", horasEstimadas: 1 },
    ];
    const tipo: TipoMueble = {
      id: 10,
      nombre: "Bajo mesada",
      largo: 2,
      alto: 0.8,
      profundidad: 0.6,
      receta: [
        { id: 101, tareaId: 1, paso: 1, factor: 2.5, base: "m2" },
        { id: 102, tareaId: 2, paso: 2, factor: 3, base: "ml" },
        { id: 103, tareaId: 3, paso: 2, factor: 2, base: "u" },
      ],
    };
    const { div, root } = montar(<TiposMueble tipos={[tipo]} tareas={tareas} grupos={[]} onGuardar={jest.fn()} onBorrar={jest.fn()} nuevoId={() => 5} />);
    const fila = Array.from(div.querySelectorAll("tbody tr")).find((f) => f.textContent?.includes("2.1 Cantear"))!;
    expect(fila.textContent).toContain("2.2 Mecanizar");
    act(() => {
      fila.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 10, clientY: 10 }));
    });
    act(() => Array.from(document.querySelectorAll("button")).find((b) => b.textContent === "Abrir ficha (tareas y tiempos)…")!.click());
    // 2 h cortar + (0,6 cantear ∥ 2 mecanizar): 4,6 h-hombre y 4 h de reloj
    expect(document.body.textContent).toContain("4,6 h-hombre");
    expect(document.body.textContent).toContain("4 h de reloj");
    act(() => root.unmount());
    div.remove();
  });
});

describe("Mantenimiento", () => {
  it("con varias iguales, la ficha abre un recuadro por máquina y cada una guarda su estado", () => {
    const onGuardarFicha = jest.fn();
    const onCambiarCantidad = jest.fn();
    window.confirm = jest.fn(() => true);
    const { div, root } = montar(
      <Mantenimiento
        maquinas={[{ id: 1, description: "Taladro", group: "Maquinas manuales", quantity: 3, company: "x" }]}
        fichas={[{ stockItemId: 1, planes: [], historial: [], unidades: [{ id: 1 }, { id: 2, estado: "fuera_de_servicio" }, { id: 3 }] }]}
        tipos={[]} grupos={[]} categorias={[]} empleados={[]} asignaciones={[]} hoy="2026-12-31" companyShort={(c) => c}
        onGuardarFicha={onGuardarFicha} onCambiarCantidad={onCambiarCantidad}
        onGuardarAsignacion={jest.fn()} onCrearEnStock={() => 2} onPrepararCatalogo={jest.fn()} onIrAStock={jest.fn()} nuevoId={() => 9}
      />
    );
    expect(div.textContent).toContain("2 de 3 operativas");
    expect(div.querySelectorAll("[data-unidad-fila]")).toHaveLength(3);
    act(() => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Taladro")!.click());
    expect(div.querySelectorAll("[data-unidad]")).toHaveLength(3);
    const sel = div.querySelector('[data-unidad="3"] [data-estado-unidad]') as HTMLSelectElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(sel, "a_reparar");
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onGuardarFicha.mock.calls[0][0].unidades.map((u: any) => u.estado)).toEqual([undefined, "fuera_de_servicio", "a_reparar"]);
    act(() => (div.querySelector('[data-unidad="2"] button') as HTMLButtonElement).click());
    expect(onGuardarFicha.mock.calls[1][0].unidades.map((u: any) => u.id)).toEqual([1, 3]);
    expect(onCambiarCantidad).toHaveBeenCalledWith(1, 2);
    act(() => root.unmount());
    div.remove();
  });

  it("la ficha guarda suplente, asistencia y tipo de máquina", () => {
    const onGuardarFicha = jest.fn();
    const onCambiarGrupoStock = jest.fn();
    const { div, root } = montar(
      <Mantenimiento
        maquinas={[{ id: 1, description: "Tupí", group: "Maquinas pesadas", quantity: 1, company: "General" }]}
        fichas={[{ stockItemId: 1, operadores: [7], planes: [], historial: [] }]}
        tipos={[]} grupos={[]}
        categorias={[{ id: 101, nombre: "Aprendiz de fabricación", nivel: 1, incluye: [], tareaIds: [], area: "Fabricación" }, { id: 111, nombre: "Aprendiz de instalación", nivel: 1, incluye: [], tareaIds: [], area: "Instalación" }]}
        empleados={[{ id: 7, name: "Juan", company: "x" }, { id: 8, name: "Pedro", company: "x" }]}
        asignaciones={[]} hoy="2026-12-31" companyShort={(c) => c}
        onGuardarFicha={onGuardarFicha} onCambiarGrupoStock={onCambiarGrupoStock}
        onGuardarAsignacion={jest.fn()} onCrearEnStock={() => 2} onPrepararCatalogo={jest.fn()} onIrAStock={jest.fn()} nuevoId={() => 9}
      />
    );
    act(() => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Tupí")!.click());
    expect(div.querySelectorAll("[data-categorias]")).toHaveLength(2);
    const elegir = (sel: string, v: string) =>
      act(() => {
        const el = div.querySelector(sel) as HTMLSelectElement;
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(el, v);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      });
    elegir("[data-suplente]", "7");
    expect(onGuardarFicha).toHaveBeenLastCalledWith(expect.objectContaining({ suplenteId: 7, operadores: [] }));
    act(() => (div.querySelectorAll("[data-asistentes] input")[1] as HTMLInputElement).click());
    expect(onGuardarFicha).toHaveBeenLastCalledWith(expect.objectContaining({ operadores: [7], asistentes: [8] }));
    elegir("[data-grupo]", "Maquinas livianas");
    expect(onCambiarGrupoStock).toHaveBeenCalledWith(1, "Maquinas livianas");
    act(() => root.unmount());
    div.remove();
  });

  it("lista las máquinas con su estado, los preventivos vencidos y las tareas trabadas", () => {
    const { div, root } = montar(
      <Mantenimiento
        maquinas={[{ id: 1, description: "Seccionadora", group: "Maquinas pesadas", quantity: 1, company: "General" }]}
        fichas={[{ stockItemId: 1, estado: "fuera_de_servicio", planes: [{ id: 5, descripcion: "Correas", cadaDias: 30, ultimaFecha: "2026-09-01" }], historial: [] }]}
        tipos={[{ id: 100, nombre: "Cortar placas", herramientas: [1] }]}
        grupos={[]}
        categorias={[]}
        empleados={[]}
        asignaciones={[]}
        hoy="2026-10-26"
        companyShort={(c) => c}
        onGuardarFicha={jest.fn()}
        onGuardarAsignacion={jest.fn()}
        onCrearEnStock={() => 2}
        onPrepararCatalogo={jest.fn()}
        onIrAStock={jest.fn()}
        nuevoId={() => 9}
      />
    );
    expect(div.textContent).toContain("Fuera de servicio");
    expect(div.textContent).toContain("vencido hace 25 d");
    expect(div.textContent).toContain("1 tarea sin poder hacerse");
    act(() => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Seccionadora")!.click());
    expect(div.textContent).toContain("Hoy no se puede hacer: Cortar placas");
    expect(div.textContent).toContain("Amortización por mes");
    act(() => root.unmount());
    div.remove();
  });
});
