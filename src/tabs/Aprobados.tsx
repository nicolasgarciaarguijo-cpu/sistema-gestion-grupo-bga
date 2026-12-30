import { ANCHO_FICHA } from "../ui/anchoFicha";
import React from "react";
import { SelectorCuenta } from "./CuentasPanel";
import { styles } from "../ui/styles";
import { describirTrabajo } from "../domain/jobDescription";
import { resumirMaterialesDelTrabajo } from "../domain/jobMaterials";
import {
  Panel,
  SemaforoResumen,
  Semaforo,
  MiniMetric,
  ButtonLike,
  TwoCol,
  Field,
  SummaryRow,
  FileDropButton,
  AmountInput,
  ColorTagToggle,
  PillD,
} from "../ui/primitives";
import {
  usePlanillaWidths, planillaWrap, planillaTable, colLabel, colDato, colFlexible,
  thEsquina, thColumna, thFlexible, tdNombre, tdDato, tdFlexible, PlanillaManija,
} from "../ui/planilla";
import { money, pct, formatDateDisplay, todayIso } from "../lib/format";
import { moneyToneColor } from "../ui/primitives";
import { jobPaymentMissing } from "../domain/completeness";
import { resolveAdvancePct } from "../domain/budgetTerms";
import { getPlanoSemaphore, isPlanoPending, comparePlanoUrgency, type PlanoTone } from "../domain/planos";
import { getInvoicingSemaphore } from "../domain/semaphores";
import { ESTADOS_TRABAJO, faltaDelEntregado, nombreEstado } from "../domain/estadoTrabajo";
import { RECUADRO_SALDO } from "../ui/recuadroSaldo";
import type { SemaphoreLevel } from "../ui/theme";
import { partesAdicional } from "../domain/adicionales";
import { totalesAdicionales, totalesCobranzas, totalesComisiones, totalesFacturas, totalesRetenciones } from "../domain/totalesTrabajo";
import { FichaRegistro, FechaDeFicha } from "../ui/FichaRegistro";
import { faltantesDeCobros } from "../domain/validaciones";
import { cobrosDe, faltaCobrarAlgo, nombreDelPlan, planDelCobro, planesDelTrabajo, resumenDelPlan, saldosAFinanciar, textoSaldo, type Financiacion } from "../domain/financiacion";
import { FichaFinanciacion, type PagoDeCuotaForm } from "../ui/FichaFinanciacion";
import { FichaDevolucion } from "../ui/FichaDevolucion";
import { devolucionesDe, netoPorFacturar, type Devolucion } from "../domain/devoluciones";
import { MarcaFinanciado } from "../ui/MarcaFinanciado";
import { camposFacturaEmitida } from "../ui/camposFacturaEmitida";
import {
  duplicadasDe,
  esRepartida,
  faltaDeFacturaEmitida,
  numeroDeFactura,
  puedeEmitirloElSistema,
  puntoDeVentaDeFactura,
  repartoDeFactura,
  textoDuplicada,
  textoFaltaFactura,
  textoReparto,
  tipoDeFactura,
  type FacturaEmitidaRef,
} from "../domain/facturaEmitida";

// % de facturacion real de un trabajo (neto facturado por facturas reales) contra el neto comprometido
// (soldNetPrice x billedPct). Devuelve el nivel del semaforo para el circulo verde/amarillo/rojo.
const jobInvoicingSem = (job: any) => {
  const invoicedNetReal = (job?.invoices || []).reduce(
    (acc: number, inv: any) => acc + Number(inv?.subtotal || 0),
    0
  );
  const billedNetTarget = Number(job?.soldNetPrice || 0) * (Number(job?.billedPct || 0) / 100);
  return getInvoicingSemaphore(invoicedNetReal, billedNetTarget);
};
import type { CompanyName, PrintMode, ApprovedJob } from "../domain/types";
import { FirmanteCelda } from "../ui/FirmanteSelect";

import NumInput from "../ui/NumInput";
// Tono del semaforo de planos -> nivel del componente Semaforo del sistema.
const PLANO_TONE_LEVEL: Record<PlanoTone, SemaphoreLevel> = {
  red: "rojo",
  yellow: "amarillo",
  green: "verde",
};
// Cantidad de material: numero es-AR sin decimales inutiles ("12", "3,5"). No es plata: sin simbolo.
const cantidadTexto = (n: number): string =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);

const planoDaysText = (days: number | null): string =>
  days === null
    ? "sin fecha de inicio"
    : days < 0
    ? `fabricacion empezo hace ${-days} d`
    : days === 0
    ? "fabricacion empieza hoy"
    : `faltan ${days} d para fabricar`;

type AprobadosTabProps = {
  // Factura a abrir al entrar (viene de Facturacion y cobranzas).
  abrirFacturaId?: number | null;
  onFacturaAbierta?: () => void;
  // Cuentas para elegir a donde entro cada cobro (ver domain/cuentas.ts).
  cuentas?: any[];
  // Borrar el trabajo entero (con sus pagos, facturas y comisiones). Pide confirmacion fuerte.
  onBorrarTrabajo?: (jobId: number) => void;
  jobSemaphoreSummary: any;
  approvedJobsSummary: any[];
  companyApprovedSections: any[];
  approvedJobsTimelineRows: any[];
  selectedApprovedJobId: number | null;
  selectedApprovedJob: any;
  getCompanyMeta: (company: CompanyName) => any;
  // Empresas a las que se puede mover un trabajo (para corregir una importación mal asignada).
  companyOptions?: Array<{ value: string; short?: string }>;
  // 14/11/2026: todas las facturas emitidas cargadas (de los trabajos y las de entre empresas), para
  // avisar si el mismo comprobante quedo cargado dos veces.
  refsFacturasEmitidas?: FacturaEmitidaRef[];
  clientesConocidos?: string[];
  getApprovedJobSourceLabel: (job: any) => string;
  getJobSemaphore: (job: any) => { level: SemaphoreLevel; label: string };
  setSelectedApprovedJobId: React.Dispatch<React.SetStateAction<number | null>>;
  createDirectApprovedJob: () => void;
  importLegacyApprovedJobs: () => void;
  exportPrint: (mode: PrintMode) => void;
  updateApprovedJob: (jobId: number, field: keyof ApprovedJob, value: string | number) => void;
  // Terminados de un ejercicio cerrado que hoy se esconden ("Ver ejercicio cerrado" los muestra).
  ocultarTerminado?: (job: any) => boolean;
  issuedInvoices: any[];
  updateIssuedInvoice: (id: number, field: any, value: any) => void;
  loadBudgetFromSnapshot: (snapshot: any, budgetId: any) => void;
  uploadApprovedJobWorkFiles: (jobId: number, kind: string, files: FileList | null) => void;
  removeApprovedJobWorkFile: (jobId: number, fileId: number) => void;
  confirmApprovedJobPlanos: (jobId: number, confirmed: boolean) => void;
  today: string;
  addInvoice: (jobId: number) => void;
  removeInvoice: (jobId: number, invoiceId: number) => void;
  emitInvoiceAfip: (jobId: number, invoiceId: number) => void;
  canEmitFacturas: boolean;
  updateInvoice: (jobId: number, invoiceId: number, field: string, value: string | number) => void;
  addPayment: (
    jobId: number,
    estado?: "realizado" | "estimado" | "inamovible",
    precargado?: { amount: number; administration: "blanco" | "negro"; paymentNumber?: string }
  ) => void;
  setPaymentEstado: (jobId: number, paymentId: number, estado: "realizado" | "estimado" | "inamovible") => void;
  // Financiaciones del saldo (29/12/2026; varias por trabajo). Guardar devuelve el id, o null si no se pudo.
  onGuardarFinanciacion?: (jobId: number, plan: Financiacion) => number | null;
  onQuitarFinanciacion?: (jobId: number, planId: number) => boolean;
  onGuardarPagoDeCuota?: (jobId: number, planId: number, pago: PagoDeCuotaForm) => boolean;
  // Devoluciones al cliente (30/12/2026): compra menos y se le devuelve plata.
  onGuardarDevolucion?: (jobId: number, d: Devolucion) => boolean;
  onBorrarDevolucion?: (jobId: number, id: number) => boolean;
  cotizacionReferencia?: number;
  // Guardar YA este trabajo en el servidor y verificarlo releyendolo.
  onGuardarTrabajo?: (jobId: number) => Promise<{ ok: boolean; texto: string }>;
  removePayment: (jobId: number, paymentId: number) => void;
  updatePayment: (
    jobId: number,
    paymentId: number,
    field: string,
    value: string | number | boolean
  ) => void;
  addAdditional: (jobId: number) => void;
  removeAdditional: (jobId: number, additionalId: number) => void;
  updateAdditional: (jobId: number, additionalId: number, field: string, value: string | number) => void;
  addDiscount: (jobId: number) => void;
  removeDiscount: (jobId: number, discountId: number) => void;
  updateDiscount: (jobId: number, discountId: number, field: string, value: string | number) => void;
  addCommissionPayment: (jobId: number) => void;
  removeCommissionPayment: (jobId: number, paymentId: number) => void;
  updateCommissionPayment: (jobId: number, paymentId: number, field: string, value: string | number) => void;
  addRetention: (jobId: number) => void;
  removeRetention: (jobId: number, retentionId: number) => void;
  updateRetention: (jobId: number, retentionId: number, field: string, value: string | number) => void;
  uploadApprovedJobFile: (jobId: number, section: string, itemId: number, file: File | null) => void;
  exportPaymentReceipt: (job: any, payment: any) => void;
  onClientSummary: (job: any) => void;
  // Abre el resumen de materiales en una pestana nueva, listo para "Guardar como PDF".
  onMaterialsSummary: (job: any) => void;
  // Fase 5: remitos del trabajo (salidas de stock y entregas al cliente).
  remitosDelTrabajo?: (job: any) => React.ReactNode;
  // Compras pendientes para fabricacion de este trabajo, con los dias que quedan (ver ui/ComprasPendientesTrabajo).
  comprasDelTrabajo?: (job: any) => React.ReactNode;
};

// Bloques que Nicolas pidio ocultar POR EL MOMENTO (2026-08-27). Se dejan en el codigo, no se
// borran: volver a mostrarlos es poner el flag en true. El tipo va explicito para que TypeScript no
// estreche a `false` y marque el JSX de adentro como inalcanzable.
const MOSTRAR_PLANOS_PENDIENTES: boolean = false;
const MOSTRAR_EVOLUCION_TRABAJOS: boolean = false;

// Plata sin cuenta que IMPORTA: la posterior a la apertura de las cuentas de su empresa (lo anterior ya está dentro
// del saldo de apertura y no mueve ninguna cuenta).
const sinCuentaQueCuenta = (cuentas: any[] | undefined, company: string, fecha?: string) => {
  const aperturas = (cuentas || []).filter((c) => c.company === company && c.fechaApertura).map((c) => String(c.fechaApertura)).sort();
  return !aperturas.length || !fecha || fecha > aperturas[0];
};
// Aviso de plata sin cuenta (no hay cuenta por defecto).
const avisoSinCuenta: React.CSSProperties = { border: "1px solid #fecaca", background: "#fef2f2", color: "#b91c1c", borderRadius: 8, padding: "6px 10px", fontSize: 12.5, fontWeight: 700, marginBottom: 8 };

export function AprobadosTab({
  cuentas,
  jobSemaphoreSummary,
  approvedJobsSummary,
  companyApprovedSections,
  approvedJobsTimelineRows,
  selectedApprovedJobId,
  selectedApprovedJob,
  ocultarTerminado,
  getCompanyMeta,
  companyOptions = [],
  refsFacturasEmitidas = [],
  clientesConocidos = [],
  getApprovedJobSourceLabel,
  getJobSemaphore,
  setSelectedApprovedJobId,
  createDirectApprovedJob,
  importLegacyApprovedJobs,
  exportPrint,
  updateApprovedJob,
  issuedInvoices,
  updateIssuedInvoice,
  loadBudgetFromSnapshot,
  uploadApprovedJobWorkFiles,
  removeApprovedJobWorkFile,
  confirmApprovedJobPlanos,
  today,
  addInvoice,
  removeInvoice,
  emitInvoiceAfip,
  canEmitFacturas,
  updateInvoice,
  addPayment,
  setPaymentEstado,
  onGuardarFinanciacion,
  onQuitarFinanciacion,
  onGuardarPagoDeCuota,
  onGuardarDevolucion,
  onBorrarDevolucion,
  cotizacionReferencia,
  onGuardarTrabajo,
  removePayment,
  updatePayment,
  addAdditional,
  removeAdditional,
  updateAdditional,
  addDiscount,
  removeDiscount,
  updateDiscount,
  addCommissionPayment,
  removeCommissionPayment,
  updateCommissionPayment,
  addRetention,
  removeRetention,
  updateRetention,
  uploadApprovedJobFile,
  exportPaymentReceipt,
  onClientSummary,
  onMaterialsSummary,
  remitosDelTrabajo,
  comprasDelTrabajo,
  onBorrarTrabajo,
  abrirFacturaId,
  onFacturaAbierta,
}: AprobadosTabProps) {
  // Menú contextual (click derecho) del cliente: resumen económico (falta facturar/cobrar/comisión).
  const [financiando, setFinanciando] = React.useState<{ jobId: number; planId: number | null } | null>(null); // planId null = una nueva
  const [devolviendo, setDevolviendo] = React.useState<{ jobId: number; id: number | null } | null>(null); // id null = una nueva
  const abrirFinanciacion = (job: any, planId?: number) => setFinanciando({ jobId: job.id, planId: planId ?? planesDelTrabajo(job)[0]?.id ?? null });
  const [ctxMenu, setCtxMenu] = React.useState<null | { x: number; y: number; job: any }>(null);
  // La ficha de la factura emitida del trabajo (la misma que Movimientos internos usa para las de entre
  // empresas): la fila solo muestra y todo se corrige adentro. 2026-11-14.
  const [fichaFactura, setFichaFactura] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (abrirFacturaId == null) return;
    setFichaFactura(abrirFacturaId);
    onFacturaAbierta?.();
  }, [abrirFacturaId]);
  // Cerrar el detalle con cobros a medio cargar queda bloqueado (domain/validaciones.faltantesDeCobros).
  const [avisoCierre, setAvisoCierre] = React.useState(0);
  const cerrarDetalle = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    setTimeout(() => {
      const job = ultimoTrabajo.current;
      if (job && faltantesDeCobros(job, todayIso()).length) setAvisoCierre((n) => n + 1);
      else {
        setAvisoCierre(0);
        setSelectedApprovedJobId(null);
      }
    }, 0);
  };
  const ultimoTrabajo = React.useRef<any>(null);
  const anchosAprobados = usePlanillaWidths("aprobados.principal", { label: 300, col: 118, colCompact: 90 });
  const anchosPlanos = usePlanillaWidths("aprobados.planos", { label: 280, col: 120, colCompact: 92 });
  const anchosLinea = usePlanillaWidths("aprobados.linea", { label: 300, col: 150, colCompact: 110 });
  const anchosMateriales = usePlanillaWidths("aprobados.materiales", { label: 360, col: 120, colCompact: 90 });
  // Resumen de materiales cotizados (solo cantidad y descripcion, por subpresupuesto). Se abre y se
  // cierra con el boton del detalle; arranca cerrado para no alargar la ficha del trabajo.
  const [verMateriales, setVerMateriales] = React.useState(false);
  // Un trabajo está TERMINADO cuando ya se cobró todo y la comisión está paga.
  const isJobDone = (job: any) =>
    !faltaCobrarAlgo(job) && Number(job.commissionPending || 0) <= 1;
  // FINALIZAR UN TRABAJO (Nicolas, 27/10/2026): antes de marcarlo, un cartel con lo que falta (factura, cobro, comision)
  // para decidir. Una diferencia chica en los cobros se puede cerrar como ARQUEO DE CAJA.
  const [finalizando, setFinalizando] = React.useState<any | null>(null);
  // Terminados (finalizado y sin pendientes): van a una seccion aparte, minimizada, por empresa.
  const [terminadosAbiertos, setTerminadosAbiertos] = React.useState<Set<string>>(new Set());
  const pedirFinalizar = (job: any) => setFinalizando(job);
  // DESGLOSE DEL BRUTO (Nicolas, 27/10/2026): al pasar el mouse o con click derecho, que diga el bruto partido en neto + IVA,
  // lo que falta facturar (neto + IVA) y lo que falta cobrar (blanco con IVA + negro).
  const desgloseTrabajo = (job: any) => {
    const iva = Number(job.snapshot?.params?.vatPct ?? 21) / 100;
    const ff = faltaFacturar(job);
    return {
      netoTotal: Number(job.soldNetPrice || 0) + Number(job.additionalsTotal || 0) - Number(job.discountsTotal || 0) - Number(job.valorMenosArs || 0),
      ivaTotal: Number(job.invoiceVatAmount || 0) + Number(job.additionalsVatPendiente || 0),
      bruto: Number(job.valueToCollect || 0),
      faltaFacturarNeto: ff,
      faltaFacturarIva: ff * iva,
      faltaCobrar: Number(job.remainingToPay || 0),
      faltaCobrarBlanco: Number(job.pendienteBlanco || 0),
      faltaCobrarNegro: Number(job.pendienteNegro || 0),
      iva,
    };
  };
  const textoDesglose = (job: any) => {
    const d = desgloseTrabajo(job);
    const lineas = [
      `${job.budgetNumber} · ${job.client}`,
      `Bruto a cobrar ${money(d.bruto)} = neto ${money(d.netoTotal)} + IVA ${money(d.ivaTotal)}`,
      d.faltaFacturarNeto > 1
        ? `Falta facturar ${money(d.faltaFacturarNeto + d.faltaFacturarIva)} = neto ${money(d.faltaFacturarNeto)} + IVA ${money(d.faltaFacturarIva)}`
        : "Facturación: OK",
      d.faltaCobrar > 1
        ? `Falta cobrar ${money(d.faltaCobrar)} = blanco ${money(d.faltaCobrarBlanco)} (neto ${money(d.faltaCobrarBlanco / (1 + d.iva))} + IVA ${money(d.faltaCobrarBlanco - d.faltaCobrarBlanco / (1 + d.iva))}) + negro ${money(d.faltaCobrarNegro)}`
        : Number(job.remainingToPayUsd || 0) > 1 ? "" : "Cobranza: OK",
      Number(job.remainingToPayUsd || 0) > 1 ? `Falta cobrar ${money(job.remainingToPayUsd, "USD")}` : "",
      ...planesDelTrabajo(job).map((f, _i, planes) => { const p = resumenDelPlan(f, cobrosDe(f, planes, job.payments), today); return `${nombreDelPlan(f, planes)}: ${p.pagadas} de ${p.cuotas} cuotas pagadas`; }),
      Number(job.commissionPending || 0) > 1 ? `Falta pagar comisión ${money(job.commissionPending)}` : "",
      "Click derecho: resumen y abrir ficha",
    ];
    return lineas.filter(Boolean).join("\n");
  };
  // Cuánto falta facturar (target por % facturado − lo ya facturado).
  const faltaFacturar = (job: any) => netoPorFacturar(job);

  // Trabajos con planos de fabricacion pendientes (sin planos o cargados sin confirmar), por urgencia.
  const planosPending = approvedJobsSummary
    .filter((job) => isPlanoPending(job))
    .map((job) => ({ job, sem: getPlanoSemaphore(job, today) }))
    .sort((a, b) => comparePlanoUrgency(a.sem, b.sem));
  return (
        <div style={styles.column}>
          {ctxMenu && (
            <>
              <div
                style={{ position: "fixed", inset: 0, zIndex: 60 }}
                onClick={() => setCtxMenu(null)}
                onContextMenu={(e) => { e.preventDefault(); setCtxMenu(null); }}
              />
              <div
                style={{
                  position: "fixed", left: Math.min(ctxMenu.x, window.innerWidth - 350), top: Math.min(ctxMenu.y, window.innerHeight - 330),
                  zIndex: 61, background: "#fff", border: "1px solid #cbd5e1", borderRadius: 10,
                  boxShadow: "0 16px 40px rgba(0,0,0,0.22)", padding: 12, width: 340, fontSize: 13,
                }}
              >
                <div style={{ fontWeight: 800, marginBottom: 6 }}>{ctxMenu.job.client}</div>
                <div style={{ ...styles.muted, marginBottom: 8 }}>Ppto {ctxMenu.job.budgetNumber} · resumen del cliente</div>
                {(() => {
                  const ff = faltaFacturar(ctxMenu.job);
                  const fc = Number(ctxMenu.job.remainingToPay || 0);
                  const fco = Number(ctxMenu.job.commissionPending || 0);
                  const rowc = (lbl: string, v: number) => (
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
                      <span>{lbl}</span>
                      <strong style={{ color: v > 1 ? "#dc2626" : "#16a34a" }}>{v > 1 ? money(v) : "✓ OK"}</strong>
                    </div>
                  );
                  const d = desgloseTrabajo(ctxMenu.job);
                  const detalle = (texto: string) => <div style={{ fontSize: 11.5, color: "#64748b", textAlign: "right", marginTop: -2 }}>{texto}</div>;
                  return (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
                        <span>Bruto a cobrar (c/IVA)</span>
                        <strong>{money(d.bruto)}</strong>
                      </div>
                      {detalle(`neto ${money(d.netoTotal)} + IVA ${money(d.ivaTotal)}`)}
                      {rowc("Falta facturar", ff > 1 ? ff + d.faltaFacturarIva : 0)}
                      {ff > 1 && detalle(`neto ${money(ff)} + IVA ${money(d.faltaFacturarIva)}`)}
                      {rowc("Falta cobrar", fc)}
                      {fc > 1 && detalle(`blanco ${money(d.faltaCobrarBlanco)} (neto ${money(d.faltaCobrarBlanco / (1 + d.iva))} + IVA ${money(d.faltaCobrarBlanco - d.faltaCobrarBlanco / (1 + d.iva))}) + negro ${money(d.faltaCobrarNegro)}`)}
                      {rowc("Falta pagar comisión", fco)}
                      <div style={{ borderTop: "1px solid #e2e8f0", marginTop: 6, paddingTop: 6, fontWeight: 700, color: ctxMenu.job.executionStatus === "finalizado" ? "#16a34a" : isJobDone(ctxMenu.job) ? "#16a34a" : "#b45309" }}>
                        {ctxMenu.job.executionStatus === "finalizado"
                          ? "✓ Completado"
                          : isJobDone(ctxMenu.job)
                          ? "● Listo para completar (marcalo en la ficha)"
                          : "⏳ Pendiente"}
                      </div>
                    </>
                  );
                })()}
                <ButtonLike onClick={() => { setSelectedApprovedJobId(ctxMenu.job.id); setCtxMenu(null); }} secondary>
                  Abrir ficha
                </ButtonLike>
                {ctxMenu.job.executionStatus !== "entregado" && ctxMenu.job.executionStatus !== "finalizado" && (
                  <ButtonLike onClick={() => { updateApprovedJob(ctxMenu.job.id, "executionStatus", "entregado"); setCtxMenu(null); }} secondary>
                    Marcar como entregado
                  </ButtonLike>
                )}
                {ctxMenu.job.executionStatus !== "finalizado" && (
                  <ButtonLike onClick={() => { pedirFinalizar(ctxMenu.job); setCtxMenu(null); }}>
                    Marcar como finalizado…
                  </ButtonLike>
                )}
                {onBorrarTrabajo && (
                  <button
                    type="button"
                    onClick={() => { const id = ctxMenu.job.id; setCtxMenu(null); onBorrarTrabajo(id); }}
                    style={{ marginTop: 6, width: "100%", border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}
                  >
                    🗑 Borrar trabajo
                  </button>
                )}
              </div>
            </>
          )}
          <Panel span="full" title="Semaforo de trabajos">
            <SemaforoResumen
              items={[
                { level: "verde", label: "Finalizados", value: String(jobSemaphoreSummary.verde) },
                { level: "amarillo", label: "En curso / pendientes", value: String(jobSemaphoreSummary.amarillo) },
                { level: "rojo", label: "Sin fecha de inicio", value: String(jobSemaphoreSummary.rojo) },
              ]}
            />
          </Panel>

          {MOSTRAR_PLANOS_PENDIENTES && (
            <Panel span="full" title="Planos de fabricacion pendientes">
              {planosPending.length === 0 ? (
                <div style={styles.empty}>
                  Todos los trabajos activos tienen los planos confirmados.
                </div>
              ) : (
                <div style={{ ...planillaWrap, ...anchosPlanos.vars }}>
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
                        Cliente · proyecto
                        <PlanillaManija
                          onMouseDown={(ev) => anchosPlanos.startResize(ev, "label")}
                          onDoubleClick={anchosPlanos.resetLabel}
                        />
                      </th>
                      <th style={thColumna}>
                        Inicio fabricación
                        <PlanillaManija
                          onMouseDown={(ev) => anchosPlanos.startResize(ev, "col")}
                          onDoubleClick={anchosPlanos.resetCol}
                        />
                      </th>
                      <th style={thColumna}>Cuenta regresiva</th>
                      <th style={thFlexible}>Planos · empresa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {planosPending.map(({ job, sem }) => (
                      <tr
                        key={job.id}
                        style={sem.overdue ? { background: "#fef2f2" } : undefined}
                        title="Click derecho: abrir la ficha del trabajo"
                        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY, job }); }}
                      >
                        <td
                          style={{
                            ...tdNombre, fontWeight: 400, background: "inherit",
                            boxShadow: `inset 4px 0 0 ${getCompanyMeta(job.company).primary}`,
                          }}
                          title={`${job.client} · ${job.project}`}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                            <Semaforo level={PLANO_TONE_LEVEL[sem.tone]} size={10} title={sem.label} />
                            <span>
                              <strong style={{ color: "inherit" }}>{job.client}</strong>{" "}
                              <span style={{ color: "#64748b" }}>{job.project}</span>
                            </span>
                          </span>
                        </td>
                        <td style={{ ...tdDato, color: "#475569" }}>{formatDateDisplay(job.startDate)}</td>
                        <td style={{ ...tdDato, fontWeight: 600, color: sem.overdue ? "#dc2626" : "#475569" }}>
                          {planoDaysText(sem.daysToStart)}
                        </td>
                        <td style={{ ...tdFlexible, color: "#64748b" }}>
                          {sem.level === "sin" ? "Sin planos" : `${sem.fileCount} archivo(s), sin confirmar`}
                          <span style={{ color: "#94a3b8" }}> · {getCompanyMeta(job.company).short}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
            </Panel>
          )}

    <Panel
      span="full"
      title="Trabajos aprobados por empresa"
      actions={
        <div style={styles.inlineActions}>
                <ButtonLike onClick={createDirectApprovedJob}>Nuevo trabajo directo</ButtonLike>
                {/* "Importar historicos BGA" ESCONDIDO (Nicolas, 14/11/2026): "ya no se va a usar nunca mas".
                    El importador sigue en App.tsx (importLegacyApprovedJobs) por si hubiera que volver a
                    correrlo alguna vez; de esa carga vienen los arrastres viejos tipo "A 352/365". */}
                <ButtonLike onClick={() => exportPrint("report-aprobados")} secondary>
                  Reporte
                </ButtonLike>
                <ButtonLike onClick={anchosAprobados.toggleCompacto} secondary>
                  {anchosAprobados.esCompacto ? "Ancho normal" : "Compacto"}
                </ButtonLike>
              </div>
            }
          >
            {approvedJobsSummary.length === 0 ? (
              <div style={styles.empty}>Todavia no hay trabajos aprobados.</div>
            ) : (
              <>
              {(() => {
                const pend = approvedJobsSummary.filter(
                  (j: any) => j.executionStatus === "finalizado" && !isJobDone(j)
                );
                if (pend.length === 0) return null;
                return (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", borderRadius: 8, padding: "8px 12px", marginBottom: 10, fontSize: 13 }}>
                    <strong>⚠ {pend.length} trabajo(s) figuran “finalizado” pero NO están cerrados</strong> (falta cobrar o pagar comisión).
                    Están marcados con ⚠ y fondo rojo en la lista: {pend.map((j: any) => j.budgetNumber).join(", ")}.
                  </div>
                );
              })()}
              <div style={{ ...planillaWrap, ...anchosAprobados.vars, maxHeight: "none" }}>
              <table className="planilla" style={planillaTable}>
                {/* Antes la ultima columna metia estado, facturado, planos, fechas y origen en un
                    solo renglon con flex-wrap: se leia todo apelmazado. Ahora cada cosa tiene su
                    columna, con su ancho y su alineacion. */}
                <colgroup>
                  <col style={colLabel} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colFlexible} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={thEsquina}>
                      Presupuesto · cliente
                      <PlanillaManija
                        onMouseDown={(ev) => anchosAprobados.startResize(ev, "label")}
                        onDoubleClick={anchosAprobados.resetLabel}
                      />
                    </th>
                    <th style={{ ...thColumna, textAlign: "right" }} title="Precio de venta sin IVA">
                      Neto s/IVA
                      <PlanillaManija
                        onMouseDown={(ev) => anchosAprobados.startResize(ev, "col")}
                        onDoubleClick={anchosAprobados.resetCol}
                      />
                    </th>
                    <th
                      style={{ ...thColumna, textAlign: "right" }}
                      title="Lo que hay que cobrar: neto + adicionales - descuentos + IVA facturado. Es la base de Cobrado y Saldo."
                    >
                      A cobrar c/IVA
                    </th>
                    <th style={{ ...thColumna, textAlign: "right" }} title="Plata efectivamente cobrada (con IVA)">Cobrado</th>
                    <th style={{ ...thColumna, textAlign: "right" }} title="A cobrar c/IVA - Cobrado">Saldo</th>
                    <th style={{ ...thColumna, textAlign: "right" }}>Comisión pend.</th>
                    <th style={thColumna}>Estado</th>
                    <th style={thColumna}>Facturado</th>
                    <th style={thColumna}>Planos</th>
                    <th style={thFlexible}>Aprobación → inicio → entrega</th>
                  </tr>
                </thead>
                <tbody>
                  {companyApprovedSections.map((group) => (
                    <React.Fragment key={group.value}>
                      <tr>
                        <td colSpan={10} style={styles.sectionCell}>
                          <div
                            style={{
                              ...styles.sectionHeader,
                              background: group.soft,
                              color: group.primary,
                              borderColor: group.primary,
                            }}
                          >
                            {group.short} · {group.value}
                          </div>
                        </td>
                      </tr>
                      <tr style={{ display: "none" }}>
                        <td>
                          <style>{FILA_TERMINADA_CSS}</style>
                        </td>
                      </tr>
                      {(() => {
                      const fila = (job: any) => {
                        const finalizado = job.executionStatus === "finalizado";
                        const done = isJobDone(job);
                        // finalizado Y realmente cerrado (a cobrar 0 + comisión paga) → CELESTE.
                        // Antes era gris y se confundía con el resto; Nicolás lo quiere de un vistazo.
                        const completado = finalizado && done;
                        // finalizado PERO con pendientes (a cobrar o comisión) → NO se esconde: alerta.
                        const finalizadoPendiente = finalizado && !done;
                        // en curso pero ya cobrado todo → listo para cerrar.
                        const listo = done && !finalizado;
                        // entregado e instalado, con plata pendiente: naranja y el saldo recuadrado (Nicolas, 26/12/2026).
                        const faltaEntregado = job.executionStatus === "entregado" ? faltaDelEntregado({ faltaFacturar: faltaFacturar(job), faltaCobrar: Number(job.remainingToPay || 0), faltaCobrarUsd: Number(job.remainingToPayUsd || 0) }) : "";
                        return (
                        <tr
                          key={job.id}
                          // Completo y finalizado: ademas del celeste, la fila va TACHADA con una linea suave
                          // (se leen numeros y letras igual). Nicolas, 2026-10-14. Regla CSS al pie del archivo.
                          className={completado ? "fila-trabajo-terminado" : undefined}
                          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY, job }); }}
                          title={(finalizadoPendiente ? "⚠ Figura finalizado pero falta algo\n" : "") + textoDesglose(job)}
                          style={
                            completado
                              ? { background: "#dbeafe", color: "#075985" }
                              : finalizadoPendiente
                              ? { background: "#fef2f2", color: "#991b1b" }
                              : faltaEntregado
                              ? { background: "#fff7ed" }
                              : listo
                              ? styles.rowGreen
                              : undefined
                          }
                        >
                          <td
                            style={{
                              ...tdNombre, fontWeight: 400, background: "inherit",
                              boxShadow: finalizadoPendiente ? "inset 3px 0 0 #dc2626" : faltaEntregado ? "inset 4px 0 0 #ea580c" : undefined,
                            }}
                            title={`${job.budgetNumber} · ${job.client}`}
                          >
                            <strong style={{ color: "inherit" }}>
                              {completado ? (
                                <span style={{ color: "#0284c7", fontSize: 14, fontWeight: 800 }}>✓ </span>
                              ) : finalizadoPendiente ? "⚠ " : listo ? "● " : ""}
                              {job.isUpdate ? `${job.budgetNumber} · Act. ${job.revisionNumber - 1}` : job.budgetNumber}
                            </strong>{" "}
                            {job.client}
                            <MarcaFinanciado job={job} />
                          </td>
                          <td style={{ ...tdDato, textAlign: "right", color: "#64748b" }}>{money(job.soldNetPrice)}</td>
                          <td style={{ ...tdDato, textAlign: "right", fontWeight: 600 }}>{money(job.valueToCollect)}</td>
                          <td style={{ ...tdDato, textAlign: "right", color: moneyToneColor("in") }}>{money(job.collectedTotal)}</td>
                          <td
                            style={{
                              ...tdDato, textAlign: "right", fontWeight: 700,
                              color: faltaCobrarAlgo(job) ? "#b45309" : "#166534",
                            }}
                          >
                            {faltaEntregado && faltaCobrarAlgo(job)
                              ? <span data-saldo-entregado={job.id} style={RECUADRO_SALDO}>{textoSaldo(job, money)}</span>
                              : textoSaldo(job, money)}
                          </td>
                          <td style={{ ...tdDato, textAlign: "right", color: moneyToneColor("out") }}>
                            {money(job.commissionPending)}
                          </td>
                          <td style={{ ...tdDato, color: "#64748b" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                              {(() => {
                                const sj = getJobSemaphore(job);
                                return <Semaforo level={sj.level} size={10} title={sj.label} />;
                              })()}
                              <span title={faltaEntregado || undefined} style={faltaEntregado ? { color: "#9a3412", fontWeight: 700 } : undefined}>{nombreEstado(job.executionStatus)}{faltaEntregado && <span style={{ display: "block", whiteSpace: "normal", fontSize: 10.5, lineHeight: 1.1 }}>{faltaEntregado}</span>}</span>
                            </span>
                          </td>
                          <td style={{ ...tdDato, color: "#64748b" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                              {(() => {
                                const sem = jobInvoicingSem(job);
                                return <Semaforo level={sem.level} size={10} title={sem.label} />;
                              })()}
                              <span>{pct(job.billedPct)}</span>
                            </span>
                          </td>
                          <td style={{ ...tdDato, color: "#64748b" }}>
                            {(() => {
                              const ps = getPlanoSemaphore(job, today);
                              return (
                                <span
                                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                                  title={`${ps.label}${ps.daysToStart !== null ? " · " + planoDaysText(ps.daysToStart) : ""}`}
                                >
                                  <Semaforo level={PLANO_TONE_LEVEL[ps.tone]} size={10} title={ps.label} />
                                  <span>
                                    {ps.level === "listo" ? "listos" : ps.level === "proceso" ? "sin confirmar" : "sin planos"}
                                  </span>
                                </span>
                              );
                            })()}
                          </td>
                          <td style={{ ...tdFlexible, color: "#94a3b8" }} title={getApprovedJobSourceLabel(job)}>
                            {formatDateDisplay(job.approvalDate)} → {formatDateDisplay(job.startDate)} →{" "}
                            {formatDateDisplay(job.estimatedDeliveryDate)}
                          </td>
                        </tr>
                        );
                      };
                      const esTerminado = (j: any) => j.executionStatus === "finalizado" && isJobDone(j);
                      const terminados = group.items.filter((j: any) => esTerminado(j) && !ocultarTerminado?.(j));
                      const abiertos = terminadosAbiertos.has(group.value);
                      return (
                        <>
                          {group.items.filter((j: any) => !esTerminado(j)).map(fila)}
                          {terminados.length > 0 && (
                            <tr
                              style={{ cursor: "pointer" }}
                              onClick={() =>
                                setTerminadosAbiertos((prev) => {
                                  const n = new Set(prev);
                                  if (n.has(group.value)) n.delete(group.value);
                                  else n.add(group.value);
                                  return n;
                                })
                              }
                            >
                              <td colSpan={10} style={{ ...tdNombre, background: "#f0f9ff", color: "#075985", fontWeight: 800, fontSize: 12.5 }}>
                                {abiertos ? "▾" : "▸"} Terminados ({terminados.length}) · {abiertos ? "click para minimizar" : "click para ver"}
                              </td>
                            </tr>
                          )}
                          {abiertos && terminados.map(fila)}
                        </>
                      );
                      })()}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
              </div>
              </>
            )}
          </Panel>

          {MOSTRAR_EVOLUCION_TRABAJOS && (
            <Panel title="Evolucion de trabajos" span="full">
              {approvedJobsTimelineRows.length === 0 ? (
                <div style={styles.empty}>Todavia no hay trabajos aprobados para mostrar en la linea de tiempo.</div>
              ) : (
                <div style={{ ...planillaWrap, ...anchosLinea.vars }}>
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
                        Presupuesto · cliente
                        <PlanillaManija
                          onMouseDown={(ev) => anchosLinea.startResize(ev, "label")}
                          onDoubleClick={anchosLinea.resetLabel}
                        />
                      </th>
                      <th style={thColumna}>
                        Tiempo
                        <PlanillaManija
                          onMouseDown={(ev) => anchosLinea.startResize(ev, "col")}
                          onDoubleClick={anchosLinea.resetCol}
                        />
                      </th>
                      <th style={thColumna}>Avance</th>
                      <th style={thFlexible}>Fechas · compras</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvedJobsTimelineRows.map((row) => {
                      const companyMetaRow = getCompanyMeta(row.company);
                      return (
                        <tr key={`timeline-${row.id}`}>
                          <td
                            style={{ ...tdNombre, fontWeight: 400, boxShadow: `inset 4px 0 0 ${companyMetaRow.primary}` }}
                            title={`${row.budgetNumber} · ${row.client}`}
                          >
                            <strong style={{ color: "#0f172a" }}>
                              {row.isUpdate ? `${row.budgetNumber} · Act. ${row.revisionNumber - 1}` : row.budgetNumber}
                            </strong>{" "}
                            <span style={{ color: "#475569" }}>{row.client}</span>
                          </td>
                          <td style={{ ...tdDato, padding: "2px 6px" }}>
                            <div style={styles.timelineBlock}>
                              <div style={styles.timelineLabel}>{row.elapsedDays} / {row.totalDays} dias</div>
                              <div style={styles.ganttTrack}>
                                <div
                                  style={{ ...styles.ganttFill, width: `${row.timeProgressPct}%`, background: companyMetaRow.primary }}
                                />
                              </div>
                            </div>
                          </td>
                          <td style={{ ...tdDato, padding: "2px 6px" }}>
                            <div style={styles.timelineBlock}>
                              <div style={styles.timelineLabel}>{nombreEstado(row.executionStatus)}</div>
                              <div style={styles.ganttTrack}>
                                <div
                                  style={{
                                    ...styles.ganttFill,
                                    width: `${row.statusProgressPct}%`,
                                    background:
                                      row.executionStatus === "finalizado"
                                        ? "#166534"
                                        : row.executionStatus === "en_curso"
                                        ? companyMetaRow.primary
                                        : "#92400e",
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td style={{ ...tdFlexible, color: "#64748b" }}>
                            {formatDateDisplay(row.start)} → {formatDateDisplay(row.end)}
                            <span style={{ color: "#cbd5e1" }}> · </span>
                            <span
                              style={{ fontWeight: 700, color: row.materialMissingCount > 0 ? "#ca8a04" : "#166534" }}
                            >
                              {row.materialMissingCount > 0 ? `${row.materialMissingCount} faltantes` : "compras completas"}
                            </span>
                            <span style={{ color: "#94a3b8" }}> · {companyMetaRow.short}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              )}
            </Panel>
          )}

          {selectedApprovedJob && (
            <div
              onClick={cerrarDetalle}
              style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 70, display: "flex", alignItems: "flex-start", justifyContent: "center", overflowY: "auto", padding: "40px 12px" }}
            >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: "#ffffff", borderRadius: 12, width: ANCHO_FICHA, padding: 6, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}
            >
            {/* Afuera del bloque Facturacion: asi se abre aunque ese bloque este plegado. */}
                  {fichaFactura != null &&
                    (() => {
                      const invoice = selectedApprovedJob.invoices.find((x: any) => x.id === fichaFactura);
                      if (!invoice) return null;
                      const falta = faltaDeFacturaEmitida(invoice as any);
                      const repetidas = duplicadasDe(
                        { ...(invoice as any), id: invoice.id, origen: "trabajo", donde: `el trabajo ${selectedApprovedJob.budgetNumber}` },
                        refsFacturasEmitidas
                      );
                      return (
                        <FichaRegistro
                          titulo={`Factura emitida · trabajo ${selectedApprovedJob.budgetNumber}`}
                          subtitulo="Los datos son los que trae el listado de ARCA: con eso la factura se cruza contra ARCA y no queda ninguna perdida ni repetida."
                          valores={{ ...(invoice as any), currency: (invoice as any).currency || "ARS" }}
                          campos={camposFacturaEmitida({ clientes: clientesConocidos })}
                          empresas={companyOptions as any}
                          onCambiar={(key, valor) => updateInvoice(selectedApprovedJob.id, invoice.id, key as any, valor)}
                          onCerrar={() => setFichaFactura(null)}
                          pie={
                            <div style={{ display: "grid", gap: 8 }}>
                              {repetidas.length > 0 &&
                                (() => {
                                  const yo = { ...(invoice as any), id: invoice.id, origen: "trabajo" as const, donde: `el trabajo ${selectedApprovedJob.budgetNumber}` };
                                  const reparto = repartoDeFactura(yo, refsFacturasEmitidas);
                                  if (esRepartida(invoice as any, repetidas) && reparto)
                                    return (
                                      <div style={{ color: "#166534", fontWeight: 700, fontSize: 12.5 }}>
                                        ✔ {textoReparto(reparto, money)}
                                      </div>
                                    );
                                  return (
                                    <div style={{ color: "#b91c1c", fontWeight: 700, fontSize: 12.5 }}>
                                      {textoDuplicada(repetidas)}
                                      <div style={{ fontWeight: 600, color: "#7f1d1d" }}>
                                        Si son dos trabajos facturados juntos, dejá en cada uno su parte y marcá «Es un comprobante
                                        repartido entre varios trabajos» acá arriba.
                                      </div>
                                    </div>
                                  );
                                })()}
                              {falta.length > 0 && (
                                <div style={{ color: "#b45309", fontWeight: 700, fontSize: 12.5 }}>{textoFaltaFactura(falta)}</div>
                              )}
                              <div
                                style={{
                                  padding: "8px 10px", borderRadius: 8,
                                  background: invoice.afipCae ? "#f0fdf4" : "#eff6ff",
                                  border: `1px solid ${invoice.afipCae ? "#bbf7d0" : "#bfdbfe"}`,
                                }}
                              >
                                {invoice.afipCae ? (
                                  <div style={{ fontSize: 13, color: "#166534" }}>
                                    ✅ Emitida en AFIP{invoice.afipEnv === "homo" ? " (homologacion)" : ""} · CAE{" "}
                                    <strong>{invoice.afipCae}</strong> · vto {invoice.afipCaeVto} · N°{" "}
                                    {String(invoice.afipPtoVta ?? 0).padStart(4, "0")}-
                                    {String(invoice.afipCbteNro ?? 0).padStart(8, "0")}
                                  </div>
                                ) : canEmitFacturas && puedeEmitirloElSistema(invoice as any) ? (
                                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                    <ButtonLike onClick={() => emitInvoiceAfip(selectedApprovedJob.id, invoice.id)}>
                                      Emitir en AFIP (homologacion)
                                    </ButtonLike>
                                    <span style={styles.muted}>
                                      {tipoDeFactura(invoice as any) || "elegí el tipo"} · el sistema pide confirmacion antes de emitir.
                                    </span>
                                  </div>
                                ) : canEmitFacturas ? (
                                  <span style={styles.muted}>
                                    El facturador del sistema emite por ahora <strong>Factura A, B y C</strong>. Para
                                    {" "}{tipoDeFactura(invoice as any) || "este tipo"} emitila en ARCA y cargá acá el número.
                                  </span>
                                ) : (
                                  <span style={styles.muted}>
                                    La emision en AFIP se hace desde la solapa "Emitir facturas" (requiere permiso).
                                  </span>
                                )}
                                {invoice.afipError ? (
                                  <div style={{ color: "#dc2626", marginTop: 4, fontSize: 12 }}>⚠️ {invoice.afipError}</div>
                                ) : null}
                              </div>
                              <div style={styles.uploadActions}>
                                <label style={styles.buttonLikeLabel}>
                                  Cargar factura digital
                                  <input
                                    type="file"
                                    style={{ display: "none" }}
                                    onChange={(e) =>
                                      uploadApprovedJobFile(selectedApprovedJob.id, "invoices", invoice.id, e.target.files?.[0] || null)
                                    }
                                  />
                                </label>
                                {invoice.attachmentName && <div style={styles.fileName}>{invoice.attachmentName}</div>}
                              </div>
                              <div>
                                <button
                                  style={styles.smallBtn}
                                  onClick={() => {
                                    removeInvoice(selectedApprovedJob.id, invoice.id);
                                    setFichaFactura(null);
                                  }}
                                >
                                  Quitar factura
                                </button>
                              </div>
                            </div>
                          }
                        />
                      );
                    })()}
            <Panel abierto
              title={`Detalle ${selectedApprovedJob.isUpdate ? `${selectedApprovedJob.budgetNumber} · Act. ${selectedApprovedJob.revisionNumber - 1}` : selectedApprovedJob.budgetNumber}`}
              green={selectedApprovedJob.executionStatus === "finalizado"}
              actions={
                <>
                  <MarcaFinanciado job={selectedApprovedJob} onClick={() => abrirFinanciacion(selectedApprovedJob)} />
                  {onGuardarTrabajo && (
                    <BotonGuardarTrabajo
                      key={selectedApprovedJob.id}
                      onGuardar={() => onGuardarTrabajo(selectedApprovedJob.id)}
                    />
                  )}
                  <ButtonLike
                    onClick={() => setVerMateriales((prev) => !prev)}
                    secondary={verMateriales}
                  >
                    {verMateriales ? "Ocultar materiales" : "Resumen de materiales"}
                  </ButtonLike>
                  <ButtonLike onClick={() => onMaterialsSummary(selectedApprovedJob)}>
                    Exportar materiales (PDF)
                  </ButtonLike>
                  <ButtonLike onClick={() => onClientSummary(selectedApprovedJob)}>
                    Resumen para el cliente
                  </ButtonLike>
                  {onBorrarTrabajo && (
                    <button
                      type="button"
                      title="Borrar el trabajo con sus pagos, facturas y comisiones"
                      onClick={() => onBorrarTrabajo(selectedApprovedJob.id)}
                      style={{ border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}
                    >
                      🗑 Borrar trabajo
                    </button>
                  )}
                  <ButtonLike onClick={cerrarDetalle} secondary>
                    {faltantesDeCobros(selectedApprovedJob as any, todayIso()).length ? "🔒 Cerrar detalle" : "Cerrar detalle"}
                  </ButtonLike>
                </>
              }
            >
              {(() => {
                ultimoTrabajo.current = selectedApprovedJob;
                const faltan = faltantesDeCobros(selectedApprovedJob as any, todayIso());
                if (!faltan.length) return null;
                return (
                  <div
                    key={avisoCierre}
                    data-bloqueo-trabajo
                    style={{ marginBottom: 10, fontSize: 13, color: "#991b1b", background: "#fef2f2", border: `${avisoCierre ? 2 : 1}px solid ${avisoCierre ? "#dc2626" : "#fecaca"}`, borderRadius: 8, padding: "8px 12px", animation: avisoCierre ? "fichaBloqueo 0.4s" : undefined }}
                  >
                    <style>{"@keyframes fichaBloqueo{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}"}</style>
                    <strong>{avisoCierre ? "No se puede cerrar el trabajo hasta completar los cobros: " : "Para cerrar el trabajo falta completar: "}</strong>
                    {faltan.join(" · ")}
                  </div>
                );
              })()}
              <div style={styles.metricGrid}>
                {companyOptions.length > 1 ? (
                  <div style={{ display: "flex", alignItems: "baseline", gap: 12, padding: "3px 0" }}>
                    <span style={{ fontSize: 12.5, color: "#64748b", minWidth: 120, flexShrink: 0 }}>Empresa</span>
                    <select
                      style={{ ...styles.input, width: "auto", fontWeight: 800, padding: "2px 6px" }}
                      value={selectedApprovedJob.company}
                      title="Si el trabajo quedó en la empresa equivocada (por ejemplo, por una importación), corregilo acá."
                      onChange={(e) => {
                        const destino = e.target.value;
                        if (destino === selectedApprovedJob.company) return;
                        const ok = window.confirm(
                          `¿Pasar el presupuesto ${selectedApprovedJob.budgetNumber} (${selectedApprovedJob.client}) ` +
                            `de ${getCompanyMeta(selectedApprovedJob.company).short} a ${destino}?\n\n` +
                            `El trabajo, sus pagos y su comisión pasan a contar en la empresa nueva.`
                        );
                        if (ok) updateApprovedJob(selectedApprovedJob.id, "company", destino);
                      }}
                    >
                      {companyOptions.map((c) => (
                        <option key={c.value} value={c.value}>{c.short || c.value}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <MiniMetric label="Empresa" value={getCompanyMeta(selectedApprovedJob.company).short} />
                )}
                <MiniMetric label="Origen" value={getApprovedJobSourceLabel(selectedApprovedJob)} />
                <MiniMetric label="Cliente" value={selectedApprovedJob.client} />
                <MiniMetric label="Aprobacion" value={formatDateDisplay(selectedApprovedJob.approvalDate)} />
                <MiniMetric label="Entrega" value={formatDateDisplay(selectedApprovedJob.deliveryDate)} />
                <MiniMetric label="Neto presup. (s/IVA)" value={money(selectedApprovedJob.soldNetPrice)} />
                <MiniMetric label="Comision pendiente" value={money(selectedApprovedJob.commissionPending)} tone="out" />
              </div>

              <div style={styles.grid2}>
                <Panel
                  title="Gestion del trabajo"
                  nested
                  actions={
                    <ButtonLike
                      onClick={() =>
                        loadBudgetFromSnapshot(
                          selectedApprovedJob.snapshot,
                          selectedApprovedJob.budgetId
                        )
                      }
                      secondary
                    >
                      Editar cotizacion
                    </ButtonLike>
                  }
                >
                  {(() => {
                    const d = describirTrabajo(selectedApprovedJob);
                    if (d.vacio) return null;
                    return (
                      <div style={{ ...styles.noticeBox, marginBottom: 12 }}>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>Qué se hizo</div>
                        {d.descripcion && <div style={{ marginBottom: 4 }}>{d.descripcion}</div>}
                        {d.alcance && (
                          <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>{d.alcance}</div>
                        )}
                        {d.bloques.length > 0 && (
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            {d.bloques.map((b, i) => (
                              <div key={`${b.titulo}-${i}`} style={{ fontSize: 12 }}>
                                <strong>{b.titulo}</strong>
                                {b.cantidad > 1 && <strong> ×{b.cantidad}</strong>}
                                {b.moneda === "USD" && <span style={{ color: "#0f766e" }}> (U$S)</span>}
                                {b.descripcion ? <span style={{ color: "#475569" }}> — {b.descripcion}</span> : null}
                              </div>
                            ))}
                          </div>
                        )}
                        {d.notas && (
                          <div style={{ fontSize: 12, color: "#b45309", marginTop: 6 }}>Nota: {d.notas}</div>
                        )}
                      </div>
                    );
                  })()}
                  <TwoCol>
                    <Field label="Fecha aprobacion">
                      <input
                        style={styles.input}
                        type="date" min="2015-01-01" max="2100-12-31"
                        value={selectedApprovedJob.approvalDate}
                        onChange={(e) =>
                          updateApprovedJob(selectedApprovedJob.id, "approvalDate", e.target.value)
                        }
                      />
                    </Field>
                    <Field label="Fecha inicio">
                      <input
                        style={styles.input}
                        type="date" min="2015-01-01" max="2100-12-31"
                        value={selectedApprovedJob.startDate}
                        onChange={(e) =>
                          updateApprovedJob(selectedApprovedJob.id, "startDate", e.target.value)
                        }
                      />
                    </Field>
                    <Field label="Plazo">
                      <input
                        style={styles.input}
                        value={selectedApprovedJob.deliveryTerm}
                        onChange={(e) =>
                          updateApprovedJob(selectedApprovedJob.id, "deliveryTerm", e.target.value)
                        }
                      />
                    </Field>
                    <Field label="Fecha entrega">
                      <input
                        style={styles.input}
                        type="date" min="2015-01-01" max="2100-12-31"
                        value={selectedApprovedJob.deliveryDate}
                        onChange={(e) =>
                          updateApprovedJob(selectedApprovedJob.id, "deliveryDate", e.target.value)
                        }
                      />
                    </Field>
                    <Field label="% facturado">
                      <NumInput
                        style={styles.input}
                        value={selectedApprovedJob.billedPct}
                        onChange={(e) =>
                          updateApprovedJob(selectedApprovedJob.id, "billedPct", Number(e.target.value))
                        }
                      />
                    </Field>
                    <Field label="% anticipo">
                      <NumInput
                        style={styles.input}
                        value={resolveAdvancePct(
                          selectedApprovedJob.advancePct,
                          selectedApprovedJob.snapshot?.budget?.paymentTerms || ""
                        )}
                        onChange={(e) =>
                          updateApprovedJob(
                            selectedApprovedJob.id,
                            "advancePct",
                            Math.max(0, Math.min(100, Number(e.target.value)))
                          )
                        }
                      />
                    </Field>
                    <Field label="Estado">
                      <select
                        style={styles.input}
                        value={selectedApprovedJob.executionStatus}
                        onChange={(e) =>
                          e.target.value === "finalizado"
                            ? pedirFinalizar(selectedApprovedJob)
                            : updateApprovedJob(selectedApprovedJob.id, "executionStatus", e.target.value)
                        }
                      >
                        {ESTADOS_TRABAJO.map((e) => <option key={e.valor} value={e.valor}>{e.nombre}</option>)}
                      </select>
                    </Field>
                    <Field label="Neto acordado ($)">
                      <AmountInput
                        style={styles.input}
                        value={selectedApprovedJob.soldNetPrice}
                        onChange={(n) =>
                          updateApprovedJob(selectedApprovedJob.id, "soldNetPrice", n)
                        }
                      />
                    </Field>
                    <Field label="Neto acordado (U$S)">
                      <AmountInput
                        style={styles.input}
                        value={selectedApprovedJob.soldNetPriceUsd || 0}
                        onChange={(n) =>
                          updateApprovedJob(selectedApprovedJob.id, "soldNetPriceUsd", n)
                        }
                      />
                    </Field>
                  </TwoCol>
                  <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>
                    Editá el neto para cerrar un valor acordado. Poné todo el neto en U$S (y $ en 0)
                    para dolarizar el presupuesto completo, o combiná ambas monedas.
                  </div>
                  <Field label="Notas">
                    <textarea
                      style={styles.textarea}
                      value={selectedApprovedJob.notes}
                      onChange={(e) =>
                        updateApprovedJob(selectedApprovedJob.id, "notes", e.target.value)
                      }
                    />
                  </Field>
                </Panel>

                <Panel title="Resumen economico" nested>
                  {(selectedApprovedJob.avisosFacturacion || []).length > 0 && (
                    <div style={{ background: "#fff7ed", border: "1px solid #fdba74", borderRadius: 8, padding: "8px 10px", marginBottom: 8, fontSize: 12.5, color: "#9a3412" }}>
                      <strong>⚠ Hay que acomodar las facturas</strong> (lo que se cobra no cambia: sale del % acordado)
                      <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                        {(selectedApprovedJob.avisosFacturacion || []).map((x: string) => <li key={x}>{x}</li>)}
                      </ul>
                    </div>
                  )}
                  <div style={styles.resumenEnColumnas}>
                  <SummaryRow label="Neto presupuesto (s/IVA)" value={money(selectedApprovedJob.soldNetPrice)} />
                  <SummaryRow label="Descuentos" value={money(selectedApprovedJob.totalDiscountAmount)} />
                  <SummaryRow label="% facturado" value={pct(selectedApprovedJob.billedPct)} />
                  {(() => {
                    const sem = jobInvoicingSem(selectedApprovedJob);
                    const invoicedNetReal = (selectedApprovedJob.invoices || []).reduce(
                      (a: number, i: any) => a + Number(i?.subtotal || 0),
                      0
                    );
                    const target =
                      Number(selectedApprovedJob.soldNetPrice || 0) *
                      (Number(selectedApprovedJob.billedPct || 0) / 100);
                    const missing = Math.max(0, target - invoicedNetReal);
                    return (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Semaforo level={sem.level} size={14} title={sem.label} /> Estado facturacion
                        </span>
                        <span style={{ fontWeight: 600 }}>
                          {sem.level === "verde" ? "OK" : `falta facturar ${money(missing)}`}
                        </span>
                      </div>
                    );
                  })()}
                  <SummaryRow label="Neto facturado (s/IVA)" value={money(selectedApprovedJob.billedNet)} />
                  <SummaryRow label="Circuito negro" value={money(selectedApprovedJob.blackNet)} />
                  <SummaryRow label={`IVA 21% (sobre el ${pct(selectedApprovedJob.billedPct)} acordado)`} value={money(selectedApprovedJob.invoiceVatAmount)} />
                  <SummaryRow label="Bruto facturado (c/IVA)" value={money(selectedApprovedJob.billedGross)} />
                  <SummaryRow
                    label="Adicionales blanco (neto)"
                    value={money(selectedApprovedJob.additionalsWhiteNet || 0)}
                    color="blanco"
                  />
                  {(selectedApprovedJob.additionalsVatPendiente || 0) > 0.5 && (
                    <SummaryRow
                      label="IVA adicionales sin facturar (suma a cobrar)"
                      value={money(selectedApprovedJob.additionalsVatPendiente || 0)}
                    />
                  )}
                  {(selectedApprovedJob.additionalsBlackNet || 0) > 0 && (
                    <SummaryRow
                      label="Adicionales negro"
                      value={money(selectedApprovedJob.additionalsBlackNet || 0)}
                      color="negro"
                    />
                  )}
                  {(selectedApprovedJob.discountsTotal || 0) > 0 && (
                    <SummaryRow
                      label="Descuentos"
                      value={"- " + money(selectedApprovedJob.discountsTotal || 0)}
                      tone="out"
                    />
                  )}
                  {(selectedApprovedJob.valorMenosArs || 0) > 0 && (
                    <SummaryRow label="Lo que dejó de comprar (devolución)" value={"- " + money(selectedApprovedJob.valorMenosArs)} tone="out" />
                  )}
                  {planesDelTrabajo(selectedApprovedJob).length > 0 && (
                    <SummaryRow label="Valor sin financiar (c/IVA)" value={money(selectedApprovedJob.valorSinFinanciar)} />
                  )}
                  <SummaryRow
                    label={planesDelTrabajo(selectedApprovedJob).length ? "Valor a cobrar en $ con la financiación" : "Valor a cobrar (c/IVA)"}
                    value={money(selectedApprovedJob.valueToCollect)}
                    strong
                  />
                  <SummaryRow
                    label={`Anticipo a cobrar (${pct(selectedApprovedJob.anticipoPctResolved)} del neto)`}
                    value={money(selectedApprovedJob.anticipoToCharge)}
                  />
                  <SummaryRow
                    label={`  Anticipo blanco (lo facturado + su IVA)`}
                    value={money(selectedApprovedJob.anticipoBlanco || 0)}
                    color="blanco"
                  />
                  <SummaryRow
                    label={`  Anticipo negro (el resto del anticipo, sin factura)`}
                    value={money(selectedApprovedJob.anticipoNegro || 0)}
                    color="negro"
                  />
                  <SummaryRow label="Saldo después del anticipo (lo acordado)" value={money(selectedApprovedJob.saldoToCharge)} />
                  <SummaryRow
                    label="Cobrado (plata)"
                    value={money(Number(selectedApprovedJob.collectedTotal || 0) - Number(selectedApprovedJob.retentionsTotal || 0))}
                    tone="in"
                  />
                  {(selectedApprovedJob.devueltoArs || 0) > 0 && (
                    <SummaryRow label="  (ya restado lo devuelto al cliente)" value={"- " + money(selectedApprovedJob.devueltoArs)} tone="out" />
                  )}
                  {(selectedApprovedJob.usdPesifiedArs || 0) > 0 && (
                    <SummaryRow
                      label="  (incluye U$S pesificados)"
                      value={money(selectedApprovedJob.usdPesifiedArs || 0)}
                      tone="in"
                    />
                  )}
                  {(selectedApprovedJob.retentionsTotal || 0) > 0 && (
                    <SummaryRow
                      label="Retenciones (crédito fiscal)"
                      value={money(selectedApprovedJob.retentionsTotal || 0)}
                      tone="in"
                    />
                  )}
                  <SummaryRow
                    label="Cobrado + retenciones"
                    value={money(selectedApprovedJob.collectedTotal)}
                    tone="in"
                  />
                  <SummaryRow label="Saldo pendiente (a cobrar − cobrado)" value={money(selectedApprovedJob.remainingToPay)} strong />
                  {(Number(selectedApprovedJob.soldNetPriceUsd || 0) > 0 ||
                    planesDelTrabajo(selectedApprovedJob).some((f) => f.moneda === "USD") ||
                    Number(selectedApprovedJob.paymentsUsdTotal || 0) > 0 ||
                    Number(selectedApprovedJob.additionalsUsdTotal || 0) > 0) && (
                    <>
                      <SummaryRow
                        label="Vendido U$S"
                        value={money(selectedApprovedJob.soldNetPriceUsd || 0, "USD")}
                        strong
                      />
                      {(selectedApprovedJob.additionalsUsdWhiteNet || 0) > 0 && (
                        <SummaryRow
                          label="Adicionales blanco U$S (neto)"
                          value={money(selectedApprovedJob.additionalsUsdWhiteNet || 0, "USD")}
                          color="blanco"
                        />
                      )}
                      {(selectedApprovedJob.additionalsUsdVat || 0) > 0 && (
                        <SummaryRow
                          label="IVA adicionales U$S"
                          value={money(selectedApprovedJob.additionalsUsdVat || 0, "USD")}
                        />
                      )}
                      {(selectedApprovedJob.additionalsUsdBlackNet || 0) > 0 && (
                        <SummaryRow
                          label="Adicionales negro U$S"
                          value={money(selectedApprovedJob.additionalsUsdBlackNet || 0, "USD")}
                          color="negro"
                        />
                      )}
                      {planesDelTrabajo(selectedApprovedJob).length > 0 && (
                        <SummaryRow label="Valor a cobrar U$S con la financiación" value={money(selectedApprovedJob.valorUsd || 0, "USD")} strong />
                      )}
                      {(selectedApprovedJob.valorMenosUsd || 0) > 0 && (
                        <SummaryRow label="Lo que dejó de comprar U$S (devolución)" value={"- " + money(selectedApprovedJob.valorMenosUsd, "USD")} tone="out" />
                      )}
                      {(selectedApprovedJob.devueltoUsd || 0) > 0 && (
                        <SummaryRow label="Devuelto al cliente U$S (ya restado de lo cobrado)" value={"- " + money(selectedApprovedJob.devueltoUsd, "USD")} tone="out" />
                      )}
                      <SummaryRow
                        label="Cobrado U$S"
                        value={money(selectedApprovedJob.paymentsUsdTotal || 0, "USD")}
                        tone="in"
                      />
                      <SummaryRow
                        label="Saldo U$S"
                        value={money(selectedApprovedJob.remainingToPayUsd || 0, "USD")}
                        strong
                      />
                    </>
                  )}
                  <SummaryRow label="Comision" value={money(selectedApprovedJob.commissionAmount)} tone="out" />
                  <SummaryRow label="Comision pagada" value={money(selectedApprovedJob.commissionPaidTotal)} tone="out" />
                  <SummaryRow label="Comision pendiente" value={money(selectedApprovedJob.commissionPending)} strong tone="out" />
                  </div>
                </Panel>
              </div>

              {comprasDelTrabajo && comprasDelTrabajo(selectedApprovedJob)}

              {remitosDelTrabajo && remitosDelTrabajo(selectedApprovedJob)}

              {verMateriales &&
                (() => {
                  const resumen = resumirMaterialesDelTrabajo(selectedApprovedJob);
                  // Tabla de un bloque (o del consolidado): SOLO descripcion, cantidad y unidad.
                  const tablaDeFilas = (filas: typeof resumen.consolidado, mostrarPorUnidad: boolean) => (
                    <div style={{ ...planillaWrap, ...anchosMateriales.vars }}>
                      <table className="planilla" style={planillaTable}>
                        <colgroup>
                          <col style={colLabel} />
                          <col style={colDato} />
                          <col style={colFlexible} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th style={thEsquina}>
                              Descripcion
                              <PlanillaManija
                                onMouseDown={(ev) => anchosMateriales.startResize(ev, "label")}
                                onDoubleClick={anchosMateriales.resetLabel}
                              />
                            </th>
                            <th style={thColumna}>
                              Cantidad
                              <PlanillaManija
                                onMouseDown={(ev) => anchosMateriales.startResize(ev, "col")}
                                onDoubleClick={anchosMateriales.resetCol}
                              />
                            </th>
                            <th style={thFlexible}>Unidad</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filas.map((fila, idx) => (
                            <tr key={`${fila.descripcion}-${fila.unidad}-${idx}`}>
                              <td style={{ ...tdNombre, fontWeight: 400 }} title={fila.descripcion}>
                                {fila.descripcion}
                                {fila.tipo === "insumo" && (
                                  <span style={{ color: "#94a3b8", fontSize: 11.5 }} title="Insumo basico">
                                    {" "}
                                    · insumo
                                  </span>
                                )}
                              </td>
                              <td style={{ ...tdDato, fontWeight: 700 }}>
                                {cantidadTexto(fila.cantidad)}
                                {mostrarPorUnidad && (
                                  <span style={{ color: "#94a3b8", fontWeight: 400, fontSize: 11.5 }}>
                                    {" "}
                                    ({cantidadTexto(fila.cantidadPorUnidad)} c/u)
                                  </span>
                                )}
                              </td>
                              <td style={{ ...tdFlexible, color: "#64748b" }}>{fila.unidad || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );

                  return (
                    <Panel span="full" title="Resumen de materiales cotizados" nested>
                      {resumen.vacio ? (
                        <div style={styles.empty}>
                          El presupuesto de este trabajo no tiene materiales cargados.
                        </div>
                      ) : (
                        <>
                          <div
                            style={{
                              display: "flex", alignItems: "center", gap: 12,
                              flexWrap: "wrap", marginBottom: 10,
                            }}
                          >
                            <div style={{ ...styles.muted, flex: "1 1 320px", margin: 0 }}>
                              Lo que se cotizo, subpresupuesto por subpresupuesto: solo cantidad y
                              descripcion (sin precios). Si el bloque se cotizo por varias unidades, la
                              cantidad ya viene multiplicada.
                            </div>
                            <ButtonLike onClick={() => onMaterialsSummary(selectedApprovedJob)}>
                              Exportar PDF
                            </ButtonLike>
                          </div>
                          {resumen.bloques.map((bloque, i) => (
                            <div key={`${bloque.titulo}-${i}`} style={{ marginBottom: 14 }}>
                              <div
                                style={{
                                  display: "flex", alignItems: "baseline", gap: 8,
                                  flexWrap: "wrap", marginBottom: 4,
                                }}
                              >
                                <strong>{bloque.titulo}</strong>
                                {bloque.unidades > 1 && <strong>x{bloque.unidades}</strong>}
                                {bloque.moneda === "USD" && <span style={{ color: "#0f766e" }}>(U$S)</span>}
                                <span style={styles.muted}>{bloque.filas.length} item(s)</span>
                                {bloque.notas && (
                                  <span style={{ fontSize: 12, color: "#64748b" }}>— {bloque.notas}</span>
                                )}
                              </div>
                              {tablaDeFilas(bloque.filas, bloque.unidades > 1)}
                            </div>
                          ))}
                          {resumen.bloques.length > 1 && (
                            <div style={{ marginTop: 16 }}>
                              <div style={{ marginBottom: 4 }}>
                                <strong>Total del trabajo</strong>{" "}
                                <span style={styles.muted}>
                                  (mismo material sumado entre subpresupuestos · {resumen.consolidado.length} item(s))
                                </span>
                              </div>
                              {tablaDeFilas(resumen.consolidado, false)}
                            </div>
                          )}
                        </>
                      )}
                    </Panel>
                  );
                })()}

              <Panel span="full" title="Planos y archivos de referencia" nested>
                {(() => {
                  const ps = getPlanoSemaphore(selectedApprovedJob, today);
                  const confirmed = ps.level === "listo";
                  return (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        marginBottom: 10,
                        padding: "8px 10px",
                        borderRadius: 8,
                        background:
                          ps.tone === "green" ? "#f0fdf4" : ps.tone === "yellow" ? "#fffbeb" : "#fef2f2",
                      }}
                    >
                      <Semaforo level={PLANO_TONE_LEVEL[ps.tone]} size={12} title={ps.label} />
                      <strong>{ps.label}</strong>
                      <span style={styles.muted}>
                        {ps.fileCount} archivo(s) · {planoDaysText(ps.daysToStart)}
                      </span>
                      {confirmed ? (
                        <ButtonLike
                          secondary
                          onClick={() => confirmApprovedJobPlanos(selectedApprovedJob.id, false)}
                        >
                          Desmarcar (volver a en proceso)
                        </ButtonLike>
                      ) : (
                        <ButtonLike onClick={() => confirmApprovedJobPlanos(selectedApprovedJob.id, true)}>
                          Confirmar planos terminados
                        </ButtonLike>
                      )}
                    </div>
                  );
                })()}
                <div style={styles.uploadActions}>
                  <FileDropButton
                    label="Cargar planos"
                    allowMultiple
                    accept=".dwg,.3dm,.dxf,.skp,.rvt,.pdf,image/*"
                    onFilesSelected={(files) =>
                      uploadApprovedJobWorkFiles(
                        selectedApprovedJob.id,
                        "plano",
                        files
                      )
                    }
                  />
                  <FileDropButton
                    label="Cargar referencias"
                    allowMultiple
                    accept="image/*,.pdf,application/pdf"
                    onFilesSelected={(files) =>
                      uploadApprovedJobWorkFiles(
                        selectedApprovedJob.id,
                        "referencia",
                        files
                      )
                    }
                  />
                </div>
                {selectedApprovedJob.workFiles.length === 0 ? (
                  <div style={styles.empty}>No hay archivos vinculados a este trabajo.</div>
                ) : (
                  <table className="planilla" style={planillaTable}>
                    <colgroup>
                      <col style={colLabel} />
                      <col style={colFlexible} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th style={thEsquina}>Archivo</th>
                        <th style={thFlexible}>Tipo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedApprovedJob.workFiles.map((file) => (
                        <tr
                          key={file.id}
                          title="Click derecho: quitar el archivo"
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (window.confirm(`¿Quitar "${file.name}" de este trabajo?`)) {
                              removeApprovedJobWorkFile(selectedApprovedJob.id, file.id);
                            }
                          }}
                        >
                          <td style={{ ...tdNombre, fontWeight: 400 }} title={file.name}>
                            <span
                              style={{
                                display: "inline-block", width: 8, height: 8, borderRadius: 999, marginRight: 7,
                                background: file.kind === "plano" ? "#2563eb" : "#94a3b8",
                              }}
                            />
                            {file.name}
                          </td>
                          <td style={{ ...tdFlexible, color: "#64748b" }}>
                            {file.kind === "plano" ? "Plano" : "Referencia"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Panel>

              {(() => {
                const linked = issuedInvoices.filter(
                  (i: any) => i.jobBudgetNumber === selectedApprovedJob.budgetNumber
                );
                const linkedTotal = linked.reduce((s: number, i: any) => s + Number(i.total || 0), 0);
                const unlinked = issuedInvoices.filter(
                  (i: any) => !i.jobBudgetNumber && i.company === selectedApprovedJob.company
                );
                return (
                  <Panel title="Facturas ARCA vinculadas a este trabajo" span="full" nested>
                    <div style={styles.muted}>
                      Facturas emitidas (del listado ARCA) atadas a este presupuesto. Se vinculan/desvinculan
                      acá o desde Costos: es el mismo dato, queda sincronizado.
                      {linked.length > 0 && (
                        <>
                          {" "}
                          · <strong>{linked.length}</strong> vinculada(s) por{" "}
                          <strong>{money(linkedTotal)}</strong>
                        </>
                      )}
                    </div>
                    {linked.length > 0 && (
                      <table className="planilla" style={planillaTable}>
                        <colgroup>
                          <col style={colLabel} />
                          <col style={colDato} />
                          <col style={colFlexible} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th style={thEsquina}>Factura</th>
                            <th style={{ ...thColumna, textAlign: "right" }}>Total</th>
                            <th style={thFlexible}>Fecha · razón social</th>
                          </tr>
                        </thead>
                        <tbody>
                          {linked.map((i: any) => (
                            <tr
                              key={i.id}
                              title="Click derecho: desvincular la factura de este trabajo"
                              onContextMenu={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (window.confirm(`¿Desvincular la factura ${i.pointOfSale}-${i.number} de este trabajo?`)) {
                                  updateIssuedInvoice(i.id, "jobBudgetNumber", "");
                                }
                              }}
                            >
                              <td style={{ ...tdNombre, fontWeight: 400 }}>
                                {i.pointOfSale}-{i.number}
                              </td>
                              <td style={{ ...tdDato, textAlign: "right", fontWeight: 700 }}>{money(i.total)}</td>
                              <td style={{ ...tdFlexible, color: "#64748b" }} title={i.counterpartyName}>
                                {i.date}
                                <span style={{ color: "#94a3b8" }}> · {(i.counterpartyName || "").slice(0, 40)}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span style={{ fontSize: 12, color: "#64748b" }}>Vincular una factura emitida:</span>
                      <select
                        style={{ ...styles.input, maxWidth: 360 }}
                        value=""
                        onChange={(e) => {
                          if (e.target.value)
                            updateIssuedInvoice(
                              Number(e.target.value),
                              "jobBudgetNumber",
                              selectedApprovedJob.budgetNumber
                            );
                        }}
                      >
                        <option value="">— elegir factura sin vincular —</option>
                        {unlinked.map((i: any) => (
                          <option key={i.id} value={i.id}>
                            {i.date} · {i.pointOfSale}-{i.number} · {money(i.total)} ·{" "}
                            {(i.counterpartyName || "").slice(0, 24)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </Panel>
                );
              })()}

              <div style={styles.grid2}>
                <Panel
                  title="Facturacion"
                  nested
                  actions={<ButtonLike onClick={() => addInvoice(selectedApprovedJob.id)}>Agregar factura</ButtonLike>}
                >
                  {(() => {
                    const t = totalesFacturas(selectedApprovedJob.invoices);
                    return t.cantidad > 0 ? (
                      <TotalesBloque
                        titulo={`${t.cantidad} factura${t.cantidad === 1 ? "" : "s"}`}
                        filas={[["Neto facturado", t.neto], ["IVA", t.iva], ["Total facturado", t.total, true]]}
                      />
                    ) : null;
                  })()}
                  {/* 2026-11-14 (Nicolas): "la ficha de facturas emitidas deberia tener la informacion
                      necesaria como las trae las facturas de ARCA". La fila SOLO MUESTRA y todo se corrige
                      en la ficha, que es la misma que usan las facturas entre empresas. */}
                  {selectedApprovedJob.invoices.length === 0 ? (
                    <div style={styles.empty}>No hay facturas cargadas.</div>
                  ) : (
                    <table className="planilla" style={planillaTable}>
                      <colgroup>
                        <col style={colLabel} />
                        <col style={colDato} />
                        <col style={colDato} />
                        <col style={colFlexible} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th style={thEsquina}>Comprobante</th>
                          <th style={thColumna}>Fecha</th>
                          <th style={{ ...thColumna, textAlign: "right" }}>Total</th>
                          <th style={thFlexible}>Cliente · estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedApprovedJob.invoices.map((invoice) => {
                          const falta = faltaDeFacturaEmitida(invoice as any);
                          const repetidas = duplicadasDe(
                            { ...(invoice as any), id: invoice.id, origen: "trabajo", donde: `el trabajo ${selectedApprovedJob.budgetNumber}` },
                            refsFacturasEmitidas
                          );
                          const pv = puntoDeVentaDeFactura(invoice as any);
                          const nro = numeroDeFactura(invoice as any);
                          return (
                            <tr
                              key={invoice.id}
                              style={{ cursor: "pointer" }}
                              onClick={() => setFichaFactura(invoice.id)}
                              title="Click: abrir la ficha de la factura"
                            >
                              <td style={{ ...tdNombre, fontWeight: 400 }}>
                                <strong>{tipoDeFactura(invoice as any) || "sin tipo"}</strong>
                                {pv || nro ? ` · ${pv || "?"}-${nro || "?"}` : ""}
                              </td>
                              <td style={{ ...tdDato, color: "#475569" }}>
                                {invoice.invoiceDate ? formatDateDisplay(invoice.invoiceDate) : <strong style={{ color: "#b91c1c" }}>⚠ falta</strong>}
                              </td>
                              <td style={{ ...tdDato, textAlign: "right", fontWeight: 700 }}>{money(Number(invoice.total || 0))}</td>
                              <td style={{ ...tdFlexible, color: "#64748b" }}>
                                {invoice.businessName || "sin cliente"}
                                {invoice.afipCae ? <span style={{ color: "#166534", fontWeight: 700 }}> · ✅ emitida en AFIP</span> : null}
                                {repetidas.length > 0 &&
                                  (esRepartida(invoice as any, repetidas) ? (
                                    <div style={{ color: "#166534", fontWeight: 700, fontSize: 11.5 }}>
                                      ✔ repartido en {repetidas.length + 1} trabajos
                                    </div>
                                  ) : (
                                    <div style={{ color: "#b91c1c", fontWeight: 700, fontSize: 11.5 }}>{textoDuplicada(repetidas)}</div>
                                  ))}
                                {falta.length > 0 && (
                                  <div style={{ color: "#b45309", fontWeight: 700, fontSize: 11.5 }}>{textoFaltaFactura(falta)}</div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </Panel>

                <Panel
                  title="Cobranzas"
                  nested
                  actions={
                    <>
                      <ButtonLike onClick={() => addPayment(selectedApprovedJob.id)}>Agregar cobranza</ButtonLike>
                      <ButtonLike onClick={() => addPayment(selectedApprovedJob.id, "estimado")}>+ Cobro estimado</ButtonLike>
                      {onGuardarFinanciacion && (() => {
                        // Con una ya cargada se puede sumar otra mientras quede saldo sin financiar (ej. la parte en negro).
                        const planes = planesDelTrabajo(selectedApprovedJob);
                        const libre = saldosAFinanciar(selectedApprovedJob.saldoSinPlan || { ars: 0, usd: 0, blanco: 0, negro: 0 }, planes);
                        const queda = planes.length ? libre.ars > 1 || libre.usd > 1 : faltaCobrarAlgo(selectedApprovedJob);
                        return queda ? (
                          <ButtonLike onClick={() => setFinanciando({ jobId: selectedApprovedJob.id, planId: null })}>
                            {planes.length ? "+ Otra financiación" : "Financiación de saldo"}
                          </ButtonLike>
                        ) : null;
                      })()}
                      {onGuardarDevolucion && (selectedApprovedJob.payments || []).length > 0 && (
                        <ButtonLike onClick={() => setDevolviendo({ jobId: selectedApprovedJob.id, id: null })}>Devolución al cliente</ButtonLike>
                      )}
                    </>
                  }
                >
                  {devolucionesDe(selectedApprovedJob).map((d) => (
                    <div
                      key={d.id}
                      data-resumen-devolucion
                      title="Abrir la ficha de la devolución"
                      onClick={() => setDevolviendo({ jobId: selectedApprovedJob.id, id: d.id })}
                      style={{ border: "1px solid #fecaca", background: "#fef2f2", borderRadius: 10, padding: "8px 12px", marginBottom: 10, fontSize: 13, color: "#7f1d1d", cursor: "pointer", display: "flex", flexWrap: "wrap", gap: "4px 20px" }}
                    >
                      <strong>↩ Devolución al cliente · {String(d.fecha).split("-").reverse().join("/")}</strong>
                      <span>Se le devolvió <b>{money(d.monto, d.currency)}</b> ({d.administration})</span>
                      {d.valorMenos > 0 && <span>Compra menos <b>{money(d.valorMenos, d.currency)}</b></span>}
                      <span>{d.motivo}</span>
                      {(cuentas || []).filter((c) => c.id === d.cuentaId).map((c) => <span key={c.id}>Salió de <b>{c.nombre}</b></span>)}
                    </div>
                  ))}
                  {planesDelTrabajo(selectedApprovedJob).map((f, _i, planes) => {
                    const p = resumenDelPlan(f, cobrosDe(f, planes, selectedApprovedJob.payments), today);
                    return (
                      <div
                        key={f.id}
                        data-resumen-financiacion
                        title="Abrir la ficha de financiación"
                        onClick={() => abrirFinanciacion(selectedApprovedJob, f.id)}
                        style={{ border: "1px solid #c4b5fd", background: "#faf5ff", borderRadius: 10, padding: "8px 12px", marginBottom: 10, fontSize: 13, color: "#4c1d95", cursor: "pointer", display: "flex", flexWrap: "wrap", gap: "4px 20px" }}
                      >
                        <strong>{planes.length > 1 ? `${nombreDelPlan(f, planes)}: ` : "Financiado en "}{p.cuotas} cuota{p.cuotas === 1 ? "" : "s"}</strong>
                        <span>Acordado <b>{money(p.acordado, p.moneda)}</b></span>
                        <span>Cobrado <b>{money(p.cobrado, p.moneda)}</b> ({p.pagadas} de {p.cuotas})</span>
                        <span>Falta <b>{money(p.resta, p.moneda)}</b></span>
                        <span>Beneficio <b>{money(p.beneficio, p.moneda)}</b> ({p.interesPct}%)</span>
                      </div>
                    );
                  })}
                  {(() => {
                    // Solo lo cobrado (los cobros estimados/inamovibles todavia no son plata).
                    const t = totalesCobranzas(selectedApprovedJob.payments || [], Number((selectedApprovedJob as any).snapshot?.params?.vatPct ?? 21));
                    return t.cantidad > 0 ? (
                      <TotalesBloque
                        titulo={`${t.cantidad} cobranza${t.cantidad === 1 ? "" : "s"}`}
                        filas={[
                          ["Cobrado en blanco (c/IVA)", t.blanco],
                          ["  Neto del blanco", t.netoBlanco],
                          ["  IVA del blanco", t.ivaBlanco],
                          ["Cobrado en negro", t.negro],
                          ["Neto cobrado", t.neto],
                          ["Total cobrado", t.total, true],
                          ...(t.usd > 0 ? ([["Cobrado en U$S", t.usd, true, "U$S"]] as FilaTotal[]) : []),
                        ]}
                      />
                    ) : null;
                  })()}
                  {/* Sin "Precargar según lo acordado" (Nicolas, 14/12/2026: "no quiero que me sugiera las cobranzas"):
                      los cobros se cargan a mano, y el estimado solo con "+ Cobro estimado". */}
                  {(() => {
                    const n = selectedApprovedJob.payments.filter((p: any) => !p.cuentaId && sinCuentaQueCuenta(cuentas, selectedApprovedJob.company, p.paymentDate)).length;
                    return n > 0 ? (
                      <div style={avisoSinCuenta}>
                        ⚠ {n === 1 ? "1 cobro no dice" : `${n} cobros no dicen`} a qué cuenta entró la plata. Elegila en cada cobro (queda en rojo).
                      </div>
                    ) : null;
                  })()}
                  {/* Arriba los cobros PREVISTOS (violeta = estimado, rojo = inamovible): no suman en el
                      cobrado ni en la planilla hasta pasarlos a "Realizado". */}
                  {selectedApprovedJob.payments.length === 0 && (selectedApprovedJob.cobrosPrevistos || []).length === 0 ? (
                    <div style={styles.empty}>No hay pagos cargados.</div>
                  ) : (
                    [...(selectedApprovedJob.cobrosPrevistos || []), ...selectedApprovedJob.payments].map((payment) => {
                      const est = payment.estado === "estimado" || payment.estado === "inamovible" ? payment.estado : "realizado";
                      const prevColor = est === "estimado" ? ESTADO_COBRO_COLOR.estimado : est === "inamovible" ? ESTADO_COBRO_COLOR.inamovible : null;
                      return (
                      <div
                        key={payment.id}
                        style={{
                          ...styles.subCard,
                          borderLeft: `8px solid ${prevColor ? prevColor.fg : payment.administration === "negro" ? "#1f2937" : "#cbd5e1"}`,
                          ...(prevColor ? { background: prevColor.bg } : {}),
                        }}
                      >
                        <div style={styles.inlineActions}>
                          <select
                            title="Realizado = la plata entró y suma. Estimado (violeta) e Inamovible (rojo) = fecha prevista: se ven en la planilla pero NO suman hasta pasarlos a Realizado. Un cobro con fecha futura es siempre estimado (aunque sea un cheque, un echeq o una transferencia programada): cuando entra, se confirma a mano."
                            value={est}
                            onChange={(e) => setPaymentEstado(selectedApprovedJob.id, payment.id, e.target.value as any)}
                            style={{
                              ...styles.statusPill,
                              cursor: "pointer",
                              border: `1px solid ${prevColor ? prevColor.fg : "#16a34a"}`,
                              background: prevColor ? prevColor.fg : "#16a34a",
                              color: "#ffffff",
                            }}
                          >
                            <option value="realizado">COBRO REALIZADO</option>
                            <option value="estimado">COBRO ESTIMADO</option>
                            <option value="inamovible">COBRO INAMOVIBLE</option>
                          </select>
                          {prevColor && (
                            <span style={{ fontSize: 11, color: prevColor.fg, fontWeight: 600 }}>no suma hasta que se cobre</span>
                          )}
                          {jobPaymentMissing(payment).length > 0 && (
                            <PillD missing={jobPaymentMissing(payment)} size={18} />
                          )}
                          <span
                            style={{
                              ...styles.statusPill,
                              ...(payment.administration === "negro" ? styles.adminBlack : styles.adminWhite),
                            }}
                          >
                            {payment.administration === "negro" ? "NEGRO" : "BLANCO"}
                          </span>
                          <ColorTagToggle
                            value={payment.administration || "blanco"}
                            onSet={(v) => updatePayment(selectedApprovedJob.id, payment.id, "administration", v)}
                            size={16}
                          />
                          {payment.currency === "USD" && (
                            <span style={{ ...styles.statusPill, background: "#065f46", color: "#ffffff" }}>
                              {money(Number(payment.amount || 0), "USD")}
                            </span>
                          )}
                          {(() => {
                            const planes = planesDelTrabajo(selectedApprovedJob);
                            const f = planDelCobro(payment, planes);
                            return f ? (
                              <button type="button" title="Es el pago de una cuota: abrir la financiación" onClick={() => abrirFinanciacion(selectedApprovedJob, f.id)} style={{ ...styles.statusPill, cursor: "pointer", background: "#ede9fe", color: "#5b21b6", border: "1px solid #c4b5fd" }}>
                                CUOTA {payment.cuotaFinanciacion}{planes.length > 1 ? ` · ${nombreDelPlan(f, planes)}` : ""}
                              </button>
                            ) : null;
                          })()}
                          <button style={styles.smallBtn} onClick={() => exportPaymentReceipt(selectedApprovedJob, payment)}>
                            Recibo cobranza
                          </button>
                          <button style={styles.smallBtn} onClick={() => removePayment(selectedApprovedJob.id, payment.id)}>
                            Quitar cobranza
                          </button>
                        </div>
                        <TwoCol>
                          <Field label="Numero">
                            <input
                              style={styles.input}
                              value={payment.paymentNumber}
                              onChange={(e) =>
                                updatePayment(selectedApprovedJob.id, payment.id, "paymentNumber", e.target.value)
                              }
                            />
                          </Field>
                          <Field label="Fecha">
                            {/* Se guarda al salir del campo: guardando con cada tecla, el año a medio escribir
                                quedaba grabado ("0006-12-10", 14/12/2026) y el cobro no sumaba en ninguna cuenta. */}
                            <FechaDeFicha
                              style={styles.input}
                              value={payment.paymentDate}
                              onGuardar={(v) => updatePayment(selectedApprovedJob.id, payment.id, "paymentDate", v)}
                            />
                          </Field>
                          <Field label="Tipo">
                            <select
                              style={styles.input}
                              value={payment.transactionType}
                              onChange={(e) =>
                                updatePayment(selectedApprovedJob.id, payment.id, "transactionType", e.target.value)
                              }
                            >
                              <option value="efectivo">Efectivo</option>
                              <option value="transferencia">Transferencia</option>
                              <option value="cheque">Cheque</option>
                              <option value="otros">Otros</option>
                            </select>
                          </Field>
                          {(
                            <SelectorCuenta
                              cuentas={cuentas || []}
                              company={selectedApprovedJob.company}
                              moneda={payment.currency === "USD" ? "USD" : "ARS"}
                              label="A qué cuenta entró"
                              value={(payment as any).cuentaId}
                              onChange={(id) => updatePayment(selectedApprovedJob.id, payment.id, "cuentaId", id)}
                            />
                          )}
                          <Field label="Administracion">
                            <select
                              style={styles.input}
                              value={payment.administration || "blanco"}
                              onChange={(e) =>
                                updatePayment(selectedApprovedJob.id, payment.id, "administration", e.target.value)
                              }
                            >
                              <option value="blanco">Blanco</option>
                              <option value="negro">Negro</option>
                            </select>
                          </Field>
                          <Field label="Moneda">
                            <select
                              style={styles.input}
                              value={payment.currency || "ARS"}
                              onChange={(e) =>
                                updatePayment(selectedApprovedJob.id, payment.id, "currency", e.target.value)
                              }
                            >
                              <option value="ARS">$ Pesos</option>
                              <option value="USD">U$S Dolares</option>
                            </select>
                          </Field>
                          <Field label={`Monto (${payment.currency === "USD" ? "U$S" : "$"})`}>
                            <AmountInput
                              style={styles.input}
                              value={payment.amount}
                              onChange={(n) =>
                                updatePayment(selectedApprovedJob.id, payment.id, "amount", n)
                              }
                            />
                          </Field>
                          <Field label="Responsable / firmante">
                            <FirmanteCelda value={payment.firmante} firmadoEn={payment.firmadoEn} />
                          </Field>
                        </TwoCol>
                        <Field label="Notas">
                          <input
                            style={styles.input}
                            value={payment.notes || ""}
                            onChange={(e) => updatePayment(selectedApprovedJob.id, payment.id, "notes", e.target.value)}
                          />
                        </Field>
                        {(payment.currency === "USD" ? "USD" : "ARS") !== (planDelCobro(payment, planesDelTrabajo(selectedApprovedJob))?.moneda ?? (payment.currency === "USD" ? "USD" : "ARS")) && (
                          <Field label="Cotización del día (la cuota está en otra moneda)">
                            <AmountInput style={styles.input} value={payment.exchangeRate || 0} onChange={(n) => updatePayment(selectedApprovedJob.id, payment.id, "exchangeRate", n)} />
                          </Field>
                        )}
                        {payment.currency === "USD" && !planDelCobro(payment, planesDelTrabajo(selectedApprovedJob)) && (
                          <div
                            style={{
                              marginTop: 8,
                              padding: 8,
                              borderRadius: 8,
                              background: "rgba(6,95,70,0.08)",
                            }}
                          >
                            <TwoCol>
                              <Field label="Cotizacion (a cuanto se tomo el U$S)">
                                <AmountInput
                                  style={styles.input}
                                  value={payment.exchangeRate || 0}
                                  onChange={(n) =>
                                    updatePayment(
                                      selectedApprovedJob.id,
                                      payment.id,
                                      "exchangeRate",
                                      n
                                    )
                                  }
                                />
                              </Field>
                              <Field label="Aplicacion del pago">
                                <label
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: "6px 0",
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={payment.arsApplied === true}
                                    onChange={(e) =>
                                      updatePayment(
                                        selectedApprovedJob.id,
                                        payment.id,
                                        "arsApplied",
                                        e.target.checked
                                      )
                                    }
                                  />
                                  Descontar del saldo en $ (pesificar)
                                </label>
                              </Field>
                            </TwoCol>
                            {payment.arsApplied === true && Number(payment.exchangeRate || 0) > 0 ? (
                              <div style={{ marginTop: 4, fontSize: 13 }}>
                                Equivale a{" "}
                                <strong>
                                  {money(
                                    Number(payment.amount || 0) * Number(payment.exchangeRate || 0)
                                  )}
                                </strong>{" "}
                                — descuenta del saldo en pesos.
                              </div>
                            ) : (
                              <div style={{ marginTop: 4, fontSize: 13, opacity: 0.75 }}>
                                Queda como dolar: descuenta del Saldo U$S.
                                {payment.arsApplied === true &&
                                  " Cargá la cotizacion para pesificarlo."}
                              </div>
                            )}
                          </div>
                        )}
                        <div style={styles.uploadActions}>
                          <label style={styles.buttonLikeLabel}>
                            Cargar comprobante
                            <input
                              type="file"
                              style={{ display: "none" }}
                              onChange={(e) =>
                                uploadApprovedJobFile(
                                  selectedApprovedJob.id,
                                  "payments",
                                  payment.id,
                                  e.target.files?.[0] || null
                                )
                              }
                            />
                          </label>
                          {payment.attachmentName && (
                            <div style={styles.fileName}>{payment.attachmentName}</div>
                          )}
                        </div>
                      </div>
                      );
                    })
                  )}
                </Panel>
              </div>

              <div style={styles.grid2}>
                <Panel
                  title="Adicionales"
                  nested
                  actions={<ButtonLike onClick={() => addAdditional(selectedApprovedJob.id)}>Agregar adicional</ButtonLike>}
                >
                  {(() => {
                    const t = totalesAdicionales(selectedApprovedJob.additionals, Number((selectedApprovedJob as any).snapshot?.params?.vatPct ?? 21));
                    return t.cantidad > 0 ? (
                      <TotalesBloque
                        titulo={`${t.cantidad} adicional${t.cantidad === 1 ? "" : "es"}`}
                        filas={[
                          ["Neto blanco", t.netoBlanco],
                          ["IVA", t.iva],
                          ["Total blanco (c/IVA)", t.totalBlanco],
                          ["Negro", t.negro],
                          ["Neto", t.neto],
                          ["Total", t.total, true],
                          ...(t.usdBlanco + t.usdNegro > 0
                            ? ([["U$S blanco (neto)", t.usdBlanco, false, "U$S"], ["U$S negro", t.usdNegro, false, "U$S"]] as FilaTotal[])
                            : []),
                        ]}
                      />
                    ) : null;
                  })()}
                  {selectedApprovedJob.additionals.length === 0 ? (
                    <div style={styles.empty}>
                      No hay adicionales cargados. Funcionan como continuidad del presupuesto original y suman al saldo a cobrar.
                    </div>
                  ) : (
                    <>
                    {selectedApprovedJob.additionals.map((item) => (
                      <div key={item.id} style={styles.subCard}>
                        <div style={styles.inlineActions}>
                          <button style={styles.smallBtn} onClick={() => removeAdditional(selectedApprovedJob.id, item.id)}>
                            Quitar adicional
                          </button>
                        </div>
                        <TwoCol>
                          <Field label="Fecha">
                            <input
                              style={styles.input}
                              type="date" min="2015-01-01" max="2100-12-31"
                              value={item.date}
                              onChange={(e) => updateAdditional(selectedApprovedJob.id, item.id, "date", e.target.value)}
                            />
                          </Field>
                          <Field label="Moneda">
                            <select
                              style={styles.input}
                              value={item.currency === "USD" ? "USD" : "ARS"}
                              onChange={(e) =>
                                updateAdditional(selectedApprovedJob.id, item.id, "currency", e.target.value)
                              }
                            >
                              <option value="ARS">$ Pesos</option>
                              <option value="USD">U$S Dolares</option>
                            </select>
                          </Field>
                        </TwoCol>
                        <Field label={item.currency === "USD" ? "Monto neto (U$S)" : "Monto neto ($)"}>
                          <AmountInput
                            style={styles.input}
                            value={item.amount}
                            onChange={(n) => updateAdditional(selectedApprovedJob.id, item.id, "amount", n)}
                          />
                        </Field>
                        {(() => {
                          // CUANTO SE FACTURA (18/12/2026): como el trabajo, lo facturado es blanco con IVA y el resto negro.
                          const ivaDef = Number((selectedApprovedJob as any).snapshot?.params?.vatPct ?? 21);
                          const p = partesAdicional(item, ivaDef);
                          const cur = item.currency === "USD" ? "USD" : "ARS";
                          const pctTrabajo = Math.max(0, Math.min(100, Number(selectedApprovedJob.billedPct || 0)));
                          const ponerPct = (n: number) =>
                            updateAdditional(selectedApprovedJob.id, item.id, "billedPct", Math.max(0, Math.min(100, Number(n) || 0)));
                          const atajos = Array.from(new Set([100, pctTrabajo, 0]));
                          return (
                            <>
                              <TwoCol>
                                <Field label="% que se factura (blanco)">
                                  <div data-pct-facturado={item.id}>
                                    <NumInput style={styles.input} min={0} max={100} step={1} value={p.pct} onChange={(e) => ponerPct(Number(e.target.value))} />
                                  </div>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>
                                    {atajos.map((n) => (
                                      <button
                                        key={n}
                                        type="button"
                                        data-atajo-pct={n}
                                        style={{ ...styles.smallBtn, fontWeight: p.pct === n ? 800 : 500, borderColor: p.pct === n ? "#0f172a" : undefined }}
                                        onClick={() => ponerPct(n)}
                                      >
                                        {n === 100 ? "Todo facturado" : n === 0 ? "Sin factura" : `Como el trabajo (${pct(n)})`}
                                      </button>
                                    ))}
                                  </div>
                                </Field>
                                {p.pct > 0 ? (
                                  <Field label="IVA % (de lo facturado)">
                                    <NumInput
                                      style={styles.input}
                                      min={0}
                                      step={0.5}
                                      value={p.ivaPct}
                                      onChange={(e) => updateAdditional(selectedApprovedJob.id, item.id, "vatRate", Number(e.target.value))}
                                    />
                                  </Field>
                                ) : (
                                  <Field label="IVA">
                                    <div style={{ color: "#94a3b8", fontSize: 12, padding: "8px 0" }}>No aplica (sin factura)</div>
                                  </Field>
                                )}
                              </TwoCol>
                              <div
                                data-partes-adicional={item.id}
                                style={{ display: "grid", gap: 4, fontSize: 13, margin: "2px 0 8px", padding: "8px 10px", background: "rgba(2,6,23,0.04)", borderRadius: 8 }}
                              >
                                <span>
                                  Blanco (facturado {pct(p.pct)}): {money(p.netoBlanco, cur)} + IVA {money(p.iva, cur)} = <strong>{money(p.totalBlanco, cur)}</strong>
                                </span>
                                <span>
                                  Negro (sin factura): <strong>{money(p.negro, cur)}</strong>
                                </span>
                                <span>
                                  Total del adicional: <strong>{money(p.total, cur)}</strong>
                                </span>
                              </div>
                            </>
                          );
                        })()}
                        <Field label="Descripcion">
                          <input
                            style={styles.input}
                            value={item.description}
                            onChange={(e) => updateAdditional(selectedApprovedJob.id, item.id, "description", e.target.value)}
                          />
                        </Field>
                        <Field label="Notas">
                          <textarea
                            style={styles.textarea}
                            value={item.notes}
                            onChange={(e) => updateAdditional(selectedApprovedJob.id, item.id, "notes", e.target.value)}
                          />
                        </Field>
                      </div>
                    ))}
                    {(() => {
                      const sub =
                        (selectedApprovedJob.additionalsWhiteNet || 0) +
                        (selectedApprovedJob.additionalsBlackNet || 0);
                      const iva = selectedApprovedJob.additionalsVat || 0;
                      const subUsd =
                        (selectedApprovedJob.additionalsUsdWhiteNet || 0) +
                        (selectedApprovedJob.additionalsUsdBlackNet || 0);
                      const ivaUsd = selectedApprovedJob.additionalsUsdVat || 0;
                      const hasArs = selectedApprovedJob.additionals.some((a: any) => a.currency !== "USD");
                      const hasUsd = subUsd > 0 || selectedApprovedJob.additionals.some((a: any) => a.currency === "USD");
                      return (
                        <div
                          style={{
                            borderTop: "2px solid #e2e8f0",
                            marginTop: 6,
                            paddingTop: 10,
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 20,
                            fontSize: 14,
                            fontWeight: 700,
                          }}
                        >
                          {hasArs && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, width: "100%" }}>
                              <span>Subtotal adicionales: {money(sub)}</span>
                              <span>IVA: {money(iva)}</span>
                              <span>Total c/IVA: {money(sub + iva)}</span>
                            </div>
                          )}
                          {hasUsd && (
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, width: "100%" }}>
                              <span>Subtotal adicionales U$S: {money(subUsd, "USD")}</span>
                              <span>IVA: {money(ivaUsd, "USD")}</span>
                              <span>Total c/IVA: {money(subUsd + ivaUsd, "USD")}</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    </>
                  )}
                </Panel>

                <Panel
                  title="Descuentos"
                  nested
                  actions={<ButtonLike onClick={() => addDiscount(selectedApprovedJob.id)}>Agregar descuento</ButtonLike>}
                >
                  {(selectedApprovedJob.discounts || []).length === 0 ? (
                    <div style={styles.empty}>
                      No hay descuentos cargados. Se usan cuando el cliente da de baja algo despues de aprobado o pagado; RESTAN del valor a cobrar.
                    </div>
                  ) : (
                    (selectedApprovedJob.discounts || []).map((item: any) => (
                      <div key={item.id} style={styles.subCard}>
                        <div style={styles.inlineActions}>
                          <button style={styles.smallBtn} onClick={() => removeDiscount(selectedApprovedJob.id, item.id)}>
                            Quitar descuento
                          </button>
                        </div>
                        <TwoCol>
                          <Field label="Fecha">
                            <input
                              style={styles.input}
                              type="date" min="2015-01-01" max="2100-12-31"
                              value={item.date}
                              onChange={(e) => updateDiscount(selectedApprovedJob.id, item.id, "date", e.target.value)}
                            />
                          </Field>
                          <Field label="Monto">
                            <AmountInput
                              style={styles.input}
                              value={item.amount}
                              onChange={(n) => updateDiscount(selectedApprovedJob.id, item.id, "amount", n)}
                            />
                          </Field>
                        </TwoCol>
                        <Field label="Descripcion">
                          <input
                            style={styles.input}
                            value={item.description}
                            onChange={(e) => updateDiscount(selectedApprovedJob.id, item.id, "description", e.target.value)}
                          />
                        </Field>
                        <Field label="Notas">
                          <textarea
                            style={styles.textarea}
                            value={item.notes}
                            onChange={(e) => updateDiscount(selectedApprovedJob.id, item.id, "notes", e.target.value)}
                          />
                        </Field>
                      </div>
                    ))
                  )}
                </Panel>

                <Panel
                  title="Comision"
                  nested
                  actions={<ButtonLike onClick={() => addCommissionPayment(selectedApprovedJob.id)}>Agregar pago de comision</ButtonLike>}
                >
                  {(() => {
                    const n = selectedApprovedJob.commissionPayments.filter((p: any) => !p.cuentaId && sinCuentaQueCuenta(cuentas, selectedApprovedJob.company, p.paymentDate)).length;
                    return n > 0 ? (
                      <div style={avisoSinCuenta}>
                        ⚠ {n === 1 ? "1 pago de comisión no dice" : `${n} pagos de comisión no dicen`} de qué cuenta salió la plata. Elegila en cada pago (queda en rojo).
                      </div>
                    ) : null;
                  })()}
                  {(() => {
                    const t = totalesComisiones(selectedApprovedJob.commissionPayments);
                    return t.cantidad > 0 ? (
                      <TotalesBloque
                        titulo={`${t.cantidad} pago${t.cantidad === 1 ? "" : "s"} de comisión`}
                        filas={[["Pagado en blanco", t.blanco], ["Pagado en negro", t.negro], ["Total pagado", t.total, true]]}
                      />
                    ) : null;
                  })()}
                  <div style={styles.metricGrid}>
                    <MiniMetric label="Comision" value={money(selectedApprovedJob.commissionAmount)} />
                    <MiniMetric label="Pagado" value={money(selectedApprovedJob.commissionPaidTotal)} />
                    <MiniMetric label="Pendiente" value={money(selectedApprovedJob.commissionPending)} />
                  </div>
                  {selectedApprovedJob.commissionPayments.length === 0 ? (
                    <div style={styles.empty}>No hay pagos de comision cargados.</div>
                  ) : (
                    selectedApprovedJob.commissionPayments.map((payment) => (
                      <div key={payment.id} style={styles.subCard}>
                        <div style={styles.inlineActions}>
                          <button style={styles.smallBtn} onClick={() => removeCommissionPayment(selectedApprovedJob.id, payment.id)}>
                            Quitar pago
                          </button>
                        </div>
                        <TwoCol>
                          <Field label="Fecha">
                            <FechaDeFicha
                              style={styles.input}
                              value={payment.paymentDate}
                              onGuardar={(v) => updateCommissionPayment(selectedApprovedJob.id, payment.id, "paymentDate", v)}
                            />
                          </Field>
                          <Field label="Monto">
                            <AmountInput
                              style={styles.input}
                              value={payment.amount}
                              onChange={(n) => updateCommissionPayment(selectedApprovedJob.id, payment.id, "amount", n)}
                            />
                          </Field>
                        </TwoCol>
                        <Field label="Administración (blanco/negro)">
                          <select
                            style={styles.input}
                            value={payment.administration || "blanco"}
                            onChange={(e) => updateCommissionPayment(selectedApprovedJob.id, payment.id, "administration", e.target.value)}
                          >
                            <option value="blanco">Blanco</option>
                            <option value="negro">Negro</option>
                          </select>
                        </Field>
                        {(
                          <SelectorCuenta
                            cuentas={cuentas || []}
                            company={selectedApprovedJob.company}
                            moneda="ARS"
                            label="De qué cuenta salió"
                            value={payment.cuentaId}
                            onChange={(id) => updateCommissionPayment(selectedApprovedJob.id, payment.id, "cuentaId", id)}
                          />
                        )}
                        <Field label="Nota">
                          <input
                            style={styles.input}
                            value={payment.note}
                            onChange={(e) => updateCommissionPayment(selectedApprovedJob.id, payment.id, "note", e.target.value)}
                          />
                        </Field>
                        <Field label="Responsable / firmante">
                          <FirmanteCelda value={payment.firmante} firmadoEn={payment.firmadoEn} />
                        </Field>
                        <div style={styles.uploadActions}>
                          <label style={styles.buttonLikeLabel}>
                            Cargar comprobante
                            <input
                              type="file"
                              style={{ display: "none" }}
                              onChange={(e) =>
                                uploadApprovedJobFile(
                                  selectedApprovedJob.id,
                                  "commissionPayments",
                                  payment.id,
                                  e.target.files?.[0] || null
                                )
                              }
                            />
                          </label>
                          {payment.attachmentName && (
                            <div style={styles.fileName}>{payment.attachmentName}</div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </Panel>
              </div>

              <Panel
                title="Retenciones"
                nested
                actions={<ButtonLike onClick={() => addRetention(selectedApprovedJob.id)}>Agregar retencion</ButtonLike>}
              >
                {(() => {
                  const t = totalesRetenciones(selectedApprovedJob.retentions);
                  return t.cantidad > 0 ? (
                    <TotalesBloque titulo={`${t.cantidad} retenci${t.cantidad === 1 ? "ón" : "ones"}`} filas={[["Total retenido", t.total, true]]} />
                  ) : null;
                })()}
                {selectedApprovedJob.retentions.length === 0 ? (
                  <div style={styles.empty}>No hay retenciones cargadas.</div>
                ) : (
                  selectedApprovedJob.retentions.map((retention) => (
                    <div key={retention.id} style={styles.subCard}>
                      <div style={styles.inlineActions}>
                        <button style={styles.smallBtn} onClick={() => removeRetention(selectedApprovedJob.id, retention.id)}>
                          Quitar retencion
                        </button>
                      </div>
                      <TwoCol>
                        <Field label="Numero">
                          <input
                            style={styles.input}
                            value={retention.retentionNumber}
                            onChange={(e) =>
                              updateRetention(selectedApprovedJob.id, retention.id, "retentionNumber", e.target.value)
                            }
                          />
                        </Field>
                        <Field label="Fecha">
                          <input
                            style={styles.input}
                            type="date" min="2015-01-01" max="2100-12-31"
                            value={retention.retentionDate}
                            onChange={(e) =>
                              updateRetention(selectedApprovedJob.id, retention.id, "retentionDate", e.target.value)
                            }
                          />
                        </Field>
                        <Field label="Tipo">
                          <input
                            style={styles.input}
                            value={retention.retentionType}
                            onChange={(e) =>
                              updateRetention(selectedApprovedJob.id, retention.id, "retentionType", e.target.value)
                            }
                          />
                        </Field>
                        <Field label="Monto">
                          <AmountInput
                            style={styles.input}
                            value={retention.amount}
                            onChange={(n) =>
                              updateRetention(selectedApprovedJob.id, retention.id, "amount", n)
                            }
                          />
                        </Field>
                      </TwoCol>
                      <Field label="Notas">
                        <input
                          style={styles.input}
                          value={retention.notes || ""}
                          onChange={(e) => updateRetention(selectedApprovedJob.id, retention.id, "notes", e.target.value)}
                        />
                      </Field>
                      <div style={styles.uploadActions}>
                        <label style={styles.buttonLikeLabel}>
                          Cargar formulario
                          <input
                            type="file"
                            style={{ display: "none" }}
                            onChange={(e) =>
                              uploadApprovedJobFile(
                                selectedApprovedJob.id,
                                "retentions",
                                retention.id,
                                e.target.files?.[0] || null
                              )
                            }
                          />
                        </label>
                        {retention.attachmentName && (
                          <div style={styles.fileName}>{retention.attachmentName}</div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Panel>
            </Panel>
            </div>
            </div>
          )}
          {financiando && onGuardarFinanciacion && onGuardarPagoDeCuota && (() => {
            const j = approvedJobsSummary.find((x: any) => x.id === financiando.jobId);
            const planes = planesDelTrabajo(j);
            const plan = planes.find((p) => p.id === financiando.planId);
            if (!j || (financiando.planId != null && !plan)) return null;
            const otras = planes.filter((p) => p.id !== financiando.planId);
            const libre = saldosAFinanciar(j.saldoSinPlan, planes);
            return (
              <FichaFinanciacion
                key={`${j.id}-${financiando.planId}`}
                titulo={`${j.budgetNumber} · ${j.client}`}
                company={j.company}
                plan={plan}
                otras={planes.map((p) => ({ id: p.id, nombre: nombreDelPlan(p, planes) }))}
                puedeSumar={libre.ars > 1 || libre.usd > 1}
                onVerOtra={(planId) => setFinanciando({ jobId: j.id, planId })}
                cobros={plan ? cobrosDe(plan, planes, j.payments) : []}
                saldos={saldosAFinanciar(j.saldoSinPlan, otras)}
                cuentas={cuentas || []}
                hoy={today}
                cotizacionReferencia={cotizacionReferencia}
                money={money}
                onGuardar={(f) => {
                  const id = onGuardarFinanciacion(j.id, f);
                  if (id != null) setFinanciando({ jobId: j.id, planId: id });
                  return id != null;
                }}
                onQuitar={() => !!plan && !!onQuitarFinanciacion?.(j.id, plan.id)}
                onGuardarPago={(p) => !!plan && onGuardarPagoDeCuota(j.id, plan.id, p)}
                onBorrarPago={(id) => removePayment(j.id, id)}
                onCerrar={() => setFinanciando(null)}
              />
            );
          })()}
          {devolviendo && onGuardarDevolucion && (() => {
            const j = approvedJobsSummary.find((x: any) => x.id === devolviendo.jobId);
            const previa = devolucionesDe(j).find((d) => d.id === devolviendo.id);
            if (!j || (devolviendo.id != null && !previa)) return null;
            // El trabajo como esta SIN esta devolucion (al editarla, se le saca su propio efecto).
            const sinEsta = (moneda: "ARS" | "USD", valor: number, cobrado: number, retenciones: number) => {
              const propia = previa && previa.currency === moneda ? previa : null;
              const total = cobrado + Number(propia?.monto || 0);
              return { valor: valor + Number(propia?.valorMenos || 0), cobrado: total, plataCobrada: total - retenciones };
            };
            const pagos: any[] = j.payments || [];
            return (
              <FichaDevolucion
                key={`${j.id}-${devolviendo.id}`}
                titulo={`${j.budgetNumber} · ${j.client}`}
                company={j.company}
                previa={previa}
                situacion={{
                  ARS: sinEsta("ARS", Number(j.valueToCollect || 0), Number(j.collectedTotal || 0), Number(j.retentionsTotal || 0)),
                  USD: sinEsta("USD", Number(j.valorUsd || 0), Number(j.paymentsUsdTotal || 0), 0),
                }}
                inicial={{
                  currency: pagos.every((p) => p.currency === "USD" && !p.arsApplied) ? "USD" : "ARS",
                  administration: pagos.every((p) => p.administration === "negro") ? "negro" : "blanco",
                }}
                cuentas={cuentas || []}
                hoy={today}
                money={money}
                onGuardar={(d) => onGuardarDevolucion(j.id, d)}
                onBorrar={onBorrarDevolucion && previa ? () => { if (onBorrarDevolucion(j.id, previa.id)) setDevolviendo(null); } : undefined}
                onCerrar={() => setDevolviendo(null)}
              />
            );
          })()}
          {finalizando && (() => {
            const j = approvedJobsSummary.find((x: any) => x.id === finalizando.id) || finalizando;
            const ff = faltaFacturar(j);
            const fc = Number(j.remainingToPay || 0);
            const exc = Number(j.cobradoDeMas || 0);
            const fco = Number(j.commissionPending || 0);
            const faltas: string[] = [];
            if (ff > 1) faltas.push(`Falta facturar ${money(ff)}`);
            if (fc > 1) faltas.push(`Falta cobrar ${money(fc)}`);
            if (Number(j.remainingToPayUsd || 0) > 1) faltas.push(`Falta cobrar ${money(j.remainingToPayUsd, "USD")}${planesDelTrabajo(j).some((f) => f.moneda === "USD") ? " de la financiación" : ""}`);
            if (exc > 1) faltas.push(`Se cobró de más ${money(exc)}`);
            if (fco > 1) faltas.push(`Falta pagar comisión ${money(fco)}`);
            // Toda plata dice su cuenta (Nicolas, 2026-11-10: "obligatoria, nada por defecto").
            const cobrosSinCuenta = (j.payments || []).filter((p: any) => !p.cuentaId && sinCuentaQueCuenta(cuentas, j.company, p.paymentDate)).length;
            const comisionesSinCuenta = (j.commissionPayments || []).filter((p: any) => !p.cuentaId && sinCuentaQueCuenta(cuentas, j.company, p.paymentDate)).length;
            if (cobrosSinCuenta) faltas.push(`${cobrosSinCuenta} cobro${cobrosSinCuenta === 1 ? "" : "s"} sin la cuenta a la que entró`);
            if (comisionesSinCuenta) faltas.push(`${comisionesSinCuenta} pago${comisionesSinCuenta === 1 ? "" : "s"} de comisión sin la cuenta de la que salió`);
            const diferencia = fc > 1 ? fc : exc > 1 ? -exc : 0;
            const grande = Math.abs(diferencia) > Math.max(1, Number(j.valueToCollect || 0)) * 0.02;
            const finalizar = () => {
              updateApprovedJob(j.id, "executionStatus", "finalizado");
              setFinalizando(null);
            };
            return (
              <div onClick={() => setFinalizando(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4600, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "60px 12px" }}>
                <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, width: "min(560px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}>
                  <strong style={{ fontSize: 16 }}>Finalizar {j.budgetNumber} · {j.client}</strong>
                  {faltas.length === 0 ? (
                    <div style={{ fontSize: 13, color: "#166534" }}>✓ Está todo: facturado, cobrado y la comisión paga. Pasa a Terminados.</div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13, color: "#991b1b", fontWeight: 700 }}>Antes de finalizar, mirá lo que falta:</div>
                      <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#7f1d1d" }}>
                        {faltas.map((x) => <li key={x}>{x}</li>)}
                      </ul>
                      <div style={{ fontSize: 12.5, color: "#475569" }}>
                        Si lo finalizás igual, queda con ⚠ en rojo hasta que se resuelva. Si la diferencia en los cobros es un redondeo, cerrala
                        como <strong>arqueo de caja</strong>: el saldo del trabajo queda en cero y la diferencia va a Costos, grupo "Arqueo de caja"
                        (lo que no se cobró suma, lo cobrado de más resta). No es un pago: no toca el banco ni el cash flow.
                      </div>
                    </>
                  )}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, flexWrap: "wrap" }}>
                    <ButtonLike secondary onClick={() => setFinalizando(null)}>Cancelar</ButtonLike>
                    {diferencia !== 0 && (
                      <ButtonLike
                        onClick={() => {
                          if (grande && !window.confirm(`La diferencia (${money(Math.abs(diferencia))}) es más del 2% de lo que había que cobrar. ¿Seguro que es un redondeo y la cerrás como arqueo de caja?`)) return;
                          updateApprovedJob(j.id, "ajusteCierre" as any, { monto: Math.round(diferencia * 100) / 100, fecha: new Date().toISOString().slice(0, 10) } as any);
                          finalizar();
                        }}
                      >
                        Cerrar {diferencia > 0 ? "lo que falta cobrar" : "lo cobrado de más"} ({money(Math.abs(diferencia))}) como arqueo de caja y finalizar
                      </ButtonLike>
                    )}
                    <ButtonLike secondary={faltas.length > 0} onClick={finalizar}>
                      {faltas.length ? "Finalizar igual" : "Finalizar"}
                    </ButtonLike>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
  );
}

// Colores del estado del cobro: los mismos que en la planilla (violeta = estimado, rojo = inamovible).
const ESTADO_COBRO_COLOR = {
  estimado: { fg: "#7c3aed", bg: "#f5f3ff" },
  inamovible: { fg: "#dc2626", bg: "#fef2f2" },
};

// Boton "Guardar este trabajo" de la ficha: guarda en el servidor y muestra el resultado de la
// VERIFICACION (relectura). Verde = esta en el servidor tal cual se ve; rojo = hay que volver a probar.
// [etiqueta, monto, destacado?, moneda?]
type FilaTotal = [string, number, boolean?, string?];

// TOTALES DEL BLOQUE (03/11/2026): lo que suma lo cargado en el bloque (ver domain/totalesTrabajo).
function TotalesBloque({ titulo, filas }: { titulo: string; filas: FilaTotal[] }) {
  return (
    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 12px", marginBottom: 10, fontSize: 13 }}>
      <div style={{ fontWeight: 700, color: "#475569", marginBottom: 4 }}>Totales · {titulo}</div>
      {filas.map(([label, monto, destacado, moneda]) => (
        <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontWeight: destacado ? 700 : 400, color: label.startsWith("  ") ? "#64748b" : "#0f172a", fontVariantNumeric: "tabular-nums" }}>
          <span style={{ whiteSpace: "pre" }}>{label}</span>
          <span>{moneda ? `${moneda} ${monto.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : money(monto)}</span>
        </div>
      ))}
    </div>
  );
}

function BotonGuardarTrabajo({ onGuardar }: { onGuardar: () => Promise<{ ok: boolean; texto: string }> }) {
  const [estado, setEstado] = React.useState<"" | "guardando" | "ok" | "error">("");
  const [texto, setTexto] = React.useState("");
  const guardar = async () => {
    if (estado === "guardando") return;
    setEstado("guardando");
    setTexto("");
    const r = await onGuardar();
    setEstado(r.ok ? "ok" : "error");
    setTexto(r.texto);
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <button
        type="button"
        onClick={guardar}
        disabled={estado === "guardando"}
        title="Sube este trabajo al servidor ahora (sin esperar el guardado automático) y verifica que quedó igual a lo que ves."
        style={{
          padding: "7px 14px",
          borderRadius: 8,
          border: "1px solid #15803d",
          background: estado === "guardando" ? "#86efac" : "#16a34a",
          color: "#ffffff",
          fontWeight: 800,
          fontSize: 13,
          cursor: estado === "guardando" ? "wait" : "pointer",
        }}
      >
        {estado === "guardando" ? "Guardando…" : "💾 Guardar este trabajo"}
      </button>
      {texto && (
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: estado === "ok" ? "#15803d" : "#b91c1c",
            maxWidth: 420,
          }}
        >
          {texto}
        </span>
      )}
    </span>
  );
}

// Tachado suave de la fila de un trabajo COMPLETO Y FINALIZADO: linea fina y semitransparente para
// que se lea todo igual. Va por celda (td) porque el tachado de un <tr> no baja a las celdas en todos
// los navegadores.
const FILA_TERMINADA_CSS = `
.fila-trabajo-terminado td {
  text-decoration: line-through;
  text-decoration-color: rgba(7, 89, 133, 0.38);
  text-decoration-thickness: 1px;
}
.fila-trabajo-terminado td * { text-decoration: inherit; }
`;
