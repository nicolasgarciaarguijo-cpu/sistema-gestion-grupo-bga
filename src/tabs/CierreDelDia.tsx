// FABRICACION · CIERRE DEL DIA y PREVISTO CONTRA REAL (Nicolas, 26/12/2026). El cierre es una ficha: que se termino, cuanto tardo y cuanto
// falta de lo que no; al confirmar, lo pendiente pasa al dia siguiente y se corre el plan. Calculo: domain/cierreDelDia.ts.
import React, { useState } from "react";
import { ButtonLike, Panel } from "../ui/primitives";
import { desviosDeTiempo, minutosPlanificados, VECES_MINIMAS } from "../domain/cierreDelDia";
import { minutosReales, type AsignacionDiaria, type TareaDelDia, type TipoTarea } from "../domain/organizacionDiaria";

const fondo: React.CSSProperties = { position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "30px 12px", overflowY: "auto" };
const caja: React.CSSProperties = { background: "#fff", borderRadius: 12, width: "min(920px, 100%)", padding: 18, display: "grid", gap: 10 };
const td: React.CSSProperties = { padding: "4px 6px", borderTop: "1px solid #f1f5f9", fontSize: 13 };
const th: React.CSSProperties = { padding: "4px 6px", fontSize: 11.5, color: "#64748b", textAlign: "left" };
const num: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 6px", width: 74, fontSize: 13 };
const ddmm = (iso: string) => iso.split("-").reverse().join("/");
const horas = (m: number) => `${(m / 60).toLocaleString("es-AR", { maximumFractionDigits: 2 })} h`;

export type CierreConfirmado = { dias: AsignacionDiaria[]; faltan: Record<number, number> };

export function CierreDelDia({ fecha, dias, onConfirmar, onCerrar }: { fecha: string; dias: AsignacionDiaria[]; onConfirmar: (r: CierreConfirmado) => void; onCerrar: () => void }) {
  const [cambios, setCambios] = useState<Record<number, { hecha?: boolean; minutos?: number }>>({});
  const filas = dias.filter((d) => d.fecha === fecha).flatMap((d) => d.tareas.filter((t) => !t.rutina).map((t) => ({ d, t })));
  const rutinasSinHacer = dias.filter((d) => d.fecha === fecha).flatMap((d) => d.tareas.filter((t) => t.rutina && !t.hecha).map((t) => `${t.descripcion} (${d.empleado})`));
  const hechaDe = (t: TareaDelDia) => cambios[t.id]?.hecha ?? !!t.hecha;
  // Una tarea terminada propone lo que ya se sabe que tardo, o lo previsto; una pendiente, que falta entera.
  const minutosDe = (t: TareaDelDia) => cambios[t.id]?.minutos ?? (hechaDe(t) ? minutosReales({ ...t, hechaEn: undefined }, fecha) : null) ?? minutosPlanificados(t);
  const poner = (id: number, c: { hecha?: boolean; minutos?: number }) => setCambios((p) => ({ ...p, [id]: { ...p[id], ...c } }));
  const pendientes = filas.filter((x) => !hechaDe(x.t)).length;
  const confirmar = () => {
    const ahora = new Date().toISOString();
    const faltan: Record<number, number> = {};
    const nuevos = dias
      .filter((d) => d.fecha === fecha)
      .map((d) => ({
        ...d,
        tareas: d.tareas.map((t) => {
          if (t.rutina) return t;
          if (hechaDe(t)) return { ...t, hecha: true, hechaEn: t.hechaEn || ahora, realMin: minutosDe(t) };
          faltan[t.id] = minutosDe(t);
          return { ...t, hecha: false, hechaEn: undefined, realMin: undefined };
        }),
      }));
    onConfirmar({ dias: nuevos, faltan });
  };
  return (
    <div style={fondo} onClick={onCerrar}>
      <div style={caja} onClick={(e) => e.stopPropagation()}>
        <strong style={{ fontSize: 16 }}>Cierre del día · {ddmm(fecha)}</strong>
        <div style={{ fontSize: 12.5, color: "#64748b" }}>Tildá lo que se terminó y corregí cuánto tardó. En lo que no se terminó, poné cuánto falta: pasa primero al día siguiente de esa persona y el resto se corre.</div>
        {filas.length === 0 ? <div style={{ fontSize: 13, color: "#94a3b8" }}>Ese día no tiene tareas de producción.</div> : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>Terminada</th><th style={th}>Persona</th><th style={th}>Tarea</th><th style={th}>Previsto</th><th style={th}>Horas</th></tr></thead>
            <tbody>
              {filas.map(({ d, t }) => {
                const hecha = hechaDe(t);
                return (
                  <tr key={t.id} style={{ background: hecha ? "#f0fdf4" : "#fffbeb" }}>
                    <td style={td}><input type="checkbox" aria-label={`Terminada: ${t.descripcion}`} checked={hecha} onChange={(e) => poner(t.id, { hecha: e.target.checked, minutos: undefined })} /></td>
                    <td style={{ ...td, fontWeight: 700 }}>{d.empleado}</td>
                    <td style={td}>{t.descripcion || "Tarea"}{t.vieneDe ? <span style={{ color: "#b45309" }}> · viene del {ddmm(t.vieneDe).slice(0, 5)}</span> : null}</td>
                    <td style={td}>{t.desde}–{t.hasta} · {horas(minutosPlanificados(t))}</td>
                    <td style={td}>
                      <label style={{ display: "inline-flex", gap: 5, alignItems: "center", fontSize: 12, color: hecha ? "#166534" : "#b45309" }}>
                        {hecha ? "tardó" : "faltan"}
                        <input type="number" min={0} step={0.25} style={num} value={Math.round((minutosDe(t) / 60) * 100) / 100} onChange={(e) => poner(t.id, { minutos: Math.max(0, Math.round((Number(e.target.value) || 0) * 60)) })} />
                      </label>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {rutinasSinHacer.length > 0 && <div style={{ fontSize: 12.5, color: "#b45309" }}>De entrada, salida y limpieza quedó sin hacer: {rutinasSinHacer.join(", ")}.</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
          <ButtonLike secondary onClick={onCerrar}>Cancelar</ButtonLike>
          <ButtonLike disabled={!filas.length} onClick={confirmar}>{pendientes ? `Cerrar y pasar ${pendientes} al día siguiente` : "Cerrar el día"}</ButtonLike>
        </div>
      </div>
    </div>
  );
}

export function PrevistoContraReal({ dias, tipos, onGuardarTipo }: { dias: AsignacionDiaria[]; tipos: TipoTarea[]; onGuardarTipo: (t: TipoTarea) => void }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const filas = desviosDeTiempo(dias, tipos);
  const f = filas.find((x) => x.tareaId === abierta);
  const tipo = tipos.find((t) => t.id === abierta);
  const detalle = f ? dias.flatMap((d) => d.tareas.filter((t) => t.tipoTareaId === abierta && t.hecha && !t.rutina && t.realMin != null).map((t) => ({ d, t }))).sort((a, b) => b.d.fecha.localeCompare(a.d.fecha)).slice(0, 40) : [];
  const texto = (p: number) => (p >= 10 ? `tarda ${p}% más` : p <= -10 ? `tarda ${-p}% menos` : "en tiempo");
  const color = (p: number) => (p >= 10 ? "#b91c1c" : p <= -10 ? "#1d4ed8" : "#166534");
  return (
    <Panel span="full" title="Tiempos: previsto contra real">
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>Sale de lo que se confirma al cerrar cada día. Con {VECES_MINIMAS} veces o más y 10% de diferencia, sugiere el tiempo nuevo; no cambia nada solo.</div>
      {filas.length === 0 && <div style={{ fontSize: 13, color: "#94a3b8" }}>Todavía no hay días cerrados con tareas terminadas.</div>}
      {filas.map((x) => (
        <div key={x.tareaId} role="button" onClick={() => setAbierta(x.tareaId)} style={{ display: "flex", gap: 12, fontSize: 13, padding: "5px 4px", borderBottom: "1px solid #f1f5f9", cursor: "pointer", flexWrap: "wrap" }}>
          <b style={{ width: 260 }}>{x.nombre}</b>
          <span style={{ width: 70 }}>{x.veces} {x.veces === 1 ? "vez" : "veces"}</span>
          <span style={{ width: 190 }}>previsto {horas(x.previstoMin)} · real {horas(x.realMin)}</span>
          <b style={{ color: color(x.desvioPct) }}>{texto(x.desvioPct)}</b>
          {x.horasSugeridas != null && <span style={{ color: "#475569" }}>sugiere {x.horasSugeridas} h por unidad (hoy {x.horasHoy})</span>}
        </div>
      ))}
      {f && (
        <div style={fondo} onClick={() => setAbierta(null)}>
          <div style={{ ...caja, width: "min(620px, 100%)" }} onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 16 }}>{f.nombre}</strong>
            <div style={{ fontSize: 13 }}>{f.veces} {f.veces === 1 ? "vez" : "veces"} · <b style={{ color: color(f.desvioPct) }}>{texto(f.desvioPct)}</b> · hoy está en {f.horasHoy ?? "—"} h por unidad</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Día</th><th style={th}>Persona</th><th style={th}>Tarea</th><th style={th}>Previsto</th><th style={th}>Real</th></tr></thead>
              <tbody>{detalle.map(({ d, t }) => <tr key={t.id}><td style={td}>{ddmm(d.fecha)}</td><td style={td}>{d.empleado}</td><td style={td}>{t.descripcion}</td><td style={td}>{horas(minutosPlanificados(t))}</td><td style={td}>{horas(minutosReales(t, d.fecha) ?? 0)}</td></tr>)}</tbody>
            </table>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
              <ButtonLike secondary onClick={() => setAbierta(null)}>Cerrar</ButtonLike>
              {f.horasSugeridas != null && tipo && (
                <ButtonLike onClick={() => { if (window.confirm(`¿Cambiar "${f.nombre}" de ${f.horasHoy} a ${f.horasSugeridas} h por unidad? Vale para el plan y los presupuestos nuevos.`)) { onGuardarTipo({ ...tipo, horasEstimadas: f.horasSugeridas }); setAbierta(null); } }}>Usar {f.horasSugeridas} h</ButtonLike>
              )}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
