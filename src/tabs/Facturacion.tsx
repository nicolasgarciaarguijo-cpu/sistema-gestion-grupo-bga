import React from "react";
import { styles } from "../ui/styles";
import { Panel, Semaforo, ButtonLike, MiniMetric, FileDropButton, QuickMenu, QuickMenuTitle, quickMenuItem } from "../ui/primitives";
import { usePlanillaWidths, planillaTable, colLabel, colDato, colFlexible, thEsquina, thColumna, thFlexible, tdNombre, tdDato, tdFlexible, PlanillaManija, inputCelda } from "../ui/planilla";
import { money, pct } from "../lib/format";
import type { CompanyName } from "../domain/types";
import { textoSaldo } from "../domain/financiacion";
import { MarcaFinanciado } from "../ui/MarcaFinanciado";

type FacturacionTabProps = {
  // Las facturas emitidas mes a mes (ui/MesesFacturacion), armadas en App.
  mesesSlot?: React.ReactNode;
  // Facturas emitidas (listado de ARCA). Se mudaron de Pago a proveedores: van debajo del calendario
  // de facturas, que es donde se las mira.
  issuedInvoices: any[];
  updateIssuedInvoice: (id: number, field: any, value: any) => void;
  // Marca / desmarca una factura emitida como REGULARIZACION del blanqueo (la firma el usuario que opera).
  onRegularizaBlanqueo?: (id: number, regulariza: boolean) => void;
  // Borrar una factura emitida (la importada de ARCA por error o repetida). Es registro: no mueve plata.
  onBorrarEmitida?: (id: number) => void;
  onImportArca: (files: FileList | File[] | null) => void;
  approvedJobsForLink: { budgetNumber: string; client: string; company: string }[];
  financialSemaphoreSummary: any;
  jobBillingCards: any[];
  setActiveTab: (tab: any) => void;
  setSelectedApprovedJobId: React.Dispatch<React.SetStateAction<number | null>>;
  getCompanyMeta: (company: CompanyName) => any;
};

// El desplegable arma la lista de trabajos recien cuando se lo va a usar (mouse encima o foco): cerrado muestra solo el elegido.
export function TrabajoDeFactura({ valor, trabajos, company, onElegir }: {
  valor: string;
  trabajos: { budgetNumber: string; client: string; company: string }[];
  company: string;
  onElegir: (v: string) => void;
}) {
  const [conLista, setConLista] = React.useState(false);
  const deLaEmpresa = trabajos.filter((j) => j.company === company);
  const elegido = deLaEmpresa.filter((j) => j.budgetNumber === valor);
  return (
    <select
      style={{ ...inputCelda, width: "auto", minWidth: 170 }}
      value={valor}
      onMouseEnter={() => setConLista(true)}
      onFocus={() => setConLista(true)}
      onChange={(e) => onElegir(e.target.value)}
    >
      <option value="">— sin vincular —</option>
      {(conLista ? deLaEmpresa : elegido).map((j) => (
        <option key={j.budgetNumber} value={j.budgetNumber}>
          {j.budgetNumber} · {j.client}
        </option>
      ))}
    </select>
  );
}

export function FacturacionTab({
  mesesSlot,
  issuedInvoices,
  updateIssuedInvoice,
  onRegularizaBlanqueo,
  onBorrarEmitida,
  onImportArca,
  approvedJobsForLink,
  financialSemaphoreSummary,
  jobBillingCards,
  setActiveTab,
  setSelectedApprovedJobId,
  getCompanyMeta,
}: FacturacionTabProps) {
  const [menuEmitida, setMenuEmitida] = React.useState<null | { x: number; y: number; id: number; regulariza: boolean; label: string }>(null);
  // El listado plegado no se dibuja: eran cientos de filas, cada una con un desplegable de TODOS los trabajos.
  const [verArca, setVerArca] = React.useState(false);
  const anchosArca = usePlanillaWidths("facturacion.arca", { label: 300, col: 124, colCompact: 94 });

  return (
        <div style={{ ...styles.masterDetailLayout, gridTemplateColumns: "minmax(0, 1fr)" }}>
          <div style={styles.masterDetailMain}>
          <Panel title="Semaforo: cobros, pagos y fechas">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              {([
                ["Cobros", financialSemaphoreSummary.cobros],
                ["Pagos", financialSemaphoreSummary.pagos],
                ["Fechas a facturar", financialSemaphoreSummary.fechas],
              ] as const).map(([label, s]) => (
                <div key={label} style={{ ...styles.metric, display: "flex", alignItems: "center", gap: 12 }}>
                  <Semaforo level={s.level} size={24} ring />
                  <div>
                    <div style={styles.metricLabel}>{label}</div>
                    <div style={{ fontWeight: 700 }}>{s.label}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
          {mesesSlot}

          <Panel
            title="Facturas emitidas (listado de ARCA)"
            span="full"
            actions={
              <FileDropButton
                label="Importar listados de ARCA"
                accept=".xlsx,.xls,.csv"
                allowMultiple
                onFilesSelected={(files) => onImportArca(files)}
              />
            }
          >
            <div style={styles.sectionNote}>
              Es el export <strong>"Mis Comprobantes Emitidos"</strong> tal como lo baja ARCA. Se guardan
              los DATOS, no el PDF. <strong>La factura no suma ni resta al resultado</strong>: sirve para
              tener el listado, para cruzar las facturas entre las dos empresas contra los giros, y para
              saber lo que falta cobrar. La empresa emisora sale del CUIT del titulo del archivo, asi que
              no importa desde que empresa lo cargues. Los comprobantes repetidos no se duplican.
            </div>
            {issuedInvoices.length === 0 ? (
              <div style={{ ...styles.muted, marginTop: 8 }}>
                Todavia no cargaste ningun listado.
              </div>
            ) : (
              <>
                <div style={styles.metricGrid}>
                  <MiniMetric label="Comprobantes" value={String(issuedInvoices.length)} />
                  <MiniMetric
                    label="Total emitido"
                    value={money(issuedInvoices.reduce((acc, inv) => acc + Number(inv.total || 0), 0))}
                  />
                  <MiniMetric
                    label="Periodo"
                    value={`${issuedInvoices.reduce((a, i) => (a < i.date ? a : i.date), issuedInvoices[0].date)} a ${issuedInvoices.reduce((a, i) => (a > i.date ? a : i.date), issuedInvoices[0].date)}`}
                  />
                </div>
                <details style={{ marginTop: 10 }} open={verArca} onToggle={(e) => setVerArca((e.currentTarget as HTMLDetailsElement).open)}>
                  <summary style={{ cursor: "pointer", fontWeight: 700, color: "#475569" }}>
                    Ver los {issuedInvoices.length} comprobantes
                  </summary>
                  {verArca && <div style={{ overflowX: "auto", marginTop: 8, maxHeight: 420, overflowY: "auto" }}>
                    <table className="planilla" style={planillaTable}>
                      <colgroup>
                        <col style={colLabel} />
                        <col style={colDato} />
                        <col style={colDato} />
                        <col style={colFlexible} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th style={thEsquina}>
                            Factura
                            <PlanillaManija
                              onMouseDown={(ev) => anchosArca.startResize(ev, "label")}
                              onDoubleClick={anchosArca.resetLabel}
                            />
                          </th>
                          <th style={thColumna}>
                            Fecha
                            <PlanillaManija
                              onMouseDown={(ev) => anchosArca.startResize(ev, "col")}
                              onDoubleClick={anchosArca.resetCol}
                            />
                          </th>
                          <th style={{ ...thColumna, textAlign: "right" }}>Total</th>
                          <th style={thFlexible}>Trabajo vinculado · receptor · tipo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...issuedInvoices]
                          .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
                          .map((inv) => (
                            <tr
                              key={inv.id}
                              onContextMenu={(ev) => {
                                if (!onRegularizaBlanqueo) return;
                                ev.preventDefault();
                                ev.stopPropagation();
                                setMenuEmitida({ x: ev.clientX, y: ev.clientY, id: inv.id, regulariza: !!inv.regularizaBlanqueo, label: `${inv.pointOfSale}-${inv.number}` });
                              }}
                              title={inv.regularizaBlanqueo ? `Regulariza blanqueo · firmó ${inv.regularizaBlanqueo.firmante}` : "Click derecho: marcar que regulariza el blanqueo"}
                            >
                              <td
                                style={{
                                  ...tdNombre, fontWeight: 400,
                                  boxShadow: `inset 4px 0 0 ${getCompanyMeta(inv.company)?.primary || "#94a3b8"}`,
                                }}
                              >
                                <span
                                  title={inv.jobBudgetNumber ? "Vinculada a un trabajo" : "Sin vincular"}
                                  style={{
                                    display: "inline-block", width: 8, height: 8, borderRadius: 999, marginRight: 7,
                                    background: inv.jobBudgetNumber ? "#16a34a" : "#cbd5f5",
                                  }}
                                />
                                {inv.pointOfSale}-{inv.number}
                                {inv.regularizaBlanqueo && (
                                  <span style={{ marginLeft: 6, fontSize: 10.5, fontWeight: 800, color: "#7c3aed", background: "#ede9fe", borderRadius: 999, padding: "0 6px" }}>
                                    regulariza
                                  </span>
                                )}
                              </td>
                              <td style={{ ...tdDato, color: "#475569" }}>{inv.date}</td>
                              <td style={{ ...tdDato, textAlign: "right", fontWeight: 700 }}>{money(inv.total)}</td>
                              <td style={{ ...tdFlexible, color: "#64748b", padding: 0 }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 8px" }}>
                                  <TrabajoDeFactura
                                    valor={inv.jobBudgetNumber || ""}
                                    trabajos={approvedJobsForLink}
                                    company={inv.company}
                                    onElegir={(v) => updateIssuedInvoice(inv.id, "jobBudgetNumber", v)}
                                  />
                                  <span style={{ color: "#94a3b8" }}>
                                    {(inv.counterpartyName || "").slice(0, 46)}
                                    {" · "}{inv.kind}
                                    {" · "}{getCompanyMeta(inv.company)?.short || inv.company}
                                  </span>
                                  {onBorrarEmitida && (
                                    <button
                                      type="button"
                                      title="Borrar"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (window.confirm(`¿Borrar la factura emitida ${inv.pointOfSale}-${inv.number}? Es registro: no mueve plata.`)) onBorrarEmitida(inv.id);
                                      }}
                                      style={{ marginLeft: "auto", border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 5, padding: "1px 6px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                                    >
                                      🗑
                                    </button>
                                  )}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {menuEmitida && (
                      <QuickMenu x={menuEmitida.x} y={menuEmitida.y} onClose={() => setMenuEmitida(null)}>
                        <QuickMenuTitle>Factura {menuEmitida.label}</QuickMenuTitle>
                        <button
                          style={quickMenuItem}
                          onClick={() => {
                            onRegularizaBlanqueo?.(menuEmitida.id, !menuEmitida.regulariza);
                            setMenuEmitida(null);
                          }}
                        >
                          {menuEmitida.regulariza ? "Quitar: ya no regulariza el blanqueo" : "Regulariza blanqueo (baja el conteo de IVA)"}
                        </button>
                      </QuickMenu>
                    )}
                  </div>}
                </details>
              </>
            )}
          </Panel>

          <Panel
            title={`Fichas por trabajo · evolucion y pendientes${
              jobBillingCards.length ? ` (${jobBillingCards.length})` : ""
            }`}
          >
            <div style={{ ...styles.calendarLegend, marginBottom: 10 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Semaforo level="verde" size={10} /> al dia
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Semaforo level="amarillo" size={10} /> falta facturar o cobrar
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Semaforo level="rojo" size={10} /> finalizado con pendientes
              </span>
              <span style={styles.muted}>Solo trabajos activos y cerrados con algo pendiente.</span>
            </div>

            {jobBillingCards.length === 0 ? (
              <div style={styles.calendarEmpty}>No hay trabajos con facturacion o cobranza pendiente.</div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 12,
                }}
              >
                {jobBillingCards.map((card) => {
                  const meta = getCompanyMeta(card.company);
                  const billedPctReal =
                    card.soldNetPrice > 0
                      ? Math.min(100, (card.invoicedNetReal / card.soldNetPrice) * 100)
                      : 0;
                  return (
                    <div
                      key={card.id}
                      style={{
                        border: "1px solid #e2e8f0",
                        borderLeft: `6px solid ${meta.primary}`,
                        borderRadius: 12,
                        padding: 12,
                        background: "#ffffff",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 999,
                              background: meta.primary,
                              display: "inline-block",
                              flex: "none",
                            }}
                          />
                          <strong>{meta.short}</strong>
                          <span style={{ fontWeight: 700 }}>{card.budgetNumber}</span>
                        </span>
                        <Semaforo level={card.semaphore.level} size={14} title={card.semaphore.label} ring />
                      </div>

                      <div style={{ fontSize: 12, color: "#334155", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {card.client || "Sin cliente"}
                        {card.project ? ` · ${card.project}` : ""}
                        <MarcaFinanciado job={card} />
                      </div>

                      {/* Facturado */}
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748b" }}>
                          <span>Facturado {pct(billedPctReal)} de {pct(card.billedPct)}</span>
                          <span>{money(card.invoicedNetReal)}</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: "#e2e8f0", overflow: "hidden", marginTop: 3 }}>
                          <div style={{ width: `${billedPctReal}%`, height: "100%", background: meta.primary }} />
                        </div>
                      </div>

                      {/* Cobrado */}
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#64748b" }}>
                          <span>Cobrado {pct(card.collectedPct)}</span>
                          <span>{money(card.collectedTotal)} / {money(card.valueToCollect)}</span>
                        </div>
                        {(card.valorUsd > 0 || card.collectedUsd > 0) && (
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#075985" }}>
                            <span>Cobrado en U$S</span>
                            <span>{money(card.collectedUsd, "USD")} / {money(card.valorUsd, "USD")}</span>
                          </div>
                        )}
                        <div style={{ height: 6, borderRadius: 999, background: "#e2e8f0", overflow: "hidden", marginTop: 3 }}>
                          <div style={{ width: `${card.collectedPct}%`, height: "100%", background: "#16a34a" }} />
                        </div>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {card.semaphore.needsInvoice && (
                          <span style={{ ...styles.statusPill, background: "#fef3c7", color: "#92400e", fontWeight: 700 }}>
                            Falta facturar {money(card.missingToInvoice)}
                          </span>
                        )}
                        {card.semaphore.needsCollect && (
                          <span style={{ ...styles.statusPill, background: "#fee2e2", color: "#991b1b", fontWeight: 700 }}>
                            Falta cobrar {textoSaldo(card, money)}
                          </span>
                        )}
                        {!card.semaphore.needsInvoice && !card.semaphore.needsCollect && (
                          <span style={{ ...styles.statusPill, background: "#dcfce7", color: "#166534", fontWeight: 700 }}>
                            Al dia
                          </span>
                        )}
                        <span style={{ ...styles.statusPill, background: "#f1f5f9", color: "#475569" }}>
                          {card.invoicesCount} fact · {card.paymentsCount} pagos
                        </span>
                      </div>

                      <ButtonLike
                        secondary
                        onClick={() => {
                          setSelectedApprovedJobId(card.id);
                          setActiveTab("aprobados");
                        }}
                      >
                        Abrir trabajo
                      </ButtonLike>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
          </div>

        </div>
  );
}
