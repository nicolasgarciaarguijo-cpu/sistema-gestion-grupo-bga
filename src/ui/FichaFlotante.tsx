// Una ficha grande con bloques adentro (Nicolas, 26/12/2026: "prefiero una ficha con varios bloques adentro que los bloques en la solapa
// general"). Adentro, los bloques (Panel) se muestran siempre abiertos.
import React, { useEffect, useState } from "react";
import { ButtonLike, Panel, PanelSiempreAbierto } from "./primitives";

export function FichaFlotante({ titulo, detalle, onCerrar, children, ancho = 1180 }: { titulo: string; detalle?: React.ReactNode; onCerrar: () => void; children: React.ReactNode; ancho?: number }) {
  return (
    <div data-ficha={titulo} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4600, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 12px", overflowY: "auto" }} onClick={onCerrar}>
      <div style={{ background: "#fff", borderRadius: 12, width: `min(${ancho}px, 100%)`, padding: 16, boxSizing: "border-box" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start", marginBottom: 10 }}>
          <div><div style={{ fontSize: 18, fontWeight: 800 }}>{titulo}</div>{detalle && <div style={{ fontSize: 12.5, color: "#64748b" }}>{detalle}</div>}</div>
          <ButtonLike onClick={onCerrar}>Listo</ButtonLike>
        </div>
        <PanelSiempreAbierto.Provider value>{children}</PanelSiempreAbierto.Provider>
      </div>
    </div>
  );
}

export type BloqueDeDatos = { clave: string; titulo: string; detalle: string; contenido: React.ReactNode; anterior?: boolean; alimenta?: boolean };
// Los datos de base, acotados: un renglon de botones y cada uno abre su ficha. Lo que ya reemplazaron las fichas nuevas (`anterior`) no se
// ve, pero no se borra: se abre con un enlace (Nicolas, 26/12/2026: "saca lo viejo").
export function DatosDeBase({ bloques, abierto, onAbrir }: { bloques: BloqueDeDatos[]; abierto: string | null; onAbrir: (clave: string | null) => void }) {
  const b = bloques.find((x) => x.clave === abierto);
  const [verAnterior, setVerAnterior] = useState(false);
  const boton = (x: BloqueDeDatos) => (
    <button key={x.clave} type="button" onClick={() => onAbrir(x.clave)} style={{ textAlign: "left", border: "1px solid #cbd5e1", borderRadius: 8, background: "#fff", padding: "8px 10px", cursor: "pointer" }}>
      <div style={{ fontWeight: 700, fontSize: 13 }}>{x.titulo}</div>
      <div style={{ fontSize: 11.5, color: "#64748b" }}>{x.detalle}</div>
    </button>
  );
  const grilla: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 8 };
  const alimentan = bloques.filter((x) => x.alimenta);
  const anteriores = bloques.filter((x) => x.anterior).length;
  return (
    <Panel span="full" title="Datos de base y análisis" abierto>
      {alimentan.length > 0 && (
        <div data-alimentacion style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: 10, marginBottom: 10 }}>
          <div style={{ fontWeight: 800, fontSize: 13.5 }}>Alimentación del análisis de fabricación</div>
          <div style={{ fontSize: 12, color: "#475569", marginBottom: 7 }}>Se carga una sola vez y lo toman todas las fichas.</div>
          <div style={grilla}>{alimentan.map(boton)}</div>
        </div>
      )}
      <div style={grilla}>{bloques.filter((x) => !x.alimenta && (verAnterior || !x.anterior)).map(boton)}</div>
      {anteriores > 0 && <button type="button" onClick={() => setVerAnterior(!verAnterior)} style={{ marginTop: 8, border: "none", background: "none", padding: 0, fontSize: 12, color: "#64748b", cursor: "pointer", textDecoration: "underline" }}>{verAnterior ? "Esconder lo anterior" : `Ver lo anterior (${anteriores})`}</button>}
      {b && <FichaFlotante titulo={b.titulo} onCerrar={() => onAbrir(null)}>{b.contenido}</FichaFlotante>}
    </Panel>
  );
}

// Crecer en maquinaria o en gente: se calcula al pedirlo (rehace el cronograma una vez por cada opcion).
export function DondeCrecer({ calcular }: { calcular: () => { diasHoy: number; opciones: Array<{ tipo: "maquina" | "persona"; nombre: string; diasAntes: number }> } }) {
  const [r, setR] = useState<ReturnType<typeof calcular> | null>(null);
  useEffect(() => { setR(calcular()); /* una vez al abrir */ }, []);
  if (!r) return null;
  return (
    <div style={{ fontSize: 13.5, display: "grid", gap: 6 }}>
      <div style={{ color: "#64748b", fontSize: 12.5 }}>Rehace el plan de los trabajos con muebles que todavía no se repartieron, sumando una máquina más o una persona más igual a cada una de las que hay.</div>
      {r.diasHoy === 0 ? <b>Todavía no hay muebles con tiempos cargados para comparar.</b> : <b>Con lo que hay hoy, todo termina en {r.diasHoy} días de trabajo.</b>}
      {r.diasHoy > 0 && r.opciones.length === 0 && <div>Sumar una sola máquina o una sola persona no adelanta el final.</div>}
      {r.opciones.map((o, i) => <div key={i} style={{ borderTop: "1px solid #f1f5f9", paddingTop: 5 }}><b>{o.tipo === "maquina" ? `Otra máquina: ${o.nombre}` : `Otra persona como ${o.nombre}`}</b>: termina {o.diasAntes.toLocaleString("es-AR")} días antes</div>)}
    </div>
  );
}
