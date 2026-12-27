import { fichasVigentes } from "./procesosFabrica";
import { conAvance, faltaDelMueble, tareasDeLaFicha } from "./fichaMueble";
import { claveDeLinea, genericosDeLasFichas, materialesDeLaFicha } from "./materialesFicha";
import { materialesDeLosMuebles } from "./tiposMueble";
import { mezclarDesdeFicha } from "./cargaDesdeFicha";
import type { MuebleDelPresupuesto } from "./presupuestoMuebles";

const fichas = fichasVigentes([]);
const [MEL, LAQ] = [201, 202];
const cantidades = { placas: 5, piezasManual: 0, mecanizados: 0, piezasPegadora: 20, cantoMaquina: 40, cantoManual: 10, modulos: [{ id: 1, nombre: "Bajo", cantidad: 2, puertas: 2, cajones: 3 }] };
const mueble = (ficha: any, cantidad = 1): MuebleDelPresupuesto => ({ id: 1, tipoMuebleId: 0, cantidad, ficha });
const stock = [
  { id: 1, description: "Melamina blanca 18mm", unit: "u", unitPrice: 100, group: "Melaminas" },
  { id: 2, description: "Melamina roble 18mm", unit: "u", unitPrice: 150, group: "Melaminas" },
  { id: 3, description: "PVC BLANCO 22x200mts", unit: "u", unitPrice: 2, group: "Tapacantos" },
  { id: 4, description: "Bisagra codo 0", unit: "u", unitPrice: 10, group: "Herrajes" },
];
const linea = (f: any, clave: string) => materialesDeLaFicha(f, fichas).find((x) => x.clave === clave);

describe("materiales de la ficha", () => {
  it("placas y cantos llevan 20%, herrajes nada, y se puede cambiar en cada mueble", () => {
    const f = { bases: [MEL], cantidades };
    expect(materialesDeLaFicha(f, fichas).map((l) => [l.clave, l.cantidad, l.desperdicioPct])).toEqual([["melamina", 5, 20], ["canto", 50, 20], ["bisagra", 8, 0], ["corredera", 6, 0]]);
    expect(linea({ ...f, materiales: { melamina: { desperdicioPct: 0 }, canto: { cantidad: 60 } } }, "melamina")!.desperdicioPct).toBe(0);
    expect(linea({ ...f, materiales: { canto: { cantidad: 60 } } }, "canto")!.cantidad).toBe(60);
    expect(linea({ ...f, materiales: { bisagra: { quitado: true } } }, "bisagra")).toBeUndefined();
  });

  it("combinado: las placas se reparten por los m² de cada base y lo corregido manda", () => {
    const f = { bases: [MEL, LAQ], cantidades: { ...cantidades, m2Melamina: 12, m2Laqueado: 8 } };
    expect([linea(f, "melamina")!.cantidad, linea(f, "mdf")!.cantidad]).toEqual([3, 2]);
    const g = { ...f, materiales: { mdf: { cantidad: 1 } } };
    expect([linea(g, "melamina")!.cantidad, linea(g, "mdf")!.cantidad]).toEqual([4, 1]);
    expect(faltaDelMueble(mueble({ bases: [MEL, LAQ], cantidades }), fichas)).toContain("Cantidades: m² de melamina, m² laqueados");
  });

  it("al presupuesto: suma los muebles iguales, separa los artículos y toma el tapacanto por metro", () => {
    const con = (art: number, n: number) => mueble({ bases: [MEL], cantidades, materiales: { melamina: { stockItemId: art }, canto: { stockItemId: 3 }, bisagra: { stockItemId: 4 } } }, n);
    const filas = materialesDeLosMuebles([], [], stock, { deFichas: genericosDeLasFichas([con(1, 2), con(2, 1), con(1, 1)], fichas) });
    expect(filas.map((x) => [x.description, x.qty, x.unitPrice])).toEqual([
      ["Melamina blanca 18mm", 18, 100], ["PVC BLANCO 22x200mts", 240, 2], ["Bisagra codo 0", 32, 10],
      ["⚠ Corredera (juego): SIN ARTÍCULO · FALTA PRECIO", 24, 0], ["Melamina roble 18mm", 6, 150],
    ]);
    expect(filas.some((x) => x.sinEquivalencia)).toBe(false);
    expect(claveDeLinea(linea(con(1, 1).ficha, "melamina")!)).toBe("melaminas|placa de melamina|1");
  });
});

it("una cantidad propia (estantes) se pide en la ficha y suma tiempo", () => {
  const pasos = [{ id: 9, orden: "1", tarea: "Colocar estante", minutos: 6, por: "otra:Estantes" as const, quien: "Ayudante general" }];
  const f: any = { bases: [MEL], procesosQuitados: [101, 102, 103], pasosPropios: { 104: pasos }, cantidades: { modulos: cantidades.modulos } };
  expect(faltaDelMueble(mueble(f), fichas)[0]).toContain("Estantes");
  f.cantidades.otras = [{ nombre: "estantes", cantidad: 5 }];
  expect(tareasDeLaFicha(mueble(f, 2), fichas)[0].horas).toBe(1);
});

it("la fecha de modificación junta lo del mismo día y persona, y abre renglón al día siguiente", () => {
  let m = conAvance(mueble({ bases: [] }), { ficha: { bases: [MEL] } }, fichas, "Nico", "2026-12-27T13:00:00.000Z");
  m = conAvance(m, { ficha: { ...m.ficha!, cantidades } }, fichas, "Nico", "2026-12-27T15:00:00.000Z");
  m = conAvance(m, { nombre: "Bajo" }, fichas, "Nico", "2026-12-28T15:00:00.000Z");
  expect(m.ficha!.avances!.map((a) => [a.fecha.slice(0, 13), a.que])).toEqual([["2026-12-27T15", ["Base", "Cantidades"]], ["2026-12-28T15", ["Datos del mueble"]]]);
  expect(m.ficha!.avances![1].faltan).toBe(faltaDelMueble(m, fichas).length);
});

it("la ficha carga la planilla sin pisar lo hecho a mano", () => {
  type F = { id: number; desdeMuebles?: boolean; sello?: Record<string, string | number>; k?: string; d: string; q: number; p: number };
  let n = 100;
  const mezclar = (prev: F[], filas: Array<[string, string, number, number]>) => mezclarDesdeFicha<F>(prev, filas.map(([k, d, q, p]) => ({ k, d, q, p })), (x) => x.k || "", ["d", "q", "p"], "d", () => ++n);
  const aMano: F = { id: 1, d: "Flete", q: 1, p: 500 };
  let filas = mezclar([aMano], [["a", "Placa", 2, 10], ["b", "Canto", 50, 1]]);
  expect(filas.map((x) => [x.id, x.d, x.q])).toEqual([[1, "Flete", 1], [101, "Placa", 2], [102, "Canto", 50]]);
  // Corrigen el precio de la placa: cambia la cantidad en la ficha y el precio corregido queda. El canto se va.
  filas = mezclar(filas.map((x) => (x.k === "a" ? { ...x, p: 12 } : x)), [["a", "Placa", 3, 11]]);
  expect(filas.map((x) => [x.id, x.d, x.q, x.p])).toEqual([[1, "Flete", 1, 500], [101, "Placa", 3, 12]]);
  // Le cambian el artículo en la planilla: esa fila ya es de la persona.
  filas = mezclar(filas.map((x) => (x.k === "a" ? { ...x, d: "Otra placa" } : x)), [["a", "Placa", 9, 11]]);
  expect(filas[1]).toMatchObject({ d: "Otra placa", q: 3 });
});
