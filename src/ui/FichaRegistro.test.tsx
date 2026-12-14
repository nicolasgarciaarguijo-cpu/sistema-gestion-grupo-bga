import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { FichaRegistro } from "./FichaRegistro";

describe("FichaRegistro", () => {
  it("muestra los campos con la empresa y guarda cada cambio", () => {
    const cambiar = jest.fn();
    const div = document.createElement("div");
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() =>
      root.render(
        <FichaRegistro
          titulo="ART"
          valores={{ company: "BGA SRL", tipo: "ART", activo: true }}
          campos={[
            { key: "company", label: "Empresa", tipo: "empresa" },
            { key: "tipo", label: "Tipo", tipo: "texto" },
            { key: "activo", label: "Activo", tipo: "check" },
          ]}
          empresas={[{ value: "BGA SRL", short: "BGA" }, { value: "De Raiz SA", short: "De Raíz" }]}
          onCambiar={cambiar}
          onCerrar={() => {}}
        />
      )
    );
    const sel = div.querySelector("select") as HTMLSelectElement;
    // Lo que mueve plata no ofrece "Ambas" (compartido solo si el campo lo pide).
    expect(Array.from(sel.options).map((o) => o.textContent)).toEqual(["BGA", "De Raíz"]);
    act(() => {
      sel.value = "De Raiz SA";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(cambiar).toHaveBeenCalledWith("company", "De Raiz SA");
    act(() => (div.querySelector("input[type=checkbox]") as HTMLInputElement).click());
    expect(cambiar).toHaveBeenCalledWith("activo", false);
    act(() => root.unmount());
  });
});

// VALIDACION (Nicolas, 21/11/2026). Estas fichas guardan cada cambio al momento: no hay un "Guardar" que frenar.
// La ficha marca lo que falta o esta mal, lo lista arriba y el boton de salir lo dice.
describe("FichaRegistro · validación", () => {
  const campos: any[] = [
    { key: "fecha", label: "Fecha", tipo: "fecha", obligatorio: true },
    { key: "socio", label: "Socio que retira", tipo: "texto", obligatorio: true },
    { key: "monto", label: "Monto", tipo: "numero", obligatorio: true },
    { key: "motivo", label: "Motivo", tipo: "texto" },
  ];
  const pintar = (valores: any) => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    act(() => createRoot(div).render(<FichaRegistro titulo="Retiro" valores={valores} campos={campos} empresas={[]} onCambiar={() => {}} onCerrar={() => {}} />));
    return div;
  };

  it("una ficha completa no avisa nada y el boton dice Listo", () => {
    const div = pintar({ fecha: "2026-11-10", socio: "Nicolás", monto: 2500000 });
    expect(div.querySelector("[data-problemas-ficha]")).toBeNull();
    expect(div.querySelector("[data-cerrar-ficha]")!.textContent).toBe("Listo");
  });

  it("lista lo que falta, marca cada campo y el boton de salir lo dice", () => {
    const div = pintar({ fecha: "", socio: "", monto: 0, motivo: "" });
    const aviso = div.querySelector("[data-problemas-ficha]")!.textContent || "";
    expect(aviso).toContain("Fecha (falta)");
    expect(aviso).toContain("Socio que retira (falta)");
    expect(aviso).toContain("Monto (falta)");
    expect(aviso).not.toContain("Motivo");
    expect(Array.from(div.querySelectorAll("[data-problema]")).map((x) => x.getAttribute("data-problema"))).toEqual(["fecha", "socio", "monto"]);
    expect(div.querySelector("[data-cerrar-ficha]")!.textContent).toBe("🔒 Faltan 3 datos");
  });

  it("un monto negativo y una fecha rota se marcan con su motivo", () => {
    const div = pintar({ fecha: "22026-11-10", socio: "Nicolás", monto: -500 });
    expect(div.querySelector('[data-problema="fecha"]')!.textContent).toBe("no es una fecha válida");
    expect(div.querySelector('[data-problema="monto"]')!.textContent).toBe("no puede ser negativo");
    expect(div.querySelector("[data-cerrar-ficha]")!.textContent).toBe("🔒 Faltan 2 datos");
  });

  // Nicolas, 14/12/2026: "que no te deje salir de la ventana si no se completó la información necesaria".
  const montarCierre = (valores: any) => {
    const cerrar = jest.fn();
    const div = document.createElement("div");
    document.body.appendChild(div);
    act(() => createRoot(div).render(<FichaRegistro titulo="Retiro" valores={valores} campos={campos} empresas={[]} onCambiar={() => {}} onCerrar={cerrar} />));
    return { div, cerrar };
  };
  it("con datos faltantes NO se cierra: ni el boton, ni Escape, ni el click afuera", () => {
    jest.useFakeTimers();
    const { div, cerrar } = montarCierre({});
    act(() => (div.querySelector("[data-cerrar-ficha]") as HTMLButtonElement).click());
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    act(() => (div.querySelector("[role=dialog]") as HTMLElement).click());
    act(() => jest.runAllTimers());
    expect(cerrar).not.toHaveBeenCalled();
    expect(div.querySelector("[data-problemas-ficha]")!.getAttribute("data-bloqueo")).toBe("si");
    expect(div.querySelector("[data-problemas-ficha]")!.textContent).toContain("No se puede cerrar");
    jest.useRealTimers();
  });
  it("completa, se cierra", () => {
    jest.useFakeTimers();
    const { div, cerrar } = montarCierre({ fecha: "2026-12-10", socio: "Nicolás", monto: 100 });
    act(() => (div.querySelector("[data-cerrar-ficha]") as HTMLButtonElement).click());
    act(() => jest.runAllTimers());
    expect(cerrar).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});

// Nicolas, 03/12/2026: "estoy cargando movimientos de diciembre y los esta guardando en el ejercicio anterior, como si
// fuese el mes pasado". El campo de fecha avisa un cambio con cada tecla: al tipear el mes 12, con el "1" ya era enero.
describe("FichaRegistro · la fecha se guarda al terminar de escribirla", () => {
  const tipear = (el: HTMLInputElement, valor: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, valor);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const montar = (valores: any, campos: any[]) => {
    const cambiar = jest.fn();
    const div = document.createElement("div");
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => root.render(<FichaRegistro titulo="Aporte" valores={valores} campos={campos} empresas={[]} onCambiar={cambiar} onCerrar={() => {}} />));
    return { div, root, cambiar, fecha: div.querySelector("input[type=date]") as HTMLInputElement };
  };

  it("el enero intermedio de tipear «12» no se guarda: solo la fecha final, al salir del campo", () => {
    const { cambiar, fecha } = montar({ date: "2026-12-03" }, [{ key: "date", label: "Fecha", tipo: "fecha" }]);
    act(() => fecha.focus());
    tipear(fecha, "2026-12-17");
    tipear(fecha, "2026-01-17"); // la primera tecla del mes
    tipear(fecha, "2026-12-17"); // la segunda
    expect(cambiar).not.toHaveBeenCalled();
    act(() => fecha.blur());
    expect(cambiar).toHaveBeenCalledTimes(1);
    expect(cambiar).toHaveBeenCalledWith("date", "2026-12-17");
  });

  it("cerrar la ficha sin salir del campo igual guarda lo escrito", () => {
    const { cambiar, fecha, root } = montar({ date: "2026-12-03" }, [{ key: "date", label: "Fecha", tipo: "fecha" }]);
    act(() => fecha.focus());
    tipear(fecha, "2026-12-21");
    act(() => root.unmount());
    expect(cambiar).toHaveBeenCalledWith("date", "2026-12-21");
  });

  it("una fecha fuera del ejercicio que se mira queda en rojo con el aviso", () => {
    const { div } = montar({ date: "2026-01-17" }, [{ key: "date", label: "Fecha", tipo: "fecha", desde: "2026-11-01", hasta: "2027-10-31" }]);
    expect(div.querySelector("[data-problemas-ficha]")!.textContent).toContain("cae fuera de este ejercicio (01/11/2026 al 31/10/2027)");
  });
});
