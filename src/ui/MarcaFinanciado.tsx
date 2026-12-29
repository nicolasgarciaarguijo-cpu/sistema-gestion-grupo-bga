// La marca de "este trabajo tiene un plan de financiación" al lado del nombre (Nicolas, 29/12/2026). Ver domain/financiacion.ts.
import React from "react";
import { resumenDelPlan, type CobroDePlan, type Financiacion } from "../domain/financiacion";
import { money, todayIso } from "../lib/format";

export function MarcaFinanciado({ job, onClick }: { job: { financiacion?: Financiacion; payments?: CobroDePlan[] } | null | undefined; onClick?: () => void }) {
  const f = job?.financiacion;
  if (!f) return null;
  const r = resumenDelPlan(f, job!.payments, todayIso());
  const texto = r.terminado ? "FINANCIADO ✓" : `FINANCIADO ${r.pagadas}/${r.cuotas}`;
  const detalle = `Tiene un plan de financiación: ${r.pagadas} de ${r.cuotas} cuotas pagadas · acordado ${money(r.acordado, r.moneda)} · falta ${money(r.resta, r.moneda)}`;
  const estilo: React.CSSProperties = { display: "inline-block", marginLeft: 6, padding: "0 7px", borderRadius: 999, background: "#ede9fe", color: "#5b21b6", border: "1px solid #c4b5fd", fontSize: 10.5, lineHeight: "16px", fontWeight: 800, whiteSpace: "nowrap", verticalAlign: "middle" };
  return onClick ? (
    <button type="button" data-financiado title={detalle} onClick={(e) => { e.stopPropagation(); onClick(); }} style={{ ...estilo, cursor: "pointer" }}>{texto}</button>
  ) : (
    <span data-financiado title={detalle} style={estilo}>{texto}</span>
  );
}
