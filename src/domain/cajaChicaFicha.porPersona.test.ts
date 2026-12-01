import { agruparPorPersona } from "./cajaChicaFicha";

// Nicolas, 01/12/2026: "se confunde porque se ven 2 nombres iguales, uno de cada empresa, y después adentro de las
// cajas se ve la separación; entonces en ambos nombres aparecen las 2 cajas". El nombre va una sola vez.
describe("listado de cajas chicas: un solo nombre por persona", () => {
  const filas = [
    { id: 1, responsible: "NICOLAS GARCIA ARGUIJO", company: "BGA", deliveredDate: "2026-11-20" },
    { id: 2, responsible: "LUCAS RUIZ MANSILLA", company: "De Raiz", deliveredDate: "2026-11-10" },
    { id: 3, responsible: "Nicolás García Arguijo ", company: "De Raiz", deliveredDate: "2026-11-03" },
  ];

  it("la persona con caja en las dos empresas aparece una vez, con sus dos cajas seguidas", () => {
    const r = agruparPorPersona(filas, (f) => f.responsible);
    expect(r.map((x) => x.fila.id)).toEqual([1, 3, 2]);
    expect(r.map((x) => x.cajasDeLaPersona)).toEqual([2, 0, 1]);
  });

  it("las cajas sin responsable no se juntan entre sí", () => {
    const r = agruparPorPersona([{ responsible: "" }, { responsible: " " }], (f) => f.responsible);
    expect(r.map((x) => x.cajasDeLaPersona)).toEqual([1, 1]);
  });
});
