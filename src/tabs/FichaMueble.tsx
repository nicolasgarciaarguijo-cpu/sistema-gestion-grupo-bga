// FICHA DEL MUEBLE (Nicolas, 26/12/2026): primero la base; la base trae sus procesos (compartidos) y cada proceso abre su sub ficha. Se usa
// igual en el presupuesto y en fabricacion. Las cuentas estan en domain/fichaMueble.ts.
import React, { useState } from "react";
import { ButtonLike } from "../ui/primitives";
import { FichaFlotante } from "../ui/FichaFlotante";
import { CantidadesDelProyecto, FichaDeProceso, PasosEditables } from "./ProcesosFabrica";
import { deTipo, horasTexto, textoFalta, faltaDelProceso, tiempoDelProceso, type FichaFabrica, type FichaProceso } from "../domain/procesosFabrica";
import { basesDelMueble, basesParaElegir, cantidadesPorMuebles, cantidadesQuePide, faltaDelMueble, nombreDelMueble, procesosDelMueble, type FichaMueble as DatosFicha } from "../domain/fichaMueble";
import type { MuebleDelPresupuesto } from "../domain/presupuestoMuebles";

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };
const nombreBoton: React.CSSProperties = { border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer", textAlign: "left" };
const th: React.CSSProperties = { textAlign: "left", fontSize: 11.5, color: "#64748b", fontWeight: 600, padding: "4px 6px", borderBottom: "1px solid #cbd5e1" };
const td: React.CSSProperties = { padding: "5px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "top" };
const titulo: React.CSSProperties = { fontWeight: 800, fontSize: 14, margin: "18px 0 6px" };
const gris: React.CSSProperties = { fontSize: 12.5, color: "#64748b" };
const cruz: React.CSSProperties = { border: "none", background: "none", color: "#b91c1c", fontSize: 17, fontWeight: 700, cursor: "pointer", padding: "0 4px" };
const sinRepetir = (xs: number[]) => Array.from(new Set(xs));

export function FichaMueble({ mueble, fichas, onCambiar, onQuitar, onGuardarFicha, onCerrar, nuevoId }: {
  mueble: MuebleDelPresupuesto;
  fichas: FichaFabrica[];
  onCambiar: (c: Partial<MuebleDelPresupuesto>) => void;
  onQuitar: () => void;
  // Guarda un proceso COMPARTIDO (cambia en todos los muebles).
  onGuardarFicha: (f: FichaFabrica) => void;
  onCerrar: () => void;
  nuevoId: () => number;
}) {
  const [subficha, setSubficha] = useState<number | null>(null);
  const [compartido, setCompartido] = useState<number | null>(null);
  const f: DatosFicha = mueble.ficha || { bases: [] };
  const set = (c: Partial<DatosFicha>) => onCambiar({ ficha: { ...f, ...c } });
  const bases = basesParaElegir(fichas);
  // Una base elegida que despues se quito de la lista se sigue viendo, para poder destildarla.
  const elegibles = [...bases, ...basesDelMueble(f, fichas).filter((b) => !bases.some((x) => x.id === b.id))];
  const procesos = procesosDelMueble(f, fichas);
  const todos = deTipo(fichas, "proceso", true);
  const etapas = deTipo(fichas, "etapa", true);
  const total = cantidadesPorMuebles(f.cantidades, mueble.cantidad);
  const tiempos = new Map(procesos.map((x) => [x.proceso.id, tiempoDelProceso(x.proceso, total)]));
  const suma = (k: "minutosReloj" | "minutosPersona") => Array.from(tiempos.values()).reduce((s, x) => s + x[k], 0);
  const pide = cantidadesQuePide(procesos);
  const faltan = faltaDelMueble(mueble, fichas);
  const quitados = todos.filter((p) => f.procesosQuitados?.includes(p.id) && !procesos.some((x) => x.proceso.id === p.id));
  const agregables = todos.filter((p) => !p.oculta && !procesos.some((x) => x.proceso.id === p.id) && !quitados.includes(p));

  const agregar = (id: number) => set({ procesosDeMas: sinRepetir([...(f.procesosDeMas || []), id]), procesosQuitados: (f.procesosQuitados || []).filter((x) => x !== id) });
  const reponer = (id: number) => set({ procesosQuitados: (f.procesosQuitados || []).filter((x) => x !== id) });
  const quitar = (id: number, deBase: boolean) =>
    set({ procesosDeMas: (f.procesosDeMas || []).filter((x) => x !== id), procesosQuitados: deBase ? sinRepetir([...(f.procesosQuitados || []), id]) : f.procesosQuitados });
  const nuevoProceso = () => {
    const id = nuevoId();
    onGuardarFicha({ id, tipo: "proceso", orden: todos.reduce((m, p) => Math.max(m, p.orden), 0) + 1, etapaId: etapas.find((e) => e.ambito === "Fabricación")?.id, nombre: "Proceso nuevo", pasos: [] });
    agregar(id);
    setCompartido(id);
  };
  const setPropios = (id: number, pasos?: FichaProceso["pasos"]) => {
    const { [id]: _, ...resto } = f.pasosPropios || {};
    set({ pasosPropios: pasos ? { ...resto, [id]: pasos } : resto });
  };
  const abierto = procesos.find((x) => x.proceso.id === subficha);
  const original = todos.find((p) => p.id === compartido);
  const puestos = deTipo(fichas, "puesto").map((x) => x.nombre);

  return (
    <FichaFlotante titulo={nombreDelMueble(mueble, [], fichas) === "mueble" ? "Mueble nuevo" : nombreDelMueble(mueble, [], fichas)} detalle="Ficha del mueble · la misma en el presupuesto y en fabricación · los cambios se guardan con el trabajo" onCerrar={onCerrar}>
      <div style={{ display: "grid", gridTemplateColumns: "2fr repeat(4, minmax(80px, 1fr))", gap: 8 }}>
        <label style={campo}>Nombre<input style={input} placeholder="Bajo mesada cocina" value={mueble.nombre || ""} onChange={(e) => onCambiar({ nombre: e.target.value })} /></label>
        {([["cantidad", "Cantidad de muebles"], ["largo", "Largo (m)"], ["alto", "Alto (m)"], ["profundidad", "Prof. (m)"]] as const).map(([k, l]) => (
          <label key={k} style={campo}>{l}<input type="number" min={0} step="any" style={input} value={mueble[k] || ""} onChange={(e) => onCambiar({ [k]: Math.max(0, Number(e.target.value) || 0) })} /></label>
        ))}
      </div>

      <div style={titulo}>1 · Base del mueble</div>
      <div style={{ ...gris, marginBottom: 6 }}>Elegí con qué materiales se hace: una o varias. Cada base trae sus procesos.</div>
      <div data-bases style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {elegibles.map((b) => {
          const on = f.bases.includes(b.id);
          return (
            <label key={b.id} title={b.caracteristicas} style={{ display: "flex", gap: 7, alignItems: "center", border: `1px solid ${on ? "#1d4ed8" : "#cbd5e1"}`, background: on ? "#eff6ff" : "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" checked={on} onChange={() => set({ bases: on ? f.bases.filter((x) => x !== b.id) : [...f.bases, b.id] })} />{b.nombre || "Sin nombre"}
            </label>
          );
        })}
      </div>
      {basesDelMueble(f, fichas).filter((b) => b.aTenerEnCuenta).map((b) => <div key={b.id} style={{ ...gris, marginTop: 5 }}><b>{b.nombre}:</b> {b.aTenerEnCuenta}</div>)}

      <div style={titulo}>2 · Procesos</div>
      {procesos.length === 0 ? <div style={gris}>{f.bases.length ? "Esta base todavía no tiene procesos: agregalos acá abajo." : "Elegí la base y aparecen sus procesos."}</div> : (
        <table data-procesos style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead><tr><th style={th}>Proceso</th><th style={th}>Viene de</th><th style={th}>Pasos</th><th style={th} title="Haciendo a la vez lo que se puede, si alcanza la gente">Duración</th><th style={th} title="Lo que ocupa a la gente; la máquina sola no suma">Trabajo de la gente</th><th style={th}>Falta</th><th style={th} /></tr></thead>
          <tbody>
            {procesos.map(({ proceso: p, deBases, ajustado }) => {
              const t = tiempos.get(p.id)!;
              const pendiente = textoFalta(faltaDelProceso(p));
              return (
                <tr key={p.id}>
                  <td style={td}><button type="button" style={nombreBoton} onClick={() => setSubficha(p.id)}>{p.nombre || "Sin nombre"}</button>{ajustado && <span style={{ fontSize: 11.5, color: "#7c3aed", fontWeight: 700 }}> · cambiado en este mueble</span>}</td>
                  <td style={td}>{deBases.length ? deBases.join(" + ") : <b style={{ color: "#0f766e" }}>agregado</b>}</td>
                  <td style={td}>{p.pasos.length}</td>
                  <td style={td}>{horasTexto(t.minutosReloj)}</td>
                  <td style={td}>{horasTexto(t.minutosPersona)}</td>
                  <td style={{ ...td, color: "#b45309", fontWeight: 700 }}>{pendiente || "—"}</td>
                  <td style={{ ...td, width: 26 }}><button type="button" aria-label={`Quitar ${p.nombre}`} title="Quitarlo de este mueble" style={cruz} onClick={() => quitar(p.id, deBases.length > 0)}>×</button></td>
                </tr>
              );
            })}
            <tr style={{ fontWeight: 800 }}><td style={td}>Total</td><td style={td} /><td style={td} /><td style={td}>{horasTexto(suma("minutosReloj"))}</td><td style={td}>{horasTexto(suma("minutosPersona"))}</td><td style={td} /><td style={td} /></tr>
          </tbody>
        </table>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        {agregables.length > 0 && (
          <select aria-label="Agregar un proceso" value="" style={{ ...input, width: 240 }} onChange={(e) => e.target.value && agregar(Number(e.target.value))}>
            <option value="">+ Agregar un proceso ya cargado…</option>{agregables.map((p) => <option key={p.id} value={p.id}>{p.nombre || "Sin nombre"}</option>)}
          </select>
        )}
        <ButtonLike secondary onClick={nuevoProceso}>+ Proceso nuevo</ButtonLike>
        {quitados.map((p) => <span key={p.id} style={gris}>Quitado: {p.nombre} <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => reponer(p.id)}>volver a ponerlo</button></span>)}
      </div>

      {procesos.length > 0 && (
        <>
          <div style={titulo}>3 · Cantidades de un mueble</div>
          <div style={{ ...gris, marginBottom: 6 }}>Solo lo que piden sus procesos{mueble.cantidad > 1 ? `; se multiplica por los ${mueble.cantidad} muebles` : ""}. En amarillo, lo que falta: si no lleva, poné 0.</div>
          <CantidadesDelProyecto cantidades={f.cantidades} claves={pide.claves} conModulos={pide.modulos} onCambiar={(cantidades) => set({ cantidades })} nuevoId={nuevoId} />
        </>
      )}

      <div style={titulo}>4 · Qué falta</div>
      <div data-falta-mueble style={{ borderRadius: 8, padding: "8px 10px", fontSize: 13, background: faltan.length ? "#fffbeb" : "#f0fdf4", border: `1px solid ${faltan.length ? "#fde68a" : "#bbf7d0"}`, color: faltan.length ? "#92400e" : "#166534" }}>
        {faltan.length ? <><b>Con esto incompleto, las horas quedan cortas:</b>{faltan.map((x) => <div key={x}>• {x}</div>)}</> : <b>✓ Está completo para presupuestar y fabricar.</b>}
      </div>
      <label style={{ ...campo, marginTop: 12 }}>Notas<textarea style={{ ...input, minHeight: 60 }} value={f.notas || ""} onChange={(e) => set({ notas: e.target.value || undefined })} /></label>
      <div style={{ textAlign: "right", marginTop: 10 }}>
        <button type="button" onClick={() => { if (window.confirm(`¿Quitar "${nombreDelMueble(mueble, [], fichas)}"?`)) onQuitar(); }} style={{ border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 10, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>Quitar este mueble</button>
      </div>

      {abierto && (
        <FichaFlotante titulo={abierto.proceso.nombre || "Proceso"} detalle={`Sub ficha del proceso en ${nombreDelMueble(mueble, [], fichas)}`} onCerrar={() => setSubficha(null)}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", background: abierto.ajustado ? "#f5f3ff" : "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px", marginBottom: 10, fontSize: 13 }}>
            <span style={{ flex: "1 1 320px" }}>{abierto.ajustado ? <><b>Pasos cambiados solo en este mueble.</b> Los demás muebles siguen con los del proceso compartido.</> : <><b>Son los pasos compartidos.</b> Lo que agregues, quites o cambies acá queda solo en este mueble.</>}</span>
            {abierto.ajustado && <ButtonLike secondary onClick={() => { if (window.confirm("¿Volver a los pasos compartidos? Se pierde lo cambiado en este mueble.")) setPropios(abierto.proceso.id); }}>Volver a los compartidos</ButtonLike>}
            <ButtonLike secondary onClick={() => { setSubficha(null); setCompartido(abierto.proceso.id); }}>Cambiarlo en todos los muebles</ButtonLike>
          </div>
          <PasosEditables pasos={abierto.proceso.pasos} puestos={puestos} nuevoId={nuevoId} onCambiar={(pasos) => setPropios(abierto.proceso.id, pasos)} />
          {abierto.proceso.notas && <div style={{ ...gris, whiteSpace: "pre-wrap" }}>{abierto.proceso.notas}</div>}
        </FichaFlotante>
      )}
      {original && <FichaDeProceso ficha={original} etapas={etapas.filter((x) => x.ambito === "Fabricación")} puestos={puestos} onGuardar={onGuardarFicha} onCerrar={() => setCompartido(null)} nuevoId={nuevoId} />}
    </FichaFlotante>
  );
}
