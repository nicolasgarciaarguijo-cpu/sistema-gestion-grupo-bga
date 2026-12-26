// Fabricacion (26/12/2026): Gantt por mueble, cierre del dia, entrada y salida, maquinas simultaneas, amortizacion y datos propios.
import { filasDelGantt, trabajosRepartidos } from "./ganttGeneral";
import { desviosDeTiempo, pasarPendientes } from "./cierreDelDia";
import { completarDiaConRutinas, tocaElDia, type CandidatoRutina, type RutinaTaller } from "./rutinasTaller";
import { amortizacionMensual, maquinasPisadas, rutinasDeMaquinas, vencimientosDeMantenimiento, type MaquinaStock } from "./mantenimiento";
import { conExtra, textoDelCampo } from "./camposFicha";
import { relojDe, tramosDe, horaDeTrabajo, HORAS_POR_DIA } from "./cronograma";
import { turnosPorDefecto, type AsignacionDiaria, type TareaDelDia } from "./organizacionDiaria";

const t = (id: number, desde: string, hasta: string, x: Partial<TareaDelDia> = {}): TareaDelDia => ({ id, descripcion: `T${id}`, desde, hasta, jobId: 1, ...x });
const dia = (id: number, fecha: string, empleadoId: number, tareas: TareaDelDia[], x: Partial<AsignacionDiaria> = {}): AsignacionDiaria => ({
  id, company: "De Raíz", fecha, empleadoId, empleado: `E${empleadoId}`, lugar: "fabrica", turnos: turnosPorDefecto(fecha), tareas, ...x,
});
let n = 1000;
const nuevoId = () => ++n;
const minutos = (x: TareaDelDia) => { const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3)); return m(x.hasta) - m(x.desde); };

describe("gantt general", () => {
  const base = { planes: [], rubros: [], nombreMueble: (id: number) => `Mueble ${id}`, hoy: "2027-02-10" };
  it("trabajo repartido: una línea por mueble, con sus etapas y el estadio", () => {
    const dias = [
      dia(1, "2027-02-08", 1, [t(1, "07:40", "10:00", { descripcion: "Corte · Placard", hecha: true, delPlan: true }), t(2, "10:00", "12:00", { descripcion: "Corte · Mesada", delPlan: true })]),
      dia(2, "2027-02-09", 2, [t(3, "07:40", "10:00", { descripcion: "Armado · Placard", delPlan: true })]),
    ];
    const [f] = filasDelGantt({ ...base, trabajos: [{ jobId: 1, nombre: "A", company: "x", inicio: "2027-02-01", entrega: "2027-02-08" }], crono: { base: "2027-02-10", trabajos: [] }, dias });
    expect(f.origen).toBe("organizado");
    expect(f.noLlega).toBe(true);
    const placard = f.renglones.find((r) => r.nombre === "Placard")!;
    expect(placard.etapas.map((e) => e.nombre)).toEqual(["Corte", "Armado"]);
    expect(placard.estadio).toBe("Armado");
    expect(placard.terminadas).toBe(1);
    expect(trabajosRepartidos(dias)).toEqual(new Set([1]));
  });
  it("sin muebles ni plan muestra solo el plazo", () => {
    const [f] = filasDelGantt({ ...base, trabajos: [{ jobId: 2, nombre: "B", company: "x", inicio: "2027-02-01", entrega: "2027-02-05" }], crono: { base: "2027-02-10", trabajos: [] }, dias: [] });
    expect(f).toMatchObject({ origen: "sin_plan", vencida: true, renglones: [], barra: { desde: "2027-02-01", hasta: "2027-02-05" } });
  });
});

describe("cierre del día", () => {
  it("lo pendiente va primero al día siguiente y lo que había se corre; nada se pierde", () => {
    // viernes 12/02 -> lunes 15 (se saltea el fin de semana y a quien no esta)
    const dias = [dia(1, "2027-02-12", 1, [t(1, "07:40", "10:00", { hecha: true }), t(2, "10:00", "12:00")]), dia(2, "2027-02-16", 1, [t(3, "07:40", "13:30")])];
    const r = pasarPendientes("2027-02-12", dias, nuevoId, {}, (_, f) => f === "2027-02-15");
    expect(r.dias.find((d) => d.id === 1)!.tareas.map((x) => x.id)).toEqual([1]);
    const martes = r.dias.find((d) => d.id === 2)!;
    expect(martes.tareas[0]).toMatchObject({ id: 2, desde: "07:40", hasta: "09:40", vieneDe: "2027-02-12" });
    const corrida = martes.tareas.filter((x) => x.descripcion === "T3");
    expect(corrida.map((x) => [x.desde, x.hasta])).toEqual([["09:40", "13:30"], ["14:00", "16:00"]]);
    expect(corrida.reduce((s, x) => s + minutos(x), 0)).toBe(350);
    expect(new Set(martes.tareas.map((x) => x.id)).size).toBe(martes.tareas.length);
    expect(r.pasadas).toHaveLength(1);
  });
  it("respeta cuánto falta, no pasa rutinas y lo que no entra sigue en cadena", () => {
    const dias = [
      dia(1, "2027-02-16", 1, [t(1, "07:40", "10:00"), t(9, "07:30", "07:40", { rutina: { rutinaId: 5 } })]),
      dia(2, "2027-02-17", 1, [t(2, "07:40", "13:30"), t(3, "14:00", "16:50")]),
    ];
    const r = pasarPendientes("2027-02-16", dias, nuevoId, { 1: 30 });
    expect(r.dias.find((d) => d.id === 1)!.tareas.map((x) => x.id)).toEqual([9]);
    const total = (fecha: string) => r.dias.filter((d) => d.fecha === fecha).flatMap((d) => d.tareas).reduce((s, x) => s + minutos(x), 0);
    expect(total("2027-02-17")).toBe(520);
    expect(total("2027-02-18")).toBe(30);
  });
  it("tiempos: sugiere con 3 veces o más y 10% de diferencia", () => {
    const dias = [1, 2, 3].map((i) => dia(i, `2027-02-1${i + 5}`, 1, [t(i, "08:00", "10:00", { hecha: true, tipoTareaId: 7, realMin: 150 })]));
    const tipos = [{ id: 7, nombre: "Corte", horasEstimadas: 2 }];
    expect(desviosDeTiempo(dias, tipos)[0]).toMatchObject({ veces: 3, desvioPct: 25, horasSugeridas: 2.5 });
    expect(desviosDeTiempo(dias.slice(0, 2), tipos)[0].horasSugeridas).toBeUndefined();
  });
});

describe("entrada y salida", () => {
  const gente: CandidatoRutina[] = [
    { id: 1, nombre: "Ana", company: "x", costoHora: 1, ayudante: true },
    { id: 2, nombre: "Beto", company: "x", costoHora: 2, ayudante: false },
  ];
  const r = (id: number, x: Partial<RutinaTaller>): RutinaTaller => ({ id, nombre: `R${id}`, frecuencia: "diaria", horas: 10 / 60, ...x });
  it("usa los 10 minutos de cada punta y reparte entre la gente", () => {
    const res = completarDiaConRutinas("2027-02-16", [r(1, { momento: "entrada" }), r(2, { momento: "entrada" }), r(3, { momento: "entrada" }), r(4, { momento: "salida", quienes: [2] })], gente, [], nuevoId);
    expect(res.puestas.map((p) => [p.empleado, p.desde, p.hasta])).toEqual([["Ana", "07:30", "07:40"], ["Beto", "07:30", "07:40"], ["Ana", "07:30", "07:40"], ["Beto", "16:50", "17:00"]]);
    expect(completarDiaConRutinas("2027-02-16", [r(1, { momento: "entrada" })], gente, res.dias, nuevoId).yaEstaban).toBe(1);
  });
  it("mensual: el primer día elegido del mes", () => {
    const m = r(1, { frecuencia: "mensual", dia: 1 });
    expect(tocaElDia(m, "2027-02-01")).toBe(true);
    expect(tocaElDia(m, "2027-02-08")).toBe(false);
  });
});

describe("máquinas", () => {
  const cnc: MaquinaStock = { id: 1, description: "CNC", group: "Maquinas pesadas", quantity: 1, company: "x" };
  const tipos = [{ id: 7, nombre: "Corte", herramientas: [1] }];
  it("avisa si se pide más veces a la vez que las que hay", () => {
    const dias = [dia(1, "2027-02-16", 1, [t(1, "08:00", "10:00", { tipoTareaId: 7, jobId: 1 })]), dia(2, "2027-02-16", 2, [t(2, "09:00", "11:00", { tipoTareaId: 7, jobId: 2 })])];
    expect(maquinasPisadas(dias, tipos, [cnc])[0]).toMatchObject({ maquina: "CNC", hay: 1, piden: 2, desde: "09:00", quienes: ["E1", "E2"] });
    expect(maquinasPisadas(dias, tipos, [{ ...cnc, quantity: 2 }])).toEqual([]);
  });
  it("el mantenimiento diario va a entrada y salida; el repuesto no vence", () => {
    const f = { stockItemId: 1, historial: [], planes: [{ id: 1, descripcion: "x", cadaDias: 1, ultimaFecha: "2026-01-01" }], mantenimientoDiario: [{ id: 5, que: "limpiar", momento: "salida" as const }] };
    expect(rutinasDeMaquinas([cnc], [f])[0]).toMatchObject({ nombre: "CNC: limpiar", momento: "salida", stockItemId: 1 });
    expect(rutinasDeMaquinas([cnc], [{ ...f, estado: "repuesto" }])).toEqual([]);
    expect(vencimientosDeMantenimiento([cnc], [{ ...f, estado: "repuesto" }], "2027-02-16")).toEqual([]);
  });
  it("amortización en línea recta", () => {
    expect(amortizacionMensual({ valorCompra: 1200, amortizacionAnios: 10 })).toBe(10);
    expect(amortizacionMensual({ valorCompra: 1200 })).toBeNull();
  });
});

it("datos propios: guarda por campo y se muestra según el tipo", () => {
  const e = conExtra(undefined, 3, "2027-02-16");
  expect(textoDelCampo({ id: 3, ficha: "maquina", nombre: "x", tipo: "fecha" }, e)).toBe("16/02/2027");
  expect(conExtra(e, 3, "")).toBeUndefined();
});

it("la producción va de 07:40 a 16:50, con almuerzo, y los horarios vuelven al mismo lugar", () => {
  expect(tramosDe("2027-02-16", 0, HORAS_POR_DIA)).toEqual([{ fecha: "2027-02-16", desde: "07:40", hasta: "13:30" }, { fecha: "2027-02-16", desde: "14:00", hasta: "16:50" }]);
  expect(relojDe("2027-02-16", HORAS_POR_DIA)).toEqual({ fecha: "2027-02-17", hora: "07:40" });
  expect(horaDeTrabajo("2027-02-16", "2027-02-16", "17:00")).toBe(HORAS_POR_DIA);
});
