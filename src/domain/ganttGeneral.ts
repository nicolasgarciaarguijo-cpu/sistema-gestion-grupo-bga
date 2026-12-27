// GANTT GENERAL DE FABRICACION (Nicolas, 26/12/2026: "tablero general de fabricacion, esto tiene que ser un Gantt, y en base a
// todos los muebles que se esten fabricando se va armando"). Un renglon por trabajo abierto y, al abrirlo, sus muebles con sus
// tareas. No guarda nada: junta lo que ya hay, en este orden:
//   1. organizado: sus tareas ya estan repartidas en la organizacion diaria (fechas reales y lo hecho);
//   2. muebles: lo que propone el cronograma automatico con los muebles cargados;
//   3. rubros: el plan por rubros (trabajos sin muebles);
//   4. sin_plan: solo se sabe el plazo (inicio y entrega).
import { relojDe, type ResultadoTrabajo } from "./cronograma";
import { finSugerido, type PlanFabricacion, type RubroFabricacion } from "./ganttFabricacion";
import type { AsignacionDiaria, TareaDelDia } from "./organizacionDiaria";

export type Barra = { desde: string; hasta: string };
// Una etapa (tarea) dentro de la linea de un mueble.
export type EtapaGantt = { nombre: string; barra: Barra; gente: string[]; hechas: number; total: number };
// La linea de tiempo de un mueble: sus etapas intercaladas y en que estadio esta.
export type RenglonGantt = { clave: string; nombre: string; barra: Barra; etapas: EtapaGantt[]; estadio: string; terminadas: number };
export type OrigenGantt = "organizado" | "muebles" | "rubros" | "sin_plan";
export type FilaGantt = {
  jobId: number;
  nombre: string;
  company: string;
  origen: OrigenGantt;
  barra: Barra;
  entrega?: string;
  // La entrega ya paso y el trabajo sigue abierto.
  vencida: boolean;
  // Con lo planificado termina despues de la entrega.
  noLlega: boolean;
  hechas: number;
  total: number;
  renglones: RenglonGantt[];
  // Lo que falta cargar en las fichas de sus muebles.
  faltan?: string[];
};
export type TrabajoDelGantt = { jobId: number; nombre: string; company: string; inicio: string; entrega?: string };

const unir = (barras: Barra[]): Barra => ({
  desde: barras.reduce((m, b) => (b.desde < m ? b.desde : m), barras[0].desde),
  hasta: barras.reduce((m, b) => (b.hasta > m ? b.hasta : m), barras[0].hasta),
});
// La linea de un mueble con sus etapas en orden; el estadio es la primera que no esta terminada.
const renglon = (clave: string, nombre: string, etapas: EtapaGantt[]): RenglonGantt => {
  const enOrden = [...etapas].sort((a, b) => a.barra.desde.localeCompare(b.barra.desde));
  const pendiente = enOrden.find((e) => e.hechas < e.total);
  return { clave, nombre, barra: unir(enOrden.map((e) => e.barra)), etapas: enOrden, estadio: pendiente ? pendiente.nombre : "Terminado", terminadas: enOrden.filter((e) => e.hechas >= e.total).length };
};
const unicos = (xs: string[]) => Array.from(new Set(xs.filter(Boolean)));

export function filasDelGantt(p: {
  trabajos: TrabajoDelGantt[];
  crono: { base: string; trabajos: ResultadoTrabajo[] };
  planes: PlanFabricacion[];
  rubros: RubroFabricacion[];
  dias: AsignacionDiaria[];
  nombreMueble: (muebleId: number) => string;
  hoy: string;
  feriados?: Set<string>;
}): FilaGantt[] {
  const { base } = p.crono;
  const enElDia = new Map<number, Array<{ fecha: string; empleado: string; t: TareaDelDia }>>();
  p.dias.forEach((d) =>
    d.tareas.forEach((t) => {
      const jobId = t.jobId ?? d.jobId;
      if (jobId == null || t.mantenimiento || t.rutina) return;
      enElDia.set(jobId, [...(enElDia.get(jobId) || []), { fecha: d.fecha, empleado: d.empleado, t }]);
    })
  );
  return p.trabajos
    .map((tr): FilaGantt => {
      const reales = enElDia.get(tr.jobId) || [];
      const r = p.crono.trabajos.find((x) => x.jobId === tr.jobId);
      const asign = r?.asignaciones || [];
      const rubros = (p.planes.find((x) => x.jobId === tr.jobId)?.rubros || []).filter((x) => x.desde);
      // Ya repartido en la gente: mandan las fechas y lo hecho del dia a dia. Sin muebles ni rubros, lo que haya cargado.
      const repartido = reales.some((x) => x.t.delPlan) || (reales.length > 0 && !asign.length && !rubros.length);
      const barrasReales = reales.map((x) => ({ desde: x.fecha, hasta: x.fecha }));
      let origen: OrigenGantt = "sin_plan";
      let renglones: RenglonGantt[] = [];
      if (repartido) {
        origen = "organizado";
        // La descripcion viene "Tarea · Mueble" (domain/cronograma). Lo cargado a mano sin mueble va junto.
        const porMueble = new Map<string, Map<string, typeof reales>>();
        reales.forEach((x) => {
          const d = x.t.descripcion || "Tarea";
          const corte = x.t.delPlan ? d.lastIndexOf(" · ") : -1;
          const mueble = corte > 0 ? d.slice(corte + 3) : "Otras tareas";
          // De una ficha de mueble ("Proceso › paso"): la etapa es el proceso.
          const tarea = (corte > 0 ? d.slice(0, corte) : d).split(" › ")[0];
          const etapas = porMueble.get(mueble) || new Map<string, typeof reales>();
          etapas.set(tarea, [...(etapas.get(tarea) || []), x]);
          porMueble.set(mueble, etapas);
        });
        renglones = Array.from(porMueble.entries()).map(([mueble, etapas]) =>
          renglon(
            `d${mueble}`,
            mueble,
            Array.from(etapas.entries()).map(([nombre, xs]) => ({
              nombre,
              barra: unir(xs.map((x) => ({ desde: x.fecha, hasta: x.fecha }))),
              gente: unicos(xs.map((x) => x.empleado)),
              hechas: xs.filter((x) => x.t.hecha).length,
              total: xs.length,
            }))
          )
        );
      } else if (asign.length) {
        origen = "muebles";
        renglones = Array.from(new Set(asign.map((a) => a.muebleId))).map((muebleId) =>
          renglon(
            `m${muebleId}`,
            p.nombreMueble(muebleId),
            Array.from(
              asign
                .filter((a) => a.muebleId === muebleId)
                .sort((a, b) => a.inicio - b.inicio)
                // Los pasos de un mismo proceso van en una sola etapa.
                .reduce((m, a) => m.set(a.etapa || `t${a.renglonId}`, [...(m.get(a.etapa || `t${a.renglonId}`) || []), a]), new Map<string, typeof asign>())
                .values()
            ).map((xs) => ({
              nombre: xs[0].etapa || xs[0].nombre,
              barra: unir(xs.map((a) => ({ desde: relojDe(base, a.inicio).fecha, hasta: relojDe(base, Math.max(a.inicio, a.fin - 0.01)).fecha }))),
              gente: unicos(xs.flatMap((a) => [a.personaId != null ? a.persona : "", ...a.ayudantes.map((y) => y.persona)])),
              hechas: 0,
              total: 1,
            }))
          )
        );
      } else if (rubros.length) {
        origen = "rubros";
        renglones = rubros.map((x) => {
          const nombre = p.rubros.find((y) => y.id === x.rubroId)?.nombre || "Rubro";
          return renglon(`r${x.rubroId}`, nombre, [
            { nombre: x.tarea || nombre, barra: { desde: x.desde!, hasta: x.hasta || finSugerido(x, p.feriados) || x.desde! }, gente: x.personas ? [`${x.personas} persona${x.personas === 1 ? "" : "s"}`] : [], hechas: x.hecho ? 1 : 0, total: 1 },
          ]);
        });
      }
      renglones.sort((a, b) => a.barra.desde.localeCompare(b.barra.desde));
      const barra =
        origen === "sin_plan"
          ? { desde: tr.inicio, hasta: tr.entrega && tr.entrega > tr.inicio ? tr.entrega : tr.inicio }
          : unir([...renglones.map((x) => x.barra), ...barrasReales]);
      return {
        jobId: tr.jobId,
        nombre: tr.nombre,
        company: tr.company,
        origen,
        barra,
        entrega: tr.entrega,
        vencida: !!tr.entrega && tr.entrega < p.hoy,
        noLlega: origen !== "sin_plan" && !!tr.entrega && barra.hasta > tr.entrega,
        hechas: reales.filter((x) => x.t.hecha).length,
        total: reales.length,
        renglones,
      };
    })
    .sort((a, b) => (a.entrega || "9999").localeCompare(b.entrega || "9999") || a.nombre.localeCompare(b.nombre));
}

// Los trabajos que ya se pasaron a la gente: no se vuelven a proponer (sus tareas ocupan a su gente en el cronograma de los demas).
export const trabajosRepartidos = (dias: AsignacionDiaria[]): Set<number> =>
  new Set(dias.flatMap((d) => d.tareas.filter((t) => t.delPlan && t.jobId != null).map((t) => t.jobId as number)));

// Lo que propone el cronograma para cada persona y dia de los trabajos que todavia no se repartieron.
export type TareaPropuesta = { jobId: number; personaId: number; fecha: string; desde: string; hasta: string; descripcion: string; tareaId: number };
