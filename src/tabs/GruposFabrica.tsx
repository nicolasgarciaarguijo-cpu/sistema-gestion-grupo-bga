// FABRICACION · GRUPOS DE DOS: encargado de grupo y subordinado. Se arman y se cambian desde la ficha de cada grupo. Ver domain/gruposFabrica.ts.
import React, { useState } from "react";
import { FichaFlotante } from "../ui/FichaFlotante";
import { ButtonLike, Panel } from "../ui/primitives";
import { compararTareas, conFueraDeFabrica, esComodin, esDeFabrica, gruposDeFabrica, grupoDe, grupoNuevo, libresPara, ROL, type RolEnGrupo } from "../domain/gruposFabrica";
import type { FichaFabrica, FichaGrupo } from "../domain/procesosFabrica";

type Persona = { id: number; name: string; categoria?: string; tareas: string[]; hoy?: "esta" | "no_esta" | string };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "#fff" };
const campo: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const ROLES: RolEnGrupo[] = ["encargado", "subordinado"];
const CLAVE = { encargado: "encargadoId", subordinado: "subordinadoId" } as const;

export function GruposFabrica({ fichas, empleados, onGuardar, nuevoId }: { fichas: FichaFabrica[]; empleados: Persona[]; onGuardar: (f: FichaFabrica) => void; nuevoId: () => number }) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const grupos = gruposDeFabrica(fichas);
  const g = grupos.find((x) => x.id === abierto);
  const de = (id?: number) => empleados.find((e) => e.id === id);
  // Primero los que menos tareas hacen: son los que mas tienen que aprender.
  const comodines = empleados.filter((e) => esComodin(fichas, e.id)).sort((a, b) => a.tareas.length - b.tareas.length);
  const fuera = empleados.filter((e) => !grupoDe(fichas, e.id) && !esDeFabrica(fichas, e.id));
  const [persona, setPersona] = useState<number | null>(null);
  const suelta = de(persona ?? undefined);
  const nombreBoton: React.CSSProperties = { font: "inherit", background: "none", border: "none", padding: 0, color: "#1d4ed8", cursor: "pointer", fontWeight: 700, textAlign: "left" };
  const set = (c: Partial<FichaGrupo>) => g && onGuardar({ ...g, ...c });
  const renglon = (x: FichaGrupo, rol: RolEnGrupo) => {
    const id = x[CLAVE[rol]];
    const p = de(id);
    return (
      <div key={rol}>
        <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>{ROL[rol]}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: p ? "#0f172a" : "#b45309" }}>{p ? p.name : id != null ? "Ya no está en el personal" : "Falta elegir"}</div>
        {p && <div style={{ fontSize: 11.5, color: p.categoria ? "#64748b" : "#b45309" }}>{p.categoria || "sin categoría interna"}{p.hoy === "no_esta" && <b style={{ color: "#b91c1c" }}> · hoy no está</b>}</div>}
      </div>
    );
  };
  const e = de(g?.encargadoId);
  const s = de(g?.subordinadoId);
  const cmp = e && s ? compararTareas(e.tareas, s.tareas) : null;
  const lista = (titulo: string, tareas: string[], vacio: string) => (
    <div><b>{titulo} ({tareas.length})</b><div style={{ color: "#475569" }}>{tareas.join(" · ") || vacio}</div></div>
  );
  return (
    <Panel span="full" title="Grupos de trabajo" abierto>
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>Equipos de dos: un encargado de grupo y un subordinado a su cargo. Tocá un grupo para elegir o cambiar a su gente.</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 }}>
        {grupos.map((x) => (
          <button key={x.id} type="button" data-grupo-fabrica={x.id} onClick={() => setAbierto(x.id)} style={{ textAlign: "left", font: "inherit", border: "1px solid #cbd5e1", borderLeft: "5px solid #0f766e", borderRadius: 8, background: "#fff", padding: "8px 10px", cursor: "pointer", display: "grid", gap: 6, alignContent: "start" }}>
            <div style={{ fontWeight: 800, fontSize: 13.5 }}>{x.nombre || "Grupo sin nombre"}</div>
            {ROLES.map((rol) => renglon(x, rol))}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 10 }}>
        <ButtonLike secondary onClick={() => { const n = grupoNuevo(fichas, nuevoId()); onGuardar(n); setAbierto(n.id); }}>+ Grupo</ButtonLike>
      </div>
      <div data-comodines style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 800, fontSize: 13.5 }}>Comodines ({comodines.length})</div>
        <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 6 }}>No tienen grupo fijo: hacen tareas primarias, ayudan donde haga falta y son los que más tienen que aprender.</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 8 }}>
          {comodines.map((x) => (
            <button key={x.id} type="button" data-comodin={x.id} onClick={() => setPersona(x.id)} style={{ textAlign: "left", font: "inherit", border: "1px dashed #94a3b8", borderRadius: 8, background: "#fff", padding: "6px 10px", cursor: "pointer" }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{x.name}</div>
              <div style={{ fontSize: 11.5, color: x.categoria ? "#64748b" : "#b45309" }}>{x.categoria || "sin categoría interna"}{x.hoy === "no_esta" && <b style={{ color: "#b91c1c" }}> · hoy no está</b>}</div>
            </button>
          ))}
          {comodines.length === 0 && <span style={{ fontSize: 12.5, color: "#94a3b8" }}>Ninguno.</span>}
        </div>
      </div>
      {fuera.length > 0 && (
        <div data-fuera style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
          No trabajan en la fábrica: {fuera.map((x, i) => <React.Fragment key={x.id}>{i > 0 && " · "}<button type="button" style={nombreBoton} onClick={() => setPersona(x.id)}>{x.name}</button></React.Fragment>)}
        </div>
      )}
      {suelta && (
        <FichaFlotante titulo={suelta.name} detalle={esDeFabrica(fichas, suelta.id) ? "Comodín · sin grupo fijo" : "No trabaja en la fábrica"} onCerrar={() => setPersona(null)} ancho={560}>
          <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
            <div><b>Categoría interna:</b> {suelta.categoria || <span style={{ color: "#b45309" }}>falta elegirla en su ficha de Personal</span>}</div>
            <div><b>Tareas que puede hacer ({suelta.tareas.length}):</b> {suelta.tareas.join(" · ") || "ninguna todavía"}</div>
            <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
              <input data-fuera-de-fabrica type="checkbox" checked={!esDeFabrica(fichas, suelta.id)} onChange={(ev) => onGuardar(conFueraDeFabrica(fichas, suelta.id, ev.target.checked))} />
              No trabaja en la fábrica (no es comodín ni se ofrece para los grupos)
            </label>
          </div>
        </FichaFlotante>
      )}
      {g && (
        <FichaFlotante titulo={g.nombre || "Grupo"} detalle="Los cambios se guardan solos" onCerrar={() => setAbierto(null)} ancho={680}>
          <div style={{ display: "grid", gap: 10 }}>
            <label style={campo}>Nombre del grupo<input style={input} value={g.nombre} onChange={(ev) => set({ nombre: ev.target.value })} /></label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {ROLES.map((rol) => {
                const actual = g[CLAVE[rol]];
                return (
                  <label key={rol} style={campo}>
                    {ROL[rol]}
                    <select data-rol={rol} style={input} value={actual ?? ""} onChange={(ev) => set({ [CLAVE[rol]]: ev.target.value ? Number(ev.target.value) : undefined })}>
                      <option value="">Elegí a la persona…</option>
                      {actual != null && !de(actual) && <option value={actual}>Ya no está en el personal</option>}
                      {libresPara(empleados, fichas, actual).map((x) => <option key={x.id} value={x.id}>{x.name}{x.categoria ? ` · ${x.categoria}` : ""}</option>)}
                    </select>
                  </label>
                );
              })}
            </div>
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Aparecen los comodines: los que no están en otro grupo.
              {(e || s) && <> <button type="button" data-invertir onClick={() => set({ encargadoId: g.subordinadoId, subordinadoId: g.encargadoId })} style={{ border: "none", background: "none", padding: 0, font: "inherit", color: "#1d4ed8", cursor: "pointer", fontWeight: 700 }}>Invertir los lugares</button></>}
            </div>
            {cmp && (
              <div data-nivelar style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, display: "grid", gap: 8, fontSize: 12.5 }}>
                {!e!.tareas.length || !s!.tareas.length ? (
                  <div style={{ color: "#b45309" }}>Para comparar lo que sabe cada uno falta la categoría interna de {[e!, s!].filter((x) => !x.tareas.length).map((x) => x.name).join(" y ")} (en su ficha de Personal).</div>
                ) : (
                  <>
                    {lista("Las pueden hacer los dos", cmp.losDos, "ninguna")}
                    {lista(`Para nivelar: ${s!.name} todavía no hace`, cmp.aprender, "ya hace todo lo del encargado")}
                    {cmp.soloSubordinado.length > 0 && lista(`Solo las hace ${s!.name}`, cmp.soloSubordinado, "")}
                  </>
                )}
              </div>
            )}
            <label style={campo}>Notas<textarea style={{ ...input, minHeight: 60 }} value={g.notas || ""} onChange={(ev) => set({ notas: ev.target.value || undefined })} /></label>
            <div>
              <ButtonLike secondary onClick={() => { if (window.confirm(`¿Quitar ${g.nombre || "el grupo"}? Su gente pasa a ser comodín.`)) { onGuardar({ ...g, oculta: true }); setAbierto(null); } }}>Quitar el grupo</ButtonLike>
            </div>
          </div>
        </FichaFlotante>
      )}
    </Panel>
  );
}
