// FABRICACION · TABLERO GENERAL: EL GANTT (Nicolas, 26/12/2026). Un renglon por trabajo abierto; al tocarlo, la linea de
// tiempo de cada mueble con sus etapas intercaladas y en que estadio esta. El nombre abre la ficha del trabajo. El calculo vive en domain/ganttGeneral.ts.
import React, { useMemo, useState } from "react";
import { QuickMenu, QuickMenuTitle, quickMenuItem } from "../ui/primitives";
import { esHabil, sumarDias } from "../domain/cronograma";
import type { Barra, EtapaGantt, FilaGantt } from "../domain/ganttGeneral";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const ddmm = (iso?: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");
const btn = (activo = false): React.CSSProperties => ({
  border: "1px solid #cbd5e1", background: activo ? "#0f172a" : "#fff", color: activo ? "#fff" : "#334155",
  borderRadius: 6, padding: "3px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
});
const RAYADO = "repeating-linear-gradient(135deg, #cbd5e1 0 5px, #e2e8f0 5px 10px)";
const COLOR = { organizado: "#1d4ed8", muebles: "#0f766e", rubros: "#7c3aed", sin_plan: RAYADO };
const ETIQUETA = {
  organizado: "ya repartido en la gente",
  muebles: "propuesto con sus muebles",
  rubros: "planificado por rubros",
  sin_plan: "sin muebles cargados: solo el plazo",
};
const ESCALA = { semanas: { dias: 56, ancho: 17, paso: 28 }, meses: { dias: 210, ancho: 5, paso: 91 } };
const NOMBRE = 280;
// Etapas de un mueble: tonos vecinos bien distintos (el verde queda para lo terminado).
const TONOS = ["#1d4ed8", "#b45309", "#7c3aed", "#0e7490", "#be185d", "#475569"];
// Las etapas que caen los mismos dias se intercalan en carriles, para que se vean todas.
function carriles(etapas: EtapaGantt[]): Array<{ e: EtapaGantt; carril: number; de: number }> {
  const fin: string[] = [];
  const out = etapas.map((e) => {
    let c = fin.findIndex((f) => f < e.barra.desde);
    if (c < 0) c = fin.length;
    fin[c] = e.barra.hasta;
    return { e, carril: c };
  });
  return out.map((x) => ({ ...x, de: fin.length }));
}
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const lunesDe = (iso: string) => sumarDias(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));

export function TableroGantt({
  filas,
  hoy,
  companyShort,
  onFicha,
  onAbrirTrabajo,
  onEntregado,
}: {
  filas: FilaGantt[];
  hoy: string;
  companyShort: (company: string) => string;
  onFicha: (jobId: number) => void;
  onAbrirTrabajo: (jobId: number) => void;
  onEntregado?: (jobId: number) => void;
}) {
  const [escala, setEscala] = useState<keyof typeof ESCALA>("semanas");
  const [desde, setDesde] = useState(() => sumarDias(lunesDe(hoy), -7));
  const [abiertos, setAbiertos] = useState<number[]>([]);
  const [menu, setMenu] = useState<{ x: number; y: number; f: FilaGantt } | null>(null);
  const { dias: cant, ancho, paso } = ESCALA[escala];
  const dias = useMemo(() => Array.from({ length: cant }, (_, i) => sumarDias(desde, i)), [desde, cant]);
  const total = cant * ancho;
  const hasta = dias[cant - 1];
  const x = (iso: string) => diasEntre(desde, iso) * ancho;
  const tramo = (b: Barra) => {
    if (b.hasta < desde || b.desde > hasta) return null;
    const izq = Math.max(0, x(b.desde));
    return { left: izq, width: Math.max(3, Math.min(total, x(b.hasta) + ancho) - izq) };
  };
  const sinPlan = filas.filter((f) => f.origen === "sin_plan" && !f.faltan?.length).length;
  const conFaltantes = filas.filter((f) => f.faltan?.length).length;
  const vencidas = filas.filter((f) => f.vencida).length;
  const alternar = (id: number) => setAbiertos((p) => (p.includes(id) ? p.filter((y) => y !== id) : [...p, id]));
  const nombreCelda: React.CSSProperties = { width: NOMBRE, flexShrink: 0, position: "sticky", left: 0, zIndex: 3, background: "#fff", borderRight: "1px solid #cbd5e1", padding: "3px 8px", boxSizing: "border-box", overflow: "hidden" };

  return (
    <div data-gantt style={{ marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 12.5, color: "#475569" }}>
          <strong>{filas.length} trabajos abiertos</strong>
          {vencidas > 0 && <span style={{ color: "#b91c1c", fontWeight: 700 }}> · {vencidas} con la entrega vencida</span>}
          {sinPlan > 0 && <span style={{ color: "#b45309", fontWeight: 700 }}> · {sinPlan} sin muebles cargados</span>}
          {conFaltantes > 0 && <span style={{ color: "#b45309", fontWeight: 700 }}> · {conFaltantes} con datos por completar</span>}
        </div>
        <span style={{ display: "inline-flex", gap: 6 }}>
          <button type="button" style={btn(escala === "semanas")} onClick={() => setEscala("semanas")}>Semanas</button>
          <button type="button" style={btn(escala === "meses")} onClick={() => setEscala("meses")}>Meses</button>
          <button type="button" style={btn()} title="Antes" onClick={() => setDesde(sumarDias(desde, -paso))}>◀</button>
          <button type="button" style={btn()} onClick={() => setDesde(sumarDias(lunesDe(hoy), -7))}>Hoy</button>
          <button type="button" style={btn()} title="Después" onClick={() => setDesde(sumarDias(desde, paso))}>▶</button>
        </span>
      </div>
      {filas.length === 0 ? (
        <div style={{ fontSize: 13, color: "#64748b" }}>No hay trabajos abiertos para fabricar.</div>
      ) : (
        <div style={{ overflow: "auto", maxHeight: 620, border: "1px solid #e2e8f0", borderRadius: 8 }}>
          <div style={{ width: NOMBRE + total, position: "relative" }}>
            {/* Fines de semana y feriados, y la raya de hoy, detras de todos los renglones. */}
            <div style={{ position: "absolute", left: NOMBRE, top: 0, bottom: 0, width: total }}>
              {dias.map((d, i) => (esHabil(d) ? null : <div key={d} style={{ position: "absolute", left: i * ancho, width: ancho, top: 0, bottom: 0, background: "#f1f5f9" }} />))}
              {hoy >= desde && hoy <= hasta && <div title="Hoy" style={{ position: "absolute", left: x(hoy) + ancho / 2, top: 0, bottom: 0, borderLeft: "2px solid #f59e0b", zIndex: 1 }} />}
            </div>
            <div style={{ display: "flex", position: "sticky", top: 0, zIndex: 5, background: "#f8fafc", borderBottom: "1px solid #cbd5e1" }}>
              <div style={{ ...nombreCelda, background: "#f8fafc", fontSize: 11.5, fontWeight: 800, color: "#475569" }}>Trabajo</div>
              <div style={{ position: "relative", height: 20, width: total }}>
                {dias.map((d, i) => {
                  const marca = escala === "semanas" ? new Date(`${d}T12:00:00`).getDay() === 1 : d.endsWith("-01");
                  return marca ? (
                    <span key={d} style={{ position: "absolute", left: i * ancho + 2, top: 3, fontSize: 11, fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>
                      {escala === "semanas" ? ddmm(d) : `${MESES[Number(d.slice(5, 7)) - 1]} ${d.slice(2, 4)}`}
                    </span>
                  ) : null;
                })}
              </div>
            </div>
            {filas.map((f) => {
              const abierto = abiertos.includes(f.jobId);
              const b = tramo(f.barra);
              const atraso = f.vencida && f.entrega ? tramo({ desde: sumarDias(f.entrega, 1), hasta: hoy }) : null;
              const enVista = !!f.entrega && f.entrega >= desde && f.entrega <= hasta;
              return (
                <React.Fragment key={f.jobId}>
                  <div
                    style={{ display: "flex", borderBottom: "1px solid #e2e8f0", cursor: "pointer" }}
                    onClick={() => alternar(f.jobId)}
                    onContextMenu={(ev) => { ev.preventDefault(); setMenu({ x: ev.clientX, y: ev.clientY, f }); }}
                  >
                    <div style={nombreCelda} title={f.nombre}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {abierto ? "▾" : "▸"}{" "}
                        <button type="button" title="Abrir la ficha de fabricación" onClick={(ev) => { ev.stopPropagation(); onFicha(f.jobId); }} style={{ border: "none", background: "none", padding: 0, font: "inherit", color: "#1d4ed8", cursor: "pointer" }}>{f.nombre}</button>
                      </div>
                      <div style={{ fontSize: 11, color: f.vencida || f.noLlega ? "#b91c1c" : "#64748b", fontWeight: f.vencida || f.noLlega ? 700 : 400, whiteSpace: "nowrap" }}>
                        {companyShort(f.company)} · {f.entrega ? `entrega ${ddmm(f.entrega)}/${f.entrega.slice(2, 4)}` : "sin entrega"}
                        {f.vencida ? " · vencida" : f.noLlega ? " · no llega" : ""}
                        {!!f.faltan?.length && <span title={f.faltan.join("\n")} style={{ color: "#b45309", fontWeight: 700 }}> · faltan datos</span>}
                        {f.total > 0 && ` · ${f.hechas}/${f.total} hechas`}
                      </div>
                    </div>
                    <div style={{ position: "relative", width: total, minHeight: 36, zIndex: 2 }}>
                      {b && (
                        <div
                          title={`${f.nombre}: ${ddmm(f.barra.desde)} al ${ddmm(f.barra.hasta)} · ${ETIQUETA[f.origen]}`}
                          style={{ position: "absolute", ...b, top: 9, height: 17, borderRadius: 4, background: COLOR[f.origen], overflow: "hidden" }}
                        >
                          {f.total > 0 && f.origen === "organizado" && <div style={{ height: "100%", width: `${(f.hechas / f.total) * 100}%`, background: "#16a34a" }} />}
                        </div>
                      )}
                      {atraso && <div title={`Atrasado desde el ${ddmm(f.entrega)}`} style={{ position: "absolute", ...atraso, top: 28, height: 4, borderRadius: 2, background: "#ef4444" }} />}
                      {enVista && <div title={`Entrega ${ddmm(f.entrega)}`} style={{ position: "absolute", left: x(f.entrega!) + ancho - 1, top: 2, bottom: 2, borderLeft: "3px solid #b91c1c" }} />}
                    </div>
                  </div>
                  {abierto && f.renglones.length === 0 && (
                    <div style={{ display: "flex", borderBottom: "1px solid #e2e8f0" }}>
                      <div style={{ ...nombreCelda, width: "auto", border: "none", fontSize: 12, color: "#b45309", background: "transparent" }}>
                        Todavía no tiene muebles cargados.{" "}
                        <button type="button" style={btn()} onClick={() => onFicha(f.jobId)}>Cargar los muebles</button>
                      </div>
                    </div>
                  )}
                  {abierto &&
                    f.renglones.map((r) => (
                      <div key={r.clave} data-mueble={r.nombre} style={{ display: "flex", borderBottom: "1px solid #f1f5f9" }}>
                        <div style={{ ...nombreCelda, paddingLeft: 22 }} title={r.nombre}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#334155", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.nombre}</div>
                          <div style={{ fontSize: 11, color: r.estadio === "Terminado" ? "#166534" : "#475569", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {r.estadio === "Terminado" ? "✓ Terminado" : `${r.terminadas}/${r.etapas.length} · ${r.terminadas ? "va por" : "empieza con"} ${r.estadio}`}
                          </div>
                        </div>
                        <div style={{ position: "relative", width: total, minHeight: 34, zIndex: 2 }}>
                          {carriles(r.etapas).map(({ e, carril, de }, i) => {
                            const be = tramo(e.barra);
                            if (!be) return null;
                            const hecha = e.hechas >= e.total;
                            const atrasada = !hecha && e.barra.hasta < hoy;
                            const alto = Math.max(5, Math.floor(26 / de));
                            return (
                              <div
                                key={i}
                                title={`${e.nombre}: ${ddmm(e.barra.desde)}${e.barra.hasta !== e.barra.desde ? ` al ${ddmm(e.barra.hasta)}` : ""}${e.gente.length ? ` · ${e.gente.join(", ")}` : ""} · ${hecha ? "terminada" : atrasada ? "atrasada" : e.hechas ? `${e.hechas} de ${e.total}` : "pendiente"}`}
                                style={{
                                  position: "absolute", ...be, top: 4 + carril * alto, height: alto - 1, borderRadius: 3, boxSizing: "border-box", overflow: "hidden", whiteSpace: "nowrap",
                                  fontSize: 10, lineHeight: `${alto - 1}px`, color: "#fff", paddingLeft: 3, background: hecha ? "#16a34a" : TONOS[r.etapas.indexOf(e) % TONOS.length],
                                  outline: atrasada ? "2px solid #dc2626" : undefined, outlineOffset: -2,
                                }}
                              >
                                {alto >= 12 && be.width > 40 ? e.nombre : ""}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5, color: "#64748b", marginTop: 6 }}>
        {(Object.keys(ETIQUETA) as Array<keyof typeof ETIQUETA>).map((k) => (
          <span key={k} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
            <span style={{ width: 18, height: 9, borderRadius: 3, background: COLOR[k] }} /> {ETIQUETA[k]}
          </span>
        ))}
        <span><b style={{ color: "#b91c1c" }}>|</b> entrega</span>
        <span><b style={{ color: "#f59e0b" }}>|</b> hoy</span>
        <span>Click: la línea de cada mueble con sus etapas (verde = terminada, borde rojo = atrasada). El nombre abre su ficha.</span>
      </div>
      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.f.nombre}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { onFicha(menu.f.jobId); setMenu(null); }}>Ficha de fabricación…</button>
          <button type="button" style={quickMenuItem} onClick={() => { onAbrirTrabajo(menu.f.jobId); setMenu(null); }}>Abrir el trabajo (fechas y estado)</button>
          {onEntregado && <button type="button" style={quickMenuItem} onClick={() => { onEntregado(menu.f.jobId); setMenu(null); }}>Marcar como entregado (sale del Gantt)</button>}
        </QuickMenu>
      )}
    </div>
  );
}
