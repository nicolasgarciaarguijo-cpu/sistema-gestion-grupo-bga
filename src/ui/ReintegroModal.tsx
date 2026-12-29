// FICHA DEL REINTEGRO (Nicolas, 29/12/2026): lo que devuelve el banco o la tarjeta. Se abre desde Bancos y tarjetas, desde
// la ficha de la cuenta, desde la de la tarjeta o desde un renglon del extracto / resumen (y queda linkeado).
// Ver domain/reintegros.ts.
import React, { useState } from "react";
import { FirmanteFijo } from "./FirmanteSelect";
import NumInput from "./NumInput";
import { Z_FICHA, ddmm } from "./VinculoUi";
import { MOTIVOS_REINTEGRO, faltaEnReintegro } from "../domain/reintegros";

export type ReintegroForm = {
  id?: number;
  company: string;
  fecha: string;
  monto: number;
  donde: "cuenta" | "tarjeta";
  cuentaId?: string;
  tarjetaId?: number;
  motivo: string;
  notas?: string;
  // Nace desde un renglon: al guardar queda linkeado con el.
  movId?: number;
  renglonId?: number;
  origen?: string; // texto del renglon, para reconocerlo
  // Ya linkeado con el extracto o el resumen: no se puede cambiar de lugar sin soltar el link.
  linkeado?: boolean;
};

export type FilaReintegro = { id: number; fecha: string; motivo: string; monto: number; moneda?: "ARS" | "USD"; lugar: string; estado: string; ok: boolean };

const lbl: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#475569", fontWeight: 600 };
const input: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, padding: "6px 8px", fontSize: 13, width: "100%", boxSizing: "border-box", fontWeight: 400, color: "#0f172a" };
const falta: React.CSSProperties = { borderColor: "#f87171", background: "#fef2f2" };

export function ReintegroModal({
  inicial,
  companyOptions,
  cuentas,
  tarjetas,
  onGuardar,
  onBorrar,
  onCerrar,
}: {
  inicial: ReintegroForm;
  companyOptions: Array<{ value: string; label?: string; short?: string }>;
  cuentas: Array<{ id: string; company: string; nombre: string; tipo: string; moneda?: string; activa?: boolean }>;
  tarjetas: Array<{ id: number; company: string; name: string; bank: string }>;
  onGuardar: (f: ReintegroForm) => void;
  onBorrar?: (id: number) => void;
  onCerrar: () => void;
}) {
  const [f, setF] = useState<ReintegroForm>(inicial);
  const set = (patch: Partial<ReintegroForm>) => setF((p) => ({ ...p, ...patch }));
  // El lugar lo define el renglon del que nace (o con el que ya esta linkeado).
  const fijo = !!f.linkeado || f.movId != null || f.renglonId != null;
  const problema = faltaEnReintegro(f);
  const lugar = (activa: boolean): React.CSSProperties => ({ border: `1px solid ${activa ? "#1d4ed8" : "#cbd5e1"}`, background: activa ? "#eff6ff" : "#fff", color: activa ? "#1d4ed8" : "#475569", borderRadius: 8, padding: "6px 12px", fontSize: 12.5, fontWeight: 700, cursor: fijo ? "default" : "pointer" });
  return (
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: Z_FICHA + 30, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 12px", overflowY: "auto" }}>
      <div data-ficha-reintegro onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(640px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 800 }}>↩ {f.id ? "Editar reintegro" : "Cargar reintegro"}</div>
          <div style={{ fontSize: 12.5, color: "#64748b" }}>
            {f.donde === "cuenta"
              ? "El banco lo acreditó en la cuenta: sube el saldo ese día y entra al cash flow como ingreso."
              : "Vino en el resumen de la tarjeta: descuenta de lo que se paga ese mes. No entra en la cuenta, porque el total del resumen ya lo trae restado."}
          </div>
          {f.origen && <div style={{ fontSize: 12.5, color: "#1e3a8a", marginTop: 4 }}>Queda linkeado con: {f.origen}</div>}
          {f.linkeado && <div style={{ fontSize: 12.5, color: "#92400e", marginTop: 4 }}>Ya está linkeado con el extracto o el resumen. Para cambiarlo de lugar, primero soltá el link.</div>}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" data-donde="cuenta" disabled={fijo} style={lugar(f.donde === "cuenta")} onClick={() => set({ donde: "cuenta", tarjetaId: undefined })}>
            🏦 En la cuenta del banco
          </button>
          <button type="button" data-donde="tarjeta" disabled={fijo} style={lugar(f.donde === "tarjeta")} onClick={() => set({ donde: "tarjeta", cuentaId: undefined })}>
            💳 En el resumen de la tarjeta
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
          <label style={lbl}>Fecha
            <input style={input} type="date" min="2015-01-01" max="2100-12-31" value={f.fecha} onChange={(e) => set({ fecha: e.target.value })} />
          </label>
          <label style={lbl}>Monto
            <NumInput style={input} value={f.monto || ""} onChange={(e) => set({ monto: Math.abs(Number(e.target.value) || 0) })} />
          </label>
          <label style={lbl}>Empresa
            <select style={input} disabled={fijo} value={f.company} onChange={(e) => set({ company: e.target.value, cuentaId: undefined, tarjetaId: undefined })}>
              {companyOptions.filter((c) => c.value !== "General").map((c) => (
                <option key={c.value} value={c.value}>{c.short || c.label || c.value}</option>
              ))}
            </select>
          </label>
          {f.donde === "cuenta" ? (
            <label style={lbl}>Cuenta donde entró
              <select data-cuenta-reintegro disabled={fijo && !!f.cuentaId} style={{ ...input, ...(f.cuentaId ? {} : falta) }} value={f.cuentaId || ""} onChange={(e) => set({ cuentaId: e.target.value || undefined })}>
                <option value="">— Elegí la cuenta —</option>
                {cuentas.filter((c) => c.company === f.company && c.tipo === "banco" && (c.activa !== false || c.id === f.cuentaId)).map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}{c.moneda === "USD" ? " · U$S" : ""}</option>
                ))}
              </select>
            </label>
          ) : (
            <label style={lbl}>Tarjeta
              <select data-tarjeta-reintegro disabled={fijo && f.tarjetaId != null} style={{ ...input, ...(f.tarjetaId != null ? {} : falta) }} value={f.tarjetaId ?? ""} onChange={(e) => set({ tarjetaId: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">— Elegí la tarjeta —</option>
                {tarjetas.filter((t) => t.company === f.company).map((t) => (
                  <option key={t.id} value={t.id}>{t.name}{t.bank ? ` · ${t.bank}` : ""}</option>
                ))}
              </select>
            </label>
          )}
          <FirmanteFijo labelStyle={lbl} />
        </div>
        <label style={lbl}>Motivo (por qué lo devolvieron)
          <input data-motivo-reintegro list="motivos-reintegro" style={{ ...input, ...(f.motivo.trim() ? {} : falta) }} value={f.motivo} onChange={(e) => set({ motivo: e.target.value })} placeholder="Elegí uno o escribilo" />
          <datalist id="motivos-reintegro">
            {MOTIVOS_REINTEGRO.map((m) => <option key={m} value={m} />)}
          </datalist>
        </label>
        <label style={lbl}>Notas (opcional)
          <input style={input} value={f.notas || ""} onChange={(e) => set({ notas: e.target.value })} />
        </label>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12.5, color: "#b45309", fontWeight: 700 }}>{problema || ""}</span>
          <span style={{ display: "inline-flex", gap: 8 }}>
            {f.id != null && onBorrar && (
              <button type="button" onClick={() => window.confirm("¿Borrar este reintegro? Sale del cash flow y, si entró en una cuenta, de su saldo.") && onBorrar(f.id!)} style={{ ...input, width: "auto", cursor: "pointer", color: "#b91c1c", borderColor: "#fecaca" }}>
                🗑 Borrar
              </button>
            )}
            <button type="button" onClick={onCerrar} style={{ ...input, width: "auto", cursor: "pointer" }}>Cancelar</button>
            <button type="button" data-guardar-reintegro disabled={!!problema} onClick={() => onGuardar(f)} style={{ border: "1px solid #15803d", background: problema ? "#bbf7d0" : "#16a34a", color: "#fff", borderRadius: 8, padding: "8px 18px", fontWeight: 800, cursor: problema ? "not-allowed" : "pointer" }}>
              {f.id != null ? "Guardar cambios" : "Guardar reintegro"}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}

// La lista de reintegros de una cuenta, de una tarjeta o de todo el ejercicio. La fila solo muestra: un click abre la ficha.
export function ListaReintegros({ filas, money, onAbrir, onCargar, titulo = "Reintegros" }: { filas: FilaReintegro[]; money: (n: number, moneda?: string) => string; onAbrir: (id: number) => void; onCargar: () => void; titulo?: string }) {
  const suma = (m: "ARS" | "USD") => filas.filter((x) => (x.moneda || "ARS") === m).reduce((a, x) => a + x.monto, 0);
  const totales = [suma("ARS") ? money(suma("ARS")) : "", suma("USD") ? money(suma("USD"), "USD") : ""].filter(Boolean).join(" + ");
  return (
    <div data-lista-reintegros style={{ border: "1px solid #bbf7d0", background: "#f0fdf4", borderRadius: 10, padding: "8px 10px", display: "grid", gap: 4 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <b style={{ fontSize: 13, color: "#166534" }}>↩ {titulo}{totales ? ` · ${totales}` : ""}</b>
        <button type="button" data-cargar-reintegro onClick={onCargar} style={{ border: "1px solid #16a34a", background: "#fff", color: "#166534", borderRadius: 7, padding: "2px 9px", cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
          + Cargar reintegro
        </button>
        {filas.length === 0 && <span style={{ fontSize: 12.5, color: "#64748b" }}>Ninguno cargado.</span>}
      </div>
      {filas.map((x) => (
        <div key={x.id} data-reintegro={x.id} title="Abrir la ficha del reintegro" onClick={() => onAbrir(x.id)} style={{ display: "flex", gap: 10, fontSize: 12.5, padding: "3px 0", borderTop: "1px solid #dcfce7", cursor: "pointer" }}>
          <span style={{ width: 74 }}>{ddmm(x.fecha)}</span>
          <span style={{ flex: 1 }}>{x.motivo} <span style={{ color: "#64748b" }}>· {x.lugar}</span></span>
          <span style={{ color: x.ok ? "#166534" : "#b45309" }}>{x.estado}</span>
          <b style={{ minWidth: 110, textAlign: "right" }}>{money(x.monto, x.moneda)}</b>
        </div>
      ))}
    </div>
  );
}
