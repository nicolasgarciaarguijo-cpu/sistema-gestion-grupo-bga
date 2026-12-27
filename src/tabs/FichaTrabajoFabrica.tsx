// FICHA GENERAL DE FABRICACION DE UN TRABAJO (Nicolas, 26/12/2026): todo lo vinculado a un trabajo en una sola ficha: fechas, en que
// estadio esta cada mueble, sus muebles, quien y cuando, checklist y retrabajos.
import React from "react";
import { ButtonLike, Panel } from "../ui/primitives";
import { FichaFlotante } from "../ui/FichaFlotante";
import { CamposPropios } from "../ui/CamposPropios";
import { HOLGURA_POR_DEFECTO, type FabricacionDelTrabajo, type ResultadoTrabajo } from "../domain/cronograma";
import type { FilaGantt, TareaPropuesta } from "../domain/ganttGeneral";

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };
const ddmm = (iso?: string) => (iso ? iso.split("-").reverse().join("/") : "—");

export function FichaTrabajoFabrica({ fila, inicio, fabricacion, resultado, propuestas, nombrePersona, onGuardar, onAsignar, onAbrirTrabajo, onCerrar, muebles, checklist, retrabajos }: {
  fila: FilaGantt;
  inicio: string;
  fabricacion?: FabricacionDelTrabajo;
  resultado?: ResultadoTrabajo;
  propuestas: TareaPropuesta[];
  nombrePersona: (id: number) => string;
  onGuardar: (c: Partial<FabricacionDelTrabajo>) => void;
  onAsignar: () => void;
  onAbrirTrabajo: () => void;
  onCerrar: () => void;
  muebles: React.ReactNode;
  checklist: React.ReactNode;
  retrabajos: React.ReactNode;
}) {
  const estado = fila.vencida ? "Entrega vencida" : fila.noLlega ? "No llega a la entrega" : fila.faltan?.length ? "Faltan datos de los muebles" : fila.origen === "sin_plan" ? "Faltan los muebles" : fila.origen === "organizado" ? "Repartido en la gente" : "Con plan propuesto";
  return (
    <FichaFlotante titulo={fila.nombre} detalle={`Ficha de fabricación · ${estado}`} onCerrar={onCerrar}>
      <Panel span="full" title="Fechas y notas" actions={<ButtonLike secondary onClick={onAbrirTrabajo}>Abrir el trabajo aprobado</ButtonLike>}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8, marginBottom: 8 }}>
          <label style={campo}>Arranca en fábrica<input type="date" min="2015-01-01" max="2100-12-31" style={input} value={inicio} onChange={(e) => e.target.value && onGuardar({ inicio: e.target.value })} /></label>
          <label style={campo} title="Días hábiles de margen que se piden antes de la entrega">Holgura (días)<input type="number" min={0} style={input} value={fabricacion?.holguraDias ?? HOLGURA_POR_DEFECTO} onChange={(e) => onGuardar({ holguraDias: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /></label>
          <div style={campo}>Entrega (se cambia en el trabajo aprobado)<b style={{ fontSize: 14, color: fila.vencida ? "#b91c1c" : "#0f172a" }}>{ddmm(fila.entrega)}</b></div>
          <div style={campo}>Termina según el plan<b style={{ fontSize: 14, color: fila.noLlega ? "#b91c1c" : "#0f172a" }}>{fila.origen === "sin_plan" ? "—" : ddmm(fila.barra.hasta)}</b></div>
          <div style={campo}>Horas-hombre<b style={{ fontSize: 14, color: "#0f172a" }}>{resultado?.horasHombre ? `${resultado.horasHombre.toLocaleString("es-AR")}${resultado.incompleto ? " (faltan tiempos)" : ""}` : "—"}</b></div>
        </div>
        {(resultado?.trabadas || []).map((t) => <div key={t.nombre} style={{ fontSize: 12.5, color: "#991b1b", fontWeight: 700 }}>⚠ {t.nombre} necesita {t.motivos.join(", ")}: hasta que ande, la fecha no es real.</div>)}
        <label style={{ ...campo, marginBottom: 8 }}>Notas<textarea style={{ ...input, minHeight: 44 }} value={fabricacion?.notas || ""} onChange={(e) => onGuardar({ notas: e.target.value || undefined })} /></label>
        <CamposPropios ficha="trabajo" valores={fabricacion?.extras} onCambiar={(extras) => onGuardar({ extras })} />
      </Panel>
      {!!fila.faltan?.length && (
        <div data-faltan style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "8px 10px", margin: "8px 0", fontSize: 13, color: "#92400e" }}>
          <b>Falta para poder planificarlo bien</b> (se completa en la ficha de cada mueble):{fila.faltan.map((x) => <div key={x}>• {x}</div>)}
        </div>
      )}
      <Panel span="full" title="En qué está cada mueble">
        {fila.renglones.length === 0 && <div style={{ fontSize: 13, color: "#b45309" }}>Cargá los muebles acá abajo y se arma su línea de tiempo.</div>}
        {fila.renglones.map((r) => (
          <div key={r.clave} style={{ borderBottom: "1px solid #f1f5f9", padding: "6px 0" }}>
            <div style={{ fontSize: 13 }}><b>{r.nombre}</b> · {r.estadio === "Terminado" ? <b style={{ color: "#166534" }}>✓ terminado</b> : <>está en <b>{r.estadio}</b> · {r.terminadas} de {r.etapas.length} etapas</>} · {ddmm(r.barra.desde).slice(0, 5)} al {ddmm(r.barra.hasta).slice(0, 5)}</div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
              {r.etapas.map((e, i) => {
                const lista = e.hechas >= e.total;
                return <span key={i} title={e.gente.join(", ")} style={{ fontSize: 11.5, borderRadius: 999, padding: "1px 8px", background: lista ? "#dcfce7" : e.nombre === r.estadio ? "#dbeafe" : "#f1f5f9", color: lista ? "#166534" : "#334155" }}>{lista ? "✓ " : ""}{e.nombre} · {ddmm(e.barra.desde).slice(0, 5)}</span>;
              })}
            </div>
          </div>
        ))}
      </Panel>
      {fila.origen !== "organizado" ? muebles : <Panel span="full" title="Muebles"><div style={{ fontSize: 13, color: "#475569" }}>Este trabajo ya está repartido en la gente: los cambios se hacen en el día de cada uno, para no perder lo hecho.</div></Panel>}
      {propuestas.length > 0 && (
        <Panel span="full" title="Quién y cuándo · propuesta" actions={<ButtonLike onClick={onAsignar}>Asignar estas {propuestas.length} tareas</ButtonLike>}>
          <div style={{ maxHeight: 340, overflow: "auto", fontSize: 12.5 }}>
            {propuestas.map((p, i) => <div key={i} style={{ display: "flex", gap: 10, borderTop: "1px solid #f1f5f9", padding: "3px 0" }}><span style={{ width: 48 }}>{ddmm(p.fecha).slice(0, 5)}</span><span style={{ width: 90 }}>{p.desde}–{p.hasta}</span><b style={{ width: 190 }}>{nombrePersona(p.personaId)}</b><span>{p.descripcion}</span></div>)}
          </div>
        </Panel>
      )}
      {checklist}
      {retrabajos}
    </FichaFlotante>
  );
}
