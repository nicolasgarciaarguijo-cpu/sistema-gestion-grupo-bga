// ORGANIZACION DIARIA · LA SEMANA POR EMPLEADO (Nicolas, 26/12/2026: "un calendario donde dia a dia cada empleado va a tener las
// tareas que tiene que realizar para llegar a tiempo"). Un renglon por persona y una columna por dia, con sus tareas adentro. Lo que
// propone el cronograma y todavia no se paso se ve punteado: se confirma por trabajo, nunca se carga solo.
import React from "react";
import type { AsignacionDiaria, EstadoPresencia } from "../domain/organizacionDiaria";
import type { TareaPropuesta } from "../domain/ganttGeneral";
import { esHabil, sumarDias } from "../domain/cronograma";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const celda: React.CSSProperties = { border: "1px solid #e2e8f0", padding: 4, verticalAlign: "top", fontSize: 11.5 };

export function SemanaPorEmpleado({
  lunes,
  hoy,
  dia,
  empleados,
  asignaciones,
  propuestas,
  trabajos,
  presencia,
  onElegirDia,
  onAbrir,
  onPasar,
}: {
  lunes: string;
  hoy: string;
  dia: string;
  empleados: Array<{ id: number; name: string; grupo?: string }>;
  asignaciones: AsignacionDiaria[];
  propuestas: TareaPropuesta[];
  trabajos: Array<{ id: number; budgetNumber: string; client: string; entrega?: string }>;
  presencia: (empleadoId: number, fecha: string) => EstadoPresencia;
  onElegirDia: (fecha: string) => void;
  onAbrir: (empleadoId: number, fecha: string) => void;
  onPasar?: (jobId: number) => void;
}) {
  const fechas = DIAS.map((_, i) => sumarDias(lunes, i));
  const trabajo = (id?: number | null) => trabajos.find((t) => t.id === id);
  const deLaSemana = propuestas.filter((p) => p.fecha >= fechas[0] && p.fecha <= fechas[5]);
  const conPropuesta = Array.from(new Set(propuestas.map((p) => p.jobId)));
  return (
    <div data-semana>
      {conPropuesta.length > 0 && (
        <div style={{ border: "1px dashed #0f766e", borderRadius: 8, padding: "6px 10px", marginBottom: 8, fontSize: 12.5, color: "#115e59", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span>Lo punteado es una <b>propuesta</b>: todavía no está asignado.</span>
          {onPasar && conPropuesta.map((id) => (
            <button key={id} type="button" onClick={() => onPasar(id)} style={{ border: "1px solid #0f766e", background: "#fff", color: "#0f766e", borderRadius: 6, padding: "3px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              Asignar {trabajo(id)?.budgetNumber || "trabajo"} ({propuestas.filter((p) => p.jobId === id).length} tareas)
            </button>
          ))}
        </div>
      )}
      <div style={{ overflow: "auto", maxHeight: 640, marginBottom: 10 }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 980, tableLayout: "fixed" }}>
          <thead>
            <tr>
              <th style={{ ...celda, width: 150, textAlign: "left", background: "#f8fafc", position: "sticky", top: 0, zIndex: 2 }}>Empleado</th>
              {fechas.map((f, i) => {
                const entregas = trabajos.filter((t) => t.entrega === f);
                return (
                  <th
                    key={f}
                    onClick={() => onElegirDia(f)}
                    title="Ver los avisos de este día abajo"
                    style={{ ...celda, textAlign: "left", cursor: "pointer", position: "sticky", top: 0, zIndex: 2, background: f === hoy ? "#fef3c7" : esHabil(f) ? "#f8fafc" : "#fee2e2", boxShadow: f === dia ? "inset 0 -3px 0 #0f172a" : undefined }}
                  >
                    {DIAS[i]} {f.slice(8, 10)}/{f.slice(5, 7)}
                    {!esHabil(f) && i < 5 && <span style={{ fontWeight: 400 }}> · feriado</span>}
                    {entregas.map((t) => <div key={t.id} style={{ fontSize: 10.5, color: "#b91c1c" }}>Entrega {t.budgetNumber}</div>)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {empleados.length === 0 && <tr><td style={celda} colSpan={7}>No hay empleados activos en Personal.</td></tr>}
            {empleados.map((e) => (
              <tr key={e.id}>
                <td style={{ ...celda, fontWeight: 700, fontSize: 12.5 }}>{e.name}{e.grupo && <div style={{ fontWeight: 400, fontSize: 11, color: "#0f766e" }}>{e.grupo}</div>}</td>
                {fechas.map((f) => {
                  const a = asignaciones.find((y) => y.empleadoId === e.id && y.fecha === f);
                  const props = deLaSemana.filter((p) => p.personaId === e.id && p.fecha === f);
                  const falta = presencia(e.id, f) === "no_esta";
                  const obra = a?.lugar === "obra" ? trabajo(a.jobId) : undefined;
                  return (
                    <td
                      key={f}
                      data-celda={`${e.id}|${f}`}
                      onClick={() => onAbrir(e.id, f)}
                      title="Abrir la ficha del día"
                      style={{ ...celda, height: 46, cursor: "pointer", background: falta ? "#fef2f2" : esHabil(f) ? "#fff" : "#f8fafc" }}
                    >
                      {falta && <div style={{ color: "#b91c1c", fontWeight: 700 }}>✗ no está</div>}
                      {a?.lugar === "obra" && <div style={{ color: "#b45309", fontWeight: 700 }}>En obra{obra ? ` · ${obra.budgetNumber} ${obra.client}` : ""}</div>}
                      {[...(a?.tareas || [])].sort((x, y) => x.desde.localeCompare(y.desde)).map((t) => (
                        <div key={t.id} style={{ background: t.hecha ? "#dcfce7" : "#eff6ff", borderLeft: `3px solid ${t.hecha ? "#16a34a" : "#1d4ed8"}`, borderRadius: 4, padding: "2px 5px", marginBottom: 2 }}>
                          <b>{t.desde}–{t.hasta}</b> {t.hecha ? "✓ " : ""}{t.descripcion || "Tarea"}
                          {trabajo(t.jobId) && <span style={{ color: "#64748b" }}> · {trabajo(t.jobId)!.budgetNumber}</span>}
                        </div>
                      ))}
                      {props.map((p, i) => (
                        <div key={i} title="Propuesta del cronograma: todavía no está asignada" style={{ border: "1px dashed #0f766e", color: "#115e59", borderRadius: 4, padding: "1px 5px", marginBottom: 2 }}>
                          {p.desde}–{p.hasta} {p.descripcion} · {trabajo(p.jobId)?.budgetNumber}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
