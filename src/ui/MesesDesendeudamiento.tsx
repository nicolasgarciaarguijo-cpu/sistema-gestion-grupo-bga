// Bloque principal de Desendeudamiento: una tarjeta por mes con proveedor, fecha y monto, y el total abajo. Solo muestra: el click
// abre la ficha de la deuda, que es donde se corrige y se paga (misma ficha en todo vinculo).
import React, { useState } from "react";
import { Panel, ButtonLike } from "./primitives";
import { GrillaMeses, TarjetaMes, nombreMes, celdaMes as celda, fechaCorta, numMes as num } from "./TarjetaMes";
import { correrMes, lineasDeDeudas, mesesDesde, totalDe, type LineaMes, type Moneda } from "../domain/mesesDesendeudamiento";
import type { DebtPlan } from "../domain/types";

// EL AÑO COMPLETO (Nicolas, 26/12/2026: "para poder tomar decisiones sobre un año y no solo sobre 6 meses").
const CANTIDAD = 12;

export function MesesDesendeudamiento({
  deudas,
  hoy,
  money,
  pagoDeCuota,
  cerradoHasta,
  corto,
  onAbrir,
}: {
  deudas: DebtPlan[];
  hoy: string;
  money: (n: number, moneda?: Moneda) => string;
  pagoDeCuota: (costEntryId: number) => { date: string; amount: number } | null;
  cerradoHasta?: string;
  corto: (company: string) => string;
  onAbrir: (deudaId: number) => void;
}) {
  const mesActual = hoy.slice(0, 7);
  const [desde, setDesde] = useState(mesActual);
  const lineas = lineasDeDeudas(deudas as any, hoy, pagoDeCuota, cerradoHasta);
  // Lo vencido de meses anteriores no puede quedar escondido por arrancar en el mes actual.
  const atrasadas = lineas.filter((l) => l.vencida && l.fecha.slice(0, 7) < desde);
  const montos = (ls: LineaMes[], k: "total" | "pagado" | "falta") => {
    const usd = ls.some((l) => l.moneda === "USD");
    const ars = ls.some((l) => l.moneda === "ARS") || !usd;
    return [ars && money(totalDe(ls, "ARS")[k]), usd && money(totalDe(ls, "USD")[k], "USD")].filter(Boolean).join(" + ");
  };

  const meses = mesesDesde(desde, CANTIDAD);
  const delAnio = lineas.filter((l) => l.fecha.slice(0, 7) >= meses[0] && l.fecha.slice(0, 7) <= meses[CANTIDAD - 1]);
  const mesMasCargado = (moneda: Moneda) =>
    meses.map((mes) => ({ mes, total: totalDe(delAnio.filter((l) => l.fecha.startsWith(mes)), moneda).total })).reduce((a, b) => (b.total > a.total ? b : a));
  const monedas = (["ARS", "USD"] as Moneda[]).filter((m) => delAnio.some((l) => l.moneda === m));

  return (
    <Panel
      span="full"
      abierto
      title="Lo que se paga cada mes"
      actions={
        <span style={{ display: "inline-flex", gap: 6 }}>
          <ButtonLike secondary onClick={() => setDesde(correrMes(desde, -1))}>◀ Mes anterior</ButtonLike>
          <ButtonLike secondary onClick={() => setDesde(mesActual)}>Mes actual</ButtonLike>
          <ButtonLike secondary onClick={() => setDesde(correrMes(desde, 1))}>Mes siguiente ▶</ButtonLike>
        </span>
      }
    >
      {atrasadas.length > 0 && (
        <button
          type="button"
          data-atrasadas
          onClick={() => setDesde(atrasadas[0].fecha.slice(0, 7))}
          style={{ display: "block", width: "100%", textAlign: "left", border: "1px solid #fecaca", background: "#fef2f2", color: "#b91c1c", borderRadius: 8, padding: "7px 10px", marginBottom: 10, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
        >
          ⚠ Hay {atrasadas.length} cuota(s) sin pagar de meses anteriores por {montos(atrasadas, "total")}. Tocá para verlas.
        </button>
      )}
      {monedas.length > 0 && (
        <div data-resumen-anio style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "9px 12px", marginBottom: 10, fontSize: 13 }}>
          <b>{nombreMes(meses[0])} a {nombreMes(meses[CANTIDAD - 1])}</b>
          {monedas.map((m) => {
            const t = totalDe(delAnio, m);
            const pico = mesMasCargado(m);
            return (
              <React.Fragment key={m}>
                <span>Total: <b>{money(t.total, m)}</b></span>
                <span>Pagado: <b style={{ color: "#166534" }}>{money(t.pagado, m)}</b></span>
                <span>Falta: <b style={{ color: "#b91c1c" }}>{money(t.falta, m)}</b></span>
                <span>Mes más cargado: <b>{nombreMes(pico.mes)}</b> ({money(pico.total, m)})</span>
              </React.Fragment>
            );
          })}
        </div>
      )}
      <GrillaMeses>
        {meses.map((mes) => {
          const ls = lineas.filter((l) => l.fecha.startsWith(mes));
          const empresas = Array.from(new Set(ls.map((l) => l.company)));
          return (
            <TarjetaMes
              key={mes}
              mes={mes}
              actual={mes === mesActual}
              vacio={ls.length ? undefined : "Sin cuotas este mes."}
              total={montos(ls, "total")}
              detalle={[
                ls.some((l) => l.pagada) && `Pagado ${montos(ls, "pagado")} · falta ${montos(ls, "falta")}`,
                empresas.length > 1 && empresas.map((e) => `${corto(e)} ${montos(ls.filter((l) => l.company === e), "total")}`).join(" · "),
              ]}
            >
              {ls.map((l) => (
                <tr key={l.clave} onClick={() => onAbrir(l.deudaId)} title="Abrir la ficha de la deuda" style={{ cursor: "pointer", background: l.vencida ? "#fef2f2" : undefined }}>
                  <td style={celda}>
                    <div style={{ fontWeight: 700 }}>{l.proveedor}</div>
                    <div style={{ fontSize: 11.5, color: "#64748b" }}>
                      {corto(l.company)} · {l.bloque === "prestamo" ? "Préstamo" : "Cta. cte."} · {l.detalle}
                    </div>
                  </td>
                  <td style={{ ...celda, whiteSpace: "nowrap", color: l.vencida ? "#b91c1c" : "#475569" }}>
                    {fechaCorta(l.fecha)}
                    {l.pagada && <div style={{ fontSize: 11.5, color: "#166534", fontWeight: 700 }}>✓ pagada</div>}
                    {l.vencida && <div style={{ fontSize: 11.5, fontWeight: 700 }}>vencida</div>}
                  </td>
                  <td style={{ ...celda, ...num, fontWeight: 700, color: l.pagada ? "#166534" : "#0f172a" }}>{money(l.monto, l.moneda)}</td>
                </tr>
              ))}
            </TarjetaMes>
          );
        })}
      </GrillaMeses>
    </Panel>
  );
}
