// CRONOGRAMA AUTOMATICO DE FABRICACION (fases 4 y 5, Nicolas 2026-10-26). Junta los trabajos aprobados que tienen sus
// muebles cargados, calcula quien hace cada tarea (domain/presupuestoMuebles: los mejores, lo mas rapido, con la gente
// de De Raiz) y lo pasa al calendario del taller: lunes a viernes de 07:40 a 16:50, con el almuerzo de 13:30 a 14:00
// (8 h 40 por dia, sin sabados ni feriados; las puntas son la entrada y salida de fabrica). Cada trabajo arranca en su fecha de inicio; despues dice si llega a la entrega con la
// holgura (10 dias habiles por defecto, editable por trabajo).
import { calcularMueblesDelPresupuesto, planificarMuebles, unirIntervalos, type AsignacionTarea, type Intervalo, type MaquinaDelTaller, type MuebleDelPresupuesto, type PersonaParaCotizar, type RecursosDelTaller } from "./presupuestoMuebles";
import type { FichaFabrica } from "./procesosFabrica";
import type { TipoMueble } from "./tiposMueble";
import { turnosPorDefecto, type AsignacionDiaria, type TipoTarea } from "./organizacionDiaria";
import type { RubroFabricacion } from "./ganttFabricacion";
import { feriadosDelAnio } from "./feriadosArgentina";

// ENTRADA Y SALIDA DE FABRICA (Nicolas, 26/12/2026): los primeros 10 minutos (07:30 a 07:40) y los ultimos 10 (16:50 a 17:00) son
// para limpieza, orden y mantenimiento diario; la produccion va en el medio. Son 8 h 40: se usa 8,67 porque el plan redondea a dos
// decimales (con 8,6667 quedaban tareas de segundos al dia siguiente).
export const MINUTOS_ENTRADA_SALIDA = 10;
export const HORAS_POR_DIA = 8.67;
const INICIO_MIN = 7 * 60 + 30 + MINUTOS_ENTRADA_SALIDA;
const FIN_MIN = 17 * 60 - MINUTOS_ENTRADA_SALIDA;
const HORAS_HASTA_ALMUERZO = 5.83; // 07:40 a 13:30
const ALMUERZO_DESDE = 13 * 60 + 30;
const ALMUERZO_MIN = 30;
export const HOLGURA_POR_DEFECTO = 10;

const fechaDe = (iso: string) => new Date(`${iso}T12:00:00`);
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// Los feriados nacionales tampoco se trabajan (26/12/2026: el cronograma mandaba tareas al 1 de enero).
const feriadosPorAnio = new Map<string, Set<string>>();
const esFeriado = (fecha: string) => {
  const anio = fecha.slice(0, 4);
  if (!feriadosPorAnio.has(anio)) feriadosPorAnio.set(anio, new Set(feriadosDelAnio(Number(anio)).map((f) => f.iso)));
  return feriadosPorAnio.get(anio)!.has(fecha);
};
export const esHabil = (fecha: string) => {
  const dow = fechaDe(fecha).getDay();
  return dow !== 0 && dow !== 6 && !esFeriado(fecha);
};
export function sumarDias(fecha: string, n: number): string {
  const d = fechaDe(fecha);
  d.setDate(d.getDate() + n);
  return iso(d);
}
// El primer dia habil desde `fecha` (inclusive).
export function primerHabil(fecha: string): string {
  let f = fecha;
  while (!esHabil(f)) f = sumarDias(f, 1);
  return f;
}
// El dia habil numero `n` (0 = el primer habil desde `base`).
export function diaHabil(base: string, n: number): string {
  let f = primerHabil(base);
  for (let i = 0; i < n; i++) f = primerHabil(sumarDias(f, 1));
  return f;
}
// Dias habiles de `desde` a `hasta` (negativo si hasta es antes). Ej.: de lunes a miercoles = 2.
export function diasHabilesEntre(desde: string, hasta: string): number {
  if (desde === hasta) return 0;
  const signo = hasta > desde ? 1 : -1;
  let n = 0;
  let f = desde;
  while (f !== hasta) {
    f = sumarDias(f, signo);
    if (esHabil(f)) n += signo;
  }
  return n;
}
const hhmm = (minutos: number) => {
  const min = Math.round(minutos);
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
};

// Hora de trabajo (desde el arranque del primer dia habil de `base`) -> dia y hora del reloj.
export function relojDe(base: string, horas: number): { fecha: string; hora: string } {
  const dia = Math.floor(horas / HORAS_POR_DIA + 1e-9);
  const dentro = Math.max(0, horas - dia * HORAS_POR_DIA);
  let min = INICIO_MIN + dentro * 60;
  if (dentro >= HORAS_HASTA_ALMUERZO - 1e-6) min += ALMUERZO_MIN; // despues del almuerzo
  return { fecha: diaHabil(base, dia), hora: hhmm(min) };
}
// Un tramo [inicio, fin) de horas de trabajo partido por dia y por el almuerzo.
export function tramosDe(base: string, inicio: number, fin: number): Array<{ fecha: string; desde: string; hasta: string }> {
  const out: Array<{ fecha: string; desde: string; hasta: string }> = [];
  const corteAlmuerzo = HORAS_HASTA_ALMUERZO;
  let t = inicio;
  while (t < fin - 1e-9) {
    const dia = Math.floor(t / HORAS_POR_DIA + 1e-9);
    const enDia = t - dia * HORAS_POR_DIA;
    const limite = dia * HORAS_POR_DIA + (enDia < corteAlmuerzo - 1e-6 ? corteAlmuerzo : HORAS_POR_DIA);
    const hasta = Math.min(fin, limite);
    const a = relojDe(base, t);
    // el final de un tramo que termina justo en el almuerzo o al cierre se muestra como 13:30 / 17:00
    const finMin = INICIO_MIN + (hasta - dia * HORAS_POR_DIA) * 60 + (hasta - dia * HORAS_POR_DIA > corteAlmuerzo + 1e-6 ? ALMUERZO_MIN : 0);
    out.push({ fecha: a.fecha, desde: a.hora, hasta: hhmm(finMin) });
    t = hasta;
  }
  return out;
}

// Hora del reloj de un dia -> hora de trabajo del cronograma (null si el dia no cuenta: antes de `base` o fin de semana).
// Lo de antes de las 07:40 o despues de las 16:50 (entrada y salida) se corta; el almuerzo no suma.
export function horaDeTrabajo(base: string, fecha: string, hhmm: string): number | null {
  if (fecha < base || !esHabil(fecha)) return null;
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h)) return null;
  const min = Math.min(Math.max(h * 60 + (Number.isFinite(m) ? m : 0), INICIO_MIN), FIN_MIN);
  const dentro = min <= ALMUERZO_DESDE ? min - INICIO_MIN : min < ALMUERZO_DESDE + ALMUERZO_MIN ? ALMUERZO_DESDE - INICIO_MIN : min - INICIO_MIN - ALMUERZO_MIN;
  return Math.round((diasHabilesEntre(base, fecha) * HORAS_POR_DIA + Math.min(HORAS_POR_DIA, dentro / 60)) * 100) / 100;
}

// LO QUE YA ESTA OCUPADO EN LA ORGANIZACION DIARIA (Nicolas, 2026-10-27): el cronograma descuenta
// - los dias en obra (el instalador no esta en el taller ese dia),
// - las tareas cargadas a mano (las de los trabajos del cronograma no: ya son parte de su receta y se vuelven a planificar),
// - los mantenimientos (ocupan a la persona y paran la maquina).
export type OcupacionDelTaller = {
  ocupadoPersona: Record<number, Intervalo[]>;
  ocupadoMaquina: Record<number, Intervalo[]>;
  diasEnObra: number;
  tareasAMano: number;
  mantenimientos: number;
};
export function ocupacionDelTaller(base: string, dias: AsignacionDiaria[], jobsDelCronograma: number[]): OcupacionDelTaller {
  const delCrono = new Set(jobsDelCronograma);
  const persona: Record<number, Intervalo[]> = {};
  const maquina: Record<number, Intervalo[]> = {};
  const out = { diasEnObra: 0, tareasAMano: 0, mantenimientos: 0 };
  const sumar = (mapa: Record<number, Intervalo[]>, id: number, iv: Intervalo) => {
    mapa[id] = [...(mapa[id] || []), iv];
  };
  dias.forEach((d) => {
    const ini = horaDeTrabajo(base, d.fecha, "07:30");
    if (ini == null) return;
    if (d.lugar === "obra") {
      out.diasEnObra += 1;
      sumar(persona, d.empleadoId, [ini, ini + HORAS_POR_DIA]);
      return;
    }
    d.tareas.forEach((t) => {
      if (!t.mantenimiento && t.jobId != null && delCrono.has(t.jobId)) return;
      const a = horaDeTrabajo(base, d.fecha, t.desde);
      const b = horaDeTrabajo(base, d.fecha, t.hasta);
      if (a == null || b == null || b <= a) return;
      sumar(persona, d.empleadoId, [a, b]);
      if (t.mantenimiento) {
        out.mantenimientos += 1;
        sumar(maquina, t.mantenimiento.stockItemId, [a, b]);
      } else out.tareasAMano += 1;
    });
  });
  const unir = (m: Record<number, Intervalo[]>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, unirIntervalos([v])])) as Record<number, Intervalo[]>;
  return { ocupadoPersona: unir(persona), ocupadoMaquina: unir(maquina), ...out };
}

// La fabricacion de un trabajo: sus muebles (del presupuesto, o cargados en Fabricacion para los presupuestos viejos),
// desde cuando arranca y la holgura que se le pide.
export type FabricacionDelTrabajo = { muebles?: MuebleDelPresupuesto[]; inicio?: string; holguraDias?: number; notas?: string; extras?: Record<string, string> };

export type TrabajoParaCronograma = {
  jobId: number;
  nombre: string;
  inicio: string; // fecha de inicio en fabrica
  entrega?: string;
  holguraDias?: number;
  muebles: MuebleDelPresupuesto[];
  // materiales cotizados (para las tareas que salen de materiales)
  materiales: Array<{ description: string; qty: number }>;
  // Fichas de procesos y bases, para los muebles armados por su base.
  fichas?: FichaFabrica[];
  // Horas de retrabajo cargadas (fase 6): corren el fin del trabajo.
  horasRetrabajo?: number;
};

export type EstadoEntrega = "llega" | "justo" | "no_llega" | "sin_entrega" | "sin_datos";

export type ResultadoTrabajo = {
  jobId: number;
  nombre: string;
  horasHombre: number;
  incompleto: boolean;
  inicio: string;
  fin?: string; // ultimo dia de trabajo
  entrega?: string;
  holguraDias: number;
  margenDias?: number; // dias habiles entre el fin y la entrega
  estado: EstadoEntrega;
  asignaciones: AsignacionTarea[];
  // Tareas que piden una maquina que hoy no anda: la fecha de fin no es real hasta que vuelva.
  trabadas: Array<{ nombre: string; motivos: string[] }>;
};

export function cronogramaDeTrabajos(
  trabajos: TrabajoParaCronograma[],
  tipos: TipoMueble[],
  tareas: TipoTarea[],
  rubros: RubroFabricacion[],
  personas: PersonaParaCotizar[],
  hoy: string,
  recursos: RecursosDelTaller = {}
): { base: string; trabajos: ResultadoTrabajo[]; asignaciones: AsignacionTarea[]; muebleDeTrabajo: Record<number, number> } {
  const base = primerHabil(hoy);
  // Todos los muebles de todos los trabajos, cada uno liberado en el inicio de su trabajo.
  const calculados = trabajos.flatMap((t) => calcularMueblesDelPresupuesto(t.muebles, tipos, tareas, t.materiales, rubros, t.fichas).muebles);
  const muebleDeTrabajo: Record<number, number> = {};
  const liberacion: Record<number, number> = {};
  trabajos.forEach((t) => {
    const desde = t.inicio > base ? Math.max(0, diasHabilesEntre(base, primerHabil(t.inicio))) * HORAS_POR_DIA : 0;
    t.muebles.forEach((m) => {
      muebleDeTrabajo[m.id] = t.jobId;
      liberacion[m.id] = desde;
    });
  });
  const plan = planificarMuebles(calculados, personas, liberacion, recursos);
  const resultados: ResultadoTrabajo[] = trabajos.map((t) => {
    const ids = new Set(t.muebles.map((m) => m.id));
    const asign = plan.asignaciones.filter((a) => ids.has(a.muebleId));
    const calc = calculados.filter((c) => ids.has(c.mueble.id));
    const horasHombre = Math.round(calc.reduce((s, c) => s + c.horasHombre, 0) * 100) / 100;
    const holguraDias = t.holguraDias ?? HOLGURA_POR_DEFECTO;
    if (!asign.length) {
      return { jobId: t.jobId, nombre: t.nombre, horasHombre, incompleto: true, inicio: t.inicio, entrega: t.entrega, holguraDias, estado: "sin_datos", asignaciones: [], trabadas: [] };
    }
    // Lo que hubo que rehacer se suma al final del trabajo (corre la fecha de fin).
    const finHoras = Math.max(...asign.map((a) => a.fin)) + Math.max(0, t.horasRetrabajo || 0);
    // el ultimo dia en que se trabaja (si termina justo al cierre, es ese dia)
    const fin = relojDe(base, Math.max(0, finHoras - 1e-6)).fecha;
    let estado: EstadoEntrega = "sin_entrega";
    let margenDias: number | undefined;
    if (t.entrega) {
      margenDias = diasHabilesEntre(fin, t.entrega);
      estado = margenDias < 0 ? "no_llega" : margenDias < holguraDias ? "justo" : "llega";
    }
    return {
      jobId: t.jobId,
      nombre: t.nombre,
      horasHombre,
      incompleto: calc.some((c) => c.incompleto),
      inicio: t.inicio,
      fin,
      entrega: t.entrega,
      holguraDias,
      margenDias,
      estado,
      asignaciones: asign,
      trabadas: Array.from(
        asign
          .filter((a) => a.trabadaPor?.length)
          .reduce((m, a) => m.set(a.nombre, Array.from(new Set([...(m.get(a.nombre) || []), ...(a.trabadaPor || [])]))), new Map<string, string[]>())
      ).map(([nombre, motivos]) => ({ nombre, motivos })),
    };
  });
  return { base, trabajos: resultados, asignaciones: plan.asignaciones, muebleDeTrabajo };
}

// El cronograma con lo que ya esta tomado en la organizacion diaria (dias en obra, tareas a mano, mantenimientos) y las maquinas.
// Lo usan el bloque Cronograma automatico, el Gantt del tablero y el calendario por empleado: los tres muestran lo mismo.
export function cronogramaDelTaller(
  trabajos: TrabajoParaCronograma[],
  tipos: TipoMueble[],
  tareas: TipoTarea[],
  rubros: RubroFabricacion[],
  personas: PersonaParaCotizar[],
  hoy: string,
  dias: AsignacionDiaria[],
  maquinas: Array<Omit<MaquinaDelTaller, "ocupado">>
) {
  const ocupacion = ocupacionDelTaller(primerHabil(hoy), dias, trabajos.map((t) => t.jobId));
  const crono = cronogramaDeTrabajos(trabajos, tipos, tareas, rubros, personas, hoy, {
    ocupadoPersona: ocupacion.ocupadoPersona,
    // Con varias iguales, el mantenimiento de una no para a las demas (la que esta parada ya no cuenta en `unidades`).
    maquinas: maquinas.map((m) => ({ ...m, ocupado: (m.unidades || 1) > 1 ? [] : ocupacion.ocupadoMaquina[m.id] || [] })),
    herramientasDeTarea: Object.fromEntries(tareas.filter((t) => t.herramientas?.length).map((t) => [t.id, t.herramientas as number[]])),
  });
  return { ocupacion, crono };
}

// ¿DONDE CONVIENE CRECER? (Nicolas, 26/12/2026: "quiza la maquina es la que me prohibe hacer trabajos simultaneos porque cuento con
// una sola; ver donde nos conviene, crecer en maquinaria o en personal"). Rehace el mismo cronograma sumando UNA unidad de cada
// maquina, o UNA persona igual a cada una de las que hay, y dice cuantos dias antes terminaria todo.
export type Crecimiento = { tipo: "maquina" | "persona"; nombre: string; diasAntes: number };
export function dondeCrecer(
  trabajos: TrabajoParaCronograma[],
  tipos: TipoMueble[],
  tareas: TipoTarea[],
  rubros: RubroFabricacion[],
  personas: PersonaParaCotizar[],
  hoy: string,
  dias: AsignacionDiaria[],
  maquinas: Array<Omit<MaquinaDelTaller, "ocupado">>
): { diasHoy: number; opciones: Crecimiento[] } {
  const fin = (ps: PersonaParaCotizar[], ms: typeof maquinas) =>
    Math.max(0, ...cronogramaDelTaller(trabajos, tipos, tareas, rubros, ps, hoy, dias, ms).crono.asignaciones.map((a) => a.fin)) / HORAS_POR_DIA;
  const hoyDias = fin(personas, maquinas);
  const opciones: Crecimiento[] = [
    ...maquinas
      .filter((m) => m.unidades != null)
      .map((m) => ({ tipo: "maquina" as const, nombre: m.nombre, diasAntes: hoyDias - fin(personas, maquinas.map((x) => (x.id === m.id ? { ...x, unidades: (x.unidades || 1) + 1 } : x))) })),
    ...personas.map((p) => ({ tipo: "persona" as const, nombre: p.nombre, diasAntes: hoyDias - fin([...personas, { ...p, id: -p.id }], maquinas) })),
  ]
    .map((o) => ({ ...o, diasAntes: Math.round(o.diasAntes * 10) / 10 }))
    .filter((o) => o.diasAntes > 0)
    .sort((a, b) => b.diasAntes - a.diasAntes);
  return { diasHoy: Math.round(hoyDias * 10) / 10, opciones };
}

// Las tareas de un trabajo por persona y por dia, listas para la organizacion diaria.
export function tareasPorPersonaYDia(
  base: string,
  asignaciones: AsignacionTarea[],
  nombreMueble: (muebleId: number) => string
): Array<{ personaId: number; fecha: string; desde: string; hasta: string; descripcion: string; tareaId: number }> {
  const out: Array<{ personaId: number; fecha: string; desde: string; hasta: string; descripcion: string; tareaId: number }> = [];
  asignaciones.forEach((a) => {
    const gente = [a.personaId, ...a.ayudantes.map((y) => y.personaId)].filter((x): x is number => x != null);
    (a.tramos?.length ? a.tramos : [[a.inicio, a.fin] as Intervalo]).flatMap(([i, f]) => tramosDe(base, i, f)).forEach((tr) =>
      gente.forEach((personaId) => out.push({ personaId, ...tr, descripcion: `${a.etapa ? `${a.etapa} › ` : ""}${a.nombre} · ${nombreMueble(a.muebleId)}`, tareaId: a.tareaId }))
    );
  });
  return out.sort((x, y) => x.fecha.localeCompare(y.fecha) || x.desde.localeCompare(y.desde));
}

// Vuelca las tareas del cronograma de un trabajo en la organizacion diaria (el dia de cada persona). Si el dia no estaba
// armado, se arma en fabrica con los turnos de siempre. Apretarlo dos veces no duplica (misma tarea, mismo horario).
export function volcarEnOrganizacion(
  asignaciones: AsignacionDiaria[],
  filas: Array<{ personaId: number; fecha: string; desde: string; hasta: string; descripcion: string; tareaId: number }>,
  empleados: Array<{ id: number; name: string; company: string }>,
  jobId: number,
  nuevoId: () => number
): AsignacionDiaria[] {
  const cambiadas = new Map<number, AsignacionDiaria>();
  const buscar = (personaId: number, fecha: string) =>
    Array.from(cambiadas.values()).find((a) => a.empleadoId === personaId && a.fecha === fecha) ||
    asignaciones.find((a) => a.empleadoId === personaId && a.fecha === fecha);
  filas.forEach((f) => {
    const emp = empleados.find((e) => e.id === f.personaId);
    if (!emp) return;
    const previa = buscar(f.personaId, f.fecha);
    const dia: AsignacionDiaria = previa || {
      id: nuevoId(),
      company: emp.company,
      fecha: f.fecha,
      empleadoId: emp.id,
      empleado: emp.name,
      lugar: "fabrica",
      turnos: turnosPorDefecto(f.fecha),
      tareas: [],
    };
    if (dia.tareas.some((t) => t.jobId === jobId && t.desde === f.desde && t.hasta === f.hasta && t.descripcion === f.descripcion)) return;
    cambiadas.set(dia.id, {
      ...dia,
      tareas: [...dia.tareas, { id: nuevoId(), tipoTareaId: f.tareaId > 0 ? f.tareaId : null, descripcion: f.descripcion, desde: f.desde, hasta: f.hasta, lugar: "fabrica", jobId, delPlan: true }],
    });
  });
  return Array.from(cambiadas.values());
}
