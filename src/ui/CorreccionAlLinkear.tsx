// CORREGIR AL LINKEAR (Nicolas, 30/11/2026): "cuando vinculo un pago del banco, si esta mal cargado necesito que me
// sugiera tambien ese cambio". Muestra en que difiere el pago cargado de lo que dice el banco y deja tildar que corregir.
// Se puede linkear sin corregir nada. La comparacion esta en domain/correccionAlLinkear.ts.
import React, { useState } from "react";
import { Z_FICHA } from "./VinculoUi";
import type { CampoACorregir, DiferenciaDelPago } from "../domain/correccionAlLinkear";

const btn: React.CSSProperties = { border: "1px solid #cbd5e1", background: "#fff", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontWeight: 700, fontSize: 12.5 };

export function CorreccionAlLinkear({ titulo, difs, onLinkear, onCerrar }: { titulo: string; difs: DiferenciaDelPago[]; onLinkear: (campos: CampoACorregir[]) => void; onCerrar: () => void }) {
  const [tildados, setTildados] = useState<CampoACorregir[]>(() => difs.filter((d) => d.sugerida).map((d) => d.campo));
  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: Z_FICHA + 60, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "70px 12px" }}>
      <div data-correccion-al-linkear onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(640px, 100%)", padding: 16, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>Este pago no coincide con lo que dice el banco</div>
        <div style={{ fontSize: 12.5, color: "#475569" }}>{titulo}</div>
        <div style={{ fontSize: 12.5, color: "#475569" }}>Tildá lo que quieras corregir en el pago. Lo que no tildes queda como está cargado.</div>
        <div style={{ display: "grid", gap: 6 }}>
          {difs.map((d) => {
            const on = tildados.includes(d.campo);
            return (
              <label key={d.campo} data-diferencia={d.campo} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "7px 9px", border: `1px solid ${on ? "#86efac" : "#e2e8f0"}`, background: on ? "#f0fdf4" : "#fff", borderRadius: 8, cursor: "pointer", fontSize: 13 }}>
                <input type="checkbox" checked={on} onChange={() => setTildados((prev) => (on ? prev.filter((x) => x !== d.campo) : [...prev, d.campo]))} />
                <span>
                  <b>{d.titulo}</b>
                  <div style={{ fontSize: 12.5 }}>
                    Cargado: <span style={{ color: "#b91c1c" }}>{d.cargado}</span> · Banco: <b style={{ color: "#166534" }}>{d.banco}</b>
                  </div>
                </span>
              </label>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
          <button type="button" style={btn} onClick={onCerrar}>Cancelar</button>
          <button type="button" data-solo-linkear style={btn} onClick={() => onLinkear([])}>Linkear sin corregir</button>
          <button type="button" data-corregir disabled={!tildados.length} style={{ ...btn, border: "none", background: tildados.length ? "#166534" : "#cbd5e1", color: "#fff", cursor: tildados.length ? "pointer" : "default" }} onClick={() => onLinkear(tildados)}>
            Corregir lo tildado y linkear
          </button>
        </div>
      </div>
    </div>
  );
}
