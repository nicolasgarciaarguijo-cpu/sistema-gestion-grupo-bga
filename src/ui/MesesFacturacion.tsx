// Facturas emitidas, mes a mes (Nicolas, 21/12/2026: "que sea como el de desendeudamiento"). Solo muestra: con el mouse encima se ve
// el detalle de la factura y con el BOTON DERECHO se abre el trabajo, con la ficha de esa factura.
import React, { useState } from "react";
import { Panel, ButtonLike, MiniMetric } from "./primitives";
import { GrillaMeses, TarjetaMes, celdaMes, fechaCorta, numMes } from "./TarjetaMes";
import { mesesFacturados, totalFacturado, type FacturaDelMes } from "../domain/facturasPorMes";

const VENTANA = 6;

export function MesesFacturacion({ facturas, desde, hasta, hoy, money, corto, color, onAbrir }: {
  facturas: FacturaDelMes[];
  desde: string; // el ejercicio elegido en la barra
  hasta: string;
  hoy: string;
  money: (n: number, moneda?: "ARS" | "USD") => string;
  corto: (company: string) => string;
  color: (company: string) => string | undefined;
  onAbrir: (f: FacturaDelMes) => void;
}) {
  const [corrido, setCorrido] = useState(0); // cuantos meses para atras desde el final
  const [globo, setGlobo] = useState<null | { x: number; y: number; f: FacturaDelMes }>(null);
  const [verSinFecha, setVerSinFecha] = useState(false);

  const conFecha = facturas.filter((f) => f.fecha);
  const sinFecha = facturas.filter((f) => !f.fecha);
  const meses = mesesFacturados(conFecha, desde, hasta, hoy);
  const maximo = Math.max(0, meses.length - VENTANA);
  const atras = Math.min(corrido, maximo);
  const visibles = meses.slice(Math.max(0, meses.length - VENTANA - atras), meses.length - atras);

  const monto = (fs: FacturaDelMes[], k: "neto" | "iva" | "total") => {
    const usd = fs.some((f) => f.moneda === "USD");
    const ars = fs.some((f) => f.moneda === "ARS") || !usd;
    return [ars && money(totalFacturado(fs, "ARS")[k]), usd && money(totalFacturado(fs, "USD")[k], "USD")].filter(Boolean).join(" + ");
  };
  const porEmpresa = (fs: FacturaDelMes[]) => {
    const es = Array.from(new Set(fs.map((f) => f.company)));
    return es.length > 1 && es.map((e) => `${corto(e)} ${monto(fs.filter((f) => f.company === e), "total")}`).join(" · ");
  };

  const fila = (f: FacturaDelMes) => (
    <tr
      key={f.clave}
      data-factura={f.clave}
      onMouseEnter={(e) => setGlobo({ x: e.clientX, y: e.clientY, f })}
      onMouseMove={(e) => setGlobo({ x: e.clientX, y: e.clientY, f })}
      onMouseLeave={() => setGlobo(null)}
      onContextMenu={(e) => {
        e.preventDefault();
        setGlobo(null);
        onAbrir(f);
      }}
      style={{ cursor: "context-menu", background: globo?.f.clave === f.clave ? "#eff6ff" : undefined }}
    >
      <td style={{ ...celdaMes, boxShadow: `inset 4px 0 0 ${color(f.company) || "#94a3b8"}`, paddingLeft: 12 }}>
        <div style={{ fontWeight: 700 }}>{f.cliente}</div>
        <div style={{ fontSize: 11.5, color: "#64748b" }}>
          {corto(f.company)} · {f.notaCredito ? "Nota de crédito" : "Factura"} {f.comprobante} · {f.trabajo ? `trabajo ${f.trabajo}` : "entre empresas"}
        </div>
      </td>
      <td style={{ ...celdaMes, whiteSpace: "nowrap", color: "#475569" }}>{f.fecha ? fechaCorta(f.fecha) : "sin fecha"}</td>
      <td style={{ ...celdaMes, ...numMes, fontWeight: 700, color: f.total < 0 ? "#b91c1c" : "#0f172a" }}>{money(f.total, f.moneda)}</td>
    </tr>
  );

  return (
    <Panel
      span="full"
      abierto
      title="Facturas emitidas por mes"
      actions={
        maximo > 0 ? (
          <span style={{ display: "inline-flex", gap: 6 }}>
            <ButtonLike secondary disabled={atras >= maximo} onClick={() => setCorrido(Math.min(maximo, atras + 1))}>◀ Mes anterior</ButtonLike>
            <ButtonLike secondary disabled={atras === 0} onClick={() => setCorrido(Math.max(0, atras - 1))}>Mes siguiente ▶</ButtonLike>
          </span>
        ) : undefined
      }
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8, marginBottom: 8 }}>
        <MiniMetric label="Total facturado en el ejercicio (con IVA)" value={monto(conFecha, "total")} />
        <MiniMetric label="Neto" value={monto(conFecha, "neto")} />
        <MiniMetric label="IVA" value={monto(conFecha, "iva")} />
        <MiniMetric label="Comprobantes" value={String(conFecha.length)} />
      </div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
        Pasá el mouse sobre una factura para ver su detalle. Con el botón derecho se abre el trabajo donde está cargada.
      </div>
      {sinFecha.length > 0 && (
        <div style={{ border: "1px solid #fde68a", background: "#fffbeb", borderRadius: 8, padding: "7px 10px", marginBottom: 10 }}>
          <button type="button" data-sin-fecha onClick={() => setVerSinFecha((v) => !v)} style={{ border: 0, background: "none", padding: 0, color: "#92400e", fontSize: 13, fontWeight: 700, cursor: "pointer", textAlign: "left" }}>
            ⚠ {sinFecha.length} factura(s) sin fecha válida por {monto(sinFecha, "total")}: no entran en ningún mes. {verSinFecha ? "Ocultar" : "Tocá para verlas."}
          </button>
          {verSinFecha && <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 6 }}><tbody>{sinFecha.map(fila)}</tbody></table>}
        </div>
      )}
      <GrillaMeses>
        {visibles.map((mes) => {
          const fs = conFecha.filter((f) => f.fecha.startsWith(mes));
          return (
            <TarjetaMes key={mes} mes={mes} actual={mes === hoy.slice(0, 7)} vacio={fs.length ? undefined : "Sin facturas este mes."} total={monto(fs, "total")} detalle={[fs.length > 0 && `Neto ${monto(fs, "neto")} · IVA ${monto(fs, "iva")}`, porEmpresa(fs)]}>
              {fs.map(fila)}
            </TarjetaMes>
          );
        })}
      </GrillaMeses>
      {globo && <DetalleFactura {...globo} money={money} corto={corto} />}
    </Panel>
  );
}

function DetalleFactura({ x, y, f, money, corto }: { x: number; y: number; f: FacturaDelMes; money: (n: number, moneda?: "ARS" | "USD") => string; corto: (c: string) => string }) {
  const filas: Array<[string, string]> = [
    ["Comprobante", `${f.tipo} · ${f.comprobante}`],
    ["Fecha", f.fecha ? fechaCorta(f.fecha) : "sin fecha"],
    ["Empresa que factura", corto(f.company)],
    ["CUIT del cliente", f.cuit || "sin cargar"],
    ["Trabajo", f.trabajo ? [f.trabajo, f.proyecto].filter(Boolean).join(" · ") : "entre empresas, sin trabajo"],
    ["Neto", money(f.neto, f.moneda)],
    ["IVA", money(f.iva, f.moneda)],
    ["Total", money(f.total, f.moneda)],
  ];
  if (f.cae) filas.push(["CAE", f.cae]);
  if (f.repartida) filas.push(["Reparto", "es la parte de este trabajo"]);
  return (
    <div
      data-detalle-factura
      style={{ position: "fixed", left: Math.max(8, Math.min(x + 16, window.innerWidth - 390)), top: Math.max(8, Math.min(y + 16, window.innerHeight - 310)), width: 370, boxSizing: "border-box", zIndex: 5000, pointerEvents: "none", background: "#0f172a", color: "#f8fafc", borderRadius: 10, padding: "10px 12px", fontSize: 12.5, boxShadow: "0 12px 32px rgba(0,0,0,0.3)" }}
    >
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 6 }}>{f.cliente}</div>
      {filas.map(([k, v]) => (
        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "2px 0", fontWeight: k === "Total" ? 800 : 400 }}>
          <span style={{ color: "#cbd5e1", whiteSpace: "nowrap" }}>{k}</span>
          <span style={{ textAlign: "right" }}>{v}</span>
        </div>
      ))}
      {f.falta.length > 0 && <div style={{ color: "#fcd34d", marginTop: 6 }}>⚠ Falta {f.falta.join(", ")}</div>}
      <div style={{ color: "#94a3b8", marginTop: 6 }}>Botón derecho: {f.jobId != null ? "abrir el trabajo" : "ir a Movimientos internos"}</div>
    </div>
  );
}
