// ORGANIGRAMA (Personal): quien reporta a quien y los equipos de trabajo. Se edita tocando a la persona. Ver domain/organigrama.ts.
import React, { useState } from "react";
import { Panel, ButtonLike } from "../ui/primitives";
import { armarOrganigrama, equiposDeTrabajo, jefesPosibles, type NodoOrg, type PersonaOrg } from "../domain/organigrama";

export type CambioOrg = Pick<PersonaOrg, "puesto" | "reportaA" | "equipo">;
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "#fff" };
const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };

export function Organigrama({ personas, categoriaDe, color, corto, onGuardar }: {
  personas: PersonaOrg[];
  categoriaDe: (id: number) => string; // la categoria interna, como referencia
  color: (company: string) => string;
  corto: (company: string) => string;
  onGuardar: (id: number, cambio: CambioOrg) => void;
}) {
  const [ficha, setFicha] = useState<PersonaOrg | null>(null);
  const equipos = equiposDeTrabajo(personas);
  const sinJefe = personas.filter((p) => p.reportaA == null && !personas.some((x) => x.reportaA === p.id));

  const tarjeta = (p: PersonaOrg, aCargo = 0) => (
    <button
      type="button"
      data-persona={p.id}
      onClick={() => setFicha({ ...p })}
      style={{ textAlign: "left", background: "#fff", border: "1px solid #cbd5e1", borderLeft: `5px solid ${color(p.company)}`, borderRadius: 8, padding: "6px 10px", cursor: "pointer", minWidth: 210, font: "inherit" }}
    >
      <div style={{ fontWeight: 800, fontSize: 13, color: "#0f172a" }}>{p.name}</div>
      <div style={{ fontSize: 12, color: p.puesto ? "#334155" : "#b45309" }}>{p.puesto || "Sin puesto cargado"}</div>
      <div style={{ fontSize: 11.5, color: "#64748b" }}>{[corto(p.company), categoriaDe(p.id), p.equipo && `Equipo ${p.equipo}`, aCargo ? `${aCargo} a cargo` : ""].filter(Boolean).join(" · ")}</div>
    </button>
  );
  const rama = (n: NodoOrg) => (
    <div key={n.persona.id}>
      {tarjeta(n.persona, n.aCargo.length)}
      {n.aCargo.length > 0 && <div style={{ display: "grid", gap: 8, margin: "8px 0 0 18px", paddingLeft: 18, borderLeft: "2px solid #cbd5e1" }}>{n.aCargo.map(rama)}</div>}
    </div>
  );

  return (
    <Panel title="Organigrama y equipos de trabajo" span="full">
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 10 }}>
        Tocá a una persona para cargar su puesto, a quién reporta y su equipo.
        {sinJefe.length > 0 && <span style={{ color: "#b45309" }}> Sin ubicar todavía: {sinJefe.length}.</span>}
      </div>
      <div style={{ display: "grid", gap: 12, justifyItems: "start", overflowX: "auto" }}>{armarOrganigrama(personas).map(rama)}</div>
      {equipos.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10, marginTop: 16 }}>
          {equipos.map((e) => (
            <div key={e.equipo} data-equipo={e.equipo} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 10, background: "#f8fafc" }}>
              <div style={{ fontWeight: 800, fontSize: 13 }}>Equipo {e.equipo} ({e.personas.length})</div>
              {e.personas.map((p) => <div key={p.id} style={{ fontSize: 12.5, color: "#334155" }}>{p.name}{categoriaDe(p.id) ? ` · ${categoriaDe(p.id)}` : ""}</div>)}
            </div>
          ))}
        </div>
      )}
      {ficha && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "70px 12px", overflowY: "auto" }}>
          <div role="dialog" aria-modal="true" style={{ background: "#fff", borderRadius: 12, width: "min(460px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{ficha.name}</div>
            <label style={lbl}>Puesto
              <input data-puesto style={input} value={ficha.puesto || ""} placeholder="Ej. Encargado de fábrica" onChange={(e) => setFicha({ ...ficha, puesto: e.target.value })} />
            </label>
            <label style={lbl}>Reporta a
              <select data-reporta style={input} value={ficha.reportaA ?? ""} onChange={(e) => setFicha({ ...ficha, reportaA: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Nadie (está arriba de todo o falta ubicar)</option>
                {jefesPosibles(ficha.id, personas).map((p) => <option key={p.id} value={p.id}>{p.name}{p.puesto ? ` · ${p.puesto}` : ""}</option>)}
              </select>
            </label>
            <label style={lbl}>Equipo de trabajo
              <input list="equipos-de-trabajo" style={input} value={ficha.equipo || ""} placeholder="Elegí uno o escribí uno nuevo" onChange={(e) => setFicha({ ...ficha, equipo: e.target.value })} />
            </label>
            <datalist id="equipos-de-trabajo">{equipos.map((e) => <option key={e.equipo} value={e.equipo} />)}</datalist>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <ButtonLike secondary onClick={() => setFicha(null)}>Cancelar</ButtonLike>
              <ButtonLike onClick={() => { onGuardar(ficha.id, { puesto: ficha.puesto?.trim() || undefined, reportaA: ficha.reportaA, equipo: ficha.equipo?.trim() || undefined }); setFicha(null); }}>Guardar</ButtonLike>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
