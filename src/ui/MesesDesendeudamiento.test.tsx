import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MesesDesendeudamiento } from "./MesesDesendeudamiento";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const c = (numero: number, fecha: string, monto: number, pago: number | null = null) => ({ id: `c${numero}`, numero, fecha, monto, pagoCostEntryId: pago });
const deudas: any[] = [
  { id: 1, company: "BGA", concept: "Préstamo", acreedor: "Banco", active: true, cuotas: [c(1, "2026-11-23", 100), c(2, "2026-12-23", 100)] },
  { id: 2, company: "De Raíz", concept: "Plan IVA", acreedor: "ARCA", tipo: "plan_pago", active: true, cuotas: [c(1, "2026-12-16", 50, 7)] },
];

test("muestra el mes con su total, avisa lo atrasado y el click abre la ficha", () => {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const abiertas: number[] = [];
  const root = createRoot(div);
  act(() =>
    root.render(
      <MesesDesendeudamiento
        deudas={deudas}
        hoy="2026-12-21"
        money={(n) => `$${n}`}
        pagoDeCuota={() => ({ date: "2026-12-17", amount: 55 })}
        corto={(x) => x}
        onAbrir={(id) => abiertas.push(id)}
      />
    )
  );
  const mes = (m: string) => div.querySelector(`[data-mes="${m}"]`)!;
  expect(mes("2026-12").querySelector("[data-total-mes]")!.textContent).toBe("$155");
  expect(mes("2026-12").textContent).toContain("ARCA");
  expect(mes("2026-12").textContent).toContain("Pagado $55 · falta $100");
  expect(mes("2026-11")).toBeNull();
  // El año completo, sin tocar los botones, con su total arriba.
  expect(div.querySelectorAll("[data-mes]")).toHaveLength(12);
  expect(mes("2027-11")).toBeTruthy();
  expect(div.querySelector("[data-resumen-anio]")!.textContent).toContain("Diciembre 2026 a Noviembre 2027");
  expect(div.querySelector("[data-resumen-anio]")!.textContent).toContain("Total: $155");

  act(() => {
    mes("2026-12").querySelector("tr")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(abiertas).toEqual([2]);

  act(() => (div.querySelector("[data-atrasadas]") as HTMLElement).click());
  expect(mes("2026-11").textContent).toContain("vencida");
  act(() => root.unmount());
});
