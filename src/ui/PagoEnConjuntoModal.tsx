// PAGO EN CONJUNTO (Nicolas, 30/11/2026): varias facturas de un proveedor pagadas con uno o varios pagos que descuentan
// del total. Se eligen las facturas, se cargan los pagos y se ve como queda cada factura antes de guardar. La cuenta esta
// en domain/pagoEnConjunto.ts: las facturas se cancelan de a una, de la mas vieja a la mas nueva.
import React, { useMemo, useState } from "react";
import { Z_FICHA } from "./VinculoUi";
import { repartirPagos } from "../domain/pagoEnConjunto";
import { SelectorTarjeta, type TarjetaOpt } from "./SelectorTarjeta";

export type FacturaParaConjunto = { id: number; company: string; fecha: string; numero: string; total: number; saldo: number };
// 03/12/2026: tambien con TARJETA DE CREDITO en cuotas. Ese pago es UNA compra para la tarjeta (el resumen la trae
// en cuotas por el total) aunque quede partido entre las facturas: ver domain/conjuntoConTarjeta.
export type PagoConjuntoForm = {
  key: string;
  fecha: string;
  monto: number;
  metodo: "transferencia" | "cheque" | "efectivo" | "debito" | "tarjeta_credito";
  cuentaId?: string;
  tarjetaId?: number;
  cuotas?: number;
};
export type PagoEnConjuntoGuardar = { facturaIds: number[]; pagos: PagoConjuntoForm[]; notas?: string };

const METODOS: Array<{ value: PagoConjuntoForm["metodo"]; label: string }> = [
  { value: "transferencia", label: "Transferencia" },
  { value: "cheque", label: "Cheque / Echeq" },
  { value: "debito", label: "Débito" },
  { value: "efectivo", label: "Efectivo" },
  { value: "tarjeta_credito", label: "Tarjeta de crédito" },
];
const fechaLinda = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");
const th: React.CSSProperties = { textAlign: "right", fontSize: 11.5, color: "#64748b", fontWeight: 700, padding: "4px 8px", borderBottom: "1px solid #e2e8f0" };
const td: React.CSSProperties = { textAlign: "right", padding: "4px 8px", borderBottom: "1px solid #f1f5f9", fontSize: 12.5, fontVariantNumeric: "tabular-nums" };
const input: React.CSSProperties = { padding: "5px 7px", border: "1px solid #cbd5e1", borderRadius: 7, fontSize: 12.5 };
const btn: React.CSSProperties = { border: "1px solid #cbd5e1", background: "#fff", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontWeight: 700, fontSize: 12.5 };

export function PagoEnConjuntoModal({
  proveedor,
  facturas,
  cuentas,
  hoy,
  money,
  empresaCorta,
  onGuardar,
  onCerrar,
  tarjetas = [],
  inicial,
  aviso,
  proveedores,
  onCambiarProveedor,
}: {
  proveedor: string;
  facturas: FacturaParaConjunto[]; // las que tienen saldo
  cuentas: Array<{ id: string; company: string; nombre: string; activa?: boolean; moneda?: string }>;
  hoy: string;
  money: (n: number) => string;
  empresaCorta: (company: string) => string;
  onGuardar: (d: PagoEnConjuntoGuardar) => void;
  onCerrar: () => void;
  tarjetas?: TarjetaOpt[];
  // Desde el renglon del resumen de la tarjeta: el pago ya viene armado (tarjeta, cuotas, total y fecha de la compra).
  inicial?: Omit<PagoConjuntoForm, "key">;
  aviso?: string;
  // Desde el resumen todavia no se sabe el proveedor: se elige aca (al cambiarlo, quien abre manda sus facturas).
  proveedores?: string[];
  onCambiarProveedor?: (nombre: string) => void;
}) {
  const empresas = useMemo(() => Array.from(new Set(facturas.map((f) => f.company))), [facturas]);
  const [empresa, setEmpresa] = useState(empresas[0] || "");
  const deLaEmpresa = facturas.filter((f) => f.company === empresa);
  const [elegidas, setElegidas] = useState<number[]>(() => facturas.filter((f) => f.company === (empresas[0] || "")).map((f) => f.id));
  const [pagos, setPagos] = useState<PagoConjuntoForm[]>([inicial ? { ...inicial, key: "p1" } : { key: "p1", fecha: hoy, monto: 0, metodo: "transferencia" }]);
  const [notas, setNotas] = useState("");
  const lasElegidas = deLaEmpresa.filter((f) => elegidas.includes(f.id));
  const reparto = repartirPagos(lasElegidas.map((f) => ({ id: f.id, fecha: f.fecha, numero: f.numero, saldo: f.saldo })), pagos.map((p) => ({ key: p.key, fecha: p.fecha, monto: Number(p.monto) || 0 })));
  const cuentasDeLaEmpresa = cuentas.filter((c) => c.company === empresa && c.activa !== false && (!c.moneda || c.moneda === "ARS"));
  const setPago = (key: string, patch: Partial<PagoConjuntoForm>) => setPagos((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const conTarjeta = (p: PagoConjuntoForm) => p.metodo === "tarjeta_credito";
  // Con tarjeta la cuenta sale sola de la tarjeta elegida; lo que hace falta es la tarjeta.
  const sinTarjeta = pagos.some((p) => Number(p.monto) > 0 && conTarjeta(p) && !p.tarjetaId);
  const sinCuenta = pagos.some((p) => Number(p.monto) > 0 && !conTarjeta(p) && !p.cuentaId);
  const sinFecha = pagos.some((p) => Number(p.monto) > 0 && !p.fecha);
  const puede = lasElegidas.length > 0 && reparto.totalPagos > 0 && reparto.sobra === 0 && !sinCuenta && !sinTarjeta && !sinFecha;
  const motivo = !lasElegidas.length
    ? "Elegí al menos una factura."
    : !(reparto.totalPagos > 0)
    ? "Cargá el importe de al menos un pago."
    : reparto.sobra > 0
    ? `Los pagos pasan del total en ${money(reparto.sobra)}: bajá un importe o sumá otra factura.`
    : sinTarjeta
    ? "Elegí con qué tarjeta se pagó."
    : sinCuenta
    ? "Elegí de qué cuenta salió cada pago."
    : sinFecha
    ? "Falta la fecha de un pago."
    : "";

  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: Z_FICHA + 20, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "30px 12px", overflowY: "auto" }}>
      <div data-pago-en-conjunto onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, padding: 16, width: "min(900px, 100%)", display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <strong style={{ fontSize: 16 }}>Pago en conjunto · {proveedor}</strong>
          <button type="button" style={{ ...btn, marginLeft: "auto" }} onClick={onCerrar}>Cerrar</button>
        </div>
        <div style={{ fontSize: 12.5, color: "#475569" }}>
          Elegí las facturas que se pagan juntas y cargá los pagos: cada pago descuenta del total. Las facturas se van cancelando de a una, de la más vieja a la más nueva.
          Con tarjeta de crédito, cargá la compra por su total y en cuántas cuotas: en el resumen se ve como una sola compra.
        </div>
        {aviso && (
          <div data-aviso style={{ fontSize: 12.5, background: "#eff6ff", color: "#1d4ed8", borderRadius: 8, padding: "6px 10px", fontWeight: 600 }}>
            {aviso}
          </div>
        )}
        {proveedores && onCambiarProveedor && (
          <label style={{ fontSize: 12.5, fontWeight: 700 }}>
            Proveedor:{" "}
            <select data-proveedor style={{ ...input, ...(proveedor ? {} : { borderColor: "#f87171", background: "#fef2f2" }) }} value={proveedor} onChange={(e) => onCambiarProveedor(e.target.value)}>
              <option value="">— Elegí el proveedor de las facturas —</option>
              {proveedores.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        {empresas.length > 1 && (
          <label style={{ fontSize: 12.5, fontWeight: 700 }}>
            Empresa:{" "}
            <select
              style={input}
              value={empresa}
              onChange={(e) => {
                setEmpresa(e.target.value);
                setElegidas(facturas.filter((f) => f.company === e.target.value).map((f) => f.id));
                setPagos((prev) => prev.map((p) => ({ ...p, cuentaId: undefined })));
              }}
            >
              {empresas.map((c) => (
                <option key={c} value={c}>{empresaCorta(c)}</option>
              ))}
            </select>
          </label>
        )}

        <div style={{ fontWeight: 800 }}>Facturas</div>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: "left", width: 28 }}></th>
              <th style={{ ...th, textAlign: "left" }}>Fecha</th>
              <th style={{ ...th, textAlign: "left" }}>Factura</th>
              <th style={th}>Total</th>
              <th style={th}>Falta pagar</th>
              <th style={th}>Se le aplica</th>
              <th style={th}>Queda</th>
            </tr>
          </thead>
          <tbody>
            {deLaEmpresa.map((f) => {
              const on = elegidas.includes(f.id);
              const r = reparto.facturas.find((x) => x.id === f.id);
              return (
                <tr key={f.id} data-factura={f.id}>
                  <td style={{ ...td, textAlign: "left" }}>
                    <input type="checkbox" checked={on} onChange={() => setElegidas((prev) => (on ? prev.filter((x) => x !== f.id) : [...prev, f.id]))} />
                  </td>
                  <td style={{ ...td, textAlign: "left" }}>{fechaLinda(f.fecha)}</td>
                  <td style={{ ...td, textAlign: "left" }}>{f.numero || "s/n"}</td>
                  <td style={td}>{money(f.total)}</td>
                  <td style={td}>{money(f.saldo)}</td>
                  <td style={{ ...td, color: "#166534", fontWeight: 700 }}>{on && r && r.aplicado > 0 ? money(r.aplicado) : "—"}</td>
                  <td style={{ ...td, fontWeight: 700, color: on && r ? (r.cancelada ? "#166534" : "#b45309") : "#94a3b8" }}>{on && r ? (r.cancelada ? "✓ cancelada" : money(r.saldoDespues)) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div style={{ fontWeight: 800 }}>Pagos</div>
        <div style={{ display: "grid", gap: 6 }}>
          {pagos.map((p) => (
            <div key={p.key} data-pago={p.key} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={p.fecha} onChange={(e) => setPago(p.key, { fecha: e.target.value })} />
              <input data-monto style={{ ...input, width: 140, textAlign: "right" }} type="number" min={0} placeholder="Importe" value={p.monto || ""} onChange={(e) => setPago(p.key, { monto: Math.max(0, Number(e.target.value) || 0) })} />
              <select style={input} value={p.metodo} onChange={(e) => {
                const metodo = e.target.value as PagoConjuntoForm["metodo"];
                // Al pasar de tarjeta a otro medio (o al reves) la cuenta y la tarjeta se vuelven a elegir.
                setPago(p.key, metodo === "tarjeta_credito" ? { metodo, cuentaId: undefined, cuotas: p.cuotas || 1 } : { metodo, tarjetaId: undefined, cuotas: undefined, ...(conTarjeta(p) ? { cuentaId: undefined } : {}) });
              }}>
                {METODOS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              {conTarjeta(p) ? (
                <SelectorTarjeta
                  tarjetas={tarjetas}
                  company={empresa}
                  metodo={p.metodo}
                  tarjetaId={p.tarjetaId}
                  cuotas={p.cuotas}
                  labelStyle={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700 }}
                  inputStyle={input}
                  onChange={(x) => setPago(p.key, { ...("tarjetaId" in x ? { tarjetaId: x.tarjetaId, cuentaId: x.cuentaId } : {}), ...(x.cuotas ? { cuotas: x.cuotas } : {}) })}
                />
              ) : (
                <select data-cuenta style={{ ...input, ...(p.cuentaId || !(Number(p.monto) > 0) ? {} : { borderColor: "#f87171", background: "#fef2f2" }) }} value={p.cuentaId || ""} onChange={(e) => setPago(p.key, { cuentaId: e.target.value || undefined })}>
                  <option value="">— De qué cuenta salió —</option>
                  {cuentasDeLaEmpresa.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              )}
              {pagos.length > 1 && (
                <button type="button" style={btn} onClick={() => setPagos((prev) => prev.filter((x) => x.key !== p.key))} title="Quitar este pago">✕</button>
              )}
            </div>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" data-agregar-pago style={btn} onClick={() => setPagos((prev) => [...prev, { key: `p${Date.now()}${prev.length}`, fecha: hoy, monto: 0, metodo: prev[prev.length - 1]?.metodo || "transferencia", cuentaId: prev[prev.length - 1]?.cuentaId }])}>
              + Otro pago
            </button>
            {reparto.falta > 0 && (
              <button type="button" data-completar style={btn} title="Pone en el último pago lo que falta para cancelar todo" onClick={() => setPagos((prev) => prev.map((x, i) => (i === prev.length - 1 ? { ...x, monto: Math.round((Number(x.monto || 0) + reparto.falta) * 100) / 100 } : x)))}>
                Completar con lo que falta ({money(reparto.falta)})
              </button>
            )}
          </div>
        </div>

        <label style={{ display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 }}>Notas
          <input data-notas value={notas} onChange={(e) => setNotas(e.target.value)} style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box" }} />
        </label>

        <div data-totales style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13, background: "#f8fafc", borderRadius: 10, padding: 10 }}>
          <span>Total de las facturas elegidas: <b>{money(reparto.totalFacturas)}</b></span>
          <span>Pagos de esta carga: <b>{money(reparto.totalPagos)}</b></span>
          {reparto.sobra > 0 ? (
            <b style={{ color: "#b91c1c" }}>sobran {money(reparto.sobra)}</b>
          ) : reparto.falta > 0 ? (
            <b style={{ color: "#b45309" }}>queda por pagar {money(reparto.falta)}</b>
          ) : reparto.totalPagos > 0 ? (
            <b style={{ color: "#166534" }}>✓ se cancela todo</b>
          ) : null}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, alignItems: "center" }}>
          {motivo && <span data-motivo style={{ fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>{motivo}</span>}
          <button type="button" style={btn} onClick={onCerrar}>Cancelar</button>
          <button type="button" data-guardar disabled={!puede} style={{ ...btn, border: "none", background: puede ? "#166534" : "#cbd5e1", color: "#fff", cursor: puede ? "pointer" : "default" }} onClick={() => onGuardar({ facturaIds: lasElegidas.map((f) => f.id), pagos: pagos.filter((p) => Number(p.monto) > 0), ...(notas.trim() ? { notas: notas.trim() } : {}) })}>
            Guardar los pagos
          </button>
        </div>
      </div>
    </div>
  );
}
