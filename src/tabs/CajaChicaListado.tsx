// SOLAPA CAJA CHICA (Nicolas, 2026-10-14): a la vista solo el LISTADO de las cajas asignadas
// (responsable, tipo, fecha, monto, administracion, utilizado y lo que resta) y los TIPOS de caja chica.
// Click derecho sobre el responsable abre su FICHA: ahi se rinden gastos, se leen tickets y facturas, y
// se ve el historial de sus cajas y rendiciones. Los viaticos son un tipo de caja chica.
import React, { useMemo, useState } from "react";
import { styles } from "../ui/styles";
import { Panel, ButtonLike, QuickMenu, QuickMenuTitle, QuickMenuSep, quickMenuItem } from "../ui/primitives";
import { agruparPorPersona, normalizarPersona, porTipoDeCaja, posicionCajaChica, resumenCaja, type FondoLike, type GastoLike } from "../domain/cajaChicaFicha";
import { getFundSemaphore } from "../domain/pettyCash";
import { DesbalanceCaja } from "../ui/DesbalanceCaja";
import NumInput from "../ui/NumInput";

export type ViaticoFila = { id: number; company: string; persona: string; fecha: string; monto: number; administration: "blanco" | "negro"; motivo: string; rendido?: boolean };

const th: React.CSSProperties = { textAlign: "left", fontSize: 11.5, color: "#475569", padding: "5px 8px", borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap" };
const td: React.CSSProperties = { padding: "5px 8px", borderBottom: "1px solid #f1f5f9", fontSize: 13 };
const num: React.CSSProperties = { ...td, textAlign: "right", fontVariantNumeric: "tabular-nums" };
const SEMAFORO: Record<string, string> = { verde: "#16a34a", amarillo: "#f59e0b", rojo: "#dc2626" };
const fecha = (iso?: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");

function AdminTag({ a }: { a: string }) {
  const negro = a === "negro";
  const mixta = a === "mixta";
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 800,
        padding: "1px 7px",
        borderRadius: 999,
        background: negro ? "#1f2937" : mixta ? "#e0e7ff" : a === "blanco" ? "#f1f5f9" : "#fee2e2",
        color: negro ? "#fde68a" : mixta ? "#3730a3" : a === "blanco" ? "#0f172a" : "#b91c1c",
        border: "1px solid #cbd5e1",
      }}
    >
      {negro ? "N" : a === "blanco" ? "B" : mixta ? "B + N" : "sin clasificar"}
    </span>
  );
}

export function CajaChicaListado({
  devolucionesCruzadas = [],
  fondos,
  gastos,
  tipos,
  viaticos,
  companyShort,
  money,
  onNuevaCaja,
  onAbrirFicha,
  onEditarCaja,
  onEliminarCaja,
  onQuitarViatico,
  onEditarViatico,
  onAgregarTipo,
  onRenombrarTipo,
  onQuitarTipo,
  deudaSaldada,
  saldadaVisibleHasta,
  hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
}: {
  // LA DEUDA YA PAGADA (Nicolas, 03/12/2026: "pagamos la deuda con el efectivo negro de De Raiz, figura saldada dentro
  // de la ficha pero no se ve impactado en la informacion de deuda"). Una caja cerrada en negativo es deuda con la
  // persona hasta que se le paga desde su ficha: con la deuda de esa persona en esa empresa en cero, la caja deja de
  // figurar como deuda (y, cerrada, se esconde como cualquier otra).
  deudaSaldada?: (f: FondoLike) => boolean;
  // Y SE VE HASTA FIN DE MES (Nicolas, 03/12/2026: "dejala hasta fin de mes, porque seguramente usemos la misma caja
  // para recargarle saldo"): la caja saldada sigue a la vista, con "deuda saldada", hasta esa fecha (yyyy-mm-dd).
  saldadaVisibleHasta?: (f: FondoLike) => string | undefined;
  hoy?: string;
  // Lo que sobro de una caja y volvio a OTRA cuenta que la de origen (2026-11-14): lo avisa la propia
  // caja en su fila. Antes era un panel aparte en Movimientos internos.
  devolucionesCruzadas?: Array<{ id: string; fondoId: number; monto: number; origen: string; destino: string }>;
  fondos: FondoLike[];
  gastos: GastoLike[];
  tipos: string[];
  viaticos: ViaticoFila[];
  companyShort: (company: string) => string;
  money: (n: number) => string;
  onNuevaCaja: () => void;
  onAbrirFicha: (responsable: string) => void;
  onEditarCaja: (fundId: number) => void;
  onEliminarCaja: (fundId: number, conGastos: boolean) => void;
  onQuitarViatico?: (id: number) => void;
  // Corregir un viatico: fecha, monto, administracion y motivo (Nicolas, 2026-10-20).
  onEditarViatico?: (id: number, cambio: { fecha: string; monto: number; administration: "blanco" | "negro"; motivo: string }) => void;
  onAgregarTipo: (nombre: string) => void;
  onRenombrarTipo: (viejo: string, nuevo: string) => void;
  onQuitarTipo: (nombre: string) => void;
}) {
  const [verCerradas, setVerCerradas] = useState(false);
  const [nuevoTipo, setNuevoTipo] = useState("");
  const [menuTipo, setMenuTipo] = useState<null | { x: number; y: number; tipo: string }>(null);
  const [menuCaja, setMenuCaja] = useState<null | { x: number; y: number; id: number }>(null);
  // Viatico que se esta corrigiendo en su renglon.
  const [editViatico, setEditViatico] = useState<null | { id: number; fecha: string; monto: number; administration: "blanco" | "negro"; motivo: string }>(null);

  const esDeuda = (f: FondoLike, r: { resta: number }) => r.resta < -0.5 && !deudaSaldada?.(f);
  const filas = useMemo(
    () =>
      fondos
        .map((f) => ({ f, r: resumenCaja(f, gastos) }))
        // Una caja cerrada que quedo en NEGATIVO sigue a la vista (es deuda con la persona) mientras no haya otra caja
        // mas nueva de esa persona en esa empresa que la absorba.
        .filter(({ f, r }) => verCerradas || !f.closed || (r.resta < -0.5 && !!deudaSaldada?.(f) && (saldadaVisibleHasta?.(f) || "") >= hoy) || (r.resta < -0.5 && !deudaSaldada?.(f) && !fondos.some((o) => o.id !== f.id && o.company === f.company && normalizarPersona(o.responsible) === normalizarPersona(f.responsible) && (o.deliveredDate || "") > (f.deliveredDate || ""))))
        .sort((a, b) => (b.f.deliveredDate || "").localeCompare(a.f.deliveredDate || "") || b.f.id - a.f.id),
    [fondos, gastos, verCerradas, deudaSaldada, saldadaVisibleHasta, hoy]
  );
  // UN SOLO NOMBRE POR PERSONA (Nicolas, 01/12/2026): quien tiene una caja en BGA y otra en De Raiz aparecia dos
  // veces con el mismo nombre, y al abrir cualquiera de los dos se veian las dos cajas. El nombre va una vez y
  // debajo sus cajas, cada una con su empresa. Los grupos quedan en el orden de su caja mas nueva.
  const filasPorPersona = useMemo(() => agruparPorPersona(filas, (x) => x.f.responsible), [filas]);
  const viaticosVisibles = viaticos.filter((v) => verCerradas || !v.rendido);
  const totales = filas.reduce(
    (a, { r }) => ({
      asignado: a.asignado + r.asignado,
      utilizado: a.utilizado + r.utilizado,
      resta: a.resta + r.resta,
      negroFacturado: a.negroFacturado + (r.desbalanceConocido ? r.negroFacturado : 0),
      blancoSinFactura: a.blancoSinFactura + (r.desbalanceConocido ? r.blancoSinFactura : 0),
    }),
    { asignado: 0, utilizado: 0, resta: 0, negroFacturado: 0, blancoSinFactura: 0 }
  );
  const porTipo = porTipoDeCaja(fondos, gastos, tipos);
  // CONTADOR B/N: todas las cajas (abiertas y cerradas), por empresa de la que sale la plata.
  const posiciones = useMemo(() => posicionCajaChica(fondos, gastos), [fondos, gastos]);

  // Eliminar una caja: si tiene gastos, pregunta si se borran tambien o quedan sin caja.
  const pedirEliminar = (f: FondoLike) => {
    const r = resumenCaja(f, gastos);
    if (r.gastos === 0) {
      if (window.confirm(`¿Eliminar la caja chica de ${f.responsible || "sin responsable"}?`)) onEliminarCaja(f.id, false);
      return;
    }
    if (!window.confirm(`¿Eliminar la caja chica de ${f.responsible || "sin responsable"}? Tiene ${r.gastos} gasto(s) rendido(s) por ${money(r.utilizado)}.`)) return;
    const conGastos = window.confirm(
      "¿Eliminar también sus gastos?\n\nAceptar = se borran los gastos (y sus facturas de Compras) y salen del cash flow.\nCancelar = los gastos quedan cargados, sin caja."
    );
    onEliminarCaja(f.id, conGastos);
  };
  const botonAccion: React.CSSProperties = { border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", cursor: "pointer", padding: "2px 8px", fontSize: 12, fontWeight: 700 };

  const nombreResponsable = (nombre: string, extra?: React.ReactNode, filasQueOcupa = 1) => (
    <td
      rowSpan={filasQueOcupa}
      style={{ ...td, fontWeight: 800, cursor: "context-menu", whiteSpace: "nowrap", verticalAlign: "top", ...(filasQueOcupa > 1 ? { borderRight: "1px solid #e2e8f0" } : {}) }}
      title="Click derecho: abrir la ficha del responsable"
      onContextMenu={(ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        onAbrirFicha(nombre);
      }}
    >
      👤 {nombre || "Sin responsable"}
      {extra}
    </td>
  );

  return (
    <div style={styles.column}>
      {posiciones.length > 0 && (
        <Panel span="full" title="Contador blanco / negro de cajas chicas">
          <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
            Suma todas las cajas (abiertas y cerradas) de cada empresa: lo que entró en blanco y en negro contra lo que se gastó con factura y sin factura. Dice cómo conviene hacer las próximas compras para nivelar.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 10 }}>
            {posiciones.map((p) => {
              const color = p.recomendacion === "sin_factura" ? "#b45309" : p.recomendacion === "con_factura" ? "#7c3aed" : "#16a34a";
              const fondo = p.recomendacion === "sin_factura" ? "#fffbeb" : p.recomendacion === "con_factura" ? "#f5f3ff" : "#f0fdf4";
              const saldoB = p.entroBlanco - p.gastoBlanco;
              const saldoN = p.entroNegro - p.gastoNegro;
              const fila = (label: string, entro: number, gasto: number, saldo: number, negro: boolean) => (
                <tr>
                  <td style={{ ...td, fontWeight: 700 }}>
                    <span style={{ display: "inline-block", minWidth: 18, textAlign: "center", borderRadius: 999, fontSize: 11, fontWeight: 800, marginRight: 6, background: negro ? "#1f2937" : "#f1f5f9", color: negro ? "#fde68a" : "#0f172a" }}>{negro ? "N" : "B"}</span>
                    {label}
                  </td>
                  <td style={num}>{money(entro)}</td>
                  <td style={num}>{money(gasto)}</td>
                  <td style={{ ...num, fontWeight: 800, color: saldo < 0 ? "#dc2626" : undefined }}>{money(saldo)}</td>
                </tr>
              );
              return (
                <div key={p.company} style={{ border: `1px solid ${color}55`, background: fondo, borderRadius: 10, padding: 10 }}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>{companyShort(p.company)}</div>
                  <table style={{ borderCollapse: "collapse", width: "100%" }}>
                    <thead>
                      <tr>
                        <th style={th}></th>
                        <th style={{ ...th, textAlign: "right" }}>Entró</th>
                        <th style={{ ...th, textAlign: "right" }}>Gastado</th>
                        <th style={{ ...th, textAlign: "right" }}>Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fila("Blanco · con factura", p.entroBlanco, p.gastoBlanco, saldoB, false)}
                      {fila("Negro · sin factura", p.entroNegro, p.gastoNegro, saldoN, true)}
                    </tbody>
                  </table>
                  <div style={{ marginTop: 8, fontSize: 13, color, fontWeight: 800 }}>
                    {p.recomendacion === "sin_factura"
                      ? `Comprar SIN factura: ${money(p.neto)}`
                      : p.recomendacion === "con_factura"
                      ? `Comprar CON factura: ${money(-p.neto)}`
                      : "✓ Nivelado"}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
                    {p.recomendacion === "sin_factura"
                      ? `Se pagaron ${money(p.neto)} de compras con factura con plata negra. Las próximas compras por ese monto conviene hacerlas sin factura (con plata blanca).`
                      : p.recomendacion === "con_factura"
                      ? `Se gastaron ${money(-p.neto)} de plata blanca sin factura. Las próximas compras por ese monto conviene hacerlas con factura (con plata negra).`
                      : "Lo gastado con y sin factura coincide con lo que entró en blanco y en negro."}
                  </div>
                  {p.cajasSinOrigen > 0 && (
                    <div style={{ fontSize: 11.5, color: "#b91c1c", marginTop: 4 }}>
                      ⚠ {p.cajasSinOrigen} caja(s) por {money(p.montoSinOrigen)} sin blanco/negro cargado: no entran en la cuenta (editalas).
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      <Panel
        span="full"
        title="Cajas chicas asignadas"
        actions={
          <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12 }}>
            <label style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={verCerradas} onChange={(e) => setVerCerradas(e.target.checked)} /> ver cerradas
            </label>
            <ButtonLike onClick={onNuevaCaja}>+ Nueva caja chica</ButtonLike>
          </span>
        }
      >
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>
          Click derecho sobre el responsable para abrir su ficha: ahí se rinden los gastos (tickets y facturas) y se ve su historial. La caja no va al cash flow; sus gastos sí, como pago a cada proveedor.
          {" "}Lo que manda es el BRUTO (asignado − utilizado). <b>Desbalance B/N</b>: <span style={{ color: "#b45309", fontWeight: 700 }}>N→B</span> = compras con factura pagadas con plata negra; <span style={{ color: "#7c3aed", fontWeight: 700 }}>B→N</span> = gastos sin factura pagados con plata blanca.
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr>
                <th style={th}>Responsable</th>
                <th style={th}>Tipo</th>
                <th style={th}>Plata de → corresponde a</th>
                <th style={th}>Asignada el</th>
                <th style={{ ...th, textAlign: "right" }}>Asignado (bruto)</th>
                <th style={th}>Administración</th>
                <th style={{ ...th, textAlign: "right" }}>Utilizado</th>
                <th style={{ ...th, textAlign: "right" }}>Resta</th>
                <th style={{ ...th, textAlign: "right" }}>Desbalance B/N</th>
                <th style={th}>Estado</th>
                <th style={th}></th>
              </tr>
            </thead>
            <tbody>
              {filas.length === 0 && viaticosVisibles.length === 0 && (
                <tr>
                  <td style={{ ...td, color: "#94a3b8" }} colSpan={11}>No hay cajas abiertas. Tocá "+ Nueva caja chica".</td>
                </tr>
              )}
              {filasPorPersona.map(({ fila: { f, r }, cajasDeLaPersona }) => {
                const sem = getFundSemaphore(r.resta, r.asignado);
                return (
                  <tr
                    key={f.id}
                    style={{ opacity: f.closed && !esDeuda(f, r) ? 0.55 : 1 }}
                    onContextMenu={(ev) => {
                      ev.preventDefault();
                      setMenuCaja({ x: ev.clientX, y: ev.clientY, id: f.id });
                    }}
                  >
                    {cajasDeLaPersona > 0 &&
                      nombreResponsable(
                        f.responsible,
                        cajasDeLaPersona > 1 ? <div data-cajas-de-la-persona style={{ fontSize: 11.5, color: "#64748b", fontWeight: 400 }}>{cajasDeLaPersona} cajas</div> : null,
                        cajasDeLaPersona
                      )}
                    <td style={td}>
                      {f.tipo || "General"}
                      {f.description ? <div style={{ fontSize: 11.5, color: "#64748b" }}>{f.description}</div> : null}
                    </td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>
                      {f.empresaImputada && f.empresaImputada !== f.company ? (
                        <span style={{ color: "#b45309", fontWeight: 700 }} title={`La plata sale de ${f.company}; los gastos son de ${f.empresaImputada}`}>
                          {companyShort(f.company)} → {companyShort(f.empresaImputada)}
                        </span>
                      ) : (
                        companyShort(f.company)
                      )}
                    </td>
                    <td style={td}>{fecha(f.deliveredDate)}</td>
                    <td style={num}>{money(r.asignado)}</td>
                    <td style={td}>
                      <AdminTag a={r.administracion} />
                    </td>
                    <td style={num}>{money(r.utilizado)}</td>
                    <td style={{ ...num, fontWeight: 800, color: esDeuda(f, r) ? "#dc2626" : undefined }}>
                      {money(r.resta)}
                      {esDeuda(f, r) && <div data-deuda-caja style={{ fontSize: 11, fontWeight: 700 }}>deuda con {f.responsible || "la persona"}</div>}
                      {r.resta < -0.5 && !esDeuda(f, r) && <div data-deuda-saldada style={{ fontSize: 11, fontWeight: 700, color: "#15803d" }}>deuda saldada</div>}
                    </td>
                    <td style={num}>
                      <DesbalanceCaja r={r} money={money} />
                      {/* Lo que sobro volvio a otra cuenta que la de origen (2026-11-14): antes esto vivia en
                          un panel de Movimientos internos; ahora lo dice la propia caja. */}
                      {devolucionesCruzadas
                        .filter((d) => d.fondoId === f.id)
                        .map((d) => (
                          <div
                            key={d.id}
                            title={`Lo que sobró volvió a ${d.destino} y había salido de ${d.origen}. Se corrige acá: "A qué cuenta vuelve lo que sobra".`}
                            style={{ fontSize: 11, fontWeight: 700, color: "#b45309" }}
                          >
                            ⚠ {money(d.monto)} volvió a {d.destino}
                          </div>
                        ))}
                    </td>
                    <td style={{ ...td, whiteSpace: "nowrap", fontSize: 12 }}>
                      {f.closed ? (
                        `Cerrada${f.closedDate ? " " + fecha(f.closedDate) : ""}`
                      ) : (
                        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                          <span style={{ width: 9, height: 9, borderRadius: 999, background: SEMAFORO[sem.level] || "#94a3b8" }} />
                          {sem.label}
                        </span>
                      )}
                    </td>
                    <td style={{ ...td, whiteSpace: "nowrap" }}>
                      <span style={{ display: "inline-flex", gap: 4 }}>
                        <button type="button" style={botonAccion} title="Editar la caja" onClick={() => onEditarCaja(f.id)}>
                          ✏️ Editar
                        </button>
                        <button type="button" style={{ ...botonAccion, color: "#b91c1c" }} title="Quitar la caja" onClick={() => pedirEliminar(f)}>
                          🗑
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
              {viaticosVisibles.map((v) => editViatico?.id === v.id ? (
                <tr key={`viatico-${v.id}`} style={{ background: "#f8fafc" }}>
                  <td style={td} colSpan={11}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 12.5 }}>
                      <strong>{v.persona || "sin persona"} · viático</strong>
                      <input type="date" min="2015-01-01" max="2100-12-31" style={{ ...styles.input, width: "auto" }} value={editViatico.fecha} onChange={(e) => setEditViatico({ ...editViatico, fecha: e.target.value })} />
                      <NumInput style={{ ...styles.input, width: 130 }} value={editViatico.monto || ""} onChange={(e) => setEditViatico({ ...editViatico, monto: Number(e.target.value) || 0 })} />
                      <select style={{ ...styles.input, width: "auto" }} value={editViatico.administration} onChange={(e) => setEditViatico({ ...editViatico, administration: e.target.value as "blanco" | "negro" })}>
                        <option value="blanco">Blanco</option>
                        <option value="negro">Negro</option>
                      </select>
                      <input style={{ ...styles.input, width: 220 }} placeholder="Motivo" value={editViatico.motivo} onChange={(e) => setEditViatico({ ...editViatico, motivo: e.target.value })} />
                      <button
                        type="button"
                        style={{ ...botonAccion, color: "#166534" }}
                        disabled={!editViatico.fecha || !(editViatico.monto > 0)}
                        onClick={() => {
                          const { id, ...cambio } = editViatico;
                          onEditarViatico?.(id, cambio);
                          setEditViatico(null);
                        }}
                      >
                        Guardar
                      </button>
                      <button type="button" style={botonAccion} onClick={() => setEditViatico(null)}>Cancelar</button>
                    </div>
                  </td>
                </tr>
              ) : (
                <tr key={`viatico-${v.id}`}>
                  {nombreResponsable(v.persona, v.motivo ? <div style={{ fontSize: 11.5, color: "#64748b", fontWeight: 400 }}>{v.motivo}</div> : null)}
                  <td style={td}>Viáticos <span style={{ fontSize: 11, color: "#94a3b8" }}>(anticipo)</span></td>
                  <td style={td}>{companyShort(v.company)}</td>
                  <td style={td}>{fecha(v.fecha)}</td>
                  <td style={num}>{money(v.monto)}</td>
                  <td style={td}>
                    <AdminTag a={v.administration} />
                  </td>
                  <td style={num}>—</td>
                  <td style={num}>—</td>
                  <td style={num}>—</td>
                  <td style={{ ...td, fontSize: 12 }}>{v.rendido ? "Rendido" : "Sin rendir"}</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>
                    {onEditarViatico && (
                      <button
                        type="button"
                        style={{ ...botonAccion, marginRight: 4 }}
                        title="Corregir el viático"
                        onClick={() => setEditViatico({ id: v.id, fecha: v.fecha, monto: v.monto, administration: v.administration, motivo: v.motivo || "" })}
                      >
                        ✎
                      </button>
                    )}
                    {onQuitarViatico && (
                      <button
                        type="button"
                        style={{ ...botonAccion, color: "#b91c1c" }}
                        title="Quitar el viático"
                        onClick={() => {
                          if (window.confirm(`¿Quitar el viático de ${v.persona || "sin persona"} por ${money(v.monto)}?`)) onQuitarViatico(v.id);
                        }}
                      >
                        🗑
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            {filas.length > 0 && (
              <tfoot>
                <tr>
                  <td style={{ ...td, fontWeight: 800 }} colSpan={4}>Total {verCerradas ? "" : "(cajas abiertas)"}</td>
                  <td style={{ ...num, fontWeight: 800 }}>{money(totales.asignado)}</td>
                  <td style={td} />
                  <td style={{ ...num, fontWeight: 800 }}>{money(totales.utilizado)}</td>
                  <td style={{ ...num, fontWeight: 800 }}>{money(totales.resta)}</td>
                  <td style={num}>
                    {totales.negroFacturado > 0.5 && <div style={{ color: "#b45309", fontWeight: 800, whiteSpace: "nowrap" }}>N→B {money(totales.negroFacturado)}</div>}
                    {totales.blancoSinFactura > 0.5 && <div style={{ color: "#7c3aed", fontWeight: 800, whiteSpace: "nowrap" }}>B→N {money(totales.blancoSinFactura)}</div>}
                  </td>
                  <td style={td} />
                  <td style={td} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Panel>

      <Panel span="full" title="Tipos de cajas chicas">
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>
          Ordenan las cajas y sus gastos. Al asignar una caja se elige su tipo. Click derecho sobre un tipo para renombrarlo o quitarlo.
        </div>
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead>
            <tr>
              <th style={th}>Tipo</th>
              <th style={{ ...th, textAlign: "right" }}>Cajas (abiertas)</th>
              <th style={{ ...th, textAlign: "right" }}>Asignado</th>
              <th style={{ ...th, textAlign: "right" }}>Utilizado</th>
              <th style={{ ...th, textAlign: "right" }}>Resta</th>
            </tr>
          </thead>
          <tbody>
            {porTipo.map((t) => (
              <tr
                key={t.tipo}
                onContextMenu={(ev) => {
                  ev.preventDefault();
                  setMenuTipo({ x: ev.clientX, y: ev.clientY, tipo: t.tipo });
                }}
              >
                <td style={{ ...td, fontWeight: 700 }}>{t.tipo}</td>
                <td style={num}>
                  {t.cajas} ({t.abiertas})
                </td>
                <td style={num}>{money(t.asignado)}</td>
                <td style={num}>{money(t.utilizado)}</td>
                <td style={num}>{money(t.resta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
          <input
            style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "5px 8px", fontSize: 13, width: 240 }}
            placeholder="Nuevo tipo (ej. Obra, Compras menores)"
            value={nuevoTipo}
            onChange={(e) => setNuevoTipo(e.target.value)}
          />
          <ButtonLike
            onClick={() => {
              const n = nuevoTipo.trim();
              if (!n) return;
              onAgregarTipo(n);
              setNuevoTipo("");
            }}
          >
            + Agregar tipo
          </ButtonLike>
        </div>
      </Panel>

      {menuCaja && (() => {
        const f = fondos.find((x) => x.id === menuCaja.id);
        if (!f) return null;
        return (
          <QuickMenu x={menuCaja.x} y={menuCaja.y} onClose={() => setMenuCaja(null)}>
            <QuickMenuTitle>{`${f.responsible || "Sin responsable"} · ${f.tipo || "General"}`}</QuickMenuTitle>
            <button style={quickMenuItem} onClick={() => { onAbrirFicha(f.responsible); setMenuCaja(null); }}>Abrir la ficha del responsable</button>
            <button style={quickMenuItem} onClick={() => { onEditarCaja(f.id); setMenuCaja(null); }}>Editar caja…</button>
            <QuickMenuSep />
            <button
              style={{ ...quickMenuItem, color: "#b91c1c" }}
              onClick={() => {
                setMenuCaja(null);
                pedirEliminar(f);
              }}
            >
              🗑 Eliminar caja chica…
            </button>
          </QuickMenu>
        );
      })()}
      {menuTipo && (
        <QuickMenu x={menuTipo.x} y={menuTipo.y} onClose={() => setMenuTipo(null)}>
          <QuickMenuTitle>{menuTipo.tipo}</QuickMenuTitle>
          <button
            style={quickMenuItem}
            onClick={() => {
              const nuevo = window.prompt("Nuevo nombre del tipo:", menuTipo.tipo);
              if (nuevo && nuevo.trim() && nuevo.trim() !== menuTipo.tipo) onRenombrarTipo(menuTipo.tipo, nuevo.trim());
              setMenuTipo(null);
            }}
          >
            Renombrar…
          </button>
          <QuickMenuSep />
          <button
            style={{ ...quickMenuItem, color: "#b91c1c" }}
            onClick={() => {
              const t = porTipo.find((x) => x.tipo === menuTipo.tipo);
              if (t && t.cajas > 0) window.alert("Este tipo tiene cajas asignadas: cambiales el tipo antes de quitarlo.");
              else onQuitarTipo(menuTipo.tipo);
              setMenuTipo(null);
            }}
          >
            Quitar tipo
          </button>
        </QuickMenu>
      )}
    </div>
  );
}
