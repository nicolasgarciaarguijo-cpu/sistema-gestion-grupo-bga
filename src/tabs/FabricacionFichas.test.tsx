// Fabricacion por fichas (26/12/2026): Gantt, ficha del trabajo, semana por empleado, cierre del dia y datos propios.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { TableroGantt } from "./TableroGantt";
import { EntregadosPorCobrar } from "./EntregadosPorCobrar";
import { FichaTrabajoFabrica } from "./FichaTrabajoFabrica";
import { SemanaPorEmpleado } from "./SemanaPorEmpleado";
import { CierreDelDia, PrevistoContraReal } from "./CierreDelDia";
import { CamposFichaContext, CamposPropios } from "../ui/CamposPropios";
import type { FilaGantt } from "../domain/ganttGeneral";
import { turnosPorDefecto, type AsignacionDiaria } from "../domain/organizacionDiaria";
import type { CampoFicha } from "../domain/camposFicha";

function montar(el: React.ReactElement) {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  const boton = (t: string) => Array.from(div.querySelectorAll("button")).find((b) => b.textContent?.includes(t))!;
  return { div, root, boton };
}
const etapa = (nombre: string, d: string, hechas: number) => ({ nombre, barra: { desde: d, hasta: d }, gente: ["Ana"], hechas, total: 1 });
const fila: FilaGantt = {
  jobId: 7, nombre: "P-7 · Cliente", company: "x", origen: "muebles", barra: { desde: "2027-02-15", hasta: "2027-02-17" }, entrega: "2027-02-16", vencida: false, noLlega: true, hechas: 1, total: 2,
  renglones: [{ clave: "m1", nombre: "Placard", barra: { desde: "2027-02-15", hasta: "2027-02-17" }, etapas: [etapa("Corte", "2027-02-15", 1), etapa("Armado", "2027-02-17", 0)], estadio: "Armado", terminadas: 1 }],
};
const dia: AsignacionDiaria = {
  id: 1, company: "x", fecha: "2027-02-16", empleadoId: 3, empleado: "Ana", lugar: "fabrica", turnos: turnosPorDefecto("2027-02-16"),
  tareas: [{ id: 11, descripcion: "Corte", desde: "08:00", hasta: "10:00", hecha: true }, { id: 12, descripcion: "Armado", desde: "10:00", hasta: "12:00" }, { id: 13, descripcion: "Barrer", desde: "16:50", hasta: "17:00", rutina: { rutinaId: 1 } }],
};

it("Gantt: la fila muestra el estadio de cada mueble y el nombre abre la ficha", () => {
  const abrir = jest.fn();
  const { div, root, boton } = montar(<TableroGantt filas={[fila]} hoy="2027-02-16" companyShort={(c) => c} onFicha={abrir} onAbrirTrabajo={jest.fn()} />);
  expect(div.querySelector("[data-mueble]")).toBeNull();
  act(() => (boton("P-7").parentElement as HTMLElement).click());
  expect(div.querySelector('[data-mueble="Placard"]')!.textContent).toContain("va por Armado");
  act(() => boton("P-7").click());
  expect(abrir).toHaveBeenCalledWith(7);
  act(() => root.unmount());
});

it("ficha del trabajo: estadio, notas y asignar la propuesta", () => {
  const guardar = jest.fn();
  const asignar = jest.fn();
  const { div, root, boton } = montar(
    <FichaTrabajoFabrica fila={fila} inicio="2027-02-15" propuestas={[{ jobId: 7, personaId: 3, fecha: "2027-02-17", desde: "07:40", hasta: "09:00", descripcion: "Armado", tareaId: 1 }]} nombrePersona={() => "Ana"} onGuardar={guardar} onAsignar={asignar} onAbrirTrabajo={jest.fn()} onCerrar={jest.fn()} muebles={null} checklist={null} retrabajos={null} />
  );
  expect(div.textContent).toContain("No llega a la entrega");
  expect(div.textContent).toContain("1 de 2 etapas");
  const holgura = div.querySelector('input[type="number"]') as HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(holgura, "4");
    holgura.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(guardar).toHaveBeenCalledWith({ holguraDias: 4 });
  act(() => boton("Asignar estas 1").click());
  expect(asignar).toHaveBeenCalled();
  act(() => root.unmount());
});

it("semana: lo asignado, lo propuesto y abrir el día", () => {
  const abrir = jest.fn();
  const pasar = jest.fn();
  const { div, root, boton } = montar(
    <SemanaPorEmpleado lunes="2027-02-15" hoy="2027-02-16" dia="2027-02-16" empleados={[{ id: 3, name: "Ana" }]} asignaciones={[dia]} propuestas={[{ jobId: 7, personaId: 3, fecha: "2027-02-17", desde: "07:40", hasta: "09:00", descripcion: "Lijar", tareaId: 1 }]} trabajos={[{ id: 7, budgetNumber: "P-7", client: "C" }]} presencia={() => "esta"} onElegirDia={jest.fn()} onAbrir={abrir} onPasar={pasar} />
  );
  expect(div.querySelector('[data-celda="3|2027-02-16"]')!.textContent).toContain("✓ Corte");
  expect(div.querySelector('[data-celda="3|2027-02-17"]')!.textContent).toContain("Lijar");
  act(() => boton("Asignar P-7").click());
  expect(pasar).toHaveBeenCalledWith(7);
  act(() => (div.querySelector('[data-celda="3|2027-02-16"]') as HTMLElement).click());
  expect(abrir).toHaveBeenCalledWith(3, "2027-02-16");
  act(() => root.unmount());
});

it("cierre del día: guarda lo real y lo que falta, sin tocar las rutinas", () => {
  const ok = jest.fn();
  const { div, root, boton } = montar(<CierreDelDia fecha="2027-02-16" dias={[dia]} onConfirmar={ok} onCerrar={jest.fn()} />);
  expect(div.textContent).toContain("Barrer (Ana)");
  act(() => boton("Cerrar y pasar 1").click());
  const r = ok.mock.calls[0][0];
  expect(r.faltan).toEqual({ 12: 120 });
  expect(r.dias[0].tareas[0]).toMatchObject({ hecha: true, realMin: 120 });
  expect(r.dias[0].tareas[2].realMin).toBeUndefined();
  act(() => root.unmount());
});

it("tiempos: el cambio de horas pide confirmación", () => {
  const guardar = jest.fn();
  const dias = [1, 2, 3].map((i) => ({ ...dia, id: i, tareas: [{ id: i, descripcion: "Corte", desde: "08:00", hasta: "10:00", hecha: true, tipoTareaId: 5, realMin: 180 }] }));
  const conf = jest.spyOn(window, "confirm").mockReturnValue(true);
  const { div, root, boton } = montar(<PrevistoContraReal dias={dias} tipos={[{ id: 5, nombre: "Corte", horasEstimadas: 2 }]} onGuardarTipo={guardar} />);
  expect(div.textContent).toContain("tarda 50% más");
  const f = Array.from(div.querySelectorAll('[role="button"]')).find((x) => x.textContent?.includes("tarda 50%")) as HTMLElement;
  act(() => f.click());
  act(() => boton("Usar 3 h").click());
  expect(conf).toHaveBeenCalled();
  expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ id: 5, horasEstimadas: 3 }));
  act(() => root.unmount());
  conf.mockRestore();
});

it("datos propios: se agrega uno y se completa en la ficha", () => {
  const campos: CampoFicha[] = [{ id: 1, ficha: "maquina", nombre: "Voltaje", tipo: "lista", opciones: ["220", "380"] }, { id: 2, ficha: "tarea", nombre: "Otro", tipo: "texto" }];
  const guardar = jest.fn();
  const cambiar = jest.fn();
  const { div, root, boton } = montar(
    <CamposFichaContext.Provider value={{ campos, guardar, quitar: jest.fn(), nuevoId: () => 9 }}><CamposPropios ficha="maquina" onCambiar={cambiar} /></CamposFichaContext.Provider>
  );
  expect(div.textContent).not.toContain("Otro");
  const sel = div.querySelector("select") as HTMLSelectElement;
  act(() => { sel.value = "380"; sel.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(cambiar).toHaveBeenCalledWith({ "1": "380" });
  act(() => boton("+ Agregar un dato").click());
  const nombre = Array.from(div.querySelectorAll("label")).find((l) => l.textContent?.startsWith("Nombre del dato"))!.querySelector("input")!;
  act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(nombre, "Peso"); nombre.dispatchEvent(new Event("input", { bubbles: true })); });
  act(() => boton("Guardar el dato").click());
  expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ id: 9, ficha: "maquina", nombre: "Peso", tipo: "texto" }));
  act(() => root.unmount());
});

it("entregados: dice qué falta, recuadra el saldo solo con permiso y vuelve a En curso con click derecho", () => {
  const volver = jest.fn();
  const armar = (verImportes: boolean) => montar(<EntregadosPorCobrar trabajos={[{ id: 7, nombre: "P-7 · Cliente", company: "DR", saldo: 1500, falta: "solo falta cobrar" }]} verImportes={verImportes} companyShort={(c) => c} onAbrirTrabajo={jest.fn()} onVolverAFabrica={volver} />);
  const sin = armar(false);
  expect(sin.div.textContent).toContain("solo falta cobrar");
  expect(sin.div.querySelector("[data-saldo]")).toBeNull();
  act(() => sin.root.unmount());
  const con = armar(true);
  expect(con.div.querySelector("[data-saldo]")!.textContent).toContain("1.500");
  act(() => { con.div.querySelector("[data-entregado]")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); });
  act(() => con.boton("Volver a").click());
  expect(volver).toHaveBeenCalledWith(7);
  act(() => con.root.unmount());
});
