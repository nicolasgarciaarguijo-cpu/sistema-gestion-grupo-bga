// Bloque "Entrada y salida de fabrica": las tareas por momento, quien las hace y controla, la ficha y repartir el dia.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { RutinasTaller } from "./RutinasTaller";
import type { CandidatoRutina, RutinaTaller as Rutina } from "../domain/rutinasTaller";

const gente: CandidatoRutina[] = [
  { id: 1, nombre: "Oficial", company: "De Raiz", costoHora: 9000, ayudante: false },
  { id: 2, nombre: "Aprendiz", company: "De Raiz", costoHora: 5000, ayudante: true },
];
const rutinas: Rutina[] = [{ id: 10, nombre: "Barrido del taller", frecuencia: "diaria", horas: 0.5 }];

describe("RutinasTaller", () => {
  it("muestra el orden, la previsión y completa el día", () => {
    const completar = jest.fn(() => ({ dias: [], puestas: [{ rutinaId: 10, empleado: "Aprendiz", desde: "16:30", hasta: "17:00" }], sinHueco: [], yaEstaban: 0 }));
    const div = document.createElement("div");
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() =>
      root.render(
        <RutinasTaller rutinas={rutinas} candidatos={gente} gruposCosto={["Limpieza"]} tareas={[]} money={(n) => `$${Math.round(n)}`} hoy="2026-11-02" onGuardar={jest.fn()} onBorrar={jest.fn()} onCompletarDias={completar} nuevoId={() => 1} />
      )
    );
    expect(div.textContent).toContain("Aprendiz → Oficial");
    act(() => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Repartir el día")!.click());
    expect(completar).toHaveBeenCalledWith(["2026-11-02"]);
    expect(div.textContent).toContain("Barrido del taller: Aprendiz de 16:30 a 17:00");
    act(() => root.unmount());
  });

  it("la ficha guarda momento, quiénes la hacen y quién controla; la de una máquina abre la máquina", () => {
    const guardar = jest.fn();
    const maquina = jest.fn();
    const div = document.createElement("div");
    document.body.appendChild(div);
    const root = createRoot(div);
    const lista: Rutina[] = [
      { id: 20, nombre: "Prender compresor", frecuencia: "diaria", horas: 10 / 60, momento: "entrada" },
      { id: 21, nombre: "CNC: limpiar", frecuencia: "diaria", horas: 10 / 60, momento: "salida", stockItemId: 7 },
    ];
    act(() =>
      root.render(
        <RutinasTaller rutinas={lista} candidatos={gente} controladores={[{ id: 9, nombre: "Encargado" }]} gruposCosto={[]} tareas={[]} money={String} hoy="2026-11-02" onGuardar={guardar} onBorrar={jest.fn()} onCompletarDias={jest.fn()} onAbrirMaquina={maquina} nuevoId={() => 1} />
      )
    );
    const boton = (t: string) => Array.from(div.querySelectorAll("button")).find((b) => b.textContent === t)!;
    expect(div.querySelector('[data-momento="entrada"]')!.textContent).toContain("Prender compresor");
    act(() => boton("CNC: limpiar").click());
    expect(maquina).toHaveBeenCalledWith(7);
    act(() => boton("Prender compresor").click());
    act(() => (div.querySelector("[data-quienes] input") as HTMLInputElement).click());
    const controla = Array.from(div.querySelectorAll("select")).find((s) => s.textContent?.includes("Encargado"))!;
    act(() => {
      controla.value = "9";
      controla.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => boton("Guardar").click());
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ id: 20, quienes: [1], controlaId: 9, momento: "entrada" }));
    act(() => root.unmount());
  });
});
