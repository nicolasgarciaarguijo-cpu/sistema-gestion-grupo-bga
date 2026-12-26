import { FICHAS_DE_ARRANQUE, agregarDespues, agregarEnSimultaneo, quitarPaso, faltaDelProceso, textoFalta, cantidadDe, deTipo, fichasVigentes, pasosOrdenados, tiempoDelProceso, tiemposDelTrabajo, totalesDeModulos, type CantidadesProyecto } from "./procesosFabrica";

const proc = (nombre: string) => deTipo(fichasVigentes([]), "proceso").find((p) => p.nombre.startsWith(nombre))!;

describe("procesos de fabricación (planilla de Nicolás)", () => {
  it("las fichas de arranque no repiten id, ni los pasos adentro", () => {
    const ids = FICHAS_DE_ARRANQUE.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    deTipo(FICHAS_DE_ARRANQUE, "proceso").forEach((p) => expect(new Set(p.pasos.map((s) => s.id)).size).toBe(p.pasos.length));
  });

  it("CNC: la primera placa lleva 44 minutos y cada siguiente 41 (se marca y se limpia en todas); la máquina sola no ocupa gente", () => {
    const una = tiempoDelProceso(proc("Corte y mecanizado CNC"), { placas: 1 });
    expect(una.minutosReloj).toBe(44);
    expect(una.minutosPersona).toBe(13); // 5 + 3 + 5
    const cinco = tiempoDelProceso(proc("Corte y mecanizado CNC"), { placas: 5 });
    expect(cinco.minutosReloj).toBe(44 + 4 * 41);
    expect(cinco.minutosPersona).toBe(13 + 4 * (2 * 2 + 1 * 2 + 30 + 3 + 5));
  });

  it("armado: puertas y cajones van en simultáneo con el módulo", () => {
    const c: CantidadesProyecto = { modulos: [{ id: 1, nombre: "Bajo", cantidad: 1, puertas: 2, cajones: 3 }] };
    const t = tiempoDelProceso(proc("Armado"), c);
    // 3 + 5 + max(30, 4 bisagras, 6) + max(5, 15) + max(10, 6) + 2 + max(4, 6) + 15
    expect(t.minutosReloj).toBe(86);
    // todo sumado: 3+5+30+4+6+5+15+10+6+2+4+6+15
    expect(t.minutosPersona).toBe(111);
    expect(t.faltan).toEqual([]);
    expect(t.personasALaVez).toBe(3); // 3A, 3B y 3C: una persona distinta cada una
  });

  it("totales de módulos: sin aclarar frentes, uno por cajón", () => {
    expect(totalesDeModulos([{ id: 1, nombre: "", cantidad: 2, puertas: 2, cajones: 3 }, { id: 2, nombre: "", cantidad: 1, puertas: 0, cajones: 4, frentes: 1 }])).toEqual({ modulos: 3, puertas: 4, bisagras: 8, cajones: 10, frentes: 7 });
    expect(totalesDeModulos([{ id: 1, nombre: "", cantidad: 2, puertas: 2, bisagras: 3, cajones: 0 }]).bisagras).toBe(12);
  });

  it("lo que no tiene minutos se avisa, y sin cantidades no hay procesos", () => {
    const t = tiemposDelTrabajo(deTipo(fichasVigentes([]), "proceso"), { m2Laqueado: 10 });
    expect(t.find((x) => x.proceso.nombre === "Laqueado")!.faltan).toHaveLength(4);
    expect(tiemposDelTrabajo(deTipo(fichasVigentes([]), "proceso"), {})).toEqual([]);
    expect(cantidadDe("placa_siguiente", { placas: 0 })).toBe(0);
  });

  it("lo guardado le gana al arranque por ficha, y ocultar no la pierde", () => {
    const cnc = proc("Corte y mecanizado CNC");
    const v = fichasVigentes([{ ...cnc, nombre: "CNC nueva" }, { ...proc("Laqueado"), oculta: true }]);
    expect(v).toHaveLength(FICHAS_DE_ARRANQUE.length);
    expect(deTipo(v, "proceso").map((p) => p.nombre)).toContain("CNC nueva");
    expect(deTipo(v, "proceso").some((p) => p.nombre === "Laqueado")).toBe(false);
    expect(deTipo(v, "proceso", true).some((p) => p.nombre === "Laqueado")).toBe(true);
  });

  it("agregar y quitar pasos acomoda el orden solo", () => {
    const s = (id: number, orden: string) => ({ id, orden, tarea: "", por: "modulo" as const });
    const base = [s(1, "1"), s(2, "2"), s(3, "3A"), s(4, "3B")];
    const nuevo = { id: 9, tarea: "x", por: "modulo" as const };
    const ver = (p: ReturnType<typeof quitarPaso>) => pasosOrdenados(p).map((x) => `${x.id}:${x.orden}`).join(" ");
    expect(ver(agregarDespues(base, 1, nuevo))).toBe("1:1 9:2 2:3 3:4A 4:4B");
    expect(ver(agregarEnSimultaneo(base, 2, nuevo))).toBe("1:1 2:2A 9:2B 3:3A 4:3B");
    expect(ver(agregarEnSimultaneo(base, 3, nuevo))).toBe("1:1 2:2 3:3A 4:3B 9:3C");
    expect(ver(quitarPaso(base, 2))).toBe("1:1 3:2A 4:2B");
    expect(ver(quitarPaso(base, 3))).toBe("1:1 2:2 4:3B");
  });

  it("dice qué falta completar en cada proceso", () => {
    const p = { id: 1, tipo: "proceso" as const, orden: 1, nombre: "x", pasos: [{ id: 1, orden: "1", tarea: "", por: "placa" as const }, { id: 2, orden: "2", tarea: "b", minutos: 0, quien: "Ana", por: "placa" as const, duda: "?" }] };
    expect(textoFalta(faltaDelProceso(p))).toBe("1 sin nombre · 1 sin minutos · 1 sin quién · 1 para confirmar");
    expect(textoFalta(faltaDelProceso({ ...p, pasos: [] }))).toBe("sin pasos");
    expect(textoFalta(faltaDelProceso({ ...p, pasos: [{ ...p.pasos[1], duda: undefined }] }))).toBe("");
    expect([cantidadDe("placa", { placas: 5 }), cantidadDe("m2_melamina", { m2Melamina: 12 })]).toEqual([5, 12]);
  });

  it("los pasos se ordenan por número y letra", () => {
    const s = (id: number, orden: string) => ({ id, orden, tarea: "", por: "modulo" as const });
    expect(pasosOrdenados([s(1, "10"), s(2, "3B"), s(3, "3A"), s(4, "1")]).map((x) => x.orden)).toEqual(["1", "3A", "3B", "10"]);
  });
});
