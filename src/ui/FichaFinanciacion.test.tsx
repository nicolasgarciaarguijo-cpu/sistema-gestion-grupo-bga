import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { FichaFinanciacion, type PagoDeCuotaForm } from "./FichaFinanciacion";
import { MarcaFinanciado } from "./MarcaFinanciado";
import { money } from "../lib/format";
import type { Financiacion } from "../domain/financiacion";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const HOY = "2026-12-29";
const cuentas = [
  { id: "usd", company: "BGA", nombre: "Caja U$S", tipo: "efectivo", moneda: "USD", activa: true },
  { id: "ars", company: "BGA", nombre: "Santander $", tipo: "banco", moneda: "ARS", activa: true },
];
const escribir = (el: Element, valor: string) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
};
const campo = (div: Element, texto: string) =>
  Array.from(div.querySelectorAll("label")).filter((l) => (l.textContent || "").trim().startsWith(texto)).pop()!.querySelector("input,select,textarea")!;
const click = (el: Element | null) => act(() => { (el as HTMLButtonElement).click(); });

// Un trabajo de verdad alrededor: guarda el plan y los pagos como lo hace el sistema.
function Trabajo({ alGuardar }: { alGuardar: (p: Financiacion | null, pagos: any[]) => void }) {
  const [plan, setPlan] = useState<Financiacion | undefined>();
  const [pagos, setPagos] = useState<any[]>([]);
  alGuardar(plan || null, pagos);
  return (
    <>
      <MarcaFinanciado job={{ financiacion: plan, payments: pagos }} />
      <FichaFinanciacion
        titulo="3500 · Cliente" company="BGA" plan={plan} cobros={pagos} saldos={{ ars: 10_000_000, usd: 0, blanco: 4_000_000, negro: 6_000_000 }}
        cuentas={cuentas} hoy={HOY} money={money as any}
        onGuardar={(f) => { setPlan({ ...f, id: 7 }); return true; }}
        onQuitar={() => { setPlan(undefined); return true; }}
        onGuardarPago={(p: PagoDeCuotaForm) => {
          setPagos((x) => [...x, { id: x.length + 1, amount: p.monto, currency: p.moneda, exchangeRate: p.cotizacion, paymentDate: p.fecha, cuentaId: p.cuentaId, administration: p.administration, cuotaFinanciacion: p.cuota }]);
          return true;
        }}
        onBorrarPago={(id) => setPagos((x) => x.filter((y) => y.id !== id))}
        onCerrar={() => {}}
      />
    </>
  );
}
const montar = () => {
  const visto: { plan: Financiacion | null; pagos: any[] } = { plan: null, pagos: [] };
  const div = document.createElement("div");
  document.body.appendChild(div);
  act(() => createRoot(div).render(<Trabajo alGuardar={(plan, pagos) => Object.assign(visto, { plan, pagos })} />));
  return { div, visto };
};
const acordar = (div: Element) => {
  click(div.querySelector("[data-financiar='todo']"));
  escribir(campo(div, "Cotización"), "1000");
  escribir(campo(div, "Interés"), "12");
  escribir(div.querySelector("[data-cantidad-cuotas]")!, "4");
  escribir(div.querySelector("[data-primer-vencimiento]")!, "2027-01-31");
};

describe("ficha de financiación", () => {
  it("los botones eligen la parte en blanco o en negro, y avisa si se mezclan", () => {
    const { div } = montar();
    const adm = () => (div.querySelector("[data-administracion]") as HTMLSelectElement).value;
    const saldo = () => (campo(div, "Saldo a financiar") as HTMLInputElement).value;
    expect([adm(), saldo()]).toEqual(["negro", "6.000.000"]);
    click(div.querySelector("[data-financiar='blanco']"));
    expect([adm(), saldo()]).toEqual(["blanco", "4.000.000"]);
    expect(div.querySelector("[data-aviso-circuito]")).toBeNull();
    escribir(div.querySelector("[data-administracion]")!, "negro");
    expect(saldo()).toBe("6.000.000");
    click(div.querySelector("[data-financiar='todo']"));
    expect(div.querySelector("[data-aviso-circuito]")!.textContent).toContain("4.000.000");
  });

  it("arranca con el saldo del trabajo, en dólares, y no deja guardar a medias", () => {
    const { div } = montar();
    expect((campo(div, "Saldo a financiar") as HTMLInputElement).value).toBe("6.000.000"); // el circuito mas grande; el otro se financia aparte
    click(div.querySelector("[data-financiar='todo']"));
    expect((campo(div, "Saldo a financiar") as HTMLInputElement).value).toBe("10.000.000");
    expect((div.querySelector("[data-moneda-plan]") as HTMLSelectElement).value).toBe("USD");
    expect((div.querySelector("[data-guardar-plan]") as HTMLButtonElement).disabled).toBe(true);
    expect(div.querySelector("[data-falta-plan]")!.textContent).toContain("la cotización");
    expect(div.querySelector("[data-financiado]")).toBeNull();
  });

  it("con el interés calcula lo acordado, el beneficio y las cuotas", () => {
    const { div, visto } = montar();
    acordar(div);
    expect((campo(div, "Saldo acordado") as HTMLInputElement).value).toBe("11.200");
    expect(div.querySelector("[data-beneficio]")!.textContent).toMatch(/Beneficio por financiar.*1\.200/);
    click(div.querySelector("[data-guardar-plan]"));
    expect(visto.plan!.cuotas.map((c) => [c.vencimiento, c.monto])).toEqual([["2027-01-31", 2800], ["2027-02-28", 2800], ["2027-03-31", 2800], ["2027-04-30", 2800]]);
    expect(visto.plan!.administration).toBe("negro");
    expect(div.querySelector("[data-financiado]")!.textContent).toBe("FINANCIADO 0/4");
  });

  it("si se edita el saldo acordado, el interés se calcula solo", () => {
    const { div } = montar();
    acordar(div);
    escribir(campo(div, "Saldo acordado"), "11500");
    expect((campo(div, "Interés") as HTMLInputElement).value).toBe("15");
  });

  it("carga el pago de una cuota en dólares y otro en pesos, y baja lo que falta", () => {
    const { div, visto } = montar();
    acordar(div);
    expect((div.querySelector("[data-cargar-pago='1']") as HTMLButtonElement).disabled).toBe(true); // primero se guarda el acuerdo
    click(div.querySelector("[data-guardar-plan]"));
    click(div.querySelector("[data-cargar-pago='1']"));
    expect((div.querySelector("[data-guardar-pago]") as HTMLButtonElement).disabled).toBe(true); // falta la cuenta
    escribir(campo(div.querySelector("[data-pago-cuota]")!, "A qué cuenta"), "usd");
    click(div.querySelector("[data-guardar-pago]"));
    expect(div.querySelector("[data-saldo-plan]")!.textContent).toMatch(/2\.800.*8\.400/);
    expect(div.querySelector("[data-financiado]")!.textContent).toBe("FINANCIADO 1/4");

    click(div.querySelector("[data-cargar-pago='2']"));
    const ficha = div.querySelector("[data-pago-cuota]")!;
    escribir(div.querySelector("[data-moneda-pago]")!, "ARS");
    expect(ficha.textContent).not.toContain("Caja U$S"); // solo cuentas en pesos
    escribir(campo(ficha, "Monto"), "1540000");
    escribir(campo(ficha, "Cotización"), "1100");
    escribir(campo(ficha, "A qué cuenta"), "ars");
    click(div.querySelector("[data-guardar-pago]"));
    expect(visto.pagos[1]).toMatchObject({ amount: 1_540_000, currency: "ARS", exchangeRate: 1100, cuotaFinanciacion: 2 });
    expect(div.querySelector("[data-cuota='2']")!.textContent).toContain("parcial");
    expect((div.querySelector("[data-quitar-plan]") as HTMLButtonElement).disabled).toBe(true);
  });
});
