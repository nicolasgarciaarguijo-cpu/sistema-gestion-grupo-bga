// FICHA DE FINANCIACION DE SALDO (Nicolas, 29/12/2026). Se abre desde Cobranzas del trabajo: arriba el acuerdo (saldo,
// moneda, interes o saldo acordado, cuotas) con el beneficio calculado solo; abajo, la carga del pago de cada cuota. Cada
// pago es un cobro comun del trabajo. Ver domain/financiacion.ts.
import React, { useState } from "react";
import { FirmanteFijo } from "./FirmanteSelect";
import { AmountInput } from "./primitives";
import { Z_FICHA } from "./VinculoUi";
import { SelectorCuenta } from "../tabs/CuentasPanel";
import { formatDateDisplay } from "../lib/format";
import {
  acordadoConInteres, aplicaAlPlan, beneficioDelPlan, cambiaMonedaElPlan, cobrosDelPlan, estadoDeCuotas, faltantesDelPagoDeCuota, faltantesDelPlan,
  interesDelAcuerdo, repartirCuotas, resumenDelPlan, saldoEnMonedaDelPlan, type CobroDePlan, type CuotaPlan, type Financiacion, type MonedaPlan,
} from "../domain/financiacion";

export type PagoDeCuotaForm = {
  id?: number;
  cuota: number;
  fecha: string;
  monto: number;
  moneda: MonedaPlan;
  cotizacion?: number;
  cuentaId?: string;
  administration: "blanco" | "negro";
  transactionType: "efectivo" | "transferencia" | "cheque" | "otros";
  notas: string;
};
type Cobro = CobroDePlan & { cuentaId?: string; transactionType?: string; notes?: string; firmante?: string };

const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", fontWeight: 400, color: "#0f172a" };
const boton: React.CSSProperties = { ...input, width: "auto", cursor: "pointer", background: "#fff" };
const chico: React.CSSProperties = { border: "1px solid #7c3aed", background: "#fff", color: "#5b21b6", borderRadius: 6, padding: "2px 8px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" };
const grilla: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 };
const td: React.CSSProperties = { padding: "4px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "middle" };
const COLOR = { pagada: "#166534", parcial: "#b45309", vencida: "#b91c1c", pendiente: "#64748b" } as const;

export function FichaFinanciacion({
  titulo, company, plan, otras = [], puedeSumar, onVerOtra, cobros, saldos, cuentas, hoy, cotizacionReferencia, money, onGuardar, onQuitar, onGuardarPago, onBorrarPago, onCerrar,
}: {
  titulo: string;
  company: string;
  plan?: Financiacion;
  // Todas las financiaciones del trabajo (una parte en blanco, otra en negro...), para pasar de una a otra. null = una nueva.
  otras?: Array<{ id: number; nombre: string }>;
  puedeSumar?: boolean;
  onVerOtra?: (planId: number | null) => void;
  cobros: Cobro[]; // solo los de esta financiacion
  // Lo que se puede financiar aca: lo que debe el trabajo menos lo que toman las otras, en cada moneda y (en pesos) por circuito.
  saldos: { ars: number; usd: number; blanco: number; negro: number };
  cuentas: any[];
  hoy: string;
  cotizacionReferencia?: number;
  money: (n: number, moneda?: "ARS" | "USD") => string;
  onGuardar: (f: Financiacion) => boolean;
  onQuitar: () => boolean;
  onGuardarPago: (p: PagoDeCuotaForm) => boolean;
  onBorrarPago: (id: number) => void;
  onCerrar: () => void;
}) {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  // El saldo en pesos de un circuito; si no hay nada de ese lado, todo.
  const delCircuito = (adm: "blanco" | "negro") => r2(saldos[adm] > 1 ? Math.min(saldos[adm], saldos.ars) : saldos.ars);
  const nuevo = (): Financiacion => {
    const monedaSaldo: MonedaPlan = saldos.ars > 1 || saldos.usd <= 1 ? "ARS" : "USD";
    // En pesos arranca con el saldo del circuito mas grande: el otro se financia aparte.
    const administration = saldos.negro > saldos.blanco ? "negro" : "blanco";
    return {
      id: 0, fecha: hoy, moneda: "USD", monedaSaldo, saldoFinanciado: monedaSaldo === "USD" ? r2(saldos.usd) : delCircuito(administration),
      cotizacion: undefined, saldoAcordado: 0, administration,
      cuotas: repartirCuotas({ acordado: 0, cantidad: 3 }), notas: "",
    };
  };
  const [f, setF] = useState<Financiacion>(() => plan || nuevo());
  const [interes, setInteres] = useState<number>(() => (plan ? interesDelAcuerdo(saldoEnMonedaDelPlan(plan), plan.saldoAcordado) : 0));
  const [sinGuardar, setSinGuardar] = useState(!plan);
  const [pago, setPago] = useState<PagoDeCuotaForm | null>(null);
  // Texto en progreso de la cantidad: se puede vaciar y escribir de nuevo sin que se complete solo.
  const [cantidad, setCantidad] = useState<string | null>(null);
  const delPlan = cobrosDelPlan(cobros);
  const conCobros = new Set(delPlan.map((c) => c.cuotaFinanciacion!));
  const base = saldoEnMonedaDelPlan(f);
  const disponible = f.monedaSaldo === "USD" ? saldos.usd : saldos.ars;
  const cambia = cambiaMonedaElPlan(f);
  const faltan = faltantesDelPlan(f, disponible);
  const r = resumenDelPlan(f, cobros, hoy);
  const estados = estadoDeCuotas(f, cobros, hoy);
  // Con cobros cargados no se cambia de moneda: cada pago ya se tomó en la moneda del plan.
  const monedaFija = delPlan.length > 0;

  const cambiar = (patch: Partial<Financiacion>) => { setF((p) => ({ ...p, ...patch })); setSinGuardar(true); };
  const conCuotas = (p: Financiacion, extra: { cantidad?: number; primera?: string } = {}): Financiacion => ({
    ...p,
    cuotas: repartirCuotas({ acordado: p.saldoAcordado, cantidad: extra.cantidad ?? p.cuotas.length, primera: extra.primera, previas: p.cuotas, conCobros }),
  });
  // Cambia el saldo, la moneda o la cotización: se mantiene el interés y se recalcula lo acordado.
  const cambiarBase = (patch: Partial<Financiacion>) => {
    const p = { ...f, ...patch };
    if (!cambiaMonedaElPlan(p)) p.cotizacion = undefined;
    cambiar(conCuotas({ ...p, saldoAcordado: acordadoConInteres(saldoEnMonedaDelPlan(p), interes) }));
  };
  const cambiarInteres = (pct: number) => { setInteres(pct); cambiar(conCuotas({ ...f, saldoAcordado: acordadoConInteres(base, pct) })); };
  const cambiarAcordado = (n: number) => { setInteres(interesDelAcuerdo(base, n)); cambiar(conCuotas({ ...f, saldoAcordado: n })); };
  const cambiarCuota = (nro: number, patch: Partial<CuotaPlan>) => cambiar({ cuotas: f.cuotas.map((c) => (c.nro === nro ? { ...c, ...patch } : c)) });

  const abrirPago = (nro: number, falta: number) =>
    setPago({ cuota: nro, fecha: hoy, monto: falta, moneda: f.moneda, administration: f.administration, transactionType: f.administration === "negro" || f.moneda === "USD" ? "efectivo" : "transferencia", notas: "" });
  const editarPago = (c: Cobro) =>
    setPago({ id: c.id, cuota: c.cuotaFinanciacion!, fecha: c.paymentDate || "", monto: Number(c.amount || 0), moneda: c.currency === "USD" ? "USD" : "ARS", cotizacion: c.exchangeRate, cuentaId: c.cuentaId, administration: c.administration === "negro" ? "negro" : "blanco", transactionType: (c.transactionType as any) || "transferencia", notas: c.notes || "" });
  const faltaPago = pago ? faltantesDelPagoDeCuota(pago, f.moneda, hoy) : [];
  const selectMoneda = (valor: MonedaPlan, onChange: (m: MonedaPlan) => void, attr: Record<string, any> = {}) => (
    <select style={input} value={valor} onChange={(e) => onChange(e.target.value as MonedaPlan)} {...attr}>
      <option value="USD">U$S Dólares</option>
      <option value="ARS">$ Pesos</option>
    </select>
  );

  return (
    <div onClick={() => { if (!sinGuardar && !pago) onCerrar(); }} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: Z_FICHA + 20, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "30px 12px", overflowY: "auto" }}>
      <div data-ficha-financiacion onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(860px, 100%)", padding: 18, display: "grid", gap: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>Financiación de saldo</div>
          <div style={{ fontSize: 12.5, color: "#64748b" }}>
            {titulo} · {otras.some((o) => o.id !== plan?.id) ? "sin contar las otras financiaciones, debe" : "hoy debe"} {money(saldos.ars)}{saldos.usd > 1 ? ` + ${money(saldos.usd, "USD")}` : ""} sin interés.
          </div>
          {onVerOtra && otras.length > 0 && (
            <div data-financiaciones style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {[...otras, ...(puedeSumar || !plan ? [{ id: null, nombre: "+ Otra financiación" }] : [])].map((o) => {
                const esta = o.id === (plan?.id ?? null);
                const bloqueada = !esta && ((sinGuardar && !!plan) || !!pago);
                return (
                  <button key={String(o.id)} type="button" data-ver-financiacion={o.id ?? "nueva"} disabled={esta || bloqueada} title={bloqueada ? "Primero guardá o cancelá los cambios" : undefined} onClick={() => onVerOtra(o.id)}
                    style={{ ...chico, padding: "4px 12px", cursor: esta || bloqueada ? "default" : "pointer", opacity: bloqueada ? 0.45 : 1, ...(esta ? { background: "#6d28d9", color: "#fff" } : {}) }}>
                    {o.nombre}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {f.monedaSaldo === "ARS" && delPlan.length === 0 && saldos.blanco > 1 && saldos.negro > 1 && (
          <div data-que-financiar style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, fontSize: 12.5, color: "#475569", fontWeight: 600 }}>
            ¿Qué parte se financia?
            {([["blanco", "En blanco", saldos.blanco], ["negro", "En negro", saldos.negro], ["todo", "Todo junto", saldos.ars]] as const).map(([que, texto, monto]) => (
              <button key={que} type="button" data-financiar={que} style={chico}
                onClick={() => cambiarBase({ saldoFinanciado: r2(monto), ...(que === "todo" ? {} : { administration: que }) })}>
                {texto} {money(monto)}
              </button>
            ))}
          </div>
        )}

        <div style={grilla}>
          <label style={lbl}>Fecha del acuerdo
            <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={f.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
          </label>
          <label style={lbl}>Saldo que se financia, en
            {selectMoneda(f.monedaSaldo, (m) => cambiarBase({ monedaSaldo: m, saldoFinanciado: m === "USD" ? r2(saldos.usd) : delCircuito(f.administration) }), { "data-moneda-saldo": true, disabled: monedaFija })}
          </label>
          <label style={lbl}>Saldo a financiar ({f.monedaSaldo === "USD" ? "U$S" : "$"})
            <AmountInput style={input} value={f.saldoFinanciado} onChange={(n) => cambiarBase({ saldoFinanciado: n })} />
          </label>
          <label style={lbl}>Se acuerda en
            {selectMoneda(f.moneda, (m) => cambiarBase({ moneda: m }), { "data-moneda-plan": true, disabled: monedaFija })}
          </label>
          {cambia && (
            <label style={lbl}>Cotización (pesos por dólar)
              <AmountInput style={input} value={f.cotizacion || 0} onChange={(n) => cambiarBase({ cotizacion: n })} />
              {!!cotizacionReferencia && <span style={{ fontWeight: 400, fontSize: 11.5 }}>Oficial compra hoy: {money(cotizacionReferencia)}</span>}
            </label>
          )}
          <label style={lbl}>Interés (%)
            <AmountInput style={input} value={interes} onChange={cambiarInteres} />
          </label>
          <label style={lbl}>Saldo acordado ({f.moneda === "USD" ? "U$S" : "$"})
            <AmountInput style={input} value={f.saldoAcordado} onChange={cambiarAcordado} />
          </label>
          <label style={lbl}>Administración
            <select style={input} value={f.administration} data-administracion onChange={(e) => {
              const administration = e.target.value as "blanco" | "negro";
              // Si el monto era justo el del otro circuito, pasa al de este; si se escribió a mano, no se toca.
              if (f.monedaSaldo === "ARS" && !delPlan.length && Math.abs(f.saldoFinanciado - delCircuito(f.administration)) < 0.01) cambiarBase({ administration, saldoFinanciado: delCircuito(administration) });
              else cambiar({ administration });
            }}>
              <option value="blanco">Blanco</option>
              <option value="negro">Negro</option>
            </select>
          </label>
        </div>

        {f.monedaSaldo === "ARS" && f.saldoFinanciado > saldos[f.administration] + 1 && f.saldoFinanciado <= saldos.ars + 0.01 && (
          <div data-aviso-circuito style={{ fontSize: 12.5, color: "#b45309", fontWeight: 600 }}>
            En {f.administration} se deben {money(saldos[f.administration])}: los otros {money(f.saldoFinanciado - saldos[f.administration])} pasan a cobrarse en {f.administration}. Para separarlos, hacé una financiación por cada parte.
          </div>
        )}

        <div data-beneficio style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "10px 12px", fontSize: 13, color: "#14532d" }}>
          <span>Saldo sin interés <b>{money(base, f.moneda)}</b></span>
          <span>Saldo acordado <b>{money(f.saldoAcordado, f.moneda)}</b></span>
          <span style={{ color: beneficioDelPlan(f) < 0 ? "#b91c1c" : undefined }}>
            {beneficioDelPlan(f) < 0 ? "Pérdida por financiar" : "Beneficio por financiar"} <b style={{ fontSize: 15 }}>{money(beneficioDelPlan(f), f.moneda)}</b> ({interesDelAcuerdo(base, f.saldoAcordado)}%)
            {cambia && !!f.cotizacion && f.moneda === "USD" && <> · equivale a {money(beneficioDelPlan(f) * f.cotizacion)}</>}
          </span>
          {delPlan.length > 0 && <span>Beneficio ya cobrado <b>{money(r.beneficioCobrado, f.moneda)}</b></span>}
        </div>

        <div style={{ ...grilla, gridTemplateColumns: "repeat(auto-fit, minmax(170px, 220px))" }}>
          <label style={lbl}>Cantidad de cuotas
            <input data-cantidad-cuotas style={input} type="number" min={1} max={120} value={cantidad ?? f.cuotas.length} onBlur={() => setCantidad(null)}
              onChange={(e) => { setCantidad(e.target.value); if (Number(e.target.value) >= 1) cambiar(conCuotas(f, { cantidad: Number(e.target.value) })); }} />
          </label>
          <label style={lbl}>Primer vencimiento
            <input data-primer-vencimiento title="Las demás cuotas vencen mes a mes desde esta fecha" style={input} type="date" min="2015-01-01" max="2100-12-31" value={f.cuotas[0]?.vencimiento || ""} disabled={conCobros.has(1)}
              onChange={(e) => cambiar(e.target.value > "2015-01-01" ? conCuotas(f, { primera: e.target.value }) : { cuotas: f.cuotas.map((c) => (c.nro === 1 ? { ...c, vencimiento: e.target.value } : c)) })} />
          </label>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ textAlign: "left", fontSize: 12, color: "#64748b" }}>
                <th style={td}>Cuota</th><th style={td}>Vence</th><th style={td}>Monto ({f.moneda === "USD" ? "U$S" : "$"})</th>
                <th style={{ ...td, textAlign: "right" }}>Cobrado</th><th style={{ ...td, textAlign: "right" }}>Falta</th><th style={td}>Estado</th><th style={td} />
              </tr>
            </thead>
            <tbody>
              {estados.map((c) => (
                <React.Fragment key={c.nro}>
                  <tr data-cuota={c.nro}>
                    <td style={{ ...td, fontWeight: 700 }}>{c.nro} de {f.cuotas.length}</td>
                    <td style={td}><input aria-label={`Vencimiento cuota ${c.nro}`} style={{ ...input, width: 140 }} type="date" min="2015-01-01" max="2100-12-31" value={c.vencimiento} onChange={(e) => cambiarCuota(c.nro, { vencimiento: e.target.value })} /></td>
                    <td style={td}><AmountInput style={{ ...input, width: 130 }} value={c.monto} onChange={(n) => cambiarCuota(c.nro, { monto: n })} /></td>
                    <td style={{ ...td, textAlign: "right" }}>{c.cobrado > 0 ? money(c.cobrado, f.moneda) : "—"}</td>
                    <td style={{ ...td, textAlign: "right" }}>{c.falta > 0 ? money(c.falta, f.moneda) : "—"}</td>
                    <td style={{ ...td, color: COLOR[c.estado], fontWeight: 700 }}>{c.estado}</td>
                    <td style={{ ...td, textAlign: "right" }}>
                      {c.falta > 0 && (
                        <button type="button" data-cargar-pago={c.nro} disabled={sinGuardar} title={sinGuardar ? "Primero guardá el acuerdo" : "Cargar lo que pagó de esta cuota"} onClick={() => abrirPago(c.nro, c.falta)} style={{ ...chico, opacity: sinGuardar ? 0.45 : 1 }}>
                          Cargar pago
                        </button>
                      )}
                    </td>
                  </tr>
                  {delPlan.filter((p) => p.cuotaFinanciacion === c.nro).map((p) => (
                    <tr key={p.id} data-pago={p.id} style={{ background: "#f8fafc" }}>
                      <td style={td} />
                      <td colSpan={5} style={{ ...td, fontSize: 12.5 }}>
                        ↳ {formatDateDisplay(p.paymentDate || "")} · <b>{money(Number(p.amount || 0), p.currency === "USD" ? "USD" : "ARS")}</b>
                        {(p.currency === "USD" ? "USD" : "ARS") !== f.moneda && <> a {money(Number(p.exchangeRate || 0))} = {money(aplicaAlPlan(p, f.moneda), f.moneda)}</>}
                        {" · "}{cuentas.find((x) => x.id === p.cuentaId)?.nombre || <span style={{ color: "#b91c1c" }}>sin cuenta</span>}
                        {p.firmante ? ` · ✍ ${p.firmante}` : ""}{p.notes ? ` · ${p.notes}` : ""}
                      </td>
                      <td style={{ ...td, textAlign: "right" }}><button type="button" disabled={sinGuardar} onClick={() => editarPago(p)} style={{ ...chico, borderColor: "#cbd5e1", color: "#334155" }}>Editar</button></td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <div data-saldo-plan style={{ fontSize: 13.5 }}>
          Cobrado de la financiación <b>{money(r.cobrado, f.moneda)}</b> · falta <b>{money(r.resta, f.moneda)}</b>
        </div>

        {pago && !sinGuardar && (
          <div data-pago-cuota style={{ border: "1px solid #c4b5fd", background: "#faf5ff", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
            <strong style={{ fontSize: 14 }}>{pago.id ? "Editar el pago" : "Pago"} de la cuota {pago.cuota}</strong>
            <div style={grilla}>
              <label style={lbl}>Fecha en que entró
                <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={pago.fecha} onChange={(e) => setPago({ ...pago, fecha: e.target.value })} />
              </label>
              <label style={lbl}>Pagó en
                {selectMoneda(pago.moneda, (m) => setPago({ ...pago, moneda: m, cuentaId: undefined, cotizacion: undefined, monto: m === pago.moneda ? pago.monto : 0 }), { "data-moneda-pago": true })}
              </label>
              <label style={lbl}>Monto ({pago.moneda === "USD" ? "U$S" : "$"})
                <AmountInput style={input} value={pago.monto} onChange={(n) => setPago({ ...pago, monto: n })} />
              </label>
              {pago.moneda !== f.moneda && (
                <label style={lbl}>Cotización de ese día
                  <AmountInput style={input} value={pago.cotizacion || 0} onChange={(n) => setPago({ ...pago, cotizacion: n })} />
                  <span style={{ fontWeight: 400, fontSize: 11.5 }}>
                    Cancela {money(aplicaAlPlan({ id: 0, amount: pago.monto, currency: pago.moneda, exchangeRate: pago.cotizacion }, f.moneda), f.moneda)}
                  </span>
                </label>
              )}
              <SelectorCuenta cuentas={cuentas} company={company} moneda={pago.moneda} label="A qué cuenta entró" value={pago.cuentaId} onChange={(id) => setPago({ ...pago, cuentaId: id || undefined })} />
              <label style={lbl}>Tipo
                <select style={input} value={pago.transactionType} onChange={(e) => setPago({ ...pago, transactionType: e.target.value as any })}>
                  <option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="cheque">Cheque</option><option value="otros">Otros</option>
                </select>
              </label>
              <label style={lbl}>Administración
                <select style={input} value={pago.administration} onChange={(e) => setPago({ ...pago, administration: e.target.value as any })}>
                  <option value="blanco">Blanco</option><option value="negro">Negro</option>
                </select>
              </label>
              <label style={lbl}>Notas
                <input style={input} value={pago.notas} onChange={(e) => setPago({ ...pago, notas: e.target.value })} />
              </label>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>{faltaPago.length ? `Falta: ${faltaPago.join(", ")}.` : ""}</span>
              <span style={{ display: "inline-flex", gap: 8 }}>
                {pago.id != null && (
                  <button type="button" onClick={() => { if (window.confirm("¿Borrar este pago? Sale de Cobranzas, de su cuenta y del cash flow.")) { onBorrarPago(pago.id!); setPago(null); } }} style={{ ...boton, color: "#b91c1c", borderColor: "#fecaca" }}>🗑 Borrar</button>
                )}
                <button type="button" onClick={() => setPago(null)} style={boton}>Cancelar</button>
                <button type="button" data-guardar-pago disabled={faltaPago.length > 0} onClick={() => { if (onGuardarPago(pago)) setPago(null); }} style={{ border: "none", background: faltaPago.length ? "#c4b5fd" : "#6d28d9", color: "#fff", borderRadius: 8, padding: "7px 16px", fontWeight: 800, cursor: faltaPago.length ? "not-allowed" : "pointer" }}>
                  Guardar pago
                </button>
              </span>
            </div>
          </div>
        )}

        <label style={lbl}>Notas (qué se habló con el cliente)
          <textarea style={{ ...input, minHeight: 50, fontFamily: "inherit" }} value={f.notas || ""} onChange={(e) => cambiar({ notas: e.target.value })} />
        </label>
        <FirmanteFijo previo={plan?.firmante} />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span data-falta-plan style={{ fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>{sinGuardar && faltan.length ? `Falta: ${faltan.join(", ")}.` : sinGuardar && plan ? "Hay cambios sin guardar." : ""}</span>
          <span style={{ display: "inline-flex", gap: 8 }}>
            {plan && (
              <button type="button" data-quitar-plan disabled={delPlan.length > 0} title={delPlan.length ? "Tiene pagos de cuotas cargados: primero hay que borrarlos o corregirlos" : "Vuelve al saldo original"} onClick={() => { if (window.confirm("¿Quitar esta financiación? El trabajo vuelve a deber ese saldo original, sin interés.") && onQuitar()) onCerrar(); }} style={{ ...boton, color: "#b91c1c", borderColor: "#fecaca", opacity: delPlan.length ? 0.45 : 1 }}>
                Quitar financiación
              </button>
            )}
            <button type="button" onClick={onCerrar} style={boton}>{sinGuardar ? "Cancelar" : "Cerrar"}</button>
            {sinGuardar && (
              <button type="button" data-guardar-plan disabled={faltan.length > 0} onClick={() => { if (onGuardar(f)) setSinGuardar(false); }} style={{ border: "1px solid #15803d", background: faltan.length ? "#bbf7d0" : "#16a34a", color: "#fff", borderRadius: 8, padding: "8px 18px", fontWeight: 800, cursor: faltan.length ? "not-allowed" : "pointer" }}>
                {plan ? "Guardar cambios" : "Guardar financiación"}
              </button>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
