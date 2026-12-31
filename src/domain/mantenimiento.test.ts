import {
  conPersona,
  conUnidad,
  cuantasAndan,
  maquinasPisadas,
  motivoNoDisponible,
  resumenEstado,
  unidadesDe,
  rutinasDeMaquinas,
  esMaquinaOHerramienta,
  herramientasFaltantes,
  idoneosPara,
  proximaFecha,
  registrarMantenimiento,
  registrarTareasHechas,
  tareaDeMantenimientoEnElDia,
  tareasTrabadasPorHerramientas,
  vencimientosDeMantenimiento,
  type FichaMaquina,
  type MaquinaStock,
} from "./mantenimiento";
import type { CategoriaEmpleado } from "./categoriasEmpleado";
import type { TipoTarea } from "./organizacionDiaria";

const maquinas: MaquinaStock[] = [
  { id: 1, description: "Seccionadora", group: "Maquinas pesadas", quantity: 1, company: "General" },
  { id: 2, description: "Atornillador", group: "Maquinas manuales", quantity: 3, company: "General" },
  { id: 3, description: "Pistola de laca", group: "Herramientas", quantity: 0, company: "General" },
];
const fichas: FichaMaquina[] = [
  {
    stockItemId: 1,
    estado: "en_mantenimiento",
    planes: [{ id: 11, descripcion: "Cambio de correas", cadaDias: 90, ultimaFecha: "2026-08-01", tareaId: 500, horas: 2 }],
    historial: [],
  },
  { stockItemId: 2, planes: [{ id: 21, descripcion: "Revisión de baterías", cadaDias: 30 }], historial: [] },
];
const tipos: TipoTarea[] = [
  { id: 100, nombre: "Cortar placas", herramientas: [1] },
  { id: 200, nombre: "Armar módulo", herramientas: [2] },
  { id: 300, nombre: "Laquear", herramientas: [3, 9] },
];

describe("quién opera cada máquina (31/12/2026)", () => {
  const f: FichaMaquina = { stockItemId: 2, planes: [], historial: [], operadores: [1, 2], suplenteId: 3, asistentes: [4] };
  it("una persona ocupa un solo lugar", () => {
    expect(conPersona(f, 1, "suplente")).toEqual({ operadores: [2], suplenteId: 1, asistentes: [4] });
    expect(conPersona(f, 3, "asiste")).toEqual({ operadores: [1, 2], suplenteId: undefined, asistentes: [4, 3] });
    expect(conPersona(f, 4, "opera")).toEqual({ operadores: [1, 2, 4], suplenteId: 3, asistentes: [] });
    expect(conPersona(f, 2, null)).toEqual({ operadores: [1], suplenteId: 3, asistentes: [4] });
  });
  it("el mantenimiento diario es de los operadores y, atrás, del suplente", () => {
    const [r] = rutinasDeMaquinas(maquinas, [{ ...f, mantenimientoDiario: [{ id: 7, que: "Limpiar", momento: "salida" }] }]);
    expect(r.quienes).toEqual([1, 2, 3]);
  });
  it("las livianas son máquinas", () => expect(esMaquinaOHerramienta({ group: "Maquinas livianas" })).toBe(true));
});

describe("varias máquinas iguales (31/12/2026)", () => {
  const m: MaquinaStock = { id: 5, description: "Taladro", group: "Maquinas manuales", quantity: 3, company: "x" };
  const base: FichaMaquina = { stockItemId: 5, nroSerie: "A1", planes: [], historial: [] };
  const rota = { ...base, unidades: conUnidad(m, base, 2, { estado: "fuera_de_servicio" }) };
  it("una fuera de servicio no arrastra a las otras", () => {
    expect(unidadesDe(m, base).map((u) => [u.id, u.nroSerie])).toEqual([[1, "A1"], [2, undefined], [3, undefined]]);
    expect(cuantasAndan(m, rota)).toBe(2);
    expect(resumenEstado(m, rota).texto).toBe("2 de 3 operativas");
    expect(motivoNoDisponible(m, rota)).toBeNull();
    const todas = { ...rota, unidades: rota.unidades!.map((u) => ({ ...u, estado: "fuera_de_servicio" as const })) };
    expect(motivoNoDisponible(m, todas)).toBe("ninguna de las 3 anda (fuera de servicio)");
  });
  it("bajar la cantidad no pierde lo cargado; al volver a subir está", () => {
    expect(unidadesDe({ quantity: 1 }, rota).map((u) => u.id)).toEqual([1]);
    const editada = { ...rota, unidades: conUnidad({ quantity: 1 }, rota, 1, { notas: "x" }) };
    expect(unidadesDe(m, editada)[1].estado).toBe("fuera_de_servicio");
    // Quitar la 2: la nueva que se sume después es la 4, no repite número.
    expect(unidadesDe(m, { ...rota, unidades: rota.unidades!.filter((u) => u.id !== 2) }).map((u) => u.id)).toEqual([1, 3, 4]);
  });
  it("el mantenimiento hecho vuelve a poner operativa a la que se atendió", () => {
    const f = { ...base, unidades: [{ id: 1, estado: "en_mantenimiento" as const }, { id: 2, estado: "en_mantenimiento" as const }, { id: 3 }] };
    const r = { id: 1, fecha: "2026-12-31", tipo: "correctivo" as const, descripcion: "x" };
    expect(registrarMantenimiento(f, { ...r, unidadId: 2 }).unidades!.map((u) => u.estado)).toEqual(["en_mantenimiento", "operativa", undefined]);
    expect(registrarMantenimiento(f, r).unidades!.map((u) => u.estado)).toEqual(["en_mantenimiento", "en_mantenimiento", undefined]);
  });
  it("la organización del día cuenta solo las que andan", () => {
    const dia = (id: number) => ({ id, company: "x", fecha: "2026-12-31", empleadoId: id, empleado: `P${id}`, lugar: "fabrica" as const, turnos: [], jobId: id, tareas: [{ id, tipoTareaId: 9, descripcion: "", desde: "08:00", hasta: "10:00" }] });
    const t: TipoTarea[] = [{ id: 9, nombre: "Agujerear", herramientas: [5] }];
    const dias = [dia(1), dia(2), dia(3)] as any;
    expect(maquinasPisadas(dias, t, [m], [base])).toEqual([]);
    expect(maquinasPisadas(dias, t, [m], [rota])[0]).toMatchObject({ hay: 2, piden: 3 });
  });
});

describe("mantenimiento", () => {
  it("las máquinas son los items de stock de sus grupos", () => {
    expect(esMaquinaOHerramienta({ group: "Maquinas pesadas" })).toBe(true);
    expect(esMaquinaOHerramienta({ group: "Herrajes" })).toBe(false);
    expect(esMaquinaOHerramienta({ group: "Herramientas", kind: "EPP" })).toBe(false);
  });

  it("próximo preventivo: última + cada N días; sin última no hay fecha", () => {
    expect(proximaFecha(fichas[0].planes[0])).toBe("2026-10-30");
    expect(proximaFecha(fichas[1].planes[0])).toBeNull();
    const v = vencimientosDeMantenimiento(maquinas, fichas, "2026-11-05");
    expect(v.map((x) => [x.maquina, x.dias])).toEqual([["Atornillador", null], ["Seccionadora", -6]]);
  });

  it("disponibilidad: qué tareas quedan trabadas y por qué", () => {
    expect(herramientasFaltantes([2], maquinas, fichas)).toEqual([]);
    const trabadas = tareasTrabadasPorHerramientas(tipos, maquinas, fichas);
    expect(trabadas.map((t) => t.tareaId)).toEqual([100, 300]);
    expect(trabadas[0].faltantes[0].motivo).toBe("en mantenimiento");
    expect(trabadas[1].faltantes.map((f) => f.motivo)).toEqual(["sin unidades en stock", "no está en stock"]);
  });

  it("idóneos: quienes tienen la tarea en sus categorías", () => {
    const cats: CategoriaEmpleado[] = [{ id: 19, nombre: "Mantenimiento", nivel: 0, incluye: [], tareaIds: [500], extra: true }];
    const emps = [{ id: 1, categoriasInternas: [19] }, { id: 2, categoriasInternas: [] }, { id: 3 }];
    expect(idoneosPara(500, emps, cats).map((e) => e.id)).toEqual([1]);
  });

  it("programar: la tarea entra al día de la persona, a continuación de lo que tenía", () => {
    let n = 1000;
    const previa = {
      id: 1, company: "De Raíz", fecha: "2026-11-02", empleadoId: 7, empleado: "Juan", lugar: "fabrica" as const,
      turnos: [{ id: "m", nombre: "Mañana", desde: "07:30", hasta: "13:30" }],
      tareas: [{ id: 5, descripcion: "Cortar", desde: "07:30", hasta: "09:00" }],
    };
    const a = tareaDeMantenimientoEnElDia([previa], {
      fecha: "2026-11-02", empleadoId: 7, empleado: "Juan", company: "De Raíz", stockItemId: 1, maquina: "Seccionadora",
      plan: fichas[0].planes[0], horas: 2, nuevoId: () => ++n,
    });
    expect(a.id).toBe(1);
    expect(a.tareas[1]).toMatchObject({ desde: "09:00", hasta: "11:00", tipoTareaId: 500, mantenimiento: { stockItemId: 1, planId: 11 } });
    // Sin dia armado: lo arma con los turnos de siempre.
    const nueva = tareaDeMantenimientoEnElDia([], { fecha: "2026-11-03", empleadoId: 8, empleado: "Ana", company: "BGA", stockItemId: 2, maquina: "Atornillador", horas: 1, nuevoId: () => ++n });
    expect(nueva.tareas[0]).toMatchObject({ desde: "07:30", hasta: "08:30" });
  });

  it("al marcarla hecha queda en el historial, corre el preventivo y la máquina vuelve a operativa (una sola vez)", () => {
    let n = 1;
    const dia = {
      id: 1, company: "De Raíz", fecha: "2026-11-02", empleadoId: 7, empleado: "Juan", lugar: "fabrica" as const, turnos: [],
      tareas: [{ id: 9, descripcion: "Mantenimiento · Seccionadora", desde: "09:00", hasta: "11:00", hecha: true, hechaEn: "2026-11-02T10:55:00", mantenimiento: { stockItemId: 1, planId: 11 } }],
    };
    const r = registrarTareasHechas(fichas, dia, () => ++n);
    const f = r.find((x) => x.stockItemId === 1)!;
    expect(f.estado).toBe("operativa");
    expect(f.planes[0].ultimaFecha).toBe("2026-11-02");
    expect(f.historial).toHaveLength(1);
    expect(registrarTareasHechas(r, dia, () => ++n).find((x) => x.stockItemId === 1)!.historial).toHaveLength(1);
  });

  it("una reposición deja la máquina operativa", () => {
    const f = registrarMantenimiento({ stockItemId: 3, estado: "a_reponer", planes: [], historial: [] }, { id: 1, fecha: "2026-11-01", tipo: "reposicion", descripcion: "Nueva" });
    expect(f.estado).toBe("operativa");
  });
});
