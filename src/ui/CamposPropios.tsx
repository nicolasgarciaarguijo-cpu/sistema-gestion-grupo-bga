// Los datos que se agregan a una ficha sin tocar el sistema (domain/camposFicha.ts). La definicion viaja por contexto: vale para todas las
// fichas del mismo tipo. Click derecho en el nombre: cambiarlo o quitarlo.
import React, { createContext, useContext, useState } from "react";
import { ButtonLike, QuickMenu, QuickMenuTitle, quickMenuItem } from "./primitives";
import { camposDe, conExtra, TIPOS_CAMPO, type CampoFicha, type Extras, type TipoCampo, type TipoFicha } from "../domain/camposFicha";

export const CamposFichaContext = createContext<{ campos: CampoFicha[]; guardar: (c: CampoFicha) => void; quitar: (id: number) => void; nuevoId: () => number }>({
  campos: [], guardar: () => {}, quitar: () => {}, nuevoId: () => Date.now(),
});

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };

export function CamposPropios({ ficha, valores, onCambiar }: { ficha: TipoFicha; valores?: Extras; onCambiar: (e: Extras | undefined) => void }) {
  const { campos, guardar, quitar, nuevoId } = useContext(CamposFichaContext);
  const [menu, setMenu] = useState<{ x: number; y: number; c: CampoFicha } | null>(null);
  const [edit, setEdit] = useState<CampoFicha | null>(null);
  const [opciones, setOpciones] = useState("");
  const propios = camposDe(campos, ficha);
  const abrir = (c: CampoFicha) => { setEdit(c); setOpciones((c.opciones || []).join(", ")); setMenu(null); };
  const control = (c: CampoFicha) => {
    const v = valores?.[String(c.id)] || "";
    const set = (x: string) => onCambiar(conExtra(valores, c.id, x));
    if (c.tipo === "lista" || c.tipo === "si_no") {
      const ops = c.tipo === "si_no" ? [["si", "Sí"], ["no", "No"]] : (c.opciones || []).map((o) => [o, o]);
      return (
        <select style={input} value={v} onChange={(e) => set(e.target.value)}>
          <option value="">—</option>
          {ops.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          {v && !ops.some(([k]) => k === v) && <option value={v}>{v}</option>}
        </select>
      );
    }
    return <input style={input} type={c.tipo === "numero" ? "number" : c.tipo === "fecha" ? "date" : "text"} {...(c.tipo === "fecha" ? { min: "2015-01-01", max: "2100-12-31" } : {})} value={v} onChange={(e) => set(e.target.value)} />;
  };
  return (
    <div data-campos-propios style={{ display: "grid", gap: 8 }}>
      {propios.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 8 }}>
          {propios.map((c) => (
            <label key={c.id} style={campo} onContextMenu={(ev) => { ev.preventDefault(); ev.stopPropagation(); setMenu({ x: ev.clientX, y: ev.clientY, c }); }}>
              {c.nombre}
              {control(c)}
            </label>
          ))}
        </div>
      )}
      {!edit && <div><ButtonLike secondary onClick={() => abrir({ id: nuevoId(), ficha, nombre: "", tipo: "texto", orden: propios.length + 1 })}>+ Agregar un dato a esta ficha</ButtonLike></div>}
      {edit && (
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, display: "grid", gap: 8 }}>
          <div style={{ fontSize: 12, color: "#475569" }}>El dato aparece en todas las fichas de este tipo. No cambia ningún cálculo.</div>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
            <label style={campo}>Nombre del dato<input autoFocus style={input} value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} /></label>
            <label style={campo}>Tipo
              <select style={input} value={edit.tipo} onChange={(e) => setEdit({ ...edit, tipo: e.target.value as TipoCampo })}>{TIPOS_CAMPO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
            </label>
          </div>
          {edit.tipo === "lista" && <label style={campo}>Opciones, separadas por coma<input style={input} value={opciones} onChange={(e) => setOpciones(e.target.value)} /></label>}
          {(ficha === "maquina" || ficha === "rutina") && (
            <label style={{ fontSize: 13, display: "inline-flex", gap: 6 }}><input type="checkbox" checked={!!edit.enColumna} onChange={(e) => setEdit({ ...edit, enColumna: e.target.checked })} /> Mostrarlo también como columna en el listado</label>
          )}
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
            <ButtonLike secondary onClick={() => setEdit(null)}>Cancelar</ButtonLike>
            <ButtonLike
              disabled={!edit.nombre.trim()}
              onClick={() => { guardar({ ...edit, nombre: edit.nombre.trim(), opciones: edit.tipo === "lista" ? opciones.split(",").map((o) => o.trim()).filter(Boolean) : undefined }); setEdit(null); }}
            >Guardar el dato</ButtonLike>
          </div>
        </div>
      )}
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.c.nombre}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => abrir(menu.c)}>Cambiar nombre, tipo u opciones…</button>
          <button type="button" style={{ ...quickMenuItem, color: "#b91c1c" }} onClick={() => { if (window.confirm(`¿Quitar "${menu.c.nombre}" de todas las fichas de este tipo? Lo que tenga cargado deja de verse.`)) quitar(menu.c.id); setMenu(null); }}>Quitar de todas las fichas</button>
        </QuickMenu>
      )}
    </div>
  );
}
