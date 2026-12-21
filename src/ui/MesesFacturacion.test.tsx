import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MesesFacturacion } from "./MesesFacturacion";
import { facturasEmitidas } from "../domain/facturasPorMes";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

test("total del mes, detalle con el mouse y boton derecho que abre el trabajo", () => {
  const facturas = facturasEmitidas(
    [{
      id: 10, company: "BGA", budgetNumber: "3376", client: "Contract", project: "Oficina",
      invoices: [
        { id: 1, invoiceType: "1 - Factura A", pointOfSale: "1", invoiceNumber: "383", invoiceDate: "2026-12-10", taxId: "30712214909", subtotal: 100, vat: 21, total: 121 },
        { id: 2, invoiceNumber: "", invoiceDate: "", subtotal: 10, vat: 0, total: 10 },
      ],
    }],
    []
  );
  const div = document.createElement("div");
  document.body.appendChild(div);
  const abiertas: any[] = [];
  const root = createRoot(div);
  act(() =>
    root.render(
      <MesesFacturacion
        facturas={facturas}
        desde="2026-11-01"
        hasta="2027-10-31"
        hoy="2026-12-21"
        money={(n) => `$${n}`}
        corto={(x) => x}
        color={() => "#000"}
        onAbrir={(f) => abiertas.push([f.jobId, f.id])}
      />
    )
  );
  const total = (m: string) => div.querySelector(`[data-mes="${m}"] [data-total-mes]`)!.textContent;
  expect(total("2026-12")).toBe("$121");
  expect(total("2026-11")).toBe("$0");

  const fila = div.querySelector('[data-factura="t-1"]')!;
  act(() => {
    fila.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
  });
  expect(div.querySelector("[data-detalle-factura]")!.textContent).toContain("3376 · Oficina");
  act(() => {
    fila.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
  });
  expect(abiertas).toEqual([[10, 1]]);
  expect(div.querySelector("[data-detalle-factura]")).toBeNull();

  expect(div.querySelector('[data-factura="t-2"]')).toBeNull();
  act(() => (div.querySelector("[data-sin-fecha]") as HTMLElement).click());
  expect(div.querySelector('[data-factura="t-2"]')).not.toBeNull();
  act(() => root.unmount());
});
