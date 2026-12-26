import { armarOrganigrama, equiposDeTrabajo, jefesPosibles, type NodoOrg, type PersonaOrg } from "./organigrama";

const p = (id: number, name: string, reportaA?: number, equipo?: string): PersonaOrg => ({ id, name, company: "BGA", reportaA, equipo });
const texto = (n: NodoOrg): string => n.persona.name + (n.aCargo.length ? `(${n.aCargo.map(texto).join(",")})` : "");

test("arma el árbol y deja a los sueltos al final", () => {
  const xs = [p(4, "Ana"), p(1, "Gus"), p(2, "Lucas", 1), p(3, "Beto", 2), p(5, "Cora", 1)];
  expect(armarOrganigrama(xs).map(texto)).toEqual(["Gus(Cora,Lucas(Beto))", "Ana"]);
});
test("si el jefe se fue, la persona sube; y una vuelta no esconde a nadie", () => {
  expect(armarOrganigrama([p(1, "Ana", 99)]).map(texto)).toEqual(["Ana"]);
  const vuelta = armarOrganigrama([p(1, "Ana", 2), p(2, "Beto", 1)]);
  expect(vuelta.map(texto)).toEqual(["Ana(Beto)"]);
});
test("nadie puede reportar a alguien que depende de él", () => {
  const xs = [p(1, "Gus"), p(2, "Lucas", 1), p(3, "Beto", 2), p(4, "Ana")];
  expect(jefesPosibles(1, xs).map((x) => x.name)).toEqual(["Ana"]);
  expect(jefesPosibles(3, xs).map((x) => x.name)).toEqual(["Ana", "Gus", "Lucas"]);
});
test("los equipos juntan a su gente", () => {
  expect(equiposDeTrabajo([p(1, "B", undefined, "Armado"), p(2, "A", undefined, " Armado "), p(3, "C")]).map((e) => [e.equipo, e.personas.length])).toEqual([["Armado", 2]]);
});
