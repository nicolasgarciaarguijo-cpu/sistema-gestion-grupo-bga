import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { cargarSolapa, precargarSolapas } from "./cargarSolapa";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const Hola = ({ nombre }: { nombre: string }) => <b>Hola {nombre}</b>;
const montar = (el: React.ReactElement) => {
  const div = document.createElement("div");
  const root = createRoot(div);
  return { div, root, dibujar: () => act(async () => root.render(el)) };
};

test("muestra que esta abriendo y despues la solapa", async () => {
  let llego: (c: any) => void = () => undefined;
  const S = cargarSolapa<{ nombre: string }>(() => new Promise((r) => (llego = r)));
  const { div, root, dibujar } = montar(<S nombre="Ana" />);
  await dibujar();
  expect(div.textContent).toContain("Abriendo");
  await act(async () => llego(Hola));
  expect(div.textContent).toBe("Hola Ana");
  act(() => root.unmount());
});

test("si no baja, avisa y al probar de nuevo la abre", async () => {
  let veces = 0;
  const S = cargarSolapa<{ nombre: string }>(() => (++veces === 1 ? Promise.reject(new Error("no esta")) : Promise.resolve(Hola)));
  const { div, root, dibujar } = montar(<S nombre="Ana" />);
  await dibujar();
  expect(div.querySelector('[data-solapa="fallo"]')).toBeTruthy();
  await act(async () => div.querySelector("button")!.click());
  expect(div.textContent).toBe("Hola Ana");
  act(() => root.unmount());
});

test("ya precargada se dibuja de una, sin pasar por 'Abriendo'", async () => {
  const S = cargarSolapa<{ nombre: string }>(() => Promise.resolve(Hola));
  await precargarSolapas();
  const { div, root } = montar(<S nombre="Ana" />);
  act(() => root.render(<S nombre="Ana" />));
  expect(div.textContent).toBe("Hola Ana");
  act(() => root.unmount());
});
