import React, { useEffect, useRef, useState } from "react";
import { EmpresaSelect } from "./EmpresaSelect";
import { problemasDeFicha } from "../domain/validaciones";

// FICHA DE UN REGISTRO (Nicolas, 31/10/2026: "todo lo quiero armado con fichas y dentro de las fichas seleccionamos las
// empresas, ahi se hace la separacion"). Una ventana emergente con todos los datos del registro y su empresa arriba. La usan
// las solapas que solo tenian la fila de la planilla (seguros, inversiones, tarjetas, stock, movimientos internos,
// marcadores): se abre con el boton 📋 de la fila y cada cambio se guarda al momento, como en la fila.
export type CampoFicha = {
  key: string;
  label: string;
  tipo: "texto" | "numero" | "fecha" | "area" | "select" | "empresa" | "check";
  opciones?: Array<{ value: string; label: string }>;
  // Sugerencias para un texto libre (datalist).
  sugerencias?: string[];
  // Empresa: si puede ser de las dos (solo lo que no mueve plata).
  compartido?: boolean;
  ancho?: "completo";
  ayuda?: string;
  soloLectura?: boolean;
  // Dato que hay que completar sí o sí: vacío (o en cero, si es un número) queda en rojo y la ficha lo avisa.
  obligatorio?: boolean;
  // VALIDACION (21/11/2026, domain/validaciones.problemasDeFicha): un número negativo es un error salvo que se
  // permita; `cuit` pide los 11 dígitos; `minimo` / `maximo` acotan un número (el día del mes).
  permiteNegativo?: boolean;
  cuit?: boolean;
  minimo?: number;
  maximo?: number;
  // Fecha: el rango aceptado (el ejercicio que se mira). Fuera de el queda en rojo con el aviso.
  desde?: string;
  hasta?: string;
  // Un error que solo conoce la solapa (un código repetido). Si viene, el campo queda marcado con ese texto.
  error?: string;
  vacio?: string; // texto de la opción vacía de un select obligatorio
};

// LA FECHA SE GUARDA AL TERMINAR DE ESCRIBIRLA (Nicolas, 03/12/2026: "estoy cargando movimientos de diciembre y los
// esta guardando en el ejercicio anterior, como si fuese el mes pasado"). La ficha guarda cada cambio al momento, y el
// campo de fecha del navegador avisa un cambio con cada tecla: al tipear el mes "12", con el "1" la fecha ya era ENERO.
// Esa fecha intermedia se guardaba, la fila saltaba al ejercicio anterior (y salia de la lista) y el "2" se perdia.
// Ahora el campo escribe en un borrador y lo guarda al salir del campo, con Enter, o al cerrar la ficha.
export function FechaDeFicha({ value, style, readOnly, onGuardar }: { value: string; style: React.CSSProperties; readOnly?: boolean; onGuardar: (v: string) => void }) {
  const [borrador, setBorrador] = useState(value);
  const editando = useRef(false);
  const ultimo = useRef({ borrador: value, value, onGuardar });
  ultimo.current = { borrador, value, onGuardar };
  // Si la fecha cambia de afuera (otra persona, deshacer) y no se esta escribiendo, se toma la nueva.
  useEffect(() => {
    if (!editando.current) setBorrador(value);
  }, [value]);
  const guardar = (v: string) => {
    if (v !== ultimo.current.value) ultimo.current.onGuardar(v);
  };
  // Cerrar la ficha con Escape o con "Listo" sin salir del campo tambien guarda lo escrito.
  useEffect(() => () => {
    if (editando.current) guardar(ultimo.current.borrador);
  }, []);
  return (
    <input
      style={style}
      type="date"
      min="2015-01-01"
      max="2100-12-31"
      value={borrador}
      readOnly={readOnly}
      onFocus={() => (editando.current = true)}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={(e) => {
        editando.current = false;
        guardar(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") guardar((e.target as HTMLInputElement).value);
      }}
    />
  );
}

const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", background: "#fff" };
const etiqueta: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };

export function FichaRegistro({
  titulo,
  subtitulo,
  valores,
  campos,
  empresas,
  onCambiar,
  onCerrar,
  pie,
}: {
  titulo: string;
  subtitulo?: string;
  valores: Record<string, any>;
  campos: CampoFicha[];
  empresas: Array<{ value: string; short?: string; label?: string }>;
  onCambiar: (key: string, valor: any) => void;
  onCerrar: () => void;
  // Acciones propias de la solapa (adjuntar, dar de baja...).
  pie?: React.ReactNode;
}) {
  // Lo que falta o está mal. La ficha guarda cada cambio al momento, así que no hay un "Guardar" que frenar:
  // se marca el campo en rojo con el motivo y se lista arriba.
  // NO SE PUEDE SALIR CON DATOS FALTANTES (Nicolas, 14/12/2026: "que no te deje salir de la ventana si no se completó la
  // información necesaria, que el mismo sistema te bloquee hasta que cargues todo"). Habia quedado un cobro con el año
  // "0006". Ni el botón, ni Escape, ni el click afuera cierran: el aviso de arriba titila para mostrar qué falta.
  const problemas = problemasDeFicha(campos, valores);
  const [aviso, setAviso] = useState(0);
  const intentarCerrar = () => {
    // Una fecha a medio escribir se guarda al salir del campo: se da un instante para que llegue antes de mirar.
    (document.activeElement as HTMLElement | null)?.blur?.();
    setTimeout(() => {
      if (problemasDeFicha(ultimos.current.campos, ultimos.current.valores).length) setAviso((n) => n + 1);
      else ultimos.current.onCerrar();
    }, 0);
  };
  const ultimos = useRef({ campos, valores, onCerrar });
  ultimos.current = { campos, valores, onCerrar };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && intentarCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  const problemaDe = (key: string) => problemas.find((p) => p.key === key);
  const rojo: React.CSSProperties = { borderColor: "#f87171", background: "#fef2f2" };
  const control = (c: CampoFicha) => {
    const v = valores[c.key];
    if (c.tipo === "empresa")
      return <EmpresaSelect style={input} value={v} opciones={empresas} compartido={!!c.compartido} disabled={c.soloLectura} onChange={(x) => onCambiar(c.key, x)} />;
    if (c.tipo === "select")
      return (
        <select
          style={{ ...input, ...(c.obligatorio && (v == null || v === "") ? { borderColor: "#f87171", background: "#fef2f2" } : {}) }}
          value={v ?? ""}
          disabled={c.soloLectura}
          onChange={(e) => onCambiar(c.key, c.obligatorio && e.target.value === "" ? undefined : e.target.value)}
        >
          {c.obligatorio && <option value="">{c.vacio || "— Elegí —"}</option>}
          {(c.opciones || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          {v != null && v !== "" && !(c.opciones || []).some((o) => o.value === v) && <option value={v}>{String(v)}</option>}
        </select>
      );
    if (c.tipo === "check")
      return <input type="checkbox" checked={!!v} disabled={c.soloLectura} onChange={(e) => onCambiar(c.key, e.target.checked)} style={{ width: 18, height: 18 }} />;
    if (c.tipo === "area")
      return <textarea style={{ ...input, minHeight: 64, fontFamily: "inherit" }} value={v ?? ""} readOnly={c.soloLectura} onChange={(e) => onCambiar(c.key, e.target.value)} />;
    if (c.tipo === "fecha")
      return <FechaDeFicha value={v ?? ""} style={{ ...input, ...(problemaDe(c.key) ? rojo : {}) }} readOnly={c.soloLectura} onGuardar={(x) => onCambiar(c.key, x)} />;
    const listId = c.sugerencias?.length ? `ficha-${c.key}` : undefined;
    return (
      <>
        <input
          style={{ ...input, textAlign: c.tipo === "numero" ? "right" : undefined, ...(problemaDe(c.key) ? rojo : {}) }}
          type={c.tipo === "numero" ? "number" : "text"}
          value={v ?? ""}
          readOnly={c.soloLectura}
          list={listId}
          onChange={(e) => onCambiar(c.key, c.tipo === "numero" ? Number(e.target.value || 0) : e.target.value)}
        />
        {listId && <datalist id={listId}>{c.sugerencias!.map((s) => <option key={s} value={s} />)}</datalist>}
      </>
    );
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={intentarCerrar}
      style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4800, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 12px", overflowY: "auto" }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(680px, 100%)", padding: 18, display: "grid", gap: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{titulo || "Sin nombre"}</div>
            {subtitulo && <div style={{ fontSize: 12.5, color: "#64748b" }}>{subtitulo}</div>}
          </div>
          <button
            type="button"
            data-cerrar-ficha
            onClick={intentarCerrar}
            title={problemas.length ? "No se puede cerrar hasta completar los datos marcados en rojo" : undefined}
            style={{ border: `1px solid ${problemas.length ? "#f87171" : "#cbd5e1"}`, background: problemas.length ? "#fef2f2" : "#fff", color: problemas.length ? "#991b1b" : undefined, borderRadius: 8, padding: "4px 10px", cursor: problemas.length ? "not-allowed" : "pointer", fontWeight: problemas.length ? 700 : undefined, whiteSpace: "nowrap" }}
          >
            {problemas.length ? `🔒 ${problemas.length === 1 ? "Falta 1 dato" : `Faltan ${problemas.length} datos`}` : "Listo"}
          </button>
        </div>
        {problemas.length > 0 && (
          <div
            key={aviso}
            data-problemas-ficha
            data-bloqueo={aviso > 0 ? "si" : undefined}
            style={{ fontSize: 12.5, color: "#991b1b", background: "#fef2f2", border: `${aviso ? 2 : 1}px solid ${aviso ? "#dc2626" : "#fecaca"}`, borderRadius: 8, padding: "6px 10px", animation: aviso ? "fichaBloqueo 0.4s" : undefined }}
          >
            <style>{"@keyframes fichaBloqueo{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}"}</style>
            {aviso > 0 && <div style={{ fontWeight: 800, marginBottom: 2 }}>No se puede cerrar la ficha hasta completar estos datos.</div>}
            <strong>Para que esta ficha quede bien cargada:</strong> {problemas.map((p) => `${p.label} (${p.texto})`).join(" · ")}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {campos.map((c) => (
            <label key={c.key} style={{ ...etiqueta, gridColumn: c.ancho === "completo" || c.tipo === "area" ? "1 / -1" : undefined }} title={c.ayuda}>
              {c.label}
              {control(c)}
              {problemaDe(c.key) && <span data-problema={c.key} style={{ color: "#b91c1c", fontWeight: 600, fontSize: 11.5 }}>{problemaDe(c.key)!.texto}</span>}
            </label>
          ))}
        </div>
        {pie && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{pie}</div>}
      </div>
    </div>
  );
}

// El boton de la fila que abre la ficha.
export function BotonFicha({ onClick, titulo = "Abrir la ficha" }: { onClick: () => void; titulo?: string }) {
  return (
    <button type="button" onClick={onClick} title={titulo} style={{ border: "1px solid #cbd5e1", background: "#fff", borderRadius: 6, padding: "1px 6px", fontSize: 12, cursor: "pointer", flex: "none" }}>
      📋
    </button>
  );
}
