// PAGO DE HABERES (desde la ficha de pago de la persona). Es lo unico de Personal que va al cash flow:
// EGRESOS · Haberes, en el renglon de la persona, el dia del pago, baja la cuenta de donde sale. Firma el
// usuario que lo carga (no se elige).
import React, { useState } from "react";
import { FirmanteFijo } from "./FirmanteSelect";

import NumInput from "./NumInput";
import { OPCIONES_MEDIO_PAGO } from "../domain/types";
import { TIPOS_PAGO_HABER, type TipoPagoHaber } from "../domain/fichaHaberes";

// Otra parte del mismo pago, con otro medio o de otra cuenta (01/12/2026: "dividirlos en distintos medios de pagos").
export type PartePagoHaber = { key: string; monto: number; administration: "blanco" | "negro"; metodo: PagoHaberForm["metodo"]; cuentaId?: string };
export type PagoHaberForm = {
  id?: number;
  periodo: string; // yyyy-mm al que corresponde
  fecha: string;
  monto: number;
  administration: "blanco" | "negro";
  metodo: "transferencia" | "efectivo" | "cheque" | "debito" | "tarjeta_debito" | "tarjeta_credito";
  cuentaId?: string;
  notas: string;
  comprobante?: File | null; // el archivo nuevo a subir (el ya cargado se ve abajo)
  comprobanteNombre?: string;
  comprobantePath?: string; // el ya cargado, para verlo
  // RECIBO FIRMADO del día pagado (09/12/2026): el recibo que se exporta, firmado por el empleado y subido al sistema.
  reciboFirmado?: File | null;
  reciboFirmadoNombre?: string;
  reciboFirmadoPath?: string;
  firmanteAnterior?: string;
  tipo?: TipoPagoHaber; // sueldo, anticipo, horas extra...
  partes?: PartePagoHaber[]; // solo al cargar uno nuevo: el resto del pago, en otros medios
  diasPagados?: string[]; // yyyy-mm-dd: el pago es de ESOS dias trabajados (se abre desde el calendario)
};

const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", fontWeight: 400, color: "#0f172a" };

export function PagoHaberModal({
  inicial,
  persona,
  empresaCorta,
  cuentas,
  sugerido,
  money,
  onGuardar,
  onBorrar,
  onCerrar,
  origenPorCircuito,
  onExportarRecibo,
  onVerArchivo,
}: {
  // Exporta el recibo del día pagado en PDF (09/12/2026), con lo que está en la ventana aunque no se haya guardado.
  onExportarRecibo?: (f: PagoHaberForm) => void;
  onVerArchivo?: (storagePath: string) => void;
  // El origen elegido en la ficha para cada circuito: al cambiar de blanco a negro, se propone el del otro (03/11/2026).
  origenPorCircuito?: { blanco?: string; negro?: string };
  inicial: PagoHaberForm;
  persona: string;
  empresaCorta: string;
  cuentas: Array<{ id: string; nombre: string; moneda?: string; activa?: boolean }>; // de la empresa de la persona
  // Lo que falta pagar del periodo, por circuito (para proponer el monto).
  sugerido: (periodo: string, administration: "blanco" | "negro") => number;
  money: (n: number) => string;
  onGuardar: (f: PagoHaberForm) => void;
  onBorrar?: (id: number) => void;
  onCerrar: () => void;
}) {
  const [f, setF] = useState<PagoHaberForm>(inicial);
  const set = (patch: Partial<PagoHaberForm>) => setF((x) => ({ ...x, ...patch }));
  const partes = f.partes || [];
  const setParte = (key: string, patch: Partial<PartePagoHaber>) => set({ partes: partes.map((p) => (p.key === key ? { ...p, ...patch } : p)) });
  const totalPago = Math.round((Number(f.monto || 0) + partes.reduce((a, p) => a + Number(p.monto || 0), 0)) * 100) / 100;
  const ok = !!f.fecha && !!f.periodo && Number(f.monto) > 0 && !!f.cuentaId && partes.every((p) => !(Number(p.monto) > 0) || !!p.cuentaId);
  const falta = sugerido(f.periodo, f.administration);
  const esDia = (f.diasPagados || []).length > 0;
  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 12px", overflowY: "auto" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(640px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{f.id ? "Pago de haberes" : "Cargar pago de haberes"} · {persona}</div>
          <div style={{ fontSize: 12.5, color: "#64748b" }}>
            {empresaCorta} · va al cash flow en EGRESOS · Haberes, en el renglón de {persona}, el día del pago.
          </div>
        </div>
        {(f.diasPagados || []).length > 0 && (
          <div data-dia-pagado style={{ fontSize: 12.5, background: "#ecfeff", border: "1px solid #a5f3fc", borderRadius: 8, padding: "6px 10px", color: "#155e75" }}>
            <b>
              {f.diasPagados!.length === 1 ? "Paga el día " : `Paga ${f.diasPagados!.length} días: `}
              {f.diasPagados!.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`).join(", ")}.
            </b>{" "}
            El monto sale de las horas trabajadas y se puede corregir. Al guardar, {f.diasPagados!.length === 1 ? "el día queda marcado como pagado" : "los días quedan marcados como pagados"} en el calendario y sus horas no se suman a la liquidación del mes.
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
          <label style={lbl}>Qué es
            <select data-tipo-haber style={input} value={f.tipo || "sueldo"} onChange={(e) => set({ tipo: e.target.value as TipoPagoHaber })}>
              {TIPOS_PAGO_HABER.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </label>
          <label style={lbl}>Período (mes que se paga)
            <input style={input} type="month" value={f.periodo} onChange={(e) => set({ periodo: e.target.value })} />
          </label>
          <label style={lbl}>Fecha del pago
            <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={f.fecha} onChange={(e) => set({ fecha: e.target.value })} />
          </label>
          <label style={lbl}>Administración
            <select style={{ ...input, background: f.administration === "negro" ? "#1f2937" : "#fff", color: f.administration === "negro" ? "#fff" : "#0f172a" }} value={f.administration} onChange={(e) => {
              const adm = e.target.value === "negro" ? "negro" : "blanco";
              const origen = origenPorCircuito?.[adm];
              set({ administration: adm, ...(adm === "negro" ? { metodo: "efectivo" as const } : {}), ...(origen ? { cuentaId: origen } : {}) });
            }}>
              <option value="blanco">Blanco</option>
              <option value="negro">Negro</option>
            </select>
          </label>
          <label style={lbl}>Monto
            <NumInput style={input} value={f.monto || ""} onChange={(e) => set({ monto: Number(e.target.value) || 0 })} autoFocus />
          </label>
          <label style={lbl}>Medio de pago
            <select style={input} value={f.metodo} disabled={f.administration === "negro"} onChange={(e) => set({ metodo: e.target.value as any })}>
              {OPCIONES_MEDIO_PAGO.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          <label style={lbl}>De qué cuenta sale (origen)
            <select style={{ ...input, ...(f.cuentaId ? {} : { borderColor: "#f87171", background: "#fef2f2" }) }} value={f.cuentaId || ""} onChange={(e) => set({ cuentaId: e.target.value || undefined })}>
              <option value="">— Elegí la cuenta —</option>
              {cuentas.filter((c) => c.activa !== false && (!c.moneda || c.moneda === "ARS")).map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </label>
        </div>
        {/* DIVIDIR EN VARIOS MEDIOS (Nicolas, 01/12/2026): una parte por banco, otra en efectivo, otra con la caja de alguien. */}
        {!f.id && (
          <div data-partes style={{ display: "grid", gap: 6 }}>
            {partes.map((p) => (
              <div key={p.key} data-parte={p.key} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", background: "#f8fafc", borderRadius: 8, padding: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>y además</span>
                <NumInput data-monto-parte style={{ ...input, width: 130 }} value={p.monto || ""} onChange={(e) => setParte(p.key, { monto: Number(e.target.value) || 0 })} />
                <select style={{ ...input, width: 100 }} value={p.administration} onChange={(e) => {
                  const adm = e.target.value === "negro" ? "negro" : "blanco";
                  setParte(p.key, { administration: adm, ...(adm === "negro" ? { metodo: "efectivo" as const } : {}), cuentaId: origenPorCircuito?.[adm] || p.cuentaId });
                }}>
                  <option value="blanco">Blanco</option>
                  <option value="negro">Negro</option>
                </select>
                <select style={{ ...input, width: 150 }} value={p.metodo} disabled={p.administration === "negro"} onChange={(e) => setParte(p.key, { metodo: e.target.value as any })}>
                  {OPCIONES_MEDIO_PAGO.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <select data-cuenta-parte style={{ ...input, width: 220, ...(p.cuentaId || !(Number(p.monto) > 0) ? {} : { borderColor: "#f87171", background: "#fef2f2" }) }} value={p.cuentaId || ""} onChange={(e) => setParte(p.key, { cuentaId: e.target.value || undefined })}>
                  <option value="">— De qué cuenta sale —</option>
                  {cuentas.filter((c) => c.activa !== false && (!c.moneda || c.moneda === "ARS")).map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <button type="button" style={{ ...input, width: "auto", cursor: "pointer" }} onClick={() => set({ partes: partes.filter((x) => x.key !== p.key) })} title="Quitar esta parte">✕</button>
              </div>
            ))}
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button type="button" data-agregar-parte style={{ ...input, width: "auto", cursor: "pointer", fontWeight: 700 }} onClick={() => set({ partes: [...partes, { key: `x${Date.now()}${partes.length}`, monto: 0, administration: f.administration === "negro" ? "blanco" : "negro", metodo: f.administration === "negro" ? "transferencia" : "efectivo", cuentaId: origenPorCircuito?.[f.administration === "negro" ? "blanco" : "negro"] }] })}>
                + Dividir: otra parte con otro medio o de otra cuenta
              </button>
              {partes.length > 0 && <span data-total-pago style={{ fontSize: 12.5 }}>Total del pago: <b>{money(totalPago)}</b></span>}
            </div>
          </div>
        )}
        {falta > 0.5 && Math.abs(falta - Number(f.monto || 0)) > 0.5 && (
          <div style={{ fontSize: 12.5, color: "#b45309" }}>
            Falta pagar de {f.periodo.slice(5, 7)}/{f.periodo.slice(0, 4)} en {f.administration}: <strong>{money(falta)}</strong>{" "}
            <button type="button" style={{ ...input, width: "auto", padding: "2px 8px", cursor: "pointer", fontSize: 12 }} onClick={() => set({ monto: falta })}>
              usar ese monto
            </button>
          </div>
        )}
        {esDia && (
          <div data-recibo-dia-box style={{ display: "grid", gap: 6, border: "1px solid #c7d2fe", background: "#eef2ff", borderRadius: 8, padding: "8px 10px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12.5, fontWeight: 800, color: "#3730a3" }}>Recibo del {f.diasPagados!.length === 1 ? "día" : "pago de días"}</span>
              {onExportarRecibo && (
                <button type="button" data-exportar-recibo-dia disabled={!(Number(f.monto) > 0)} onClick={() => onExportarRecibo(f)} style={{ ...input, width: "auto", cursor: Number(f.monto) > 0 ? "pointer" : "not-allowed", fontWeight: 700, borderColor: "#6366f1", color: "#3730a3" }}>
                  Exportar recibo PDF
                </button>
              )}
            </div>
            <div style={{ fontSize: 12, color: "#475569" }}>
              Trae el monto de este pago, lo acumulado en días pagados del mes y el acuerdo (blanco y negro), con lugar para la firma y la aclaración del empleado. Una vez firmado, subilo acá y guardá el pago: queda guardado con él.
            </div>
            <label style={lbl}>Recibo firmado por el empleado
              <input data-recibo-firmado style={input} type="file" accept="image/*,application/pdf" onChange={(e) => set({ reciboFirmado: e.target.files?.[0] || null })} />
              {f.reciboFirmadoNombre && !f.reciboFirmado && (
                <span style={{ fontSize: 12, color: "#166534", fontWeight: 400 }}>
                  ✓ Subido: {f.reciboFirmadoNombre}{" "}
                  {f.reciboFirmadoPath && onVerArchivo && (
                    <button type="button" style={{ ...input, width: "auto", padding: "1px 8px", fontSize: 12, cursor: "pointer" }} onClick={() => onVerArchivo(f.reciboFirmadoPath!)}>Ver</button>
                  )}
                </span>
              )}
              {!f.reciboFirmadoNombre && !f.reciboFirmado && f.id && <span style={{ fontSize: 12, color: "#b45309", fontWeight: 400 }}>Todavía no se subió el recibo firmado.</span>}
            </label>
          </div>
        )}
        <label style={lbl}>Comprobante del pago (transferencia, foto)
          <input style={input} type="file" accept="image/*,application/pdf" onChange={(e) => set({ comprobante: e.target.files?.[0] || null })} />
          {f.comprobanteNombre && !f.comprobante && (
            <span style={{ fontSize: 12, color: "#166534", fontWeight: 400 }}>
              Cargado: {f.comprobanteNombre}{" "}
              {f.comprobantePath && onVerArchivo && (
                <button type="button" style={{ ...input, width: "auto", padding: "1px 8px", fontSize: 12, cursor: "pointer" }} onClick={() => onVerArchivo(f.comprobantePath!)}>Ver</button>
              )}
            </span>
          )}
        </label>
        <label style={lbl}>Notas
          <input style={input} value={f.notas} onChange={(e) => set({ notas: e.target.value })} placeholder="Ej. adelanto, aguinaldo, vacaciones, horas extra" />
        </label>
        <FirmanteFijo previo={f.firmanteAnterior} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            {f.id && onBorrar && (
              <button type="button" style={{ ...input, width: "auto", cursor: "pointer", color: "#b91c1c", borderColor: "#fecaca" }} onClick={() => window.confirm("¿Eliminar este pago? (sale del cash flow)") && onBorrar(f.id!)}>
                Eliminar pago
              </button>
            )}
          </div>
          <span style={{ display: "inline-flex", gap: 8 }}>
            <button type="button" onClick={onCerrar} style={{ ...input, width: "auto", cursor: "pointer" }}>Cancelar</button>
            <button
              type="button"
              disabled={!ok}
              onClick={() => onGuardar(f)}
              style={{ border: "1px solid #15803d", background: ok ? "#16a34a" : "#bbf7d0", color: "#fff", borderRadius: 8, padding: "8px 18px", fontWeight: 800, cursor: ok ? "pointer" : "not-allowed" }}
            >
              Guardar pago
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
