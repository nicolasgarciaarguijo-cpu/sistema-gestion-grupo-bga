// FICHAS DE PROCESOS, BASES, ETAPAS Y SECTORES (planilla de Nicolas, 26/12/2026). El listado solo muestra: el nombre abre la ficha y ahi se
// edita todo. Click derecho: quitar o recuperar (no se borra: queda como oculta). Ver domain/procesosFabrica.ts.
import React, { useState } from "react";
import { ButtonLike, QuickMenu, QuickMenuTitle, quickMenuItem } from "../ui/primitives";
import { FichaFlotante } from "../ui/FichaFlotante";
import { procesosDeLaBase } from "../domain/fichaMueble";
import {
  AMBITOS, BISAGRAS_POR_PUERTA, CANTIDADES, UNIDADES, agregarDespues, agregarEnSimultaneo, cantidadDe, conOtraCantidad, deTipo, faltaDelProceso, horasTexto, idDePersona, nombreDeOtra, otraCantidad, pasosOrdenados, procesoDeLaPlanilla, quitarPaso, sinOtraCantidad, textoFalta, totalesDeModulos,
  type CantidadesProyecto, type ClaveCantidad, type FichaBase, type FichaEtapa, type FichaFabrica, type FichaPersona, type FichaProceso, type FichaSector, type ModuloProyecto, type PasoProceso, type Unidad,
} from "../domain/procesosFabrica";

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };
const nombreBoton: React.CSSProperties = { border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer", textAlign: "left" };
const th: React.CSSProperties = { textAlign: "left", fontSize: 11.5, color: "#64748b", fontWeight: 600, padding: "4px 6px", borderBottom: "1px solid #cbd5e1" };
const td: React.CSSProperties = { padding: "4px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "top" };
const falta: React.CSSProperties = { color: "#b45309", fontWeight: 700 };
const numero = (v: string) => (v.trim() === "" ? undefined : Math.max(0, Number(v) || 0));

type Guardar = (f: FichaFabrica) => void;
type Comun = { fichas: FichaFabrica[]; onGuardar: Guardar; nuevoId: () => number };

function useOcultar(onGuardar: Guardar) {
  const [verOcultas, setVerOcultas] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; f: FichaFabrica; nombre: string } | null>(null);
  const alClickDerecho = (f: FichaFabrica, nombre: string) => (ev: React.MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); setMenu({ x: ev.clientX, y: ev.clientY, f, nombre }); };
  const pie = (cuantas: number) => cuantas > 0 && <button type="button" style={{ ...nombreBoton, fontWeight: 400, fontSize: 12 }} onClick={() => setVerOcultas(!verOcultas)}>{verOcultas ? "Esconder lo quitado" : `Ver lo quitado (${cuantas})`}</button>;
  const ventana = menu && (
    <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
      <QuickMenuTitle>{menu.nombre || "Sin nombre"}</QuickMenuTitle>
      <button type="button" style={menu.f.oculta ? quickMenuItem : { ...quickMenuItem, color: "#b91c1c" }} onClick={() => { onGuardar({ ...menu.f, oculta: menu.f.oculta ? undefined : true } as FichaFabrica); setMenu(null); }}>{menu.f.oculta ? "Recuperar" : "Quitar (se puede recuperar)"}</button>
    </QuickMenu>
  );
  return { verOcultas, alClickDerecho, pie, ventana };
}

// ---- Procesos --------------------------------------------------------------------------------------------------------
export function ProcesosFabrica({ fichas, onGuardar, nuevoId }: Comun) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const o = useOcultar(onGuardar);
  const todos = deTipo(fichas, "proceso", true);
  const etapas = deTipo(fichas, "etapa", true).filter((x) => x.ambito === "Fabricación");
  const etapaDe = (id?: number) => { const x = etapas.find((y) => y.id === id); return x ? `Etapa ${x.orden} · ${x.nombre}` : "—"; };
  const ficha = todos.find((p) => p.id === abierta);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ fontSize: 12.5, color: "#64748b" }}>Tocá un proceso para abrir su ficha: pasos, minutos, por qué se cuentan y quién los hace. Click derecho para quitarlo. Qué procesos lleva cada mueble depende de su base (Bases de mueble).</div>
      {(() => {
        const pendientes = todos.filter((p) => !p.oculta && textoFalta(faltaDelProceso(p)));
        return pendientes.length > 0 && <div data-falta-completar style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "7px 10px", fontSize: 12.5, color: "#92400e" }}><strong>Falta completar {pendientes.length} de {todos.filter((p) => !p.oculta).length} procesos.</strong> Lo que falta está en amarillo dentro de cada ficha.</div>;
      })()}
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={th}>Proceso</th><th style={th}>Etapa</th><th style={th}>Pasos</th><th style={th}>Falta</th></tr></thead>
        <tbody>
          {todos.filter((p) => o.verOcultas || !p.oculta).map((p) => {
            const pendiente = textoFalta(faltaDelProceso(p));
            return (
              <tr key={p.id} onContextMenu={o.alClickDerecho(p, p.nombre)} style={{ opacity: p.oculta ? 0.5 : 1 }}>
                <td style={td}><button type="button" style={nombreBoton} onClick={() => setAbierta(p.id)}>{p.nombre || "Sin nombre"}</button></td>
                <td style={td}>{etapaDe(p.etapaId)}</td>
                <td style={td}>{p.pasos.length}</td>
                <td style={td}>{pendiente ? <span style={falta}>{pendiente}</span> : <span style={{ color: "#166534", fontWeight: 700 }}>✓ completo</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <ButtonLike secondary onClick={() => { const id = nuevoId(); onGuardar({ id, tipo: "proceso", orden: todos.reduce((m, p) => Math.max(m, p.orden), 0) + 1, etapaId: etapas[0]?.id, nombre: "Proceso nuevo", pasos: [] }); setAbierta(id); }}>+ Proceso</ButtonLike>
        {o.pie(todos.filter((p) => p.oculta).length)}
      </div>
      {ficha && <FichaDeProceso ficha={ficha} etapas={etapas} puestos={deTipo(fichas, "puesto").map((x) => x.nombre)} onGuardar={onGuardar} onCerrar={() => setAbierta(null)} nuevoId={nuevoId} />}
      {o.ventana}
    </div>
  );
}

export function FichaDeProceso({ ficha, etapas, puestos, onGuardar, onCerrar, nuevoId }: { ficha: FichaProceso; etapas: FichaEtapa[]; puestos: string[]; onGuardar: Guardar; onCerrar: () => void; nuevoId: () => number }) {
  const set = (c: Partial<FichaProceso>) => onGuardar({ ...ficha, ...c });
  const original = procesoDeLaPlanilla(ficha.id);
  return (
    <FichaFlotante titulo={ficha.nombre || "Proceso"} detalle="Proceso compartido · lo que cambies vale para todos los muebles que lo usan · se guarda solo" onCerrar={onCerrar}>
      <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 1fr", gap: 8, marginBottom: 10 }}>
        <label style={campo}>N.º en la lista<input type="number" min={1} style={input} value={ficha.orden} onChange={(ev) => set({ orden: numero(ev.target.value) ?? ficha.orden })} /></label>
        <label style={campo}>Nombre<input style={input} value={ficha.nombre} onChange={(ev) => set({ nombre: ev.target.value })} /></label>
        <label style={campo}>Etapa
          <select style={input} value={ficha.etapaId ?? ""} onChange={(ev) => set({ etapaId: numero(ev.target.value) })}>
            <option value="">—</option>
            {etapas.filter((x) => !x.oculta || x.id === ficha.etapaId).map((x) => <option key={x.id} value={x.id}>{`Etapa ${x.orden} · ${x.nombre}`}</option>)}
          </select>
        </label>
      </div>
      <PasosEditables pasos={ficha.pasos} puestos={puestos} nuevoId={nuevoId} onCambiar={(pasos) => set({ pasos })} />
      <label style={campo}>Notas<textarea style={{ ...input, minHeight: 90 }} value={ficha.notas || ""} onChange={(ev) => set({ notas: ev.target.value || undefined })} /></label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, borderTop: "1px solid #e2e8f0", paddingTop: 10 }}>
        {ficha.pasos.some((s) => s.minutos != null) && <ButtonLike secondary onClick={() => { if (window.confirm("¿Vaciar los minutos de todos los pasos? Los pasos quedan.")) set({ pasos: ficha.pasos.map((s) => ({ ...s, minutos: undefined })) }); }}>Vaciar los tiempos</ButtonLike>}
        {ficha.pasos.length > 0 && <ButtonLike secondary onClick={() => { if (window.confirm("¿Quitar todos los pasos para armar este proceso de cero?")) set({ pasos: [] }); }}>Quitar todos los pasos</ButtonLike>}
        {original && JSON.stringify(original.pasos) !== JSON.stringify(ficha.pasos) && <ButtonLike secondary onClick={() => { if (window.confirm("¿Volver a los pasos y tiempos de la planilla? Se pierde lo que cambiaste en los pasos de esta ficha.")) set({ pasos: original.pasos }); }}>Volver a lo de la planilla</ButtonLike>}
        <button type="button" onClick={() => { if (window.confirm(`¿Quitar el proceso "${ficha.nombre || "sin nombre"}"? Se puede recuperar desde «Ver lo quitado».`)) { set({ oculta: true }); onCerrar(); } }} style={{ marginLeft: "auto", border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 10, padding: "8px 14px", fontWeight: 700, cursor: "pointer" }}>Quitar este proceso</button>
      </div>
    </FichaFlotante>
  );
}
// Los pasos de un proceso: los usa la ficha del proceso compartido y la sub ficha de un mueble.
// Con `cantidades` (analisis de fabricacion de un mueble) muestra cuanto lleva cada paso y apaga los que ese mueble no necesita.
export function PasosEditables({ pasos, puestos, onCambiar, nuevoId, cantidades }: { pasos: PasoProceso[]; puestos: string[]; onCambiar: (pasos: PasoProceso[]) => void; nuevoId: () => number; cantidades?: CantidadesProyecto }) {
  const enMueble = !!cantidades;
  const propias = Array.from(new Set([...pasos.map((s) => nombreDeOtra(s.por)), ...(cantidades?.otras || []).map((x) => x.nombre)].filter((x): x is string => !!x)));
  const elegirPor = (id: number, v: string) => {
    if (v !== "nueva") return setPaso(id, { por: v as Unidad });
    const nombre = window.prompt("¿Qué se cuenta? Por ejemplo: estante, cable, tirador")?.trim();
    if (nombre) setPaso(id, { por: `otra:${nombre}` });
  };
  const [menu, setMenu] = useState<{ x: number; y: number; s: PasoProceso } | null>(null);
  const setPaso = (id: number, c: Partial<PasoProceso>) => onCambiar(pasos.map((s) => (s.id === id ? { ...s, ...c } : s)));
  const quitar = (s: PasoProceso) => { if (window.confirm(`¿Quitar el paso "${s.tarea || "sin nombre"}"?`)) onCambiar(quitarPaso(pasos, s.id)); };
  const ultimo = pasos.reduce((m, s) => Math.max(m, parseInt(s.orden, 10) || 0), 0);
  return (
    <div>
      {!enMueble && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>Mismo número con distinta letra (3A, 3B) = se hacen al mismo tiempo, cada una con una persona distinta. El número siguiente espera a que terminen todas. Personas en 0 = la máquina trabaja sola. La × quita el paso. Click derecho en un paso: agregar otro después, uno en simultáneo o quitarlo.</div>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 980 }}>
          <thead><tr>{["Orden", "Tarea", "Minutos", "Se cuenta", ...(enMueble ? ["Cantidad", "Tiempo"] : []), "Quién la hace", "Personas", ...(enMueble ? [] : ["Para confirmar"]), ""].map((t) => <th key={t} style={th}>{t}</th>)}</tr></thead>
          <tbody>
            {pasosOrdenados(pasos).map((s) => {
              const cant = enMueble ? cantidadDe(s.por, cantidades) : 0;
              return (
              <tr key={s.id} data-paso={s.id} style={{ opacity: enMueble && !cant ? 0.5 : 1 }} title={enMueble && !cant ? "Este mueble no lo lleva, o falta cargar su cantidad" : undefined} onContextMenu={(ev) => { ev.preventDefault(); setMenu({ x: ev.clientX, y: ev.clientY, s }); }}>
                <td style={{ ...td, width: 58 }}><OrdenDelPaso key={s.orden} valor={s.orden} onCambiar={(orden) => setPaso(s.id, { orden })} /></td>
                <td style={td}><textarea aria-label="Tarea" rows={Math.max(1, Math.ceil(s.tarea.length / 32))} style={{ ...input, resize: "vertical" }} value={s.tarea} onChange={(ev) => setPaso(s.id, { tarea: ev.target.value })} />{enMueble && s.duda && <div style={{ fontSize: 11.5, color: "#b45309" }}>Para confirmar: {s.duda}</div>}</td>
                <td style={{ ...td, width: 84 }}><input aria-label="Minutos" type="number" min={0} step="any" style={{ ...input, background: s.minutos == null ? "#fef9c3" : undefined }} value={s.minutos ?? ""} placeholder="falta" onChange={(ev) => setPaso(s.id, { minutos: numero(ev.target.value) })} /></td>
                <td style={{ ...td, width: 190 }}><select aria-label="Se cuenta" style={input} value={s.por} onChange={(ev) => elegirPor(s.id, ev.target.value)}>{UNIDADES.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}{propias.map((x) => <option key={x} value={`otra:${x}`}>por {x}</option>)}<option value="nueva">Otra cantidad…</option></select></td>
                {enMueble && <><td style={{ ...td, width: 66, paddingTop: 10 }}>{cant ? cant.toLocaleString("es-AR", { maximumFractionDigits: 2 }) : "—"}</td><td data-tiempo style={{ ...td, width: 84, paddingTop: 10, fontWeight: 700, whiteSpace: "nowrap" }}>{!cant ? "—" : s.minutos == null ? <span style={falta}>falta</span> : horasTexto(s.minutos * cant)}</td></>}
                <td style={{ ...td, width: 190 }}><input aria-label="Quién la hace" title={s.quien} list="puestos-de-fabrica" style={{ ...input, background: s.quien ? undefined : "#fef9c3" }} placeholder="falta" value={s.quien || ""} onChange={(ev) => setPaso(s.id, { quien: ev.target.value || undefined })} /></td>
                <td style={{ ...td, width: 70 }}><input aria-label="Personas" type="number" min={0} style={input} value={s.personas ?? 1} onChange={(ev) => setPaso(s.id, { personas: numero(ev.target.value) ?? 1 })} /></td>
                {!enMueble && <td style={{ ...td, width: 210 }}><textarea aria-label="Para confirmar" rows={Math.max(1, Math.ceil((s.duda || "").length / 24))} style={{ ...input, resize: "vertical", color: "#b45309" }} value={s.duda || ""} onChange={(ev) => setPaso(s.id, { duda: ev.target.value || undefined })} /></td>}
                <td style={{ ...td, width: 26 }}><button type="button" aria-label="Quitar el paso" title="Quitar el paso" onClick={() => quitar(s)} style={{ border: "none", background: "none", color: "#b91c1c", fontSize: 17, fontWeight: 700, cursor: "pointer", padding: "2px 4px" }}>×</button></td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <datalist id="puestos-de-fabrica">{puestos.map((p) => <option key={p} value={p} />)}</datalist>
      <div style={{ margin: "8px 0 12px" }}><ButtonLike secondary onClick={() => onCambiar([...pasos, { id: nuevoId(), orden: String(ultimo + 1), tarea: "", por: "modulo" }])}>+ Paso</ButtonLike></div>
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.s.tarea || "Paso"}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { onCambiar(agregarDespues(pasos, menu.s.id, { id: nuevoId(), tarea: "", por: menu.s.por })); setMenu(null); }}>Agregar un paso después</button>
          <button type="button" style={quickMenuItem} onClick={() => { onCambiar(agregarEnSimultaneo(pasos, menu.s.id, { id: nuevoId(), tarea: "", por: menu.s.por })); setMenu(null); }}>Agregar uno en simultáneo (otra persona)</button>
          <button type="button" style={{ ...quickMenuItem, color: "#b91c1c" }} onClick={() => { quitar(menu.s); setMenu(null); }}>Quitar el paso</button>
        </QuickMenu>
      )}
    </div>
  );
}
// El orden se guarda al salir: si no, al tipear "10" la fila saltaria al lugar del 1.
function OrdenDelPaso({ valor, onCambiar }: { valor: string; onCambiar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  return <input aria-label="Orden" style={input} value={v} onChange={(ev) => setV(ev.target.value.toUpperCase())} onBlur={() => { const x = v.replace(/\s/g, ""); if (/^\d+[A-Z]?$/.test(x)) { if (x !== valor) onCambiar(x); } else setV(valor); }} />;
}

// ---- Bases -----------------------------------------------------------------------------------------------------------
export function BasesDeMueble({ fichas, onGuardar, nuevoId }: Comun) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const o = useOcultar(onGuardar);
  const todas = deTipo(fichas, "base", true);
  const f = todas.find((x) => x.id === abierta);
  const set = (c: Partial<FichaBase>) => f && onGuardar({ ...f, ...c });
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {[false, true].map((combinacion) => (
        <div key={String(combinacion)}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{combinacion ? "Muebles y combinaciones" : "Bases"}</div>
          {todas.filter((x) => !!x.combinacion === combinacion && (o.verOcultas || !x.oculta)).map((x) => (
            <div key={x.id} onContextMenu={o.alClickDerecho(x, x.nombre)} style={{ ...td, display: "grid", gridTemplateColumns: "220px 1fr", gap: 10, opacity: x.oculta ? 0.5 : 1 }}>
              <button type="button" style={nombreBoton} onClick={() => setAbierta(x.id)}>{x.nombre || "Sin nombre"}</button><span>{x.caracteristicas}</span>
            </div>
          ))}
          <div style={{ marginTop: 6 }}><ButtonLike secondary onClick={() => { const id = nuevoId(); onGuardar({ id, tipo: "base", orden: 900 + todas.length, combinacion, nombre: "" }); setAbierta(id); }}>{combinacion ? "+ Mueble o combinación" : "+ Base"}</ButtonLike></div>
        </div>
      ))}
      {o.pie(todas.filter((x) => x.oculta).length)}
      {f && (
        <FichaFlotante titulo={f.nombre || "Base nueva"} detalle="Ficha de la base · los cambios se guardan solos" onCerrar={() => setAbierta(null)} ancho={760}>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={campo}>Nombre<input style={input} value={f.nombre} onChange={(ev) => set({ nombre: ev.target.value })} /></label>
            <label style={campo}>Características<textarea style={{ ...input, minHeight: 80 }} value={f.caracteristicas || ""} onChange={(ev) => set({ caracteristicas: ev.target.value || undefined })} /></label>
            <label style={campo}>A tener en cuenta<textarea style={{ ...input, minHeight: 80 }} value={f.aTenerEnCuenta || ""} onChange={(ev) => set({ aTenerEnCuenta: ev.target.value || undefined })} /></label>
            {!f.combinacion && <ProcesosDeLaBase base={f} fichas={fichas} onGuardar={onGuardar} nuevoId={nuevoId} />}
            <label style={campo}>Notas<textarea style={{ ...input, minHeight: 50 }} value={f.notas || ""} onChange={(ev) => set({ notas: ev.target.value || undefined })} /></label>
          </div>
        </FichaFlotante>
      )}
      {o.ventana}
    </div>
  );
}
// Que procesos trae cada base. Son los compartidos: se cargan una vez y los usan todas las bases que los tengan tildados.
function ProcesosDeLaBase({ base, fichas, onGuardar, nuevoId }: Comun & { base: FichaBase }) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const todos = deTipo(fichas, "proceso", true);
  const suyos = procesosDeLaBase(base);
  const poner = (procesos: number[]) => onGuardar({ ...base, procesos });
  const p = todos.find((x) => x.id === abierto);
  return (
    <div data-procesos-base>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>Procesos que lleva</div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>Aparecen solos en el mueble al elegir esta base. El nombre abre el proceso, que es el mismo para todas las bases.</div>
      {todos.filter((x) => !x.oculta || suyos.includes(x.id)).map((x) => (
        <div key={x.id} style={{ display: "flex", gap: 7, alignItems: "center", fontSize: 13, padding: "2px 0" }}>
          <input type="checkbox" aria-label={x.nombre} checked={suyos.includes(x.id)} onChange={() => poner(suyos.includes(x.id) ? suyos.filter((y) => y !== x.id) : [...suyos, x.id])} />
          <button type="button" style={{ ...nombreBoton, opacity: x.oculta ? 0.6 : 1 }} onClick={() => setAbierto(x.id)}>{x.nombre || "Sin nombre"}</button>
          {x.oculta && <span style={falta}>está quitado: no se usa <button type="button" style={{ ...nombreBoton, fontSize: 12.5 }} onClick={() => onGuardar({ ...x, oculta: undefined })}>Recuperar</button></span>}
        </div>
      ))}
      <div style={{ marginTop: 6 }}><ButtonLike secondary onClick={() => { const id = nuevoId(); onGuardar({ id, tipo: "proceso", orden: todos.reduce((m, x) => Math.max(m, x.orden), 0) + 1, etapaId: deTipo(fichas, "etapa").find((x) => x.ambito === "Fabricación")?.id, nombre: `Proceso de ${base.nombre || "la base"}`, pasos: [] }); poner([...suyos, id]); setAbierto(id); }}>+ Proceso nuevo para esta base</ButtonLike></div>
      {p && <FichaDeProceso ficha={p} etapas={deTipo(fichas, "etapa", true).filter((x) => x.ambito === "Fabricación")} puestos={deTipo(fichas, "puesto").map((x) => x.nombre)} onGuardar={onGuardar} onCerrar={() => setAbierto(null)} nuevoId={nuevoId} />}
    </div>
  );
}

// ---- Etapas ----------------------------------------------------------------------------------------------------------
export function EtapasFabrica({ fichas, onGuardar, nuevoId }: Comun) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const o = useOcultar(onGuardar);
  const todas = deTipo(fichas, "etapa", true);
  const f = todas.find((x) => x.id === abierta);
  const set = (c: Partial<FichaEtapa>) => f && onGuardar({ ...f, ...c });
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {AMBITOS.map((ambito) => {
        const deAca = todas.filter((x) => x.ambito === ambito);
        return (
          <div key={ambito}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>{ambito}</div>
            {deAca.filter((x) => o.verOcultas || !x.oculta).map((x) => (
              <div key={x.id} onContextMenu={o.alClickDerecho(x, x.nombre)} style={{ ...td, display: "grid", gridTemplateColumns: "28px 1fr 280px 80px", gap: 8, opacity: x.oculta ? 0.5 : 1 }}>
                <span style={{ color: "#64748b" }}>{x.orden}</span><button type="button" style={nombreBoton} onClick={() => setAbierta(x.id)}>{x.nombre || "Sin nombre"}</button>
                <span>{x.encargado || <span style={falta}>sin encargado</span>}</span><span>{x.dias ? `${x.dias} días` : "—"}</span>
              </div>
            ))}
            <div style={{ marginTop: 6 }}><ButtonLike secondary onClick={() => { const id = nuevoId(); onGuardar({ id, tipo: "etapa", ambito, orden: deAca.reduce((m, x) => Math.max(m, x.orden), 0) + 1, nombre: "" }); setAbierta(id); }}>+ Etapa de {ambito.toLowerCase()}</ButtonLike></div>
          </div>
        );
      })}
      {o.pie(todas.filter((x) => x.oculta).length)}
      {f && (
        <FichaFlotante titulo={f.nombre || "Etapa nueva"} detalle={`Etapa de ${f.ambito.toLowerCase()} · los cambios se guardan solos`} onCerrar={() => setAbierta(null)} ancho={760}>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={campo}>Qué se hace<input style={input} value={f.nombre} onChange={(ev) => set({ nombre: ev.target.value })} /></label>
            <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 140px", gap: 8 }}>
              <label style={campo}>Orden<input type="number" min={1} style={input} value={f.orden} onChange={(ev) => set({ orden: Math.max(1, Number(ev.target.value) || 1) })} /></label>
              <label style={campo}>Encargado<input list="puestos-de-etapa" style={input} value={f.encargado || ""} onChange={(ev) => set({ encargado: ev.target.value || undefined })} /></label>
              <label style={campo}>Días que suele llevar<input type="number" min={0} step="any" style={input} value={f.dias ?? ""} onChange={(ev) => set({ dias: numero(ev.target.value) })} /></label>
            </div>
            <datalist id="puestos-de-etapa">{deTipo(fichas, "puesto").map((p) => <option key={p.id} value={p.nombre} />)}</datalist>
            <label style={campo}>Notas<textarea style={{ ...input, minHeight: 60 }} value={f.notas || ""} onChange={(ev) => set({ notas: ev.target.value || undefined })} /></label>
          </div>
        </FichaFlotante>
      )}
      {o.ventana}
    </div>
  );
}

// ---- Puestos y sectores ----------------------------------------------------------------------------------------------
// El mismo bloque se usa aca y en la ficha de Personal.
export function PuestosDeLaPersona({ fichas, empleadoId, onGuardar }: { fichas: FichaFabrica[]; empleadoId: number; onGuardar: Guardar }) {
  const p: FichaPersona = deTipo(fichas, "persona").find((x) => x.empleadoId === empleadoId) || { id: idDePersona(empleadoId), tipo: "persona", orden: 0, empleadoId, sectores: [], puestos: [] };
  const grupo = (titulo: string, tipo: "sector" | "puesto", clave: "sectores" | "puestos") => (
    <div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>{titulo}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
        {deTipo(fichas, tipo).map((s) => (
          <label key={s.id} title={s.notas} style={{ fontSize: 13, display: "inline-flex", gap: 5 }}>
            <input type="checkbox" checked={p[clave].includes(s.id)} onChange={(ev) => onGuardar({ ...p, [clave]: ev.target.checked ? [...p[clave], s.id] : p[clave].filter((x) => x !== s.id) })} />{s.nombre}
          </label>
        ))}
      </div>
    </div>
  );
  return (
    <div data-puestos-persona style={{ display: "grid", gap: 10 }}>
      {grupo("Puestos que ocupa", "puesto", "puestos")}
      {grupo("Sectores donde trabaja", "sector", "sectores")}
      <label style={campo}>Notas<textarea style={{ ...input, minHeight: 44 }} value={p.notas || ""} onChange={(ev) => onGuardar({ ...p, notas: ev.target.value || undefined })} /></label>
    </div>
  );
}

export function PuestosYSectores({ fichas, empleados, onGuardar, nuevoId }: Comun & { empleados: Array<{ id: number; name: string }> }) {
  const [persona, setPersona] = useState<number | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const o = useOcultar(onGuardar);
  const personas = deTipo(fichas, "persona");
  const listas = [...deTipo(fichas, "puesto", true), ...deTipo(fichas, "sector", true)];
  const f = listas.find((x) => x.id === abierta);
  const set = (c: Partial<FichaSector>) => f && onGuardar({ ...f, ...c });
  const quienes = (s: FichaSector) => empleados.filter((e) => personas.some((p) => p.empleadoId === e.id && (s.tipo === "puesto" ? p.puestos : p.sectores).includes(s.id))).map((e) => e.name);
  const nombres = (ids: number[]) => listas.filter((x) => ids.includes(x.id)).map((x) => x.nombre).join(", ");
  const elegida = empleados.find((e) => e.id === persona);
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <thead><tr><th style={th}>Persona</th><th style={th}>Puestos</th><th style={th}>Sectores</th></tr></thead>
        <tbody>
          {empleados.map((e) => {
            const p = personas.find((x) => x.empleadoId === e.id);
            return <tr key={e.id}><td style={td}><button type="button" style={nombreBoton} onClick={() => setPersona(e.id)}>{e.name}</button></td><td style={td}>{nombres(p?.puestos || []) || <span style={falta}>sin elegir</span>}</td><td style={td}>{nombres(p?.sectores || []) || <span style={falta}>sin elegir</span>}</td></tr>;
          })}
        </tbody>
      </table>
      {(["puesto", "sector"] as const).map((tipo) => (
        <div key={tipo}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{tipo === "puesto" ? "Listado de puestos" : "Listado de sectores"}</div>
          {listas.filter((x) => x.tipo === tipo && (o.verOcultas || !x.oculta)).map((x) => (
            <div key={x.id} onContextMenu={o.alClickDerecho(x, x.nombre)} style={{ ...td, display: "grid", gridTemplateColumns: "220px 1fr", gap: 10, opacity: x.oculta ? 0.5 : 1 }}>
              <button type="button" style={nombreBoton} onClick={() => setAbierta(x.id)}>{x.nombre || "Sin nombre"}</button><span>{quienes(x).join(", ") || <span style={falta}>nadie todavía</span>}</span>
            </div>
          ))}
          <div style={{ marginTop: 6 }}><ButtonLike secondary onClick={() => { const id = nuevoId(); onGuardar({ id, tipo, orden: 100 + listas.length, nombre: "" }); setAbierta(id); }}>{tipo === "puesto" ? "+ Puesto" : "+ Sector"}</ButtonLike></div>
        </div>
      ))}
      {o.pie(listas.filter((x) => x.oculta).length)}
      {elegida && <FichaFlotante titulo={elegida.name} detalle="Puestos y sectores · también están en su ficha de Personal" onCerrar={() => setPersona(null)} ancho={760}><PuestosDeLaPersona fichas={fichas} empleadoId={elegida.id} onGuardar={onGuardar} /></FichaFlotante>}
      {f && (
        <FichaFlotante titulo={f.nombre || "Nuevo"} detalle={f.tipo === "puesto" ? "Puesto" : "Sector"} onCerrar={() => setAbierta(null)} ancho={620}>
          <div style={{ display: "grid", gap: 8 }}>
            <label style={campo}>Nombre<input style={input} value={f.nombre} onChange={(ev) => set({ nombre: ev.target.value })} /></label>
            <label style={campo}>Notas<textarea style={{ ...input, minHeight: 60 }} value={f.notas || ""} onChange={(ev) => set({ notas: ev.target.value || undefined })} /></label>
          </div>
        </FichaFlotante>
      )}
      {o.ventana}
    </div>
  );
}

// ---- Cantidades del proyecto y horas (bloque de la ficha del trabajo) ------------------------------------------------
export function CantidadesDelProyecto({ cantidades, claves, conModulos, onCambiar, nuevoId, otrasPedidas = [] }: { otrasPedidas?: string[]; cantidades?: CantidadesProyecto; claves: ClaveCantidad[]; conModulos: boolean; onCambiar: (c: CantidadesProyecto) => void; nuevoId: () => number }) {
  const [menu, setMenu] = useState<{ x: number; y: number; m: ModuloProyecto } | null>(null);
  const c = cantidades || {};
  const modulos = c.modulos || [];
  const t = totalesDeModulos(modulos);
  const [otra, setOtra] = useState("");
  const otras = [...otrasPedidas, ...(c.otras || []).map((x) => x.nombre).filter((x) => !otrasPedidas.some((y) => y.trim().toLowerCase() === x.trim().toLowerCase()))];
  const sumarOtra = () => { if (otra.trim() && otraCantidad(c, otra) == null) onCambiar(conOtraCantidad(c, otra)); setOtra(""); };
  const setMod = (id: number, x: Partial<ModuloProyecto>) => onCambiar({ ...c, modulos: modulos.map((m) => (m.id === id ? { ...m, ...x } : m)) });
  return (
    <div data-cantidades style={{ display: "grid", gap: 10 }}>
      {conModulos && <div>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Módulos{modulos.length === 0 && <span style={falta}> · falta cargarlos</span>}</div>
        {modulos.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%", maxWidth: 1180 }}>
            <thead><tr>{["Módulo", "Ancho (cm)", "Alto (cm)", "Prof. (cm)", "Cantidad", "Puertas por módulo", "Cajones por módulo", "Frentes por módulo", "Bisagras por puerta"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead>
            <tbody>
              {modulos.map((m) => (
                <tr key={m.id} onContextMenu={(ev) => { ev.preventDefault(); setMenu({ x: ev.clientX, y: ev.clientY, m }); }}>
                  <td style={td}><input aria-label="Módulo" style={input} value={m.nombre} onChange={(ev) => setMod(m.id, { nombre: ev.target.value })} /></td>
                  {(["ancho", "alto", "profundidad"] as const).map((k) => <td key={k} style={{ ...td, width: 84 }}><input aria-label={`${k} del módulo`} type="number" min={0} step="any" style={input} value={m[k] ?? ""} onChange={(ev) => setMod(m.id, { [k]: numero(ev.target.value) })} /></td>)}
                  {(["cantidad", "puertas", "cajones"] as const).map((k) => <td key={k} style={{ ...td, width: 120 }}><input aria-label={k} type="number" min={0} style={input} value={m[k] || ""} onChange={(ev) => setMod(m.id, { [k]: numero(ev.target.value) ?? 0 })} /></td>)}
                  <td style={{ ...td, width: 120 }}><input aria-label="frentes" type="number" min={0} style={input} value={m.frentes ?? ""} placeholder={String(m.cajones || 0)} title="Vacío = uno por cajón" onChange={(ev) => setMod(m.id, { frentes: numero(ev.target.value) })} /></td>
                  <td style={{ ...td, width: 120 }}><input aria-label="bisagras" type="number" min={0} style={input} value={m.bisagras ?? ""} placeholder={m.puertas ? String(BISAGRAS_POR_PUERTA) : "0"} title={`Vacío = ${BISAGRAS_POR_PUERTA} por puerta`} onChange={(ev) => setMod(m.id, { bisagras: numero(ev.target.value) })} /></td>
                </tr>
              ))}
              <tr style={{ fontWeight: 700 }}><td style={td} colSpan={4}>Total</td><td style={td}>{t.modulos}</td><td style={td}>{t.puertas}</td><td style={td}>{t.cajones}</td><td style={td}>{t.frentes}</td><td style={td}>{t.bisagras} bisagras</td></tr>
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 6 }}><ButtonLike secondary onClick={() => onCambiar({ ...c, modulos: [...modulos, { id: nuevoId(), nombre: "", cantidad: 1, puertas: 0, cajones: 0 }] })}>+ Módulo</ButtonLike></div>
      </div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(165px, 1fr))", gap: 8 }}>
        {CANTIDADES.filter((x) => claves.includes(x.clave)).map((x) => <label key={x.clave} style={campo}>{x.label}<input type="number" min={0} step="any" style={{ ...input, background: c[x.clave] == null ? "#fef9c3" : undefined }} placeholder="falta" value={c[x.clave] ?? ""} onChange={(ev) => onCambiar({ ...c, [x.clave]: numero(ev.target.value) })} /></label>)}
        {otras.map((x) => { const v = otraCantidad(c, x); return <label key={x} style={campo}><span>{x}{!otrasPedidas.includes(x) && <button type="button" aria-label={`Quitar ${x}`} title="Quitar esta cantidad" style={{ border: "none", background: "none", color: "#b91c1c", fontWeight: 700, cursor: "pointer", padding: "0 4px" }} onClick={(ev) => { ev.preventDefault(); onCambiar(sinOtraCantidad(c, x)); }}>×</button>}</span><input type="number" min={0} step="any" style={{ ...input, background: v == null ? "#fef9c3" : undefined }} placeholder="falta" value={v ?? ""} onChange={(ev) => onCambiar(conOtraCantidad(c, x, numero(ev.target.value)))} /></label>; })}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input aria-label="Otra cantidad" style={{ ...input, width: 240 }} placeholder="Otra cantidad: estantes, tiradores…" value={otra} onChange={(ev) => setOtra(ev.target.value)} />
        <ButtonLike secondary disabled={!otra.trim()} onClick={sumarOtra}>+ Cantidad</ButtonLike>
        {(c.otras || []).some((x) => !otrasPedidas.includes(x.nombre)) && <span style={{ fontSize: 12, color: "#b45309" }}>Para que sume tiempo, elegila en «Se cuenta» en algún paso.</span>}
      </div>
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.m.nombre || "Módulo"}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { onCambiar({ ...c, modulos: modulos.flatMap((m) => (m.id === menu.m.id ? [m, { ...m, id: nuevoId() }] : [m])) }); setMenu(null); }}>Duplicar el módulo</button>
          <button type="button" style={{ ...quickMenuItem, color: "#b91c1c" }} onClick={() => { onCambiar({ ...c, modulos: modulos.filter((m) => m.id !== menu.m.id) }); setMenu(null); }}>Quitar el módulo</button>
        </QuickMenu>
      )}
    </div>
  );
}
