// FABRICACION · ENTRADA Y SALIDA DE FABRICA (Nicolas, 26/12/2026; antes "Mantenimiento, orden y limpieza", 30/10/2026). Las tareas comunes
// que no son de un trabajo: las de los primeros 10 minutos, las de los ultimos 10 y las periodicas del dia. Todo se carga en la ficha de
// cada una: que hay que hacer, quienes la hacen y quien controla. El costo es solo una PREVISION para presupuestar: no va al cash
// flow ni al calendario. Ver domain/rutinasTaller.ts.
import React, { useContext, useState } from "react";
import { Panel, ButtonLike, QuickMenu, QuickMenuTitle, QuickMenuSep, quickMenuItem } from "../ui/primitives";
import {
  CLASES_RUTINA,
  DIAS_SEMANA,
  MOMENTOS,
  diaDeRutina,
  ordenParaRutina,
  previsionDeRutinas,
  textoFrecuencia,
  type MomentoRutina,
  type CandidatoRutina,
  type ResultadoCompletar,
  type RutinaTaller,
} from "../domain/rutinasTaller";
import { CamposFichaContext, CamposPropios } from "../ui/CamposPropios";
import { columnasDe, textoDelCampo } from "../domain/camposFicha";
import { esHabil, sumarDias } from "../domain/cronograma";
import type { TipoTarea } from "../domain/organizacionDiaria";

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
const th: React.CSSProperties = { padding: "4px 6px", textAlign: "left", fontSize: 12, color: "#64748b", borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap" };
const td: React.CSSProperties = { padding: "4px 6px", fontSize: 12.5, borderBottom: "1px solid #f1f5f9" };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "5px 8px", fontSize: 13, width: "100%", boxSizing: "border-box" };
const campo: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };

export function RutinasTaller({
  rutinas,
  candidatos,
  gruposCosto,
  tareas,
  money,
  hoy,
  onGuardar,
  onBorrar,
  onCompletarDias,
  controladores = [],
  onAbrirMaquina,
  nuevoId,
}: {
  // Las cargadas aca mas el mantenimiento diario de las maquinas (stockItemId: se edita en la ficha de la maquina).
  rutinas: RutinaTaller[];
  // Quienes pueden controlar que se hizo bien.
  controladores?: Array<{ id: number; nombre: string }>;
  onAbrirMaquina?: (stockItemId: number) => void;
  // Toda la gente de fabrica, con su costo hora y si es aprendiz/ayudante (la presencia se mira al completar el dia).
  candidatos: CandidatoRutina[];
  // Grupos de Costos de la empresa que fabrica: ahi se suma en Marcadores la mano de obra de cada rutina.
  gruposCosto: string[];
  tareas: TipoTarea[];
  money: (n: number) => string;
  hoy: string;
  onGuardar: (r: RutinaTaller) => void;
  onBorrar: (id: number) => void;
  onCompletarDias: (fechas: string[]) => ResultadoCompletar;
  nuevoId: () => number;
}) {
  const [editando, setEditando] = useState<RutinaTaller | null>(null);
  const [menu, setMenu] = useState<null | { x: number; y: number; r: RutinaTaller }>(null);
  const [dia, setDia] = useState(hoy);
  const [resultado, setResultado] = useState<{ titulo: string; r: ResultadoCompletar } | null>(null);
  const { campos } = useContext(CamposFichaContext);
  const columnas = columnasDe(campos, "rutina");
  const nombreDe = (id?: number) => controladores.find((c) => c.id === id)?.nombre;
  const ddmmaa = (d: string) => d.split("-").reverse().join("/");
  const semana = () => {
    const lunes = sumarDias(dia, -((new Date(`${dia}T12:00:00`).getDay() + 6) % 7));
    return [0, 1, 2, 3, 4].map((n) => sumarDias(lunes, n)).filter((d) => esHabil(d) && d >= dia);
  };
  const nueva = (momento?: MomentoRutina) => setEditando({ id: nuevoId(), nombre: "", frecuencia: "diaria", horas: momento ? 10 / 60 : 0.5, personas: 1, activa: true, ...(momento ? { momento } : {}) });
  const abrir = (r: RutinaTaller) => (r.stockItemId != null ? onAbrirMaquina?.(r.stockItemId) : setEditando(r));
  const prevision = previsionDeRutinas(rutinas, candidatos);
  const nombreTarea = (id?: number | null) => (id == null ? "" : tareas.find((t) => t.id === id)?.nombre || "tarea borrada");
  const nombreRutina = (id: number) => rutinas.find((r) => r.id === id)?.nombre || "rutina";
  const ordenadas = [...rutinas].sort((a, b) => Number(a.activa === false) - Number(b.activa === false) || a.frecuencia.localeCompare(b.frecuencia) || a.nombre.localeCompare(b.nombre));
  const e = editando;

  return (
    <Panel
      span="full"
      title="Entrada y salida de fábrica"
      actions={
        <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <input type="date" min="2015-01-01" max="2100-12-31" value={dia} onChange={(ev) => setDia(ev.target.value)} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: "4px 6px", fontSize: 12.5 }} />
          <ButtonLike secondary disabled={!dia || !rutinas.some((r) => r.activa !== false)} onClick={() => setResultado({ titulo: `Día ${ddmmaa(dia)}`, r: onCompletarDias([dia]) })}>Repartir el día</ButtonLike>
          <ButtonLike secondary disabled={!dia || !rutinas.some((r) => r.activa !== false)} onClick={() => setResultado({ titulo: `Semana del ${ddmmaa(dia)}`, r: onCompletarDias(semana()) })}>Repartir la semana</ButtonLike>
        </span>
      }
    >
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 6 }}>
        10 minutos al entrar y 10 al salir; la producción va de 07:40 a 16:50. Tocá una tarea para abrir su ficha: qué hay que hacer, quiénes la hacen y quién controla. "Repartir" se las pone a la gente en la organización diaria.
      </div>
      {[...MOMENTOS.map((m) => ({ momento: m.value as MomentoRutina | undefined, titulo: m.label })), { momento: undefined, titulo: "Durante el día · periódicas de orden, limpieza y mantenimiento" }].map((g) => {
        const lista = ordenadas.filter((r) => r.momento === g.momento);
        return (
          <div key={g.titulo} data-momento={g.momento || "dia"} style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 2 }}>
              <strong style={{ fontSize: 13.5 }}>{g.titulo}</strong>
              <button type="button" onClick={() => nueva(g.momento)} style={{ fontSize: 12, border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", padding: "2px 8px", cursor: "pointer" }}>+ Tarea</button>
            </div>
            {lista.length === 0 ? <div style={{ fontSize: 12.5, color: "#94a3b8" }}>Sin tareas cargadas.</div> : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead><tr><th style={th}>Tarea</th><th style={th}>Tipo</th><th style={th}>Cuándo</th><th style={th}>La hacen</th><th style={th}>Controla</th>{columnas.map((c) => <th key={c.id} style={th}>{c.nombre}</th>)}{!g.momento && <th style={{ ...th, textAlign: "right" }}>Horas</th>}</tr></thead>
                  <tbody>
                    {lista.map((r) => {
                      const orden = ordenParaRutina(r, candidatos);
                      const pausada = r.activa === false;
                      return (
                        <tr key={`${r.stockItemId || ""}-${r.id}`} style={{ opacity: pausada ? 0.5 : 1, cursor: "context-menu" }} onContextMenu={(ev) => { ev.preventDefault(); if (r.stockItemId == null) setMenu({ x: ev.clientX, y: ev.clientY, r }); }}>
                          <td style={td}><button type="button" onClick={() => abrir(r)} style={{ border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer", textAlign: "left" }}>{r.nombre}{pausada ? " (pausada)" : ""}</button>{r.stockItemId != null && <span style={{ fontSize: 11, color: "#94a3b8" }}> · de la ficha de la máquina</span>}</td>
                          <td style={td}>{r.clase || "—"}</td>
                          <td style={td}>{textoFrecuencia(r)}</td>
                          <td style={td} title={orden.map((c, i) => `${i + 1}. ${c.nombre}`).join("\n")}>
                            {r.personas && r.personas > 1 ? `${r.personas} de: ` : ""}{orden.length ? orden.slice(0, 3).map((c) => c.nombre).join(" → ") + (orden.length > 3 ? " → …" : "") : <span style={{ color: "#b91c1c" }}>nadie autorizado</span>}
                          </td>
                          <td style={td}>{nombreDe(r.controlaId) || <span style={{ color: "#b45309" }}>sin elegir</span>}</td>
                          {columnas.map((c) => <td key={c.id} style={td}>{textoDelCampo(c, r.extras) || "—"}</td>)}
                          {!g.momento && <td style={{ ...td, textAlign: "right" }}>{fmt(r.horas)}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
      <div style={{ fontSize: 13, background: "#f8fafc", borderRadius: 8, padding: "6px 10px", marginTop: 8 }}>
        Mano de obra de las rutinas: <strong>{fmt(prevision.horasMes)} hs-hombre</strong> · <strong>{money(prevision.costoMes)}</strong> por mes, con el costo hora de quienes las hacen.
        Se suma en Marcadores → Costos empresariales, en el grupo de cada rutina.
      </div>

      {resultado && (
        <div style={{ fontSize: 12.5, border: "1px solid #e2e8f0", borderRadius: 8, padding: "6px 10px", marginTop: 8, display: "grid", gap: 3 }}>
          <strong>{resultado.titulo}</strong>
          {resultado.r.puestas.length === 0 && resultado.r.sinHueco.length === 0 && (
            <span style={{ color: "#64748b" }}>{resultado.r.yaEstaban ? "Ya estaban repartidas." : "No toca ninguna tarea."}</span>
          )}
          {resultado.r.puestas.map((p, i) => (
            <span key={i} style={{ color: "#166534" }}>✓ {nombreRutina(p.rutinaId)}: {p.empleado} de {p.desde} a {p.hasta}</span>
          ))}
          {resultado.r.sinHueco.map((s, i) => (
            <span key={i} style={{ color: "#b91c1c" }}>⚠ {s.nombre}: falta{s.faltan === 1 ? "" : "n"} {s.faltan} persona{s.faltan === 1 ? "" : "s"} con hueco (o no hay nadie autorizado en fábrica)</span>
          ))}
          <ButtonLike secondary onClick={() => setResultado(null)}>Cerrar</ButtonLike>
        </div>
      )}

      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.r.nombre}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { setEditando(menu.r); setMenu(null); }}>Editar…</button>
          <button type="button" style={quickMenuItem} onClick={() => { onGuardar({ ...menu.r, activa: menu.r.activa === false }); setMenu(null); }}>
            {menu.r.activa === false ? "Reanudar" : "Pausar"}
          </button>
          <QuickMenuSep />
          <button
            type="button"
            style={{ ...quickMenuItem, color: "#b91c1c" }}
            onClick={() => {
              if (window.confirm(`¿Borrar la tarea "${menu.r.nombre}"? Lo ya puesto en la organización diaria queda.`)) onBorrar(menu.r.id);
              setMenu(null);
            }}
          >
            Borrar
          </button>
        </QuickMenu>
      )}

      {e && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 12px", overflowY: "auto" }} onClick={() => setEditando(null)}>
          <div style={{ background: "#fff", borderRadius: 12, width: "min(560px, 100%)", padding: 18, display: "grid", gap: 10 }} onClick={(ev) => ev.stopPropagation()}>
            <strong style={{ fontSize: 15 }}>Ficha de la tarea</strong>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Nombre
                <input style={input} value={e.nombre} autoFocus onChange={(ev) => setEditando({ ...e, nombre: ev.target.value })} placeholder="Barrido del taller" />
              </label>
              <label style={campo}>
                Momento
                <select style={input} value={e.momento || ""} onChange={(ev) => { const momento = (ev.target.value || undefined) as MomentoRutina | undefined; setEditando({ ...e, momento, horas: momento ? 10 / 60 : e.momento ? 0.5 : e.horas }); }}>
                  {MOMENTOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  <option value="">Durante el día</option>
                </select>
              </label>
              <label style={campo}>
                Tipo de tarea
                <select style={input} value={e.clase || ""} onChange={(ev) => setEditando({ ...e, clase: ev.target.value || undefined })}>
                  <option value="">—</option>
                  {CLASES_RUTINA.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Qué hay que hacer
                <textarea style={{ ...input, minHeight: 54, fontFamily: "inherit", boxSizing: "border-box" }} value={e.detalle || ""} onChange={(ev) => setEditando({ ...e, detalle: ev.target.value || undefined })} />
              </label>
              <label style={campo}>
                Frecuencia
                <select style={input} value={e.frecuencia} onChange={(ev) => setEditando({ ...e, frecuencia: ev.target.value as RutinaTaller["frecuencia"] })}>
                  <option value="diaria">Diaria (lunes a viernes)</option>
                  <option value="semanal">Semanal</option>
                  <option value="mensual">Mensual (primera semana)</option>
                </select>
              </label>
              <label style={campo}>
                Día (semanal o mensual)
                <select style={input} disabled={e.frecuencia === "diaria"} value={diaDeRutina(e)} onChange={(ev) => setEditando({ ...e, dia: Number(ev.target.value) })}>
                  {DIAS_SEMANA.map((d, i) => (i ? <option key={i} value={i}>{d}</option> : null))}
                </select>
              </label>
              <label style={campo}>
                {e.momento ? "Tiempo: 10 minutos fijos" : "Horas cada vez"}
                <input style={input} type={e.momento ? "text" : "number"} disabled={!!e.momento} min={0} step={0.25} value={e.momento ? "10 min" : e.horas} onChange={(ev) => setEditando({ ...e, horas: Math.max(0, Number(ev.target.value) || 0) })} />
              </label>
              <label style={campo}>
                Personas
                <input style={input} type="number" min={1} step={1} value={e.personas || 1} onChange={(ev) => setEditando({ ...e, personas: Math.max(1, Math.round(Number(ev.target.value) || 1)) })} />
              </label>
              <div style={{ ...campo, gridColumn: "1 / -1" }}>
                Quiénes la hacen (sin tildar: quien corresponda, ayudantes primero)
                <span data-quienes style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: "#0f172a", fontWeight: 400 }}>
                  {candidatos.map((c) => (
                    <label key={c.id} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                      <input type="checkbox" checked={(e.quienes || []).includes(c.id)} onChange={(ev) => setEditando({ ...e, quienes: ev.target.checked ? [...(e.quienes || []), c.id] : (e.quienes || []).filter((x) => x !== c.id) })} />
                      {c.nombre}
                    </label>
                  ))}
                </span>
              </div>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Quién controla que quedó bien
                <select style={input} value={e.controlaId ?? ""} onChange={(ev) => setEditando({ ...e, controlaId: ev.target.value ? Number(ev.target.value) : undefined })}>
                  <option value="">— Elegir —</option>
                  {controladores.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </label>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Tarea del catálogo (autoriza por categorías; vacío = cualquiera)
                <select style={input} value={e.tareaId ?? ""} onChange={(ev) => setEditando({ ...e, tareaId: ev.target.value ? Number(ev.target.value) : null })}>
                  <option value="">— Cualquiera —</option>
                  {[...tareas].filter((t) => t.activa !== false).sort((a, b) => a.nombre.localeCompare(b.nombre)).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </label>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Grupo de costos (ahí se suma su mano de obra en Marcadores)
                <select style={input} value={e.grupoCosto || ""} onChange={(ev) => setEditando({ ...e, grupoCosto: ev.target.value || undefined })}>
                  <option value="">— Elegir —</option>
                  {[...gruposCosto, ...(e.grupoCosto && !gruposCosto.includes(e.grupoCosto) ? [e.grupoCosto] : [])].map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </label>
              <label style={{ ...campo, gridColumn: "1 / -1" }}>
                Notas
                <input style={input} value={e.notas || ""} onChange={(ev) => setEditando({ ...e, notas: ev.target.value })} />
              </label>
              <div style={{ gridColumn: "1 / -1" }}><CamposPropios ficha="rutina" valores={e.extras} onCambiar={(extras) => setEditando({ ...e, extras })} /></div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
              <ButtonLike secondary onClick={() => setEditando(null)}>Cancelar</ButtonLike>
              <ButtonLike
                disabled={!e.nombre.trim() || !(e.horas > 0)}
                onClick={() => {
                  onGuardar({ ...e, nombre: e.nombre.trim() });
                  setEditando(null);
                }}
              >
                Guardar
              </ButtonLike>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
