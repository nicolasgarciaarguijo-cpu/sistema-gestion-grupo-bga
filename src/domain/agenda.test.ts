import { deLaEmpresa, faltaEnAnotacion, pendientesDesde, pendientesHasta, semanasDelMes, sePuedeBorrar, type Anotacion } from "./agenda";

const a = (id: string, fecha: string, x: Partial<Anotacion> = {}): Anotacion => ({ id, fecha, company: "BGA", titulo: id, detalle: "", hecha: false, autor: "Ana", ...x });
const ids = (xs: Anotacion[]) => xs.map((x) => x.id);

test("lo de hoy y lo atrasado va junto, lo que viene aparte, y lo hecho no aparece", () => {
  const xs = [a("manana", "2026-12-27"), a("hoy", "2026-12-26"), a("vieja", "2026-12-01"), a("hecha", "2026-12-01", { hecha: true })];
  expect(ids(pendientesHasta(xs, "2026-12-26"))).toEqual(["vieja", "hoy"]);
  expect(ids(pendientesDesde(xs, "2026-12-26"))).toEqual(["manana"]);
});
test("por empresa: las suyas y las de las dos", () => {
  const xs = [a("b", "2026-12-01"), a("d", "2026-12-01", { company: "De Raíz" }), a("g", "2026-12-01", { company: "General" })];
  expect(ids(deLaEmpresa(xs, "De Raíz"))).toEqual(["d", "g"]);
  expect(deLaEmpresa(xs, "General")).toHaveLength(3);
});
test("el mes en semanas de lunes a domingo", () => {
  const s = semanasDelMes("2026-12"); // el 1 cae martes
  expect(s[0]).toEqual(["", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
  expect(s.flat().filter(Boolean)).toHaveLength(31);
  expect(s.every((x) => x.length === 7)).toBe(true);
});
test("avisa lo que falta y protege el borrado", () => {
  expect(faltaEnAnotacion({ company: "BGA", fecha: "0006-12-10", titulo: "x", detalle: "" })).toContain("fecha");
  expect(faltaEnAnotacion({ company: "", fecha: "2026-12-10", titulo: "x", detalle: "" })).toContain("empresa");
  expect(faltaEnAnotacion({ company: "BGA", fecha: "2026-12-10", titulo: "x", detalle: "" })).toBe("");
  const ahora = Date.parse("2026-12-26T12:00:00Z");
  expect(sePuedeBorrar(a("x", "", { created_at: "2026-12-26T11:30:00Z" }), false, ahora)).toBe(true);
  expect(sePuedeBorrar(a("x", "", { created_at: "2026-12-26T10:30:00Z" }), false, ahora)).toBe(false);
  expect(sePuedeBorrar(a("x", "", { created_at: "2026-12-26T10:30:00Z" }), true, ahora)).toBe(true);
});
