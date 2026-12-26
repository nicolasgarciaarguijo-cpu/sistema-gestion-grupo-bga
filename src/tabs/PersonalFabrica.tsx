// FABRICACION · PERSONAL (Nicolas, 26/12/2026: "lo unico que quiero ver es personal, el listado de gente que tenemos; las capacidades
// van dentro de la ficha"). El nombre abre la ficha de Personal, donde se editan sus capacidades; al cerrarla se vuelve aca.
// Aparte, la COBERTURA DE TAREAS arranca vacia y se arma de a poco: solo muestra las tareas que se eligen (TipoTarea.enCobertura).
import React, { useState } from "react";
import { FichaFlotante } from "../ui/FichaFlotante";
import { ButtonLike, Panel, QuickMenu, QuickMenuTitle, quickMenuItem } from "../ui/primitives";
import {
  usePlanillaWidths, planillaWrap, planillaTable, colLabel, colDato, colFlexible,
  thEsquina, thColumna, thFlexible, tdNombre, tdDato, tdFlexible, PlanillaManija,
} from "../ui/planilla";
import { categoriaPrincipal, coberturaDeTareas, etiquetaCategoria, type CategoriaEmpleado } from "../domain/categoriasEmpleado";
import type { EstadoPresencia, TipoTarea } from "../domain/organizacionDiaria";

type Persona = { id: number; name: string; company: string; puesto?: string; equipo?: string; categoriasInternas?: number[]; tareasDominadas?: number[]; hoy: EstadoPresencia };

export function PersonalFabrica({
  empleados,
  categorias,
  companyShort,
  onAbrirFicha,
}: {
  empleados: Persona[];
  categorias: CategoriaEmpleado[];
  companyShort: (company: string) => string;
  // Ausente = el usuario no tiene permiso para la solapa Personal.
  onAbrirFicha?: (empleadoId: number) => void;
}) {
  const anchos = usePlanillaWidths("fabricacion.personal", { label: 260, col: 190, colCompact: 120 });
  return (
    <Panel span="full" title="Personal de fabricación" abierto>
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>
        {empleados.length} personas. {onAbrirFicha ? "Tocá un nombre para abrir su ficha y trabajar con sus capacidades; al cerrarla volvés acá." : "Las capacidades están en la ficha de cada uno (hace falta permiso para Personal)."}
      </div>
      <div style={{ ...planillaWrap, ...anchos.vars }}>
        <table className="planilla" style={planillaTable}>
          <colgroup><col style={colLabel} /><col style={colDato} /><col style={colDato} /><col style={colFlexible} /></colgroup>
          <thead>
            <tr>
              <th style={thEsquina}>Persona<PlanillaManija onMouseDown={(ev) => anchos.startResize(ev, "label")} onDoubleClick={anchos.resetLabel} /></th>
              <th style={thColumna}>Puesto<PlanillaManija onMouseDown={(ev) => anchos.startResize(ev, "col")} onDoubleClick={anchos.resetCol} /></th>
              <th style={thColumna}>Equipo</th>
              <th style={thFlexible}>Hoy</th>
            </tr>
          </thead>
          <tbody>
            {empleados.map((e) => {
              const cat = categoriaPrincipal(e.categoriasInternas, categorias);
              return (
                <tr key={e.id}>
                  <td style={tdNombre}>
                    {onAbrirFicha ? (
                      <button type="button" onClick={() => onAbrirFicha(e.id)} style={{ border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer" }}>{e.name}</button>
                    ) : e.name}{" "}
                    <span style={{ fontSize: 11, color: "#94a3b8" }}>{companyShort(e.company)}</span>
                  </td>
                  <td style={tdDato}>{e.puesto || (cat ? etiquetaCategoria(cat, categorias) : <span style={{ color: "#b45309" }}>sin cargar</span>)}</td>
                  <td style={tdDato}>{e.equipo || "—"}</td>
                  <td style={{ ...tdFlexible, color: e.hoy === "esta" ? "#166534" : e.hoy === "no_esta" ? "#b91c1c" : undefined }}>{e.hoy === "esta" ? "✓ está" : e.hoy === "no_esta" ? "✗ no está" : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function CoberturaDeTareas({
  empleados,
  categorias,
  tipos,
  onGuardarTipo,
}: {
  empleados: Array<{ id: number; name: string; categoriasInternas?: number[]; tareasDominadas?: number[] }>;
  categorias: CategoriaEmpleado[];
  tipos: TipoTarea[];
  onGuardarTipo: (t: TipoTarea) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; t: TipoTarea } | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const activas = tipos.filter((t) => t.activa !== false);
  const elegidas = activas.filter((t) => t.enCobertura);
  const cobertura = coberturaDeTareas(elegidas.map((t) => t.id), empleados, categorias);
  const faltan = activas.filter((t) => !t.enCobertura).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return (
    <Panel span="full" title="Cobertura de tareas · para contratar">
      <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>
        Sumá de a una las tareas que querés controlar y se ve quién puede hacer cada una. Click derecho en una tarea para sacarla de acá (sigue en el catálogo).
      </div>
      {elegidas.length === 0 && <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8 }}>Todavía no hay ninguna tarea elegida.</div>}
      {elegidas.map((t) => {
        const quienes = (cobertura.find((c) => c.tareaId === t.id)?.empleadoIds || []).map((id) => empleados.find((e) => e.id === id)?.name).filter(Boolean);
        return (
          <div key={t.id} data-cobertura={t.id} onContextMenu={(ev) => { ev.preventDefault(); setMenu({ x: ev.clientX, y: ev.clientY, t }); }} style={{ display: "flex", gap: 10, borderBottom: "1px solid #f1f5f9", padding: "4px 2px", fontSize: 13 }}>
            <b style={{ width: 260, flexShrink: 0 }}>{t.nombre}</b>
            <b style={{ width: 24, color: quienes.length === 0 ? "#b91c1c" : quienes.length === 1 ? "#b45309" : "#166534" }}>{quienes.length}</b>
            <span style={{ color: quienes.length ? "#334155" : "#b91c1c" }}>{quienes.length ? quienes.join(", ") : "Nadie: puesto a cubrir"}</span>
          </div>
        );
      })}
<div style={{ marginTop: 8 }}><ButtonLike onClick={() => setEligiendo(true)}>Elegir tareas…</ButtonLike></div>
      {eligiendo && (
        <FichaFlotante titulo="Tareas para controlar" onCerrar={() => setEligiendo(false)} ancho={620}>
          {[...elegidas, ...faltan].map((t) => (
            <label key={t.id} style={{ display: "flex", gap: 6, fontSize: 13, padding: "3px 0" }}>
              <input type="checkbox" checked={!!t.enCobertura} onChange={(ev) => onGuardarTipo({ ...t, enCobertura: ev.target.checked || undefined })} /> {t.nombre}
            </label>
          ))}
        </FichaFlotante>
      )}
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.t.nombre}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { onGuardarTipo({ ...menu.t, enCobertura: undefined }); setMenu(null); }}>Sacar de la cobertura</button>
        </QuickMenu>
      )}
    </Panel>
  );
}
