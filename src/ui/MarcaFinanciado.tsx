// La marca de "este trabajo tiene un plan de financiación" al lado del nombre (Nicolas, 29/12/2026). Ver domain/financiacion.ts.
import React from "react";
import { cobrosDe, nombreDelPlan, planesDelTrabajo, resumenDelPlan, type CobroDePlan, type Financiacion } from "../domain/financiacion";
import { money, todayIso } from "../lib/format";

export function MarcaFinanciado({ job, onClick }: { job: { financiaciones?: Financiacion[]; financiacion?: Financiacion; payments?: CobroDePlan[] } | null | undefined; onClick?: () => void }) {
  const planes = planesDelTrabajo(job);
  if (!planes.length) return null;
  const rs = planes.map((f) => ({ nombre: nombreDelPlan(f, planes), ...resumenDelPlan(f, cobrosDe(f, planes, job!.payments), todayIso()) }));
  // Con varias, una cuenta por cada una: "FINANCIADO 1/4 + 0/3".
  const texto = rs.every((r) => r.terminado) ? "FINANCIADO ✓" : `FINANCIADO ${rs.map((r) => (r.terminado ? "✓" : `${r.pagadas}/${r.cuotas}`)).join(" + ")}`;
  const detalle = rs.map((r) => `${r.nombre}: ${r.pagadas} de ${r.cuotas} cuotas pagadas · acordado ${money(r.acordado, r.moneda)} · falta ${money(r.resta, r.moneda)}`).join("\n");
  const estilo: React.CSSProperties = { display: "inline-block", marginLeft: 6, padding: "0 7px", borderRadius: 999, background: "#ede9fe", color: "#5b21b6", border: "1px solid #c4b5fd", fontSize: 10.5, lineHeight: "16px", fontWeight: 800, whiteSpace: "nowrap", verticalAlign: "middle" };
  return onClick ? (
    <button type="button" data-financiado title={detalle} onClick={(e) => { e.stopPropagation(); onClick(); }} style={{ ...estilo, cursor: "pointer" }}>{texto}</button>
  ) : (
    <span data-financiado title={detalle} style={estilo}>{texto}</span>
  );
}
