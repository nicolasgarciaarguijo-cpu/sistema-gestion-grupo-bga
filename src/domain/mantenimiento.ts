// MANTENIMIENTO · MAQUINAS Y HERRAMIENTAS (Nicolas, 2026-10-26). "Cargar un listado de herramientas para
// realizar la tarea, que se sepa con que herramientas contar a la hora de trabajar. Una solapa de
// mantenimiento vinculada con el listado de maquinas que tengamos en stock: cada maquina con su ficha
// (fecha de compra, especificaciones, usos, fecha de mantenimiento preventivo o de reposicion). Las tareas
// de mantenimiento se generan como tareas a las personas idoneas. La idea: saber la disponibilidad de
// herramientas y garantizar que con las existentes se puedan ejecutar todas las tareas, saber el estado de
// las maquinas, hacer los preventivos con control y vincular esas tareas en el cronograma."
//
// Las maquinas y herramientas SON items de Stock (grupos "Maquinas pesadas", "Maquinas manuales" y
// "Herramientas"): el stock es el dueño del item y la cantidad; aca vive su FICHA (estado, compra, planes
// de mantenimiento e historial), por id de stock. Las tareas del catalogo dicen que herramientas
// necesitan; el mantenimiento se programa como una tarea mas del dia (organizacion diaria) de alguien
// idoneo, y al marcarla hecha queda en el historial de la maquina. Funciones puras.

import { puedeHacer, tieneCapacidades, type CategoriaEmpleado } from "./categoriasEmpleado";
import { turnosPorDefecto, type AsignacionDiaria, type TareaDelDia, type TipoTarea } from "./organizacionDiaria";
import { timeToMinutes } from "./attendance";
import type { RutinaTaller } from "./rutinasTaller";

export const GRUPOS_MAQUINAS = ["Maquinas pesadas", "Maquinas livianas", "Maquinas manuales", "Herramientas"];
export const esMaquinaOHerramienta = (item: { group?: string; kind?: string }) =>
  (item.kind || "general") === "general" && GRUPOS_MAQUINAS.includes(String(item.group || ""));

export type EstadoMaquina = "operativa" | "en_mantenimiento" | "a_reparar" | "fuera_de_servicio" | "a_reponer" | "repuesto";
export const ESTADOS_MAQUINA: Array<{ value: EstadoMaquina; label: string; color: string }> = [
  { value: "operativa", label: "Operativa", color: "#16a34a" },
  { value: "en_mantenimiento", label: "En mantenimiento", color: "#d97706" },
  { value: "a_reparar", label: "Rota / a reparar", color: "#ea580c" },
  { value: "fuera_de_servicio", label: "Fuera de servicio", color: "#dc2626" },
  { value: "a_reponer", label: "A reponer", color: "#7c3aed" },
  { value: "repuesto", label: "Sin solución: queda como repuesto", color: "#475569" },
];
export const estadoInfo = (e?: EstadoMaquina) => ESTADOS_MAQUINA.find((x) => x.value === (e || "operativa")) || ESTADOS_MAQUINA[0];

// Un preventivo que se repite: cada N dias desde el ultimo hecho (o en una fecha fija si se carga a mano).
export type PlanMantenimiento = {
  id: number;
  descripcion: string;
  cadaDias: number;
  ultimaFecha?: string; // yyyy-mm-dd: el ultimo hecho
  proximaFecha?: string; // si se fija a mano, manda sobre la cuenta
  // Tarea del catalogo con la que se hace: dice quien es idoneo (sus categorias) y cuanto tarda.
  tareaId?: number | null;
  horas?: number;
  activo?: boolean;
  // Mantenimiento periodico (lo hace la gente) o service (lo hace un tecnico). Ausente = periodico.
  clase?: "periodico" | "service";
};

export type TipoRegistro = "preventivo" | "correctivo" | "reposicion";
export type RegistroMantenimiento = {
  id: number;
  fecha: string;
  tipo: TipoRegistro;
  planId?: number;
  descripcion: string;
  empleadoId?: number;
  empleado?: string;
  costo?: number;
  notas?: string;
  // La tarea del dia de la que salio (cuando se marco hecha en la organizacion diaria).
  tareaDiaId?: number;
  // A cual de las iguales se le hizo (si hay varias).
  unidadId?: number;
};

// VARIAS MAQUINAS IGUALES (Nicolas, 31/12/2026: "puedo tener varias maquinas iguales pero solo una fuera de servicio; tengo que poder
// separar cada maquina"). Lo comun (como se usa, quien la opera, preventivos) es de la ficha; esto es lo de CADA UNA.
export type UnidadMaquina = {
  id: number; // 1, 2, 3...: es su numero
  nombre?: string; // como la llaman ("la del fondo"); sin nombre, "N.º 2"
  estado?: EstadoMaquina;
  nroSerie?: string;
  fechaCompra?: string;
  ubicacionActual?: string;
  notas?: string;
};

export type FichaMaquina = {
  stockItemId: number;
  fechaCompra?: string;
  marca?: string;
  modelo?: string;
  nroSerie?: string;
  proveedor?: string;
  especificaciones?: string;
  usos?: string;
  // Como se usa (pasos y cuidados) y quienes estan autorizados a operarla (26/12/2026). Informativo: la organizacion del dia
  // sigue saliendo de las tareas que domina cada uno.
  comoSeUsa?: string;
  operadores?: number[];
  // Quien la opera si falta el operador, y el grupo de asistencia: los "+1" para dar una mano (Nicolas, 31/12/2026).
  suplenteId?: number;
  asistentes?: number[];
  estado?: EstadoMaquina;
  // Cuando hay (o hubo) mas de una: el estado es el de cada una y el de arriba deja de valer.
  unidades?: UnidadMaquina[];
  fechaReposicion?: string;
  planes: PlanMantenimiento[];
  historial: RegistroMantenimiento[];
  notas?: string;
  // LA FICHA DE LA PLANILLA DE NICOLAS (26/12/2026, "fichas de fabricacion para el sistema.xlsx").
  puestaEnMarcha?: string;
  // Para donde se compro (fabrica, obra o las dos) y donde esta AHORA (sirve para los remitos de salida a obra).
  dondeOpera?: "fabrica" | "obra" | "ambas";
  ubicacionActual?: string;
  valorCompra?: number;
  monedaCompra?: "ARS" | "USD";
  amortizacionAnios?: number;
  // Que tipo de empleados la pueden usar (categorias internas).
  categoriasQueOperan?: number[];
  // Lo de todos los dias: aparece solo en Entrada y salida de fabrica.
  mantenimientoDiario?: Array<{ id: number; que: string; momento: "entrada" | "salida"; controlaId?: number }>;
  repuestos?: string;
  consumibles?: Array<{ id: number; nombre: string; cadaDias?: number }>;
  extras?: Record<string, string>;
};

// UNA PERSONA, UN LUGAR en la maquina: opera, es suplente o da asistencia. Ponerla en uno la saca de los otros; null = la saca.
export type RolEnMaquina = "opera" | "suplente" | "asiste";
export function conPersona(f: FichaMaquina, id: number, rol: RolEnMaquina | null): Pick<FichaMaquina, "operadores" | "suplenteId" | "asistentes"> {
  const sin = (xs?: number[]) => (xs || []).filter((x) => x !== id);
  return {
    operadores: rol === "opera" ? [...sin(f.operadores), id] : sin(f.operadores),
    suplenteId: rol === "suplente" ? id : f.suplenteId === id ? undefined : f.suplenteId,
    asistentes: rol === "asiste" ? [...sin(f.asistentes), id] : sin(f.asistentes),
  };
}

// Amortizacion en linea recta: valor de compra repartido en los años elegidos. Por ahora se muestra en la ficha; todavia NO suma en
// Marcadores ni en los presupuestos (se define con Nicolas).
export function amortizacionMensual(f: Pick<FichaMaquina, "valorCompra" | "amortizacionAnios">): number | null {
  const v = Number(f.valorCompra) || 0;
  const a = Number(f.amortizacionAnios) || 0;
  return v > 0 && a > 0 ? v / (a * 12) : null;
}

// El mantenimiento diario de cada maquina, como rutina de entrada o de salida (se edita en la ficha de la maquina).
export function rutinasDeMaquinas(maquinas: MaquinaStock[], fichas: FichaMaquina[]): RutinaTaller[] {
  return maquinas
    .filter((m) => m.active !== false)
    .flatMap((m) => {
      const f = fichaDe(fichas, m.id);
      if (todasEn(m, f, ["fuera_de_servicio", "a_reponer", "repuesto", "a_reparar"])) return [];
      return (f.mantenimientoDiario || [])
        .filter((x) => x.que.trim())
        .map((x): RutinaTaller => ({
          id: x.id, nombre: `${m.description}: ${x.que.trim()}`, frecuencia: "diaria", horas: 10 / 60, personas: 1, momento: x.momento, clase: "Mantenimiento", stockItemId: m.id,
          // Primero los operadores; el suplente queda atras, para cuando no estan.
          ...(f.operadores?.length ? { quienes: [...f.operadores, ...(f.suplenteId != null ? [f.suplenteId] : [])] } : {}),
          ...(x.controlaId != null ? { controlaId: x.controlaId } : {}),
        }));
    });
}

// ¿ALCANZAN LAS MAQUINAS? Un dia: a que hora se pide una maquina mas veces a la vez que las unidades que hay. Varias personas en la
// misma tarea del mismo trabajo y horario usan una sola.
export type MaquinaPisada = { maquina: string; hay: number; piden: number; desde: string; quienes: string[] };
export function maquinasPisadas(dias: AsignacionDiaria[], tipos: TipoTarea[], maquinas: MaquinaStock[], fichas: FichaMaquina[] = []): MaquinaPisada[] {
  const out: MaquinaPisada[] = [];
  maquinas.forEach((m) => {
    // Las que andan: una fuera de servicio no se puede usar.
    const hay = cuantasAndan(m, fichaDe(fichas, m.id));
    const usos = new Map<string, { desde: number; hasta: number; texto: string; quienes: string[] }>();
    dias.forEach((d) =>
      d.tareas.forEach((t) => {
        if (t.hecha || t.tipoTareaId == null || !(tipos.find((x) => x.id === t.tipoTareaId)?.herramientas || []).includes(m.id)) return;
        const k = [t.jobId ?? d.jobId ?? `p${d.empleadoId}`, t.tipoTareaId, t.desde, t.hasta].join("|");
        const u = usos.get(k) || { desde: timeToMinutes(t.desde) ?? 0, hasta: timeToMinutes(t.hasta) ?? 0, texto: t.desde, quienes: [] };
        u.quienes.push(d.empleado);
        usos.set(k, u);
      })
    );
    let peor: MaquinaPisada | null = null;
    Array.from(usos.values()).forEach((u) => {
      const juntos = Array.from(usos.values()).filter((x) => x.desde <= u.desde && x.hasta > u.desde);
      if (juntos.length > hay && juntos.length > (peor?.piden || 0)) peor = { maquina: m.description, hay, piden: juntos.length, desde: u.texto, quienes: Array.from(new Set(juntos.flatMap((x) => x.quienes))) };
    });
    // Sin ninguna que ande ya lo avisa "herramientas que faltan".
    if (peor && hay > 0) out.push(peor);
  });
  return out;
}

export type MaquinaStock = { id: number; description: string; group: string; quantity: number; company: string; code?: string; active?: boolean; location?: string };

export const fichaVacia = (stockItemId: number): FichaMaquina => ({ stockItemId, planes: [], historial: [] });
export const fichaDe = (fichas: FichaMaquina[], stockItemId: number) => fichas.find((f) => f.stockItemId === stockItemId) || fichaVacia(stockItemId);

// ---- Varias iguales: cada una con lo suyo -------------------------------------------------------------
const cantidadDe = (m: Pick<MaquinaStock, "quantity">) => Math.max(0, Math.floor(Number(m.quantity) || 0));
// Se separan cuando hay mas de una, y quedan separadas aunque despues quede una sola (ya tiene sus datos cargados).
export const vaPorUnidad = (m: Pick<MaquinaStock, "quantity">, f: FichaMaquina) => cantidadDe(m) > 1 || !!f.unidades?.length;
// Las unidades que hay hoy: las cargadas y, hasta completar la cantidad, nuevas operativas. La primera arranca con lo que ya decia la
// ficha. Si se baja la cantidad las de atras no se muestran pero no se pierden (al escribir "12" se pasa por "1").
export function unidadesDe(m: Pick<MaquinaStock, "quantity">, f: FichaMaquina): UnidadMaquina[] {
  const n = cantidadDe(m);
  const out: UnidadMaquina[] = f.unidades?.length
    ? [...f.unidades]
    : [{ id: 1, estado: f.estado, nroSerie: f.nroSerie, fechaCompra: f.fechaCompra, ubicacionActual: f.ubicacionActual }];
  while (out.length < n) out.push({ id: Math.max(0, ...out.map((u) => u.id)) + 1 });
  return out.slice(0, n);
}
export const nombreUnidad = (u: UnidadMaquina) => (u.nombre?.trim() ? `N.º ${u.id} · ${u.nombre.trim()}` : `N.º ${u.id}`);
export const cuantasAndan = (m: Pick<MaquinaStock, "quantity">, f: FichaMaquina) => unidadesDe(m, f).filter((u) => (u.estado || "operativa") === "operativa").length;
const todasEn = (m: MaquinaStock, f: FichaMaquina, estados: EstadoMaquina[]) => {
  const us = unidadesDe(m, f);
  // Sin unidades en Stock vale el estado de la ficha, como siempre.
  return us.length ? us.every((u) => estados.includes(u.estado || "operativa")) : estados.includes(f.estado || "operativa");
};
export function resumenEstado(m: Pick<MaquinaStock, "quantity">, f: FichaMaquina): { texto: string; color: string } {
  const us = unidadesDe(m, f);
  if (us.length <= 1) {
    const e = estadoInfo(us[0] ? us[0].estado : f.estado);
    return { texto: e.label, color: e.color };
  }
  const andan = cuantasAndan(m, f);
  return { texto: andan === us.length ? `Las ${andan} operativas` : `${andan} de ${us.length} operativas`, color: andan === us.length ? "#16a34a" : andan ? "#d97706" : "#dc2626" };
}
// Cambiar algo de una: se guardan todas (las que no se ven por la cantidad quedan atras).
export function conUnidad(m: Pick<MaquinaStock, "quantity">, f: FichaMaquina, id: number, cambios: Partial<UnidadMaquina>): UnidadMaquina[] {
  const visibles = unidadesDe(m, f);
  return [...visibles.map((u) => (u.id === id ? { ...u, ...cambios, id } : u)), ...(f.unidades || []).filter((u) => !visibles.some((v) => v.id === u.id))];
}

const DIA = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const sumarDias = (fecha: string, dias: number) => iso(new Date(new Date(`${fecha}T12:00:00Z`).getTime() + dias * DIA));
export const diasHasta = (fecha: string, hoy: string) => Math.round((new Date(`${fecha}T12:00:00Z`).getTime() - new Date(`${hoy}T12:00:00Z`).getTime()) / DIA);

// Proxima fecha de un preventivo: la fijada a mano o la ultima + cada N dias. Sin ninguna de las dos, no hay fecha.
export function proximaFecha(plan: PlanMantenimiento): string | null {
  if (plan.proximaFecha) return plan.proximaFecha;
  if (plan.ultimaFecha && plan.cadaDias > 0) return sumarDias(plan.ultimaFecha, plan.cadaDias);
  return null;
}

export type Vencimiento = { stockItemId: number; maquina: string; planId: number; plan: PlanMantenimiento; fecha: string | null; dias: number | null };

// Los preventivos de todas las maquinas, los vencidos y sin fecha primero.
export function vencimientosDeMantenimiento(maquinas: MaquinaStock[], fichas: FichaMaquina[], hoy: string): Vencimiento[] {
  const out: Vencimiento[] = [];
  maquinas.forEach((m) => {
    if (m.active === false) return;
    const f = fichaDe(fichas, m.id);
    if (todasEn(m, f, ["a_reponer", "repuesto"])) return;
    f.planes
      .filter((p) => p.activo !== false)
      .forEach((p) => {
        const fecha = proximaFecha(p);
        out.push({ stockItemId: m.id, maquina: m.description, planId: p.id, plan: p, fecha, dias: fecha ? diasHasta(fecha, hoy) : null });
      });
  });
  return out.sort((a, b) => (a.dias ?? -99999) - (b.dias ?? -99999) || a.maquina.localeCompare(b.maquina));
}

export const nivelVencimiento = (dias: number | null): "rojo" | "amarillo" | "verde" | "gris" =>
  dias == null ? "gris" : dias < 0 ? "rojo" : dias <= 7 ? "amarillo" : "verde";

// ---- Disponibilidad: con lo que hay, ¿se pueden hacer todas las tareas? ------------------------------
export type Faltante = { stockItemId: number; nombre: string; motivo: string };

export function motivoNoDisponible(m: MaquinaStock | undefined, ficha: FichaMaquina | undefined): string | null {
  if (!m) return "no está en stock";
  if (m.active === false) return "dada de baja en stock";
  if (!(Number(m.quantity) > 0)) return "sin unidades en stock";
  const f = ficha || fichaVacia(m.id);
  if (cuantasAndan(m, f) > 0) return null;
  const unidades = unidadesDe(m, f);
  const estados = Array.from(new Set(unidades.map((u) => estadoInfo(u.estado).label.toLowerCase())));
  return unidades.length > 1 ? `ninguna de las ${unidades.length} anda (${estados.join(", ")})` : estados[0];
}

export function herramientasFaltantes(herramientaIds: number[] | undefined, maquinas: MaquinaStock[], fichas: FichaMaquina[]): Faltante[] {
  return (herramientaIds || [])
    .map((id) => {
      const m = maquinas.find((x) => x.id === id);
      const motivo = motivoNoDisponible(m, fichas.find((f) => f.stockItemId === id));
      return motivo ? { stockItemId: id, nombre: m?.description || "herramienta borrada", motivo } : null;
    })
    .filter((x): x is Faltante => !!x);
}

export type DisponibilidadTarea = { tareaId: number; nombre: string; faltantes: Faltante[] };
// Las tareas activas que hoy NO se pueden hacer por alguna herramienta que falta o no anda.
export function tareasTrabadasPorHerramientas(tipos: TipoTarea[], maquinas: MaquinaStock[], fichas: FichaMaquina[]): DisponibilidadTarea[] {
  return tipos
    .filter((t) => t.activa !== false)
    .map((t) => ({ tareaId: t.id, nombre: t.nombre, faltantes: herramientasFaltantes(t.herramientas, maquinas, fichas) }))
    .filter((x) => x.faltantes.length > 0);
}

// Que tareas usan cada maquina (para la ficha y para saber que se frena si se rompe).
export const tareasQueUsan = (stockItemId: number, tipos: TipoTarea[]) => tipos.filter((t) => (t.herramientas || []).includes(stockItemId));

// ---- Programar el mantenimiento como tarea del dia de alguien idoneo -----------------------------------
// Idoneos: los que tienen la tarea en sus categorias internas. Si la tarea no esta en ninguna categoria
// todavia, no hay idoneos marcados (se puede elegir igual a cualquiera).
export function idoneosPara<E extends { id: number; categoriasInternas?: number[]; tareasDominadas?: number[] }>(tareaId: number | null | undefined, empleados: E[], categorias: CategoriaEmpleado[]): E[] {
  if (!tareaId) return [];
  return empleados.filter((e) => tieneCapacidades(e.categoriasInternas, e.tareasDominadas) && puedeHacer(e.categoriasInternas, tareaId, categorias, e.tareasDominadas));
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export type ProgramarMantenimiento = {
  fecha: string;
  empleadoId: number;
  empleado: string;
  company: string;
  stockItemId: number;
  maquina: string;
  plan?: PlanMantenimiento; // ausente = correctivo
  descripcion?: string;
  // Cual de las iguales.
  unidad?: UnidadMaquina;
  horas: number;
  nuevoId: () => number;
};

// Suma la tarea al dia de esa persona (si no tenia el dia armado, lo arma en fabrica con los turnos de
// siempre), a continuacion de lo que ya tenia. Devuelve la asignacion a guardar.
export function tareaDeMantenimientoEnElDia(asignaciones: AsignacionDiaria[], p: ProgramarMantenimiento): AsignacionDiaria {
  const previa = asignaciones.find((a) => a.empleadoId === p.empleadoId && a.fecha === p.fecha);
  const base: AsignacionDiaria = previa || {
    id: p.nuevoId(),
    company: p.company,
    fecha: p.fecha,
    empleadoId: p.empleadoId,
    empleado: p.empleado,
    lugar: "fabrica",
    turnos: turnosPorDefecto(p.fecha),
    tareas: [],
  };
  const inicioTurno = timeToMinutes(base.turnos[0]?.desde || "07:30") ?? 450;
  const ultimoFin = Math.max(inicioTurno, ...base.tareas.map((t) => timeToMinutes(t.hasta) ?? 0));
  const duracion = Math.max(15, Math.round((p.horas || 1) * 60));
  const tarea: TareaDelDia = {
    id: p.nuevoId(),
    tipoTareaId: p.plan?.tareaId ?? null,
    descripcion: `Mantenimiento · ${p.maquina}${p.unidad ? ` ${nombreUnidad(p.unidad)}` : ""} · ${p.descripcion || p.plan?.descripcion || "correctivo"}`,
    desde: hhmm(ultimoFin),
    hasta: hhmm(Math.min(ultimoFin + duracion, 23 * 60 + 59)),
    lugar: "fabrica",
    mantenimiento: { stockItemId: p.stockItemId, planId: p.plan?.id, ...(p.unidad ? { unidadId: p.unidad.id } : {}) },
  };
  return { ...base, tareas: [...base.tareas, tarea] };
}

// Al guardar un dia: las tareas de mantenimiento marcadas hechas que todavia no estan en el historial de su
// maquina se registran (y el preventivo corre su ultima fecha; si estaba "en mantenimiento", vuelve a operativa).
export function registrarTareasHechas(fichas: FichaMaquina[], a: AsignacionDiaria, nuevoId: () => number): FichaMaquina[] {
  let out = fichas;
  a.tareas.forEach((t) => {
    if (!t.hecha || !t.mantenimiento) return;
    const { stockItemId, planId, unidadId } = t.mantenimiento;
    const ficha = fichaDe(out, stockItemId);
    if (ficha.historial.some((r) => r.tareaDiaId === t.id)) return;
    const fecha = (t.hechaEn || "").slice(0, 10) || a.fecha;
    const registro: RegistroMantenimiento = {
      id: nuevoId(),
      fecha,
      tipo: planId ? "preventivo" : "correctivo",
      planId,
      descripcion: t.descripcion,
      empleadoId: a.empleadoId,
      empleado: a.empleado,
      tareaDiaId: t.id,
      ...(unidadId != null ? { unidadId } : {}),
    };
    const nueva = registrarMantenimiento(ficha, registro);
    out = out.some((f) => f.stockItemId === stockItemId) ? out.map((f) => (f.stockItemId === stockItemId ? nueva : f)) : [...out, nueva];
  });
  return out;
}

// Asentar un mantenimiento en la ficha (a mano o desde la tarea del dia).
export function registrarMantenimiento(ficha: FichaMaquina, r: RegistroMantenimiento): FichaMaquina {
  const planes = ficha.planes.map((p) =>
    p.id === r.planId && (!p.ultimaFecha || r.fecha >= p.ultimaFecha) ? { ...p, ultimaFecha: r.fecha, proximaFecha: undefined } : p
  );
  if (ficha.unidades?.length) {
    // Por unidad: vuelve a andar la que se atendio. Si no se dijo cual, solo si hay una sola en mantenimiento (no se adivina).
    const enTaller = ficha.unidades.filter((u) => u.estado === "en_mantenimiento");
    const cual = r.unidadId ?? (enTaller.length === 1 ? enTaller[0].id : undefined);
    const unidades = ficha.unidades.map((u) => (u.id === cual && (r.tipo === "reposicion" || u.estado === "en_mantenimiento") ? { ...u, estado: "operativa" as const } : u));
    return { ...ficha, planes, unidades, historial: [...ficha.historial, r].sort((x, y) => y.fecha.localeCompare(x.fecha)) };
  }
  const estado = r.tipo === "reposicion" || ficha.estado === "en_mantenimiento" ? "operativa" : ficha.estado;
  return { ...ficha, planes, estado, historial: [...ficha.historial, r].sort((x, y) => y.fecha.localeCompare(x.fecha)) };
}

// Catalogo de arranque para mantenimiento (grupo de trabajo + tareas), si todavia no existe.
export const TAREAS_MANTENIMIENTO_BASE = ["Mantenimiento preventivo", "Mantenimiento correctivo", "Limpieza y lubricación", "Cambio de cuchillas / afilado"];
