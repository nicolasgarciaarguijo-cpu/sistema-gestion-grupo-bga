// FICHA DEL MUEBLE (Nicolas, 26/12/2026): "lo primero que tenemos que seleccionar es la base del mueble... los procesos se comparten, no
// tengo que reescribir siempre los mismos, pero tengo que tener la opcion de adicionar". La misma ficha nace en el presupuesto y sigue en
// fabricacion. Las bases elegidas traen sus procesos (compartidos: se cargan una sola vez en Datos de base); en el mueble se guarda SOLO lo
// que es distinto: los que se agregan, los que se quitan y los pasos que cambian en ese mueble.
import type { MuebleDelPresupuesto } from "./presupuestoMuebles";
import type { TareaCalculada } from "./tiposMueble";
import {
  CANTIDADES, cantidadDe, deTipo, pasosOrdenados,
  type CantidadesProyecto, type ClaveCantidad, type FichaBase, type FichaFabrica, type FichaProceso, type PasoProceso, type Unidad,
} from "./procesosFabrica";

export type FichaMueble = {
  bases: number[];
  procesosDeMas?: number[];
  procesosQuitados?: number[];
  // Pasos de un proceso cambiados solo en este mueble (id de proceso → pasos). Ausente = los del proceso compartido.
  pasosPropios?: Record<number, PasoProceso[]>;
  // Lo que lleva UN mueble; se multiplica por la cantidad.
  cantidades?: CantidadesProyecto;
  notas?: string;
};

// ---- Procesos de cada base ----
// El mueble de melamina es la base; laqueado y enchapado le suman lo suyo. Madera maciza: su planilla no dice que procesos lleva.
const DEL_MUEBLE_BASE = [101, 102, 103, 104];
const PROCESOS_POR_BASE: Record<number, number[]> = { 201: DEL_MUEBLE_BASE, 202: [...DEL_MUEBLE_BASE, 106], 203: [...DEL_MUEBLE_BASE, 105, 106], 204: [] };
export const procesosDeLaBase = (b: FichaBase): number[] => b.procesos ?? PROCESOS_POR_BASE[b.id] ?? DEL_MUEBLE_BASE;
export const basesParaElegir = (fichas: FichaFabrica[]) => deTipo(fichas, "base").filter((b) => !b.combinacion);
export const basesDelMueble = (f: FichaMueble, fichas: FichaFabrica[]) => deTipo(fichas, "base", true).filter((b) => f.bases.includes(b.id));

export type ProcesoDelMueble = { proceso: FichaProceso; deBases: string[]; ajustado: boolean };
// Los procesos del mueble en orden de fabricacion: por etapa y, dentro, por su lugar en la lista. Un proceso de varias bases va una vez.
export function procesosDelMueble(f: FichaMueble, fichas: FichaFabrica[]): ProcesoDelMueble[] {
  const bases = basesDelMueble(f, fichas);
  const etapas = deTipo(fichas, "etapa", true);
  const etapaDe = (p: FichaProceso) => etapas.find((e) => e.id === p.etapaId)?.orden ?? 99;
  return deTipo(fichas, "proceso", true)
    .map((p) => ({ p, deBases: p.oculta ? [] : bases.filter((b) => procesosDeLaBase(b).includes(p.id)).map((b) => b.nombre) }))
    .filter(({ p, deBases }) => (deBases.length > 0 && !f.procesosQuitados?.includes(p.id)) || !!f.procesosDeMas?.includes(p.id))
    .sort((a, b) => etapaDe(a.p) - etapaDe(b.p) || a.p.orden - b.p.orden)
    .map(({ p, deBases }) => {
      const propios = f.pasosPropios?.[p.id];
      return { proceso: propios ? { ...p, pasos: propios } : p, deBases, ajustado: !!propios };
    });
}
export const nombreDeLaBase = (f: FichaMueble, fichas: FichaFabrica[]) => basesDelMueble(f, fichas).map((b) => b.nombre).join(" + ");
export const nombreDelMueble = (m: MuebleDelPresupuesto, tipos: Array<{ id: number; nombre: string }>, fichas: FichaFabrica[] = []) =>
  m.nombre || (m.ficha ? nombreDeLaBase(m.ficha, fichas) : tipos.find((t) => t.id === m.tipoMuebleId)?.nombre) || "mueble";

// ---- Cantidades ----
export function cantidadesPorMuebles(c: CantidadesProyecto | undefined, cuantos: number): CantidadesProyecto {
  const k = Math.max(0, Number(cuantos) || 0);
  const out: CantidadesProyecto = { modulos: (c?.modulos || []).map((m) => ({ ...m, cantidad: (Number(m.cantidad) || 0) * k })) };
  CANTIDADES.forEach(({ clave }) => { if (c?.[clave] != null) out[clave] = Number(c[clave]) * k; });
  return out;
}
const CLAVE_DE: Partial<Record<Unidad, ClaveCantidad>> = {
  placa: "placas", primera_placa: "placas", placa_siguiente: "placas", pieza_manual: "piezasManual", mecanizado: "mecanizados",
  pieza_pegadora: "piezasPegadora", canto_maquina: "cantoMaquina", canto_manual: "cantoManual", m2_melamina: "m2Melamina", m2_laqueado: "m2Laqueado", m2_enchapado: "m2Enchapado",
};
const DE_MODULOS: Unidad[] = ["modulo", "puerta", "bisagra", "cajon", "puerta_cajon", "frente"];
// Que cantidades piden los procesos de este mueble: solo esas se cargan.
export function cantidadesQuePide(procesos: ProcesoDelMueble[]): { claves: ClaveCantidad[]; modulos: boolean } {
  const por = new Set(procesos.flatMap((x) => x.proceso.pasos.map((s) => s.por)));
  const claves = new Set(Array.from(por).map((u) => CLAVE_DE[u]).filter(Boolean));
  return { claves: CANTIDADES.map((x) => x.clave).filter((k) => claves.has(k)), modulos: DE_MODULOS.some((u) => por.has(u)) };
}

// ---- Que falta para presupuestar y fabricar bien. Vacio = falta cargar; 0 = no lleva ----
export function faltaDelMueble(m: MuebleDelPresupuesto, fichas: FichaFabrica[]): string[] {
  const f = m.ficha;
  if (!f) return [];
  const bases = basesDelMueble(f, fichas);
  if (!bases.length) return ["Elegir la base del mueble"];
  const procesos = procesosDelMueble(f, fichas);
  const todos = deTipo(fichas, "proceso", true);
  const out: string[] = [];
  bases.forEach((b) => {
    const suyos = procesosDeLaBase(b);
    if (!suyos.length) out.push(`Base ${b.nombre}: no tiene procesos cargados`);
    todos.filter((p) => p.oculta && suyos.includes(p.id) && !f.procesosDeMas?.includes(p.id) && !f.procesosQuitados?.includes(p.id)).forEach((p) => out.push(`Base ${b.nombre}: el proceso "${p.nombre}" está quitado`));
  });
  const pide = cantidadesQuePide(procesos);
  const vacias = pide.claves.filter((k) => f.cantidades?.[k] == null).map((k) => CANTIDADES.find((x) => x.clave === k)!.label);
  if (vacias.length) out.push(`Cantidades: ${vacias.join(", ")}`);
  if (pide.modulos && !f.cantidades?.modulos?.length) out.push("Cargar los módulos con sus puertas y cajones");
  procesos.forEach(({ proceso }) => {
    // Un paso cuya cantidad es 0 no se hace: no se pide completarlo.
    const van = proceso.pasos.filter((s) => cantidadDe(s.por, f.cantidades) > 0 || (CLAVE_DE[s.por] && f.cantidades?.[CLAVE_DE[s.por]!] == null));
    const sinMinutos = van.filter((s) => s.minutos == null).length;
    const sinQuien = van.filter((s) => (s.personas ?? 1) > 0 && !(s.quien || "").trim()).length;
    if (!proceso.pasos.length) out.push(`${proceso.nombre}: sin pasos`);
    if (sinMinutos) out.push(`${proceso.nombre}: ${sinMinutos} paso${sinMinutos === 1 ? "" : "s"} sin minutos`);
    if (sinQuien) out.push(`${proceso.nombre}: ${sinQuien} paso${sinQuien === 1 ? "" : "s"} sin quién`);
  });
  return Array.from(new Set(out));
}

// ---- Los puestos ("Encargado de grupo / 2.º al mando") ----
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const puestosDeQuien = (quien?: string) => (quien || "").split(/[/+]/).map(normal).filter(Boolean);
export const puestosDelEmpleado = (fichas: FichaFabrica[], empleadoId: number): string[] => {
  const p = deTipo(fichas, "persona").find((x) => x.empleadoId === empleadoId);
  return deTipo(fichas, "puesto").filter((x) => p?.puestos.includes(x.id)).map((x) => normal(x.nombre));
};

// ---- Las tareas del mueble, para la cuenta de horas, el presupuesto y el Gantt ----
// Los procesos van uno detras del otro; adentro, mismo numero con distinta letra a la vez. Dos pasos con el mismo orden y la misma gente
// son uno detras del otro: se juntan.
export function tareasDeLaFicha(m: MuebleDelPresupuesto, fichas: FichaFabrica[]): TareaCalculada[] {
  if (!m.ficha) return [];
  const c = cantidadesPorMuebles(m.ficha.cantidades, m.cantidad);
  const out = new Map<string, TareaCalculada>();
  procesosDelMueble(m.ficha, fichas).forEach(({ proceso }, i) => {
    pasosOrdenados(proceso.pasos).forEach((s) => {
      const cantidad = cantidadDe(s.por, c);
      if (!cantidad) return;
      const personas = Math.max(0, Math.round(s.personas ?? 1));
      const horas = Math.round(((Math.max(0, s.minutos || 0) * cantidad) / 60) * 10000) / 10000;
      const clave = [i, s.orden, s.quien || "", personas].join("|");
      const previa = out.get(clave);
      if (previa) {
        const suma = previa.horas + horas;
        out.set(clave, { ...previa, nombre: `${previa.nombre} + ${s.tarea}`, horas: suma, horasHombre: suma * personas, horasPorUnidad: suma, sinTiempo: previa.sinTiempo || s.minutos == null });
        return;
      }
      out.set(clave, {
        renglonId: s.id, tareaId: -Math.abs(s.id), nombre: s.tarea || "Paso sin nombre", paso: (i + 1) * 1000 + (parseInt(s.orden, 10) || 0), etiqueta: `${i + 1}.${s.orden}`,
        unidad: "u", cantidad: 1, ajustada: false, horasPorUnidad: horas, horas, personas, horasHombre: horas * personas, sinTiempo: s.minutos == null, sinMaterial: false,
        etapa: proceso.nombre || "Proceso", quien: s.quien || "", puestos: puestosDeQuien(s.quien), ...(personas === 0 ? { sola: true } : {}),
      });
    });
  });
  return Array.from(out.values());
}
