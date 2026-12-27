// ANALISIS DE FABRICACION (Nicolas, 27/12/2026): "una ficha sola: primero la base, despues la combinacion si existe, las cantidades de modulos,
// puertas, cajones, y a partir de ahi veo el paso a paso con sus tiempos, que puedo editar siempre que quiera; arriba de todo la fecha de
// modificacion para seguir los avances". Los procesos se cargan aparte (Datos de base → Alimentacion) y la ficha los toma. Es la misma en el
// presupuesto y en fabricacion. Las cuentas estan en domain/fichaMueble.ts.
import React, { useState } from "react";
import { ButtonLike } from "../ui/primitives";
import { FichaFlotante } from "../ui/FichaFlotante";
import { CantidadesDelProyecto, FichaDeProceso, PasosEditables } from "./ProcesosFabrica";
import { MaterialesFicha } from "./MaterialesFicha";
import type { ConvertidorMateriales, ItemStockParaMateriales } from "../domain/tiposMueble";
import { cantidadDe, deTipo, horasTexto, textoFalta, faltaDelProceso, tiempoDelProceso, type FichaFabrica, type FichaProceso } from "../domain/procesosFabrica";
import { basesDelMueble, combinacionDe, basesParaElegir, cantidadesPorMuebles, cantidadesQuePide, faltaDelMueble, nombreDelMueble, procesosDelMueble, type FichaMueble as DatosFicha } from "../domain/fichaMueble";
import type { MuebleDelPresupuesto } from "../domain/presupuestoMuebles";

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };
const nombreBoton: React.CSSProperties = { border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer", textAlign: "left" };
const th: React.CSSProperties = { textAlign: "left", fontSize: 11.5, color: "#64748b", fontWeight: 600, padding: "4px 6px", borderBottom: "1px solid #cbd5e1" };
const td: React.CSSProperties = { padding: "5px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "top" };
const titulo: React.CSSProperties = { fontWeight: 800, fontSize: 14, margin: "18px 0 6px" };
const gris: React.CSSProperties = { fontSize: 12.5, color: "#64748b" };
const cruz: React.CSSProperties = { border: "none", background: "none", color: "#b91c1c", fontSize: 17, fontWeight: 700, cursor: "pointer", padding: "0 4px" };
const fechaHora = (iso: string) => new Date(iso).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const chip = (on: boolean): React.CSSProperties => ({ display: "flex", gap: 7, alignItems: "center", border: `1px solid ${on ? "#1d4ed8" : "#cbd5e1"}`, background: on ? "#eff6ff" : "#fff", borderRadius: 8, padding: "7px 12px", fontSize: 13.5, fontWeight: 700, cursor: "pointer" });
const sinRepetir = (xs: number[]) => Array.from(new Set(xs));

export function FichaMueble({ mueble, fichas, onCambiar, onQuitar, onGuardarFicha, onCerrar, nuevoId, stock = [], convertidor, money }: {
  mueble: MuebleDelPresupuesto;
  fichas: FichaFabrica[];
  onCambiar: (c: Partial<MuebleDelPresupuesto>) => void;
  onQuitar: () => void;
  // Guarda un proceso COMPARTIDO (cambia en todos los muebles).
  onGuardarFicha: (f: FichaFabrica) => void;
  onCerrar: () => void;
  nuevoId: () => number;
  stock?: ItemStockParaMateriales[];
  convertidor?: ConvertidorMateriales;
  // Con precios solo en el presupuesto.
  money?: (n: number) => string;
}) {
  // Lo que se abrio o cerro a mano; sin tocar, el proceso que este mueble no lleva arranca plegado.
  const [abiertos, setAbiertos] = useState<Record<number, boolean>>({});
  const [verAvances, setVerAvances] = useState(false);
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
  const pide = cantidadesQuePide(procesos, f.bases);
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
  // La primera es la base; las otras, con que se combina.
  const [principal, ...combinadas] = f.bases;
  const combinacion = combinacionDe(f.bases, fichas);
  const avances = f.avances || [];
  const ultimo = avances[avances.length - 1];
  const original = todos.find((p) => p.id === compartido);
  const puestos = deTipo(fichas, "puesto").map((x) => x.nombre);

  return (
    <FichaFlotante titulo={`Análisis de fabricación${nombreDelMueble(mueble, [], fichas) === "mueble" ? "" : ` · ${nombreDelMueble(mueble, [], fichas)}`}`} detalle="La misma ficha en el presupuesto y en fabricación" onCerrar={onCerrar}>
      <div data-modificacion style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 12px", marginBottom: 12 }}>
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "baseline" }}>
          <div style={{ fontSize: 13 }}>Última modificación: <b>{ultimo ? fechaHora(ultimo.fecha) : "todavía sin cambios"}</b>{ultimo?.quien ? ` · ${ultimo.quien}` : ""}{avances.length > 0 && <> · <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => setVerAvances(!verAvances)}>{verAvances ? "Esconder avances" : "Ver avances"}</button></>}</div>
          <div style={{ fontSize: 13 }}>Fabricación: <b>{horasTexto(suma("minutosReloj"))}</b></div>
          <div style={{ fontSize: 13 }}>Trabajo de la gente: <b>{horasTexto(suma("minutosPersona"))}</b></div>
          <div style={{ fontSize: 13, color: faltan.length ? "#b45309" : "#166534", fontWeight: 700 }}>{faltan.length ? `Falta completar: ${faltan.length}` : "✓ Completa"}</div>
        </div>
        {verAvances && (
          <table data-avances style={{ borderCollapse: "collapse", width: "100%", marginTop: 8 }}>
            <thead><tr><th style={th}>Fecha</th><th style={th}>Quién</th><th style={th}>Qué se tocó</th><th style={th}>Quedó por completar</th></tr></thead>
            <tbody>{[...avances].reverse().map((a, i) => <tr key={i}><td style={td}>{fechaHora(a.fecha)}</td><td style={td}>{a.quien || "—"}</td><td style={td}>{a.que.join(", ") || "—"}</td><td style={td}>{a.faltan || "nada"}</td></tr>)}</tbody>
          </table>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr repeat(4, minmax(80px, 1fr))", gap: 8 }}>
        <label style={campo}>Nombre<input style={input} placeholder="Bajo mesada cocina" value={mueble.nombre || ""} onChange={(e) => onCambiar({ nombre: e.target.value })} /></label>
        {([["cantidad", "Cantidad de muebles"], ["largo", "Largo (m)"], ["alto", "Alto (m)"], ["profundidad", "Prof. (m)"]] as const).map(([k, l]) => (
          <label key={k} style={campo}>{l}<input type="number" min={0} step="any" style={input} value={mueble[k] || ""} onChange={(e) => onCambiar({ [k]: Math.max(0, Number(e.target.value) || 0) })} /></label>
        ))}
      </div>

      <div style={titulo}>1 · Base del mueble</div>
      <div data-bases style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {elegibles.map((x) => (
          <label key={x.id} title={x.caracteristicas} style={chip(principal === x.id)}>
            <input type="radio" name={`base-${mueble.id}`} checked={principal === x.id} onChange={() => set({ bases: [x.id, ...combinadas.filter((y) => y !== x.id)] })} />{x.nombre || "Sin nombre"}
          </label>
        ))}
      </div>
      {principal != null && (
        <div data-combinacion style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 8 }}>
          <span style={gris}>¿Se combina con otra?</span>
          {elegibles.filter((x) => x.id !== principal).map((x) => {
            const on = combinadas.includes(x.id);
            return <label key={x.id} title={x.caracteristicas} style={{ ...chip(on), padding: "4px 10px", fontSize: 13 }}><input type="checkbox" checked={on} onChange={() => set({ bases: on ? f.bases.filter((y) => y !== x.id) : [...f.bases, x.id] })} />{x.nombre || "Sin nombre"}</label>;
          })}
        </div>
      )}
      {combinacion && <div style={{ ...gris, marginTop: 6 }}><b>{combinacion.nombre}.</b> {combinacion.aTenerEnCuenta || combinacion.caracteristicas}</div>}

      {f.bases.length > 0 && (
        <>
          <div style={titulo}>2 · Cantidades de un mueble</div>
          <div style={{ ...gris, marginBottom: 6 }}>{mueble.cantidad > 1 ? `Se multiplica por los ${mueble.cantidad} muebles. ` : ""}En amarillo, lo que falta: si no lleva, poné 0. Click derecho en un módulo para duplicarlo o quitarlo.</div>
          <CantidadesDelProyecto cantidades={f.cantidades} claves={pide.claves} conModulos otrasPedidas={pide.otras} onCambiar={(cantidades) => set({ cantidades })} nuevoId={nuevoId} />
        </>
      )}

      <div style={titulo}>3 · Paso a paso y tiempos</div>
      {procesos.length === 0 ? <div style={gris}>{f.bases.length ? "Esta base todavía no tiene procesos: agregalos acá abajo." : "Elegí la base y aparece cómo se fabrica."}</div> : <div style={{ ...gris, marginBottom: 6 }}>Lo que cambies acá queda solo en este mueble. Mismo número con distinta letra (3A, 3B) se hace a la vez, con distintas personas. En gris, los pasos que este mueble no lleva. Click derecho en un paso: agregar otro o quitarlo.</div>}
      <div data-procesos style={{ display: "grid", gap: 10 }}>
        {procesos.map(({ proceso: p, deBases, ajustado }, i) => {
          const t = tiempos.get(p.id)!;
          const noLleva = suma("minutosReloj") > 0 && !p.pasos.some((s) => cantidadDe(s.por, total) > 0) && p.pasos.length > 0;
          const abierto = abiertos[p.id] ?? !noLleva;
          const pendiente = textoFalta(faltaDelProceso(p));
          return (
            <div key={p.id} data-proceso={p.nombre} style={{ border: "1px solid #cbd5e1", borderRadius: 10, overflow: "hidden" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", background: "#f1f5f9", padding: "7px 10px", fontSize: 13 }}>
                <button type="button" aria-expanded={abierto} style={{ ...nombreBoton, fontSize: 14 }} onClick={() => setAbiertos({ ...abiertos, [p.id]: !abierto })}>{abierto ? "▾" : "▸"} {i + 1}. {p.nombre || "Sin nombre"}</button>
                <span style={gris}>{deBases.length ? deBases.join(" + ") : "agregado"}</span>
                {noLleva ? <span style={gris}>sin cantidades en este mueble</span> : <><span title="Haciendo a la vez lo que se puede, si alcanza la gente">Dura <b>{horasTexto(t.minutosReloj)}</b></span>
                <span title="Lo que ocupa a la gente; la máquina sola no suma">Gente <b>{horasTexto(t.minutosPersona)}</b></span></>}
                {pendiente && <b style={{ color: "#b45309", fontSize: 12.5 }}>{pendiente}</b>}
                {ajustado && <b style={{ color: "#7c3aed", fontSize: 12.5 }}>cambiado en este mueble</b>}
                <span style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center" }}>
                  {ajustado && <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => { if (window.confirm("¿Volver a los pasos compartidos? Se pierde lo cambiado en este mueble.")) setPropios(p.id); }}>Volver a los compartidos</button>}
                  <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => setCompartido(p.id)}>Cambiarlo en todos los muebles</button>
                  <button type="button" aria-label={`Quitar ${p.nombre}`} title="Quitarlo de este mueble" style={cruz} onClick={() => quitar(p.id, deBases.length > 0)}>×</button>
                </span>
              </div>
              {abierto && (
                <div style={{ padding: "6px 10px 0" }}>
                  <PasosEditables pasos={p.pasos} puestos={puestos} nuevoId={nuevoId} cantidades={total} onCambiar={(pasos) => setPropios(p.id, pasos)} />
                  {p.notas && <details style={{ ...gris, marginBottom: 8 }}><summary style={{ cursor: "pointer" }}>Notas del proceso</summary><div style={{ whiteSpace: "pre-wrap" }}>{p.notas}</div></details>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        {agregables.length > 0 && (
          <select aria-label="Agregar un proceso" value="" style={{ ...input, width: 240 }} onChange={(e) => e.target.value && agregar(Number(e.target.value))}>
            <option value="">+ Agregar un proceso ya cargado…</option>{agregables.map((p) => <option key={p.id} value={p.id}>{p.nombre || "Sin nombre"}</option>)}
          </select>
        )}
        <ButtonLike secondary onClick={nuevoProceso}>+ Proceso nuevo</ButtonLike>
        {quitados.map((p) => <span key={p.id} style={gris}>Quitado: {p.nombre} <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => reponer(p.id)}>volver a ponerlo</button></span>)}
      </div>

      {f.bases.length > 0 && (
        <>
          <div style={titulo}>4 · Materiales</div>
          <div style={{ ...gris, marginBottom: 6 }}>Salen de las cantidades de arriba, más el desperdicio: 20% en placas y cantos, nada en herrajes. Todo se puede cambiar acá, solo para este mueble. Si las placas ya vienen contadas del archivo de corte, poné 0% para no sumar dos veces el sobrante.</div>
          <MaterialesFicha mueble={mueble} ficha={f} fichas={fichas} stock={stock} convertidor={convertidor} money={money} onCambiar={set} nuevoId={nuevoId} />
        </>
      )}

      <div style={titulo}>5 · Qué falta</div>
      <div data-falta-mueble style={{ borderRadius: 8, padding: "8px 10px", fontSize: 13, background: faltan.length ? "#fffbeb" : "#f0fdf4", border: `1px solid ${faltan.length ? "#fde68a" : "#bbf7d0"}`, color: faltan.length ? "#92400e" : "#166534" }}>
        {faltan.length ? <><b>Con esto incompleto, las horas o los materiales quedan cortos:</b>{faltan.map((x) => <div key={x}>• {x}</div>)}</> : <b>✓ Está completo para presupuestar y fabricar.</b>}
      </div>
      <label style={{ ...campo, marginTop: 12 }}>Notas<textarea style={{ ...input, minHeight: 60 }} value={f.notas || ""} onChange={(e) => set({ notas: e.target.value || undefined })} /></label>
      <div style={{ textAlign: "right", marginTop: 10 }}>
        <button type="button" onClick={() => { if (window.confirm(`¿Quitar "${nombreDelMueble(mueble, [], fichas)}"?`)) onQuitar(); }} style={{ border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 10, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>Quitar este mueble</button>
      </div>

      {original && <FichaDeProceso ficha={original} etapas={etapas.filter((x) => x.ambito === "Fabricación")} puestos={puestos} onGuardar={onGuardarFicha} onCerrar={() => setCompartido(null)} nuevoId={nuevoId} />}
    </FichaFlotante>
  );
}
