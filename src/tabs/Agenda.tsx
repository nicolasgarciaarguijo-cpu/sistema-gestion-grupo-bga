// AGENDA: anotaciones y recordatorios en un calendario. No toca ningun numero del sistema (domain/agenda.ts).
import React, { useState } from "react";
import { Panel, ButtonLike } from "../ui/primitives";
import { nombreMes, fechaCorta } from "../ui/TarjetaMes";
import { correrMes } from "../domain/mesesDesendeudamiento";
import { deLaEmpresa, faltaEnAnotacion, hechas, pendientesDesde, pendientesHasta, semanasDelMes, sePuedeBorrar, type Anotacion, type AnotacionForm } from "../domain/agenda";

const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "#fff", fontFamily: "inherit" };
const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function AgendaTab({ anotaciones, error, hoy, empresaVista, empresas, color, corto, esSuperadmin, onGuardar, onMarcar, onBorrar }: {
  anotaciones: Anotacion[] | null; // null = todavia no llegaron
  error: string;
  hoy: string;
  empresaVista: string;
  empresas: Array<{ value: string; label: string }>;
  color: (company: string) => string;
  corto: (company: string) => string;
  esSuperadmin: boolean;
  onGuardar: (f: AnotacionForm) => Promise<boolean>;
  onMarcar: (id: string, hecha: boolean) => Promise<boolean>;
  onBorrar: (id: string) => Promise<boolean>;
}) {
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [form, setForm] = useState<AnotacionForm | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [verHechas, setVerHechas] = useState(false);
  const todas = deLaEmpresa(anotaciones || [], empresaVista);
  const nueva = (fecha: string) => setForm({ company: empresaVista === "General" ? "" : empresaVista, fecha, titulo: "", detalle: "" });
  const abrir = (a: Anotacion) => setForm({ id: a.id, company: a.company, fecha: a.fecha, titulo: a.titulo, detalle: a.detalle });
  const enFicha = form?.id ? todas.find((a) => a.id === form.id) : undefined;
  const falta = form ? faltaEnAnotacion(form) : "";
  const hacer = async (accion: () => Promise<boolean>) => {
    setGuardando(true);
    const ok = await accion();
    setGuardando(false);
    if (ok) setForm(null);
  };

  const lista = (titulo: string, xs: Anotacion[], alerta = false) =>
    xs.length > 0 && (
      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ fontWeight: 800, fontSize: 13, color: alerta ? "#b91c1c" : "#334155" }}>{titulo} ({xs.length})</div>
        {xs.map((a) => (
          <div key={a.id} data-anotacion={a.id} style={{ display: "flex", gap: 8, alignItems: "flex-start", border: "1px solid #e2e8f0", borderLeft: `5px solid ${color(a.company)}`, borderRadius: 8, padding: "7px 10px", background: "#fff" }}>
            <input type="checkbox" checked={a.hecha} title={a.hecha ? "Volver a pendiente" : "Marcar como hecha"} onChange={() => void onMarcar(a.id, !a.hecha)} style={{ width: 17, height: 17, marginTop: 2 }} />
            <button type="button" onClick={() => abrir(a)} style={{ flex: 1, minWidth: 0, border: "none", background: "none", textAlign: "left", cursor: "pointer", padding: 0, font: "inherit" }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: "#0f172a", textDecoration: a.hecha ? "line-through" : undefined }}>{a.titulo}</div>
              {a.detalle && <div style={{ fontSize: 12.5, color: "#475569", whiteSpace: "pre-wrap" }}>{a.detalle}</div>}
              <div style={{ fontSize: 11.5, color: "#64748b" }}>{corto(a.company)}{a.autor ? ` · anotó ${a.autor}` : ""}</div>
            </button>
            <span style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", color: alerta && a.fecha < hoy ? "#b91c1c" : "#475569" }}>{a.fecha === hoy ? "Hoy" : fechaCorta(a.fecha)}</span>
          </div>
        ))}
      </div>
    );

  return (
    <>
      <Panel
        span="full"
        abierto
        title={`Agenda · ${nombreMes(mes)}`}
        actions={
          <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
            <ButtonLike secondary onClick={() => setMes(correrMes(mes, -1))}>◀ Mes anterior</ButtonLike>
            <ButtonLike secondary onClick={() => setMes(hoy.slice(0, 7))}>Hoy</ButtonLike>
            <ButtonLike secondary onClick={() => setMes(correrMes(mes, 1))}>Mes siguiente ▶</ButtonLike>
            <ButtonLike onClick={() => nueva(hoy)}>+ Anotar</ButtonLike>
          </span>
        }
      >
        <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>
          Anotaciones y recordatorios. No mueven plata ni cambian nada del sistema. Tocá un día para anotar algo en esa fecha.
        </div>
        {error && <div role="alert" style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", borderRadius: 8, padding: "7px 10px", marginBottom: 8, fontSize: 13, fontWeight: 600 }}>{error}</div>}
        {anotaciones === null && !error && <div style={{ color: "#64748b", padding: 8 }}>Cargando la agenda…</div>}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: 760, borderCollapse: "collapse", tableLayout: "fixed" }}>
            <thead>
              <tr>{DIAS.map((d) => <th key={d} style={{ fontSize: 12, color: "#475569", padding: "5px 6px", borderBottom: "2px solid #cbd5e1", textAlign: "left" }}>{d}</th>)}</tr>
            </thead>
            <tbody>
              {semanasDelMes(mes).map((semana, i) => (
                <tr key={i}>
                  {semana.map((dia, j) => (
                    <td key={j} data-dia={dia || undefined} onClick={dia ? () => nueva(dia) : undefined} style={{ height: 92, verticalAlign: "top", border: "1px solid #e2e8f0", padding: 4, background: !dia ? "#f8fafc" : dia === hoy ? "#eff6ff" : "#fff", cursor: dia ? "pointer" : undefined }}>
                      {dia && <div style={{ fontSize: 12, fontWeight: dia === hoy ? 800 : 600, color: dia === hoy ? "#2563eb" : "#64748b" }}>{Number(dia.slice(8))}{dia === hoy ? " · hoy" : ""}</div>}
                      {dia && todas.filter((a) => a.fecha === dia).map((a) => (
                        <button key={a.id} type="button" title={[a.titulo, a.detalle, corto(a.company)].filter(Boolean).join("\n")} onClick={(e) => { e.stopPropagation(); abrir(a); }} style={{ display: "block", width: "100%", textAlign: "left", border: "none", borderLeft: `4px solid ${color(a.company)}`, background: a.hecha ? "#f1f5f9" : a.fecha < hoy ? "#fee2e2" : "#fef9c3", color: a.hecha ? "#64748b" : "#0f172a", textDecoration: a.hecha ? "line-through" : undefined, borderRadius: 4, padding: "2px 5px", marginTop: 3, fontSize: 12, cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {a.titulo}
                        </button>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel span="full" abierto title="Para revisar" actions={<ButtonLike secondary onClick={() => setVerHechas((v) => !v)}>{verHechas ? "Ocultar las hechas" : "Ver las hechas"}</ButtonLike>}>
        <div style={{ display: "grid", gap: 14 }}>
          {lista("Para hoy y atrasadas", pendientesHasta(todas, hoy), true)}
          {lista("Lo que viene", pendientesDesde(todas, hoy))}
          {verHechas && lista("Hechas", hechas(todas))}
          {anotaciones !== null && !todas.some((a) => !a.hecha) && <div style={{ color: "#64748b", fontSize: 13 }}>No hay nada pendiente.</div>}
        </div>
      </Panel>

      {form && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "60px 12px", overflowY: "auto" }}>
          <div role="dialog" aria-modal="true" style={{ background: "#fff", borderRadius: 12, width: "min(520px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{form.id ? "Anotación" : "Nueva anotación"}</div>
            <label style={lbl}>Qué hay que recordar
              <input data-agenda-titulo autoFocus style={input} value={form.titulo} placeholder="Ej. Llamar al abogado, service de la máquina" onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label style={lbl}>Para qué fecha
                <input type="date" min="2015-01-01" max="2100-12-31" style={input} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
              </label>
              <label style={lbl}>De qué empresa es
                <select data-agenda-empresa style={input} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })}>
                  <option value="">— Elegí —</option>
                  {empresas.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                  <option value="General">Las dos</option>
                </select>
              </label>
            </div>
            <label style={lbl}>Detalle o motivo
              <textarea style={{ ...input, minHeight: 90, resize: "vertical" }} value={form.detalle} onChange={(e) => setForm({ ...form, detalle: e.target.value })} />
            </label>
            {error && <div role="alert" style={{ color: "#b91c1c", fontSize: 12.5, fontWeight: 700 }}>{error}</div>}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
              {enFicha && sePuedeBorrar(enFicha, esSuperadmin, Date.now()) && (
                <span style={{ marginRight: "auto" }}>
                  <ButtonLike secondary disabled={guardando} onClick={() => { if (window.confirm("¿Borrar esta anotación?")) void hacer(() => onBorrar(enFicha.id)); }}>Borrar</ButtonLike>
                </span>
              )}
              {falta && <span style={{ color: "#b45309", fontSize: 12.5, fontWeight: 700 }}>{falta}</span>}
              <ButtonLike secondary disabled={guardando} onClick={() => setForm(null)}>Cancelar</ButtonLike>
              <ButtonLike disabled={!!falta || guardando} onClick={() => void hacer(() => onGuardar(form))}>{guardando ? "Guardando…" : "Guardar"}</ButtonLike>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
