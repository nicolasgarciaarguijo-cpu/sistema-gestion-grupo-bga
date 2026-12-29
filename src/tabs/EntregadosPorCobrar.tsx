// FABRICACION · ENTREGADOS (Nicolas, 26/12/2026): lo entregado e instalado sale del Gantt y queda aca, aparte, hasta que se
// cobra. El saldo va recuadrado; el importe lo ve solo quien tiene permiso de Trabajos aprobados.
import React, { useState } from "react";
import { QuickMenu, QuickMenuTitle, quickMenuItem } from "../ui/primitives";
import { money } from "../lib/format";
import { faltaCobrarAlgo, textoSaldo } from "../domain/financiacion";
import { RECUADRO_SALDO } from "../ui/recuadroSaldo";

export type TrabajoEntregado = { id: number; nombre: string; company: string; saldo: number; saldoUsd?: number; falta: string };

export function EntregadosPorCobrar({ trabajos, verImportes, companyShort, onAbrirTrabajo, onVolverAFabrica }: {
  trabajos: TrabajoEntregado[];
  verImportes: boolean;
  companyShort: (company: string) => string;
  onAbrirTrabajo: (jobId: number) => void;
  onVolverAFabrica: (jobId: number) => void;
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; t: TrabajoEntregado } | null>(null);
  if (trabajos.length === 0) return null;
  return (
    <div data-entregados style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12.5, color: "#9a3412", marginBottom: 6 }}>
        <strong>Entregados · {trabajos.length}</strong> · ya no ocupan la fábrica. Click derecho para volverlos a «En curso».
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        {trabajos.map((t) => (
          <div
            key={t.id}
            data-entregado={t.id}
            onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, t }); }}
            style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", background: "#fff7ed", borderLeft: "4px solid #ea580c", borderRadius: 6, padding: "5px 10px", fontSize: 13 }}
          >
            <button type="button" onClick={() => onAbrirTrabajo(t.id)} style={{ border: "none", background: "none", padding: 0, fontWeight: 700, fontSize: 13, color: "#0f172a", cursor: "pointer", textAlign: "left" }}>{t.nombre}</button>
            <span style={{ color: "#64748b", fontSize: 12 }}>{companyShort(t.company)}</span>
            <span style={{ marginLeft: "auto", color: "#9a3412", fontWeight: 700, fontSize: 12 }}>{t.falta || "nada pendiente: se puede finalizar"}</span>
            {verImportes && faltaCobrarAlgo({ remainingToPay: t.saldo, remainingToPayUsd: t.saldoUsd }) && <span data-saldo style={RECUADRO_SALDO}>{textoSaldo({ remainingToPay: t.saldo, remainingToPayUsd: t.saldoUsd }, money)}</span>}
          </div>
        ))}
      </div>
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.t.nombre}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { onAbrirTrabajo(menu.t.id); setMenu(null); }}>Abrir el trabajo</button>
          <button type="button" style={quickMenuItem} onClick={() => { onVolverAFabrica(menu.t.id); setMenu(null); }}>Volver a «En curso»</button>
        </QuickMenu>
      )}
    </div>
  );
}
