// FICHA DE LA DEVOLUCION AL CLIENTE (Nicolas, 30/12/2026). Se abre desde Cobranzas del trabajo: cuanto menos compra (baja el
// valor) y cuanto se le devuelve (sale de una cuenta y va al cash flow). Muestra como queda el trabajo antes de guardar.
// Ver domain/devoluciones.ts.
import React, { useState } from "react";
import { FirmanteFijo } from "./FirmanteSelect";
import { AmountInput } from "./primitives";
import { Z_FICHA } from "./VinculoUi";
import { SelectorCuenta } from "../tabs/CuentasPanel";
import { MOTIVOS_DEVOLUCION, efectoDeDevolucion, faltantesDeDevolucion, type Devolucion, type MonedaDevolucion, type SituacionDelTrabajo } from "../domain/devoluciones";

export type SituacionPorMoneda = Record<MonedaDevolucion, SituacionDelTrabajo & { plataCobrada: number }>;

const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", fontWeight: 400, color: "#0f172a" };
const boton: React.CSSProperties = { ...input, width: "auto", cursor: "pointer", background: "#fff" };
const grilla: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, alignItems: "start" };

export function FichaDevolucion({
  titulo, company, previa, situacion, inicial, cuentas, hoy, money, onGuardar, onBorrar, onCerrar,
}: {
  titulo: string;
  company: string;
  previa?: Devolucion;
  // Como esta el trabajo en cada moneda SIN esta devolucion.
  situacion: SituacionPorMoneda;
  inicial?: Partial<Devolucion>;
  cuentas: any[];
  hoy: string;
  money: (n: number, moneda?: MonedaDevolucion) => string;
  onGuardar: (d: Devolucion) => boolean;
  onBorrar?: () => void;
  onCerrar: () => void;
}) {
  const [d, setD] = useState<Devolucion>(
    () => previa || { id: 0, fecha: hoy, motivo: MOTIVOS_DEVOLUCION[0], notas: "", currency: "ARS", administration: "blanco", valorMenos: 0, monto: 0, transactionType: "transferencia", ...inicial }
  );
  const [tocada, setTocada] = useState(false);
  const cambiar = (x: Partial<Devolucion>) => { setTocada(true); setD((p) => ({ ...p, ...x })); };
  const s = situacion[d.currency];
  const queda = efectoDeDevolucion(s, d);
  // Lo que el cliente habria pagado de mas si solo baja el valor: es lo que corresponde devolver.
  const corresponde = Math.min(Math.max(0, s.plataCobrada), efectoDeDevolucion(s, { valorMenos: d.valorMenos, monto: 0 }).aFavor);
  const faltan = faltantesDeDevolucion(d, s, hoy);
  const m = (n: number) => money(n, d.currency);
  const signo = d.currency === "USD" ? "U$S" : "$";
  return (
    <div onClick={() => { if (!tocada) onCerrar(); }} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: Z_FICHA, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "30px 12px", overflowY: "auto" }}>
      <div data-ficha-devolucion onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(760px, 100%)", padding: 18, display: "grid", gap: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>↩ {previa ? "Devolución al cliente" : "Nueva devolución al cliente"}</div>
          <div style={{ fontSize: 13, color: "#475569" }}>{titulo}</div>
          <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4 }}>
            Para cuando el cliente compra menos de lo presupuestado y se le devuelve plata. Baja el valor del trabajo, y lo devuelto sale de la cuenta y queda en el cash flow.
          </div>
        </div>

        <div style={grilla}>
          <label style={lbl}>Fecha en que salió la plata
            <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={d.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
          </label>
          <label style={lbl}>Moneda
            <select data-moneda style={input} value={d.currency} onChange={(e) => cambiar({ currency: e.target.value as MonedaDevolucion, cuentaId: undefined, valorMenos: 0, monto: 0 })}>
              <option value="ARS">Pesos</option>
              <option value="USD">Dólares</option>
            </select>
          </label>
          <label style={lbl}>Administración
            <select data-administracion style={input} value={d.administration} onChange={(e) => cambiar({ administration: e.target.value as "blanco" | "negro" })}>
              <option value="blanco">Blanco</option>
              <option value="negro">Negro</option>
            </select>
          </label>
          <label style={lbl}>Cuánto menos compra ({signo}{d.administration === "blanco" ? ", con IVA" : ""})
            <AmountInput style={input} value={d.valorMenos} onChange={(n) => cambiar({ valorMenos: Math.abs(n) })} />
            <span style={{ fontWeight: 400, fontSize: 11.5 }}>Si ya lo cargaste en Descuentos, dejalo en 0.</span>
          </label>
          <label style={lbl}>Cuánto se le devuelve ({signo})
            <AmountInput style={input} value={d.monto} onChange={(n) => cambiar({ monto: Math.abs(n) })} />
            {corresponde > 0.5 && Math.abs(corresponde - d.monto) > 0.01 && (
              <button type="button" data-lo-que-corresponde onClick={() => cambiar({ monto: corresponde })} style={{ ...boton, padding: "2px 8px", fontSize: 11.5, color: "#1d4ed8", borderColor: "#bfdbfe", textAlign: "left" }}>
                Pagó de más {m(corresponde)}: usar ese monto
              </button>
            )}
          </label>
          <label style={lbl}>Cómo se le devuelve
            <select data-medio style={input} value={d.transactionType} onChange={(e) => cambiar({ transactionType: e.target.value as Devolucion["transactionType"] })}>
              <option value="transferencia">Transferencia</option>
              <option value="efectivo">Efectivo</option>
              <option value="cheque">Cheque</option>
              <option value="otros">Otros</option>
            </select>
          </label>
          <SelectorCuenta cuentas={cuentas} company={company} moneda={d.currency} value={d.cuentaId} onChange={(id) => cambiar({ cuentaId: id || undefined })} label="Cuenta de la que sale" />
        </div>

        <div data-como-queda style={{ display: "grid", gap: 4, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 12px", fontSize: 13 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 22px" }}>
            <span>Valor del trabajo: {m(s.valor)} → <b>{m(queda.valor)}</b></span>
            <span>Cobrado: {m(s.cobrado)} → <b>{m(queda.cobrado)}</b></span>
          </div>
          <strong style={{ color: queda.falta > 0.5 || queda.aFavor > 0.5 ? "#b45309" : "#166534" }}>
            {queda.falta > 0.5 ? `Queda por cobrar ${m(queda.falta)}` : queda.aFavor > 0.5 ? `Queda a favor del cliente ${m(queda.aFavor)}` : "El trabajo queda saldado"}
          </strong>
        </div>

        {d.administration === "blanco" && (
          <div data-aviso-nota-credito style={{ fontSize: 12.5, color: "#b45309", fontWeight: 600 }}>
            Si lo que no compra ya se le facturó, hace falta una nota de crédito: consultalo con el contador. El sistema no la emite ni cambia el IVA.
          </div>
        )}

        <label style={lbl}>Motivo
          <input data-motivo list="motivos-devolucion" style={input} value={d.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} />
          <datalist id="motivos-devolucion">{MOTIVOS_DEVOLUCION.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <label style={lbl}>Notas (qué se acordó con el cliente)
          <textarea style={{ ...input, minHeight: 50, fontFamily: "inherit" }} value={d.notas || ""} onChange={(e) => cambiar({ notas: e.target.value })} />
        </label>
        <FirmanteFijo previo={previa?.firmante} />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span data-falta style={{ fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>{faltan.length ? `Falta: ${faltan.join(", ")}.` : ""}</span>
          <span style={{ display: "inline-flex", gap: 8 }}>
            {previa && onBorrar && (
              <button type="button" data-borrar onClick={() => window.confirm("¿Borrar esta devolución? El trabajo vuelve a su valor anterior y la plata vuelve a la cuenta y sale del cash flow.") && onBorrar()} style={{ ...boton, color: "#b91c1c", borderColor: "#fecaca" }}>
                🗑 Borrar
              </button>
            )}
            <button type="button" onClick={onCerrar} style={boton}>{tocada ? "Cancelar" : "Cerrar"}</button>
            <button type="button" data-guardar disabled={faltan.length > 0} onClick={() => { if (onGuardar(d)) onCerrar(); }} style={{ ...boton, border: "1px solid #15803d", background: faltan.length ? "#bbf7d0" : "#16a34a", color: "#fff", fontWeight: 700 }}>
              {previa ? "Guardar cambios" : "Guardar devolución"}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
