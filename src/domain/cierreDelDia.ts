// CIERRE DEL DIA (Nicolas, 26/12/2026: "al finalizar cada dia hay que ver que tareas se terminaron y cuales no; las que no, se pasan al
// dia siguiente y se corrige el plan del dia siguiente. Y ahi sacamos conclusiones de tiempos"). Funciones puras.
import { esHabil, sumarDias } from "./cronograma";
import { minutosReales, turnosPorDefecto, type AsignacionDiaria, type TareaDelDia, type TipoTarea } from "./organizacionDiaria";
import { timeToMinutes } from "./attendance";

const mins = (s: string) => timeToMinutes(s) ?? 0;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const minutosPlanificados = (t: Pick<TareaDelDia, "desde" | "hasta">) => {
  const a = mins(t.desde);
  const b = mins(t.hasta);
  const almuerzo = Math.max(0, Math.min(b, 14 * 60) - Math.max(a, 13 * 60 + 30));
  return Math.max(0, b - a - almuerzo);
};
// Horario de produccion: entre la entrada y la salida, sin el almuerzo.
const TRAMOS: Array<[number, number]> = [[7 * 60 + 40, 13 * 60 + 30], [14 * 60, 16 * 60 + 50]];

// Pone `minutos` de una tarea desde `cursor`, saltando el almuerzo y lo fijo del dia. Devuelve los pedazos y lo que no entro.
function acomodar(cursor: number, minutos: number, fijos: Array<[number, number]>): { pedazos: Array<[number, number]>; resto: number; cursor: number } {
  const pedazos: Array<[number, number]> = [];
  let resto = minutos;
  let cur = cursor;
  TRAMOS.forEach(([ini, fin]) => {
    if (resto <= 0) return;
    let t = Math.max(cur, ini);
    [...fijos.filter(([a, b]) => b > ini && a < fin), [fin, fin] as [number, number]].forEach(([a, b]) => {
      const hasta = Math.min(fin, a, t + resto);
      if (resto > 0 && hasta > t) {
        pedazos.push([t, hasta]);
        resto -= hasta - t;
        t = hasta;
      }
      if (resto > 0) t = Math.max(t, b);
    });
    cur = Math.max(cur, t);
  });
  return { pedazos, resto, cursor: cur };
}

export type ResultadoCierre = { dias: AsignacionDiaria[]; pasadas: Array<{ empleado: string; descripcion: string; a: string }> };

// Lo que no se termino en `fecha` va PRIMERO al proximo dia habil de esa persona en fabrica (salteando dias en obra o en que se sabe que
// no esta) y lo que ya tenia se corre; lo que no entra sigue al dia siguiente, en cadena. Las rutinas de entrada, salida y limpieza no se
// pasan (se repiten solas). `faltan`: minutos que quedan de cada tarea (ausente = toda).
export function pasarPendientes(
  fecha: string,
  dias: AsignacionDiaria[],
  nuevoId: () => number,
  faltan: Record<number, number> = {},
  noEsta: (empleadoId: number, fecha: string) => boolean = () => false
): ResultadoCierre {
  const cambiados: AsignacionDiaria[] = [];
  const pasadas: ResultadoCierre["pasadas"] = [];
  dias.filter((d) => d.fecha === fecha).forEach((d) => {
    const pendientes = d.tareas.filter((t) => !t.hecha && !t.rutina);
    if (!pendientes.length) return;
    cambiados.push({ ...d, tareas: d.tareas.filter((t) => !pendientes.includes(t)) });
    let cola: Array<{ t: TareaDelDia; minutos: number; nueva: boolean }> = [...pendientes]
      .sort((a, b) => a.desde.localeCompare(b.desde))
      .map((t) => ({ t: { ...t, vieneDe: t.vieneDe || fecha }, minutos: Math.max(5, Math.round(faltan[t.id] ?? minutosPlanificados(t))), nueva: true }));
    let f = fecha;
    for (let i = 0; i < 180 && cola.length; i++) {
      f = sumarDias(f, 1);
      if (!esHabil(f) || noEsta(d.empleadoId, f)) continue;
      const previo = dias.find((x) => x.empleadoId === d.empleadoId && x.fecha === f);
      if (previo?.lugar === "obra") continue;
      const base: AsignacionDiaria = previo || { id: nuevoId(), company: d.company, fecha: f, empleadoId: d.empleadoId, empleado: d.empleado, lugar: "fabrica", turnos: turnosPorDefecto(f), tareas: [] };
      // Quedan donde estan: lo hecho, las rutinas y los mantenimientos programados.
      const quietas = base.tareas.filter((t) => t.hecha || t.rutina || t.mantenimiento);
      const fijos = quietas.map((t): [number, number] => [mins(t.desde), mins(t.hasta)]).sort((a, b) => a[0] - b[0]);
      const propias = base.tareas
        .filter((t) => !quietas.includes(t))
        .sort((a, b) => a.desde.localeCompare(b.desde))
        .map((t) => ({ t, minutos: minutosPlanificados(t), nueva: false }));
      const siguiente: typeof cola = [];
      const puestas: TareaDelDia[] = [];
      let cursor = 0;
      [...cola, ...propias].forEach((x) => {
        // Lo que ya estaba en el dia no se adelanta: solo se corre si lo pisan.
        const r = acomodar(x.nueva ? cursor : Math.max(cursor, mins(x.t.desde)), x.minutos, fijos);
        cursor = Math.max(cursor, r.cursor);
        r.pedazos.forEach(([a, b], k) => puestas.push({ ...x.t, id: k === 0 ? x.t.id : nuevoId(), desde: hhmm(a), hasta: hhmm(b) }));
        if (r.pedazos.length && x.nueva && x.t.vieneDe === fecha) pasadas.push({ empleado: d.empleado, descripcion: x.t.descripcion || "Tarea", a: f });
        if (r.resto > 0) siguiente.push({ t: r.pedazos.length ? { ...x.t, id: nuevoId() } : x.t, minutos: r.resto, nueva: true });
      });
      cola = siguiente;
      cambiados.push({ ...base, tareas: [...quietas, ...puestas].sort((a, b) => a.desde.localeCompare(b.desde)) });
    }
  });
  return { dias: cambiados, pasadas };
}

// ---- PREVISTO CONTRA REAL: ¿hay que alargar o acortar el tiempo de una tarea? ---------------------------------------------------
export type DesvioTarea = { tareaId: number; nombre: string; veces: number; previstoMin: number; realMin: number; desvioPct: number; horasHoy?: number; horasSugeridas?: number };
// Con menos veces que estas no se sugiere cambiar nada: un dia malo no es una tendencia.
export const VECES_MINIMAS = 3;
export function desviosDeTiempo(dias: AsignacionDiaria[], tipos: TipoTarea[]): DesvioTarea[] {
  const m = new Map<number, { veces: number; p: number; r: number }>();
  dias.forEach((d) =>
    d.tareas.forEach((t) => {
      // Solo cuenta lo confirmado al cerrar el dia: la hora en que se tildo la casilla no dice cuanto tardo.
      if (!t.hecha || t.tipoTareaId == null || t.rutina || t.realMin == null) return;
      const p = minutosPlanificados(t);
      const r = minutosReales(t, d.fecha);
      if (!p || r == null) return;
      const x = m.get(t.tipoTareaId) || { veces: 0, p: 0, r: 0 };
      m.set(t.tipoTareaId, { veces: x.veces + 1, p: x.p + p, r: x.r + r });
    })
  );
  return Array.from(m.entries())
    .map(([tareaId, x]) => {
      const tipo = tipos.find((t) => t.id === tareaId);
      const desvioPct = Math.round((x.r / x.p - 1) * 100);
      const horasHoy = tipo?.horasEstimadas;
      return {
        tareaId, nombre: tipo?.nombre || "tarea borrada", veces: x.veces, previstoMin: x.p, realMin: x.r, desvioPct, horasHoy,
        ...(horasHoy && x.veces >= VECES_MINIMAS && Math.abs(desvioPct) >= 10 ? { horasSugeridas: Math.round(horasHoy * (x.r / x.p) * 100) / 100 } : {}),
      };
    })
    .sort((a, b) => Math.abs(b.desvioPct) - Math.abs(a.desvioPct));
}
