import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Organigrama } from "./Organigrama";

test("se toca a la persona, se elige a quién reporta y se guarda", () => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const guardar = jest.fn();
  act(() => {
    createRoot(div).render(
      <Organigrama
        personas={[{ id: 1, name: "Gus", company: "BGA", puesto: "Dirección" }, { id: 2, name: "Lucas", company: "BGA", equipo: "Armado" }]}
        categoriaDe={() => ""} color={() => "#000"} corto={(c) => c} onGuardar={guardar}
      />
    );
  });
  expect(div.querySelector('[data-equipo="Armado"]')!.textContent).toContain("Lucas");
  act(() => (div.querySelector('[data-persona="2"]') as HTMLElement).click());
  const sel = div.querySelector("[data-reporta]") as HTMLSelectElement;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(sel, "1");
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  });
  act(() => (Array.from(div.querySelectorAll("button")).find((b) => b.textContent === "Guardar") as HTMLElement).click());
  expect(guardar).toHaveBeenCalledWith(2, { puesto: undefined, reportaA: 1, equipo: "Armado" });
});
