import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { styles } from "./styles";
import { SEMAPHORE_PALETTE, type SemaphoreLevel } from "./theme";
import { formatAmountInput, formatAmountTyping, parseAmountInput } from "../lib/format";

// Campo para tipear plata: miles con "." y decimal con "," (es-AR), y VACIO en vez de "0" (asi no
// queda el cero adelante al empezar a escribir). Mantiene el texto en progreso mientras el foco esta
// puesto y se sincroniza con el numero de afuera al perder foco. Emite numeros por onChange.
function AmountInput({
  value,
  onChange,
  style,
  placeholder,
}: {
  value: number;
  onChange: (n: number) => void;
  style?: React.CSSProperties;
  placeholder?: string;
}) {
  const [text, setText] = useState<string>(() => formatAmountInput(value));
  const [editing, setEditing] = useState(false);

  // Si el valor cambia desde afuera (carga, reset) y no lo estoy editando, refresco el texto.
  useEffect(() => {
    if (!editing) setText(formatAmountInput(value));
  }, [value, editing]);

  return (
    <input
      style={style}
      type="text"
      inputMode="decimal"
      placeholder={placeholder ?? "0"}
      value={text}
      onFocus={() => setEditing(true)}
      onBlur={() => {
        setEditing(false);
        setText(formatAmountInput(value)); // al salir, dejo el numero prolijo
      }}
      onChange={(e) => {
        setText(formatAmountTyping(e.target.value));
        onChange(parseAmountInput(e.target.value));
      }}
    />
  );
}

function PrintReport({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div id={id} style={{ ...styles.printSheet, display: "none" }}>
      <h1 style={{ marginTop: 0 }}>{title}</h1>
      {children}
    </div>
  );
}

// Clave del grupo: el titulo sin contadores ni montos ("Proveedores (12)" y "Proveedores (13)" son el mismo).
const clavePanel = (title: string) =>
  `panel-plegado:${String(title || "")
    .replace(/\([^)]*\)/g, "")
    .replace(/[\d.,$]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()}`;
const leerPlegado = (clave: string): boolean | null => {
  try {
    const v = window.localStorage.getItem(clave);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
};
const guardarPlegado = (clave: string, plegado: boolean) => {
  try {
    window.localStorage.setItem(clave, plegado ? "1" : "0");
  } catch {
    // sin almacenamiento: la proxima vez arranca como por defecto
  }
};

// Dentro de una ficha los bloques van siempre abiertos, sin tocar como quedaron en la solapa (ver ui/FichaFlotante).
export const PanelSiempreAbierto = createContext(false);

function Panel({
  title,
  children,
  actions,
  nested = false,
  green = false,
  span = "auto",
  abierto = false,
}: {
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  nested?: boolean;
  green?: boolean;
  span?: "auto" | "half" | "wide" | "full" | "third";
  // Abierto la primera vez (sin uso guardado). Lo normal es arrancar plegado.
  abierto?: boolean;
}) {
  // PLEGADO SEGUN EL ULTIMO USO (Nicolas, 2026-10-20): cada grupo arranca minimizado y despues queda
  // abierto o cerrado como lo dejo la ultima vez, en este navegador. En los tests arranca abierto.
  const clave = clavePanel(title);
  const siempreAbierto = useContext(PanelSiempreAbierto);
  const [plegado, setCollapsedState] = useState<boolean>(() => {
    const guardado = leerPlegado(clave);
    if (guardado !== null) return guardado;
    return process.env.NODE_ENV === "test" ? false : !abierto;
  });
  const collapsed = !siempreAbierto && plegado;
  const setCollapsed = (fn: (prev: boolean) => boolean) =>
    setCollapsedState((prev) => {
      const next = fn(prev);
      guardarPlegado(clave, next);
      return next;
    });

  return (
    <div
      style={{
        ...styles.panel,
        ...(span === "third" ? styles.panelThird : {}),
        ...(span === "half" ? styles.panelHalf : {}),
        ...(span === "wide" ? styles.panelWide : {}),
        ...(span === "full" ? styles.panelFull : {}),
        ...(nested ? styles.nestedPanel : {}),
        ...(green ? styles.greenPanel : {}),
      }}
    >
      <div style={styles.panelHeader}>
        <button
          type="button"
          style={styles.panelTitleToggle}
          onClick={() => !siempreAbierto && setCollapsed((prev) => !prev)}
        >
          {!siempreAbierto && <span style={styles.panelCollapseBadge}>{collapsed ? "+" : "-"}</span>}
          <span>{title}</span>
        </button>
        <div style={styles.panelHeaderRight}>
          {actions}
        </div>
      </div>
      {!collapsed && children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={styles.label}>{label}</div>
      {children}
    </div>
  );
}

function TwoCol({ children }: { children: React.ReactNode }) {
  return <div style={styles.grid2}>{children}</div>;
}

function Semaforo({
  level,
  size = 12,
  title,
  ring = false,
}: {
  level: SemaphoreLevel;
  size?: number;
  title?: string;
  ring?: boolean;
}) {
  return (
    <span
      title={title}
      style={{
        width: size,
        height: size,
        borderRadius: 999,
        background: SEMAPHORE_PALETTE[level].color,
        boxShadow: ring ? `0 0 0 4px ${SEMAPHORE_PALETTE[level].soft}` : undefined,
        display: "inline-block",
        flex: "none",
      }}
    />
  );
}

function SemaforoResumen({
  items,
}: {
  items: { level: SemaphoreLevel; label: string; value: string }[];
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
      {items.map((it) => (
        <div key={it.label} style={{ ...styles.metric, display: "flex", alignItems: "center", gap: 12 }}>
          <Semaforo level={it.level} size={24} ring />
          <div>
            <div style={styles.metricLabel}>{it.label}</div>
            <div style={{ fontWeight: 700 }}>{it.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Convención de color de plata para TODO el sistema:
//   - lo que SUMA / entra  -> verde
//   - lo que RESTA / sale   -> rojo
//   - neutro (saldo, dato)  -> tinta oscura
export const MONEY_IN_COLOR = "#16a34a"; // verde (entra / suma)
export const MONEY_OUT_COLOR = "#dc2626"; // rojo (sale / resta)
export const moneyToneColor = (tone?: "in" | "out"): string =>
  tone === "in" ? MONEY_IN_COLOR : tone === "out" ? MONEY_OUT_COLOR : "#0f172a";

// Pill "D" = falta completar / dato sin definir. Marca universal: aparece en cualquier registro al que
// le falte información. El tooltip lista qué falta. Reutilizable en todo el sistema.
export function PillD({
  missing,
  title,
  size = 20,
}: {
  missing?: string[];
  title?: string;
  size?: number;
}) {
  const tip =
    title || (missing && missing.length ? `Falta: ${missing.join(", ")}` : "Falta completar");
  return (
    <span
      title={tip}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: 999,
        background: "#f59e0b",
        color: "#1f2937",
        fontSize: Math.round(size * 0.62),
        fontWeight: 800,
        lineHeight: 1,
        flex: "0 0 auto",
      }}
    >
      D
    </span>
  );
}

// Menú de click derecho. La pill D solo MARCA que a un número le falta algo; las acciones sobre ese
// número (editar, asignar, limpiar, borrar) salen de acá. Es el único menú contextual del sistema:
// se cierra solo con click afuera, con otro click derecho o con Escape.
export const quickMenuItem: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  width: "100%",
  textAlign: "left",
  padding: "5px 8px",
  border: "none",
  background: "transparent",
  cursor: "pointer",
  fontSize: 13,
  borderRadius: 6,
};

// Título de un bloque de opciones dentro del menú (ej: "Clasificar en un grupo…").
export function QuickMenuTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 11, color: "#64748b", padding: "4px 8px", fontWeight: 700 }}>
      {children}
    </div>
  );
}

export function QuickMenuSep() {
  return <div style={{ borderTop: "1px solid #e2e8f0", margin: "4px 0" }} />;
}

export function QuickMenu({
  x,
  y,
  onClose,
  children,
}: {
  x: number;
  y: number;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("click", close);
    window.addEventListener("contextmenu", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: "fixed",
        left: Math.min(x, window.innerWidth - 240),
        top: Math.min(y, window.innerHeight - 320),
        zIndex: 1000,
        background: "#fff",
        border: "1px solid #cbd5e1",
        borderRadius: 8,
        boxShadow: "0 8px 28px rgba(0,0,0,0.20)",
        padding: 6,
        minWidth: 210,
        // 320px fijos cortaban el menu por la mitad y lo de abajo quedaba invisible detras de un
        // scroll interno que nadie usa. Con 70vh entra todo en una pantalla normal.
        maxHeight: "70vh",
        overflowY: "auto",
      }}
    >
      {children}
    </div>
  );
}

// Aclaración de PROCEDENCIA de un monto: círculo blanco con "B" (blanco) o negro con "N" (negro).
// Se pone al lado del número. Reutilizable en todo el sistema.
function ColorTag({
  color,
  size = 15,
  style,
}: {
  color: "blanco" | "negro";
  size?: number;
  style?: React.CSSProperties;
}) {
  const isNegro = color === "negro";
  return (
    <span
      title={isNegro ? "Negro" : "Blanco"}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: 999,
        fontSize: Math.round(size * 0.62),
        fontWeight: 800,
        lineHeight: 1,
        marginLeft: 5,
        verticalAlign: "middle",
        flex: "none",
        background: isNegro ? "#0f172a" : "#ffffff",
        color: isNegro ? "#ffffff" : "#0f172a",
        border: isNegro ? "1px solid #0f172a" : "1px solid #94a3b8",
        ...style,
      }}
    >
      {isNegro ? "N" : "B"}
    </span>
  );
}

// Pill de circuito con EDICION RAPIDA: muestra B (blanco) / N (negro), o una "D" amarilla si el origen
// es desconocido (allowUnknown). Click o click DERECHO abre un mini-menú para fijar blanco/negro. Es el
// patrón único de todo el sistema (Fase 7): reconocer/cambiar el circuito sin abrir la fila.
function ColorTagToggle({
  value,
  onSet,
  size = 15,
  allowUnknown = true,
  style,
}: {
  value?: "blanco" | "negro" | null;
  onSet: (v: "blanco" | "negro") => void;
  size?: number;
  allowUnknown?: boolean;
  style?: React.CSSProperties;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("contextmenu", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);
  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenu({ x: e.clientX, y: e.clientY });
  };
  const pick = (v: "blanco" | "negro") => {
    onSet(v);
    setMenu(null);
  };
  const item: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 6,
    width: "100%",
    textAlign: "left",
    padding: "6px 10px",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontSize: 13,
    borderRadius: 6,
  };
  return (
    <>
      <span
        onClick={open}
        onContextMenu={open}
        title="Click para reconocer/cambiar el circuito (blanco/negro)"
        style={{ cursor: "pointer", display: "inline-flex", verticalAlign: "middle", ...style }}
      >
        {value ? (
          <ColorTag color={value} size={size} />
        ) : allowUnknown ? (
          <span
            title="Origen desconocido: reconocer blanco/negro"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: size,
              height: size,
              borderRadius: 999,
              fontSize: Math.round(size * 0.62),
              fontWeight: 800,
              lineHeight: 1,
              marginLeft: 5,
              background: "#fde047",
              color: "#854d0e",
              border: "1px solid #ca8a04",
            }}
          >
            D
          </span>
        ) : null}
      </span>
      {menu && (
        <div
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            position: "fixed",
            left: Math.min(menu.x, window.innerWidth - 170),
            top: Math.min(menu.y, window.innerHeight - 120),
            zIndex: 1000,
            background: "#fff",
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            boxShadow: "0 8px 28px rgba(0,0,0,0.2)",
            padding: 6,
            minWidth: 150,
          }}
        >
          <div style={{ fontSize: 11, color: "#64748b", padding: "2px 8px 4px", fontWeight: 700 }}>
            Circuito
          </div>
          <button style={item} onClick={() => pick("blanco")}>
            <ColorTag color="blanco" /> Blanco
          </button>
          <button style={item} onClick={() => pick("negro")}>
            <ColorTag color="negro" /> Negro
          </button>
        </div>
      )}
    </>
  );
}

// Estilo compacto de todo el sistema: etiqueta a la izquierda y numero pegado a la derecha (poco
// recorrido para el ojo), en fila. tone: "out" pinta el monto en rojo (sale plata), "in" en verde
// (entra). `color` agrega el badge B/N de procedencia al lado del número.
function MiniMetric({
  label,
  value,
  tone,
  color,
}: {
  label: string;
  value: string;
  tone?: "out" | "in";
  color?: "blanco" | "negro";
}) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 12, padding: "3px 0" }}>
      <span style={{ fontSize: 12.5, color: "#64748b", minWidth: 120, flexShrink: 0 }}>{label}</span>
      <span
        style={{
          fontSize: 14,
          fontWeight: 500,
          color: moneyToneColor(tone),
          whiteSpace: "nowrap",
        }}
      >
        {value}
        {color && <ColorTag color={color} />}
      </span>
    </div>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
  tone,
  color,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "out" | "in";
  color?: "blanco" | "negro";
}) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontWeight: strong ? 700 : 400 }}>
      <span>{label}</span>
      <span style={{ color: tone ? moneyToneColor(tone) : undefined }}>
        {value}
        {color && <ColorTag color={color} />}
      </span>
    </div>
  );
}

function ButtonLike({
  children,
  onClick,
  secondary = false,
  disabled = false,
}: {
  children: React.ReactNode;
  onClick: () => void | Promise<void>;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        ...styles.button,
        ...(secondary ? styles.buttonSecondary : {}),
        ...(disabled ? styles.buttonDisabled : {}),
      }}
    >
      {children}
    </button>
  );
}

function FileDropButton({
  label,
  fileName,
  onFileSelected,
  onFilesSelected,
  accept = "image/*,.pdf,application/pdf",
  allowMultiple = false,
}: {
  label: string;
  fileName?: string;
  onFileSelected?: (file: File | null) => void;
  onFilesSelected?: (files: FileList | null) => void;
  accept?: string;
  allowMultiple?: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputId = useMemo(
    () =>
      `upload-${label.replace(/\s+/g, "-").toLowerCase()}-${Math.random()
        .toString(36)
        .slice(2, 9)}`,
    [label]
  );

  const handleFiles = (files: FileList | null) => {
    if (onFilesSelected) {
      onFilesSelected(files);
      return;
    }
    if (onFileSelected) {
      onFileSelected(files?.[0] || null);
    }
  };

  return (
    <div
      style={{
        ...styles.fileDropZone,
        ...(isDragging ? styles.fileDropZoneActive : {}),
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        handleFiles(event.dataTransfer.files);
      }}
    >
      <label htmlFor={inputId} style={styles.fileDropLabel}>
        {label}
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={allowMultiple}
        capture={accept.includes("image/*") ? ("environment" as any) : undefined}
        style={{ display: "none" }}
        onChange={(event) => handleFiles(event.target.files)}
      />
      <div style={styles.fileDropHint}>
        Arrastra archivo{allowMultiple ? "s" : ""} aqui o toca para elegir
        {accept.includes("image/*") ? " / sacar foto" : ""}.
      </div>
      {fileName && <div style={styles.fileName}>{fileName}</div>}
    </div>
  );
}

export {
  PrintReport,
  Panel,
  Field,
  TwoCol,
  Semaforo,
  SemaforoResumen,
  MiniMetric,
  SummaryRow,
  ButtonLike,
  FileDropButton,
  AmountInput,
  ColorTag,
  ColorTagToggle,
};
