// La tarjeta de un mes (nombre, listado y total abajo): la usan Desendeudamiento y Facturacion para que se vean igual.
import React from "react";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const nombreMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
export const numMes: React.CSSProperties = { textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
export const celdaMes: React.CSSProperties = { padding: "4px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "top" };
const pie: React.CSSProperties = { fontSize: 12, color: "#475569", textAlign: "right" };

// Hasta tres por fila; las que sobran se estiran, asi no quedan huecos.
export function GrillaMeses({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "stretch" }}>{children}</div>;
}

export function TarjetaMes({ mes, actual, vacio, total, detalle = [], children }: {
  mes: string;
  actual: boolean;
  vacio?: string; // texto cuando el mes no tiene nada
  total: string;
  detalle?: Array<string | false>; // renglones chicos debajo del total
  children?: React.ReactNode; // filas de la tabla
}) {
  return (
    <div data-mes={mes} style={{ flex: "1 1 max(300px, 30%)", border: actual ? "2px solid #2563eb" : "1px solid #e2e8f0", borderRadius: 10, background: "#fff", display: "flex", flexDirection: "column", minWidth: 0, boxSizing: "border-box" }}>
      <div style={{ padding: "8px 10px", fontWeight: 800, background: actual ? "#eff6ff" : "#f8fafc", borderRadius: "9px 9px 0 0", borderBottom: "1px solid #e2e8f0" }}>
        {nombreMes(mes)}{actual && <span style={{ fontSize: 11.5, fontWeight: 700, color: "#2563eb" }}> · mes actual</span>}
      </div>
      <div style={{ flex: 1, padding: "4px 6px", overflowX: "auto" }}>
        {vacio ? (
          <div style={{ fontSize: 13, color: "#94a3b8", padding: 6 }}>{vacio}</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}><tbody>{children}</tbody></table>
        )}
      </div>
      <div style={{ borderTop: "2px solid #cbd5e1", padding: "8px 12px", background: "#f8fafc", borderRadius: "0 0 9px 9px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 800, fontSize: 15 }}>
          <span>Total del mes</span>
          <span data-total-mes style={numMes}>{total}</span>
        </div>
        {detalle.filter(Boolean).map((d, i) => <div key={i} style={pie}>{d}</div>)}
      </div>
    </div>
  );
}
