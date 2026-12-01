// FICHA DE PAGO DE HABERES de una persona (en SU empresa). Hermana de la ficha del proveedor: por periodo,
// lo que corresponde (recibo oficial / liquidacion, acordado en negro, viatico fijo), los pagos que fueron
// al cash flow con su comprobante y firmante, y el saldo de la cuenta corriente (le debemos / a favor). Lo
// que falta pagar baja a Pagos programados. La ficha de Personal (datos, horas, liquidacion) es otra.
import React, { useRef, useState } from "react";
import { etiquetaTipoPagoHaber, type ExtraHaber, type PeriodoFicha } from "../domain/fichaHaberes";

type PagoFila = {
  id: number;
  date: string;
  amount: number;
  administration: "blanco" | "negro";
  metodo?: string;
  cuenta?: string;
  comprobante?: string;
  firmante?: string;
  notas?: string;
  tipo?: string; // sueldo, anticipo, horas extra...
  linkeado?: boolean; // ya esta unido con su movimiento del extracto del banco
};

const fecha = (iso?: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");
const mesTxt = (p: string) => `${p.slice(5, 7)}/${p.slice(0, 4)}`;
const ESTADO: Record<PeriodoFicha["estado"], { txt: string; fg: string; bg: string }> = {
  pagado: { txt: "Pagado", fg: "#166534", bg: "#dcfce7" },
  parcial: { txt: "Pago parcial", fg: "#b45309", bg: "#fef3c7" },
  pendiente: { txt: "Sin pagar", fg: "#b91c1c", bg: "#fee2e2" },
  a_favor: { txt: "Pagado de más (a favor)", fg: "#1e40af", bg: "#dbeafe" },
  sin_cargo: { txt: "Sin cargo", fg: "#64748b", bg: "#f1f5f9" },
};

export function FichaPagoHaberes({
  persona,
  empresaCorta,
  legajo,
  tipo,
  periodos,
  saldo,
  pagosDe,
  recibos,
  money,
  onNuevoPago,
  onAbrirPago,
  onCargarRecibo,
  onQuitarRecibo,
  onVerArchivo,
  onAbrirFichaPersonal,
  onCerrar,
  cuentas = [],
  origenBlanco,
  origenNegro,
  onOrigen,
  onNuevoAnticipo,
  extras = [],
  onAgregarExtra,
  onQuitarExtra,
}: {
  // 01/12/2026: anticipos y premios o acuerdos, cargados desde esta ficha.
  onNuevoAnticipo?: () => void;
  extras?: ExtraHaber[];
  onAgregarExtra?: (x: Omit<ExtraHaber, "id">) => void;
  onQuitarExtra?: (id: number) => void;
  // ORIGEN del pago (03/11/2026): de que cuenta sale lo blanco y lo negro. Lo usan la prevision del Calendario y el pago.
  cuentas?: Array<{ id: string; nombre: string }>;
  origenBlanco?: string;
  origenNegro?: string;
  onOrigen?: (circuito: "blanco" | "negro", cuentaId: string) => void;
  persona: string;
  empresaCorta: string;
  legajo: string;
  tipo: string;
  periodos: PeriodoFicha[];
  saldo: number;
  pagosDe: (periodo: string) => PagoFila[];
  // Recibo oficial cargado por periodo (nombre del archivo, neto y si se puede abrir).
  recibos: Record<string, { fileName: string; neto?: number | null; storagePath?: string } | undefined>;
  money: (n: number) => string;
  onNuevoPago: (periodo?: string) => void;
  onAbrirPago: (id: number) => void;
  onCargarRecibo: (periodo: string, file: File) => void;
  onQuitarRecibo: (periodo: string) => void;
  onVerArchivo?: (storagePath: string) => void;
  onAbrirFichaPersonal: () => void;
  onCerrar: () => void;
}) {
  const archivo = useRef<HTMLInputElement>(null);
  const [reciboPara, setReciboPara] = useState<string | null>(null);
  const [menu, setMenu] = useState<null | { x: number; y: number; periodo: string }>(null);
  const [extraForm, setExtraForm] = useState<null | Omit<ExtraHaber, "id">>(null);
  const mesActual = new Date().toISOString().slice(0, 7);
  const caja: React.CSSProperties = { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "10px 12px" };
  const titulo: React.CSSProperties = { fontSize: 11.5, fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 };
  const boton: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 10px", fontSize: 13, cursor: "pointer", fontWeight: 700, background: "#fff" };
  const sinRecibo = periodos.filter((p) => p.pagoBlancoSinRecibo);
  const debemos = periodos.filter((p) => p.saldo > 1);

  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 4000, display: "flex", alignItems: "flex-start", justifyContent: "center", overflowY: "auto", padding: "40px 12px" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(900px, 100%)", padding: 18, boxShadow: "0 20px 50px rgba(0,0,0,0.25)", display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>Ficha de pago de haberes</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>👤 {persona}</div>
            <div style={{ fontSize: 12.5, color: "#64748b" }}>
              {empresaCorta} · legajo {legajo || "—"} · {tipo}
            </div>
          </div>
          <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
            <button type="button" style={{ ...boton, background: "#16a34a", color: "#fff", borderColor: "#15803d" }} onClick={() => onNuevoPago()}>
              + Cargar pago
            </button>
            {onNuevoAnticipo && (
              <button type="button" data-anticipo style={{ ...boton, background: "#fff7ed", color: "#b45309", borderColor: "#fdba74" }} onClick={onNuevoAnticipo} title="Plata que se le adelanta del mes en curso: descuenta de lo que se le debe">
                + Anticipo
              </button>
            )}
            {onAgregarExtra && (
              <button type="button" data-extra style={{ ...boton, background: "#eff6ff", color: "#1d4ed8", borderColor: "#93c5fd" }} onClick={() => setExtraForm({ periodo: mesActual, concepto: "premio", detalle: "", monto: 0, administration: "negro" })} title="Suma a lo que le corresponde cobrar en ese período">
                + Premio o acuerdo
              </button>
            )}
            <button type="button" style={boton} onClick={onAbrirFichaPersonal}>Ficha de personal</button>
            <button type="button" style={boton} onClick={onCerrar}>Cerrar</button>
          </span>
        </div>
        {onOrigen && (
          <div style={{ ...caja, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ ...titulo, marginBottom: 0 }}>De dónde sale la plata</span>
            {(["blanco", "negro"] as const).map((circ) => {
              const v = circ === "blanco" ? origenBlanco : origenNegro;
              return (
                <label key={circ} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13, fontWeight: 600 }}>
                  {circ === "blanco" ? "Blanco" : "Negro"}
                  <select
                    value={v || ""}
                    onChange={(e) => onOrigen(circ, e.target.value)}
                    style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 6px", fontSize: 13, background: circ === "negro" ? "#1f2937" : "#fff", color: circ === "negro" ? "#fff" : "#0f172a" }}
                  >
                    <option value="">{circ === "blanco" ? "— El banco principal —" : "— El efectivo negro —"}</option>
                    {cuentas.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                  </select>
                </label>
              );
            })}
            <span style={{ fontSize: 12, color: "#64748b" }}>Es lo que usa la proyección del Calendario y lo que se propone al cargar el pago.</span>
          </div>
        )}
        <input
          ref={archivo}
          type="file"
          accept="application/pdf"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file && reciboPara) onCargarRecibo(reciboPara, file);
            setReciboPara(null);
            e.target.value = "";
          }}
        />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8 }}>
          <div style={caja}>
            Cuenta corriente
            <br />
            <b style={{ fontSize: 17, color: saldo > 1 ? "#b45309" : saldo < -1 ? "#1e40af" : "#16a34a" }}>
              {saldo > 1 ? `Le debemos ${money(saldo)}` : saldo < -1 ? `A favor ${money(-saldo)}` : "Al día"}
            </b>
          </div>
          <div style={caja}>
            Períodos con saldo
            <br />
            <b style={{ fontSize: 17 }}>{debemos.length}</b>
          </div>
          {sinRecibo.length > 0 && (
            <div style={{ ...caja, background: "#fff7ed", borderColor: "#fdba74" }}>
              ⚠ Pagado en blanco sin recibo oficial
              <br />
              <b style={{ fontSize: 15, color: "#b45309" }}>{sinRecibo.map((p) => mesTxt(p.periodo)).join(", ")}</b>
            </div>
          )}
        </div>

        <div style={caja}>
          <div style={titulo}>Por período · click derecho: recibo oficial o cargar pago</div>
          {periodos.length === 0 ? (
            <div style={{ fontSize: 13, color: "#64748b" }}>Todavía no hay liquidaciones ni pagos.</div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ color: "#64748b", textAlign: "left" }}>
                  <th style={{ padding: "4px 6px" }}>Período</th>
                  <th style={{ padding: "4px 6px" }}>Recibo oficial</th>
                  <th style={{ padding: "4px 6px", textAlign: "right" }}>Corresponde B</th>
                  <th style={{ padding: "4px 6px", textAlign: "right" }}>Corresponde N</th>
                  <th style={{ padding: "4px 6px", textAlign: "right" }}>Pagado</th>
                  <th style={{ padding: "4px 6px", textAlign: "right" }}>Saldo</th>
                  <th style={{ padding: "4px 6px" }}>Estado</th>
                </tr>
              </thead>
              <tbody>
                {periodos.map((p) => {
                  const rec = recibos[p.periodo];
                  const est = ESTADO[p.estado];
                  const pagos = pagosDe(p.periodo);
                  return (
                    <React.Fragment key={p.periodo}>
                      <tr
                        style={{ borderTop: "1px solid #e2e8f0", background: p.pagoBlancoSinRecibo ? "#fff7ed" : undefined, cursor: "context-menu" }}
                        onContextMenu={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setMenu({ x: ev.clientX, y: ev.clientY, periodo: p.periodo });
                        }}
                      >
                        <td style={{ padding: "4px 6px", fontWeight: 800 }}>{mesTxt(p.periodo)}</td>
                        <td style={{ padding: "4px 6px" }}>
                          {rec ? (
                            <span
                              style={{ color: "#166534", cursor: rec.storagePath && onVerArchivo ? "pointer" : undefined, textDecoration: rec.storagePath && onVerArchivo ? "underline" : undefined }}
                              onClick={() => rec.storagePath && onVerArchivo?.(rec.storagePath)}
                              title={rec.fileName}
                            >
                              ✓ {rec.neto ? `neto ${money(Number(rec.neto))}` : rec.fileName}
                            </span>
                          ) : (
                            <span style={{ color: p.pagoBlancoSinRecibo ? "#b45309" : "#94a3b8", fontWeight: p.pagoBlancoSinRecibo ? 700 : 400 }}>
                              {p.pagoBlancoSinRecibo ? "⚠ falta" : "—"}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "4px 6px", textAlign: "right" }}>{p.correspondeBlanco ? money(p.correspondeBlanco) : "—"}</td>
                        <td style={{ padding: "4px 6px", textAlign: "right" }}>{p.correspondeNegro ? money(p.correspondeNegro) : "—"}</td>
                        <td style={{ padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{p.pagado ? money(p.pagado) : "—"}</td>
                        <td style={{ padding: "4px 6px", textAlign: "right", fontWeight: 800, color: p.saldo > 1 ? "#b45309" : p.saldo < -1 ? "#1e40af" : "#16a34a" }}>
                          {Math.abs(p.saldo) <= 1 ? "—" : money(p.saldo)}
                        </td>
                        <td style={{ padding: "4px 6px" }}>
                          <span style={{ fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "1px 7px", color: est.fg, background: est.bg }}>{est.txt}</span>
                          {p.saldo > 1 && p.fechaPrevista && <span style={{ fontSize: 11, color: "#64748b" }}> · vence {fecha(p.fechaPrevista)}</span>}
                        </td>
                      </tr>
                      {extras.filter((x) => x.periodo === p.periodo).map((x) => (
                        <tr key={`x${x.id}`} data-extra-fila={x.id} style={{ color: "#1d4ed8" }}>
                          <td style={{ padding: "2px 6px 2px 22px" }} colSpan={2}>
                            ＋ {x.concepto === "premio" ? "premio" : x.concepto === "acuerdo" ? "acuerdo" : "extra"}{x.detalle ? ` · ${x.detalle}` : ""} <span style={{ color: "#64748b" }}>(suma a lo que corresponde)</span>
                          </td>
                          <td style={{ padding: "2px 6px", textAlign: "right" }}>{x.administration !== "negro" ? money(x.monto) : ""}</td>
                          <td style={{ padding: "2px 6px", textAlign: "right" }}>{x.administration === "negro" ? money(x.monto) : ""}</td>
                          <td colSpan={2}></td>
                          <td style={{ padding: "2px 6px" }}>
                            {onQuitarExtra && (
                              <button type="button" style={{ ...boton, padding: "0 6px", fontSize: 11 }} onClick={() => window.confirm("¿Quitar este premio o acuerdo?") && onQuitarExtra(x.id)}>quitar</button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {pagos.map((g) => (
                        <tr key={g.id} onClick={() => onAbrirPago(g.id)} style={{ cursor: "pointer", color: "#334155" }} title="Click: ver o editar el pago">
                          <td style={{ padding: "2px 6px 2px 22px" }} colSpan={2}>
                            ↳ <b>{etiquetaTipoPagoHaber(g.tipo).toLowerCase()}</b> {fecha(g.date)} · {g.metodo || "—"}{g.cuenta ? ` · sale de ${g.cuenta}` : ""}
                            {g.linkeado ? <span style={{ color: "#166534" }}> · ✓ linkeado con el banco</span> : null}
                            {g.notas ? <span style={{ color: "#64748b" }}> · {g.notas}</span> : null}
                          </td>
                          <td style={{ padding: "2px 6px", textAlign: "center" }} colSpan={2}>
                            <span style={{ fontSize: 11, fontWeight: 800, padding: "0 6px", borderRadius: 999, background: g.administration === "negro" ? "#1f2937" : "#f1f5f9", color: g.administration === "negro" ? "#fde68a" : "#0f172a" }}>
                              {g.administration === "negro" ? "N" : "B"}
                            </span>
                          </td>
                          <td style={{ padding: "2px 6px", textAlign: "right" }}>{money(g.amount)}</td>
                          <td style={{ padding: "2px 6px", fontSize: 11.5, color: g.comprobante ? "#166534" : "#b45309" }} colSpan={2}>
                            {g.comprobante ? `📎 ${g.comprobante}` : "sin comprobante"}
                            {g.firmante ? <span style={{ color: "#64748b" }}> · ✍ {g.firmante}</span> : null}
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div style={{ fontSize: 12, color: "#64748b" }}>
          Corresponde = recibo oficial (si está cargado) o la liquidación en blanco, el acordado en negro y el viático fijo. Solo los
          pagos van al cash flow. Lo que falta pagar aparece en Pagos programados el 4.º día hábil del mes siguiente.
        </div>
      </div>
      {extraForm && onAgregarExtra && (
        <div onClick={(e) => { e.stopPropagation(); setExtraForm(null); }} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 4150, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "70px 12px" }}>
          <div data-extra-form onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(520px, 100%)", padding: 16, display: "grid", gap: 8, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>Premio o acuerdo · {persona}</div>
            <div style={{ fontSize: 12.5, color: "#64748b" }}>Suma a lo que le corresponde cobrar en ese período. No mueve plata: se paga después, como cualquier pago de haberes.</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Período
                <input type="month" value={extraForm.periodo} onChange={(e) => setExtraForm({ ...extraForm, periodo: e.target.value })} style={{ ...boton, width: "100%", fontWeight: 400, boxSizing: "border-box" }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Qué es
                <select value={extraForm.concepto} onChange={(e) => setExtraForm({ ...extraForm, concepto: e.target.value as ExtraHaber["concepto"] })} style={{ ...boton, width: "100%", fontWeight: 400, boxSizing: "border-box" }}>
                  <option value="premio">Premio</option>
                  <option value="acuerdo">Acuerdo</option>
                  <option value="otro">Otro</option>
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Monto
                <input data-extra-monto type="number" min={0} value={extraForm.monto || ""} onChange={(e) => setExtraForm({ ...extraForm, monto: Math.max(0, Number(e.target.value) || 0) })} style={{ ...boton, width: "100%", fontWeight: 400, boxSizing: "border-box" }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 600 }}>Circuito
                <select value={extraForm.administration} onChange={(e) => setExtraForm({ ...extraForm, administration: e.target.value === "negro" ? "negro" : "blanco" })} style={{ ...boton, width: "100%", fontWeight: 400, boxSizing: "border-box" }}>
                  <option value="negro">Negro</option>
                  <option value="blanco">Blanco</option>
                </select>
              </label>
            </div>
            <label style={{ fontSize: 12, fontWeight: 600 }}>Detalle
              <input value={extraForm.detalle || ""} onChange={(e) => setExtraForm({ ...extraForm, detalle: e.target.value })} placeholder="Ej. premio por entrega, acuerdo de diciembre" style={{ ...boton, width: "100%", fontWeight: 400, boxSizing: "border-box" }} />
            </label>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" style={boton} onClick={() => setExtraForm(null)}>Cancelar</button>
              <button type="button" data-extra-guardar disabled={!(extraForm.monto > 0) || !extraForm.periodo} style={{ ...boton, background: extraForm.monto > 0 && extraForm.periodo ? "#16a34a" : "#bbf7d0", color: "#fff", borderColor: "#15803d" }} onClick={() => { onAgregarExtra(extraForm); setExtraForm(null); }}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
      {menu && (
        <div style={{ position: "fixed", inset: 0, zIndex: 4100 }} onClick={(e) => { e.stopPropagation(); setMenu(null); }} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: "fixed", left: menu.x, top: menu.y, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, boxShadow: "0 10px 30px rgba(0,0,0,0.18)", padding: 4, minWidth: 240 }}>
            <div style={{ fontSize: 11, color: "#64748b", padding: "4px 8px", fontWeight: 700 }}>{mesTxt(menu.periodo)}</div>
            {[
              { label: "💵 Cargar pago de este período", run: () => onNuevoPago(menu.periodo) },
              { label: recibos[menu.periodo] ? "📄 Reemplazar recibo oficial (PDF)…" : "📄 Cargar recibo oficial (PDF)…", run: () => { setReciboPara(menu.periodo); archivo.current?.click(); } },
              ...(recibos[menu.periodo]
                ? [{ label: "🗑 Quitar el recibo oficial", run: () => window.confirm("¿Quitar el recibo oficial de este período?") && onQuitarRecibo(menu.periodo) }]
                : []),
            ].map((o) => (
              <button key={o.label} type="button" style={{ display: "block", width: "100%", textAlign: "left", padding: "6px 10px", border: "none", background: "transparent", cursor: "pointer", fontSize: 13, borderRadius: 6 }}
                onClick={() => { setMenu(null); o.run(); }}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
