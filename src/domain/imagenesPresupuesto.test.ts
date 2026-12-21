import { imagenesPegadas, presupuestosConEnlaces } from "./imagenesPresupuesto";

const p = (id: number, logo: string, ref?: string) => ({
  id,
  snapshot: { budget: { number: String(id), logos: [{ name: "logo", preview: logo }], referenceImages: ref ? [{ name: "r", preview: ref }] : [] } },
});

test("el logo repetido se cuenta una vez y todos quedan con el mismo enlace", () => {
  const lista = [p(1, "data:logo"), p(2, "data:logo", "data:foto"), p(3, "https://x/logo.png")];
  expect(imagenesPegadas(lista)).toEqual(["data:logo", "data:foto"]);
  // "data:foto" no se pudo subir: queda como estaba.
  const out = presupuestosConEnlaces(lista, new Map([["data:logo", "https://x/u.png"]]));
  expect(out.map((x) => x.snapshot.budget.logos[0])).toEqual([
    { name: "logo", preview: "https://x/u.png" },
    { name: "logo", preview: "https://x/u.png" },
    { name: "logo", preview: "https://x/logo.png" },
  ]);
  expect(out[1].snapshot.budget.referenceImages[0].preview).toBe("data:foto");
  expect(out[2]).toBe(lista[2]);
  expect(lista[0].snapshot.budget.logos[0].preview).toBe("data:logo");
});
