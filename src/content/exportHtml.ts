// Genera HTML para exportar a la carpeta de gestion: presupuestos y trabajos aprobados (uno por
// archivo, dentro de la carpeta del cliente) y resumenes mensuales. Pensado para seguimiento.
import { devolucionesDe, devueltoAlCliente, valorQueNoCompra } from "../domain/devoluciones";
import { cobradoDelPlan, cobrosDe, estadoDeCuotas, planDelCobro, planesDelTrabajo, textoSaldo, type Financiacion } from "../domain/financiacion";
import type { SavedBudget, RemitoDraft, Payment, Invoice } from "../domain/types";
import { money } from "../lib/format";
import { getPlanoSemaphore, isPlanoPending, comparePlanoUrgency } from "../domain/planos";
import { partesAdicional } from "../domain/adicionales";
import { nombreEstado } from "../domain/estadoTrabajo";
import { describirTrabajo } from "../domain/jobDescription";
import { resumirMaterialesDelTrabajo } from "../domain/jobMaterials";
import { ordenarSubpresupuestos } from "../domain/budgetSections";

const esc = (s: unknown): string =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

// Limpia un texto para usarlo como nombre de carpeta o archivo (saca caracteres invalidos).
export const safeName = (s: string): string =>
  (s || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim() || "sin-nombre";

const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];
export const monthLabelEs = (monthKey: string): string => {
  const [y, m] = (monthKey || "").split("-").map(Number);
  if (!y || !m) return "sin fecha";
  return `${MONTHS_ES[m - 1]} ${y}`;
};

const CSS = `
*{box-sizing:border-box}
body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a;line-height:1.5;max-width:820px;margin:0 auto;padding:28px 20px;background:#fff}
h1{font-size:22px;margin:0 0 2px}
h2{font-size:16px;color:#334155;margin:20px 0 8px;border-bottom:2px solid #f1f5f9;padding-bottom:4px}
.sub{color:#475569;margin:0 0 16px;font-size:14px}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:14px}
th{text-align:left;padding:6px 10px;border-bottom:2px solid #e2e8f0;color:#475569;font-size:12px;text-transform:uppercase}
td{padding:6px 10px;border-bottom:1px solid #f1f5f9;color:#334155}
td.num,th.num{text-align:right}
.tot{font-weight:700;color:#0f172a}
.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700}
.ok{background:#dcfce7;color:#166534}.no{background:#fee2e2;color:#991b1b}.dr{background:#e2e8f0;color:#475569}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:8px 0}
.card{border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px}
.card .k{font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700}
.card .v{font-size:18px;font-weight:700;margin-top:2px}
footer{color:#94a3b8;font-size:12px;text-align:center;margin-top:24px}
.blk{break-inside:avoid;page-break-inside:avoid}
.noprint{background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;padding:8px 10px;color:#475569;font-size:13px}
@media print{body{padding:0}.noprint{display:none}}
`;

const page = (title: string, body: string): string =>
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(
    title
  )}</title><style>${CSS}</style></head><body>${body}<footer>Generado desde el Sistema de Gestion Grupo BGA</footer></body></html>`;

const statusPill = (status: string): string => {
  if (status === "aprobado") return `<span class="pill ok">Aprobado</span>`;
  if (status === "no_aprobado") return `<span class="pill no">No aprobado</span>`;
  return `<span class="pill dr">Borrador</span>`;
};

// ---- Presupuestos ----

export const budgetFileName = (b: SavedBudget): string =>
  safeName(`Presupuesto ${b.number}${b.project ? " - " + b.project : ""}`) + ".html";

export function buildBudgetHtml(b: SavedBudget): string {
  const t = b.snapshot?.totals as any;
  const body = `
    <h1>Presupuesto N&deg; ${esc(b.number)}</h1>
    <p class="sub">${esc(b.client)} &middot; ${esc(b.project)} &middot; ${esc(b.date || "sin fecha")} &middot; ${statusPill(
    b.status
  )}${b.exportedAt ? " &middot; exportado" : ""}</p>
    <div class="grid">
      <div class="card"><div class="k">Neto</div><div class="v">${money(b.netPrice)}</div></div>
      <div class="card"><div class="k">Descuentos</div><div class="v">${money(b.totalDiscountAmount)}</div></div>
      <div class="card"><div class="k">Precio final</div><div class="v">${money(b.finalPrice)}</div></div>
      <div class="card"><div class="k">Comision</div><div class="v">${money(b.commissionAmount)}</div></div>
    </div>
    ${
      t
        ? `<h2>Composicion del costo</h2>
    <table><tbody>
      <tr><td>Materiales</td><td class="num">${money(t.totalMaterials)}</td></tr>
      <tr><td>Insumos</td><td class="num">${money(t.totalBasicSupplies)}</td></tr>
      <tr><td>Mano de obra</td><td class="num">${money(t.totalLabor)}</td></tr>
      <tr><td>Costos fijos</td><td class="num">${money(t.fixedCostsApplied)}</td></tr>
      <tr class="tot"><td>Costo total</td><td class="num">${money(t.totalCost)}</td></tr>
    </tbody></table>`
        : ""
    }
    <h2>Datos</h2>
    <table><tbody>
      <tr><td>Empresa</td><td>${esc(b.company)}</td></tr>
      <tr><td>Plazo de entrega</td><td>${esc(b.deliveryTerm || "-")}</td></tr>
      <tr><td>Responsable</td><td>${esc(b.projectManager || "-")}</td></tr>
      <tr><td>Revision</td><td>${esc(b.revisionNumber || 1)}</td></tr>
    </tbody></table>`;
  return page(`Presupuesto ${b.number} - ${b.client}`, body);
}

export function buildBudgetsSummaryHtml(budgets: SavedBudget[], monthKey: string): string {
  const rows = budgets
    .map(
      (b) =>
        `<tr><td>${esc(b.number)}</td><td>${esc(b.client)}</td><td>${esc(
          b.project
        )}</td><td>${esc(b.date || "-")}</td><td class="num">${money(
          b.finalPrice
        )}</td><td>${statusPill(b.status)}</td></tr>`
    )
    .join("");
  const total = budgets.reduce((acc, b) => acc + Number(b.finalPrice || 0), 0);
  const approved = budgets.filter((b) => b.status === "aprobado").length;
  const body = `
    <h1>Resumen de presupuestos</h1>
    <p class="sub">${monthLabelEs(monthKey)} &middot; ${budgets.length} presupuesto(s) &middot; ${approved} aprobado(s)</p>
    <table>
      <thead><tr><th>N&deg;</th><th>Cliente</th><th>Proyecto</th><th>Fecha</th><th class="num">Final</th><th>Estado</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr class="tot"><td colspan="4">Total</td><td class="num">${money(total)}</td><td></td></tr></tfoot>
    </table>`;
  return page(`Resumen presupuestos ${monthKey}`, body);
}

// ---- Presupuesto para el cliente (historial) ----

// Forma minima que necesita el documento del cliente: sirve tanto un SavedBudget (historial) como el
// borrador en edicion (al tocar "Exportar PDF cliente"). El snapshot lleva budget/subBudgets/totals.
export type ClientBudgetInput = {
  number: string;
  client: string;
  project: string;
  netPrice: number;
  finalPrice: number;
  date?: string;
  deliveryTerm?: string;
  revisionNumber?: number;
  snapshot?: any;
};

// Marca de actualizacion para el nombre de archivo: la revision 1 es el original (sin marca); la 2 es
// "ACT 1", la 3 "ACT 2", etc. Asi cada actualizacion se guarda al lado del original sin pisarlo.
export const actSuffix = (revisionNumber?: number): string =>
  revisionNumber && revisionNumber > 1 ? ` - ACT ${revisionNumber - 1}` : "";

// Nombre del archivo del historial: "P-<numero> - <cliente> - <descripcion>[ - ACT k].html".
export const clientBudgetFileName = (b: ClientBudgetInput): string =>
  safeName(
    `P-${b.number} - ${b.client || "sin cliente"} - ${b.project || "sin descripcion"}${actSuffix(
      b.revisionNumber
    )}`
  ) + ".html";

// Documento del presupuesto TAL COMO SE PRESENTA AL CLIENTE: encabezado con color de empresa, datos,
// descripcion/alcance y subpresupuestos con sus materiales incluidos y total con IVA. NO muestra el
// desglose de costos interno (materiales/mano de obra/costos fijos). theme = colores de la empresa.
export function buildClientBudgetHtml(
  b: ClientBudgetInput,
  theme: { short: string; primary: string; soft: string }
): string {
  const snap: any = b.snapshot || {};
  const bd: any = snap.budget || {};
  // Orden alfabetico, igual que en pantalla: el cliente lee la misma lista que el presupuestador.
  const sections: any[] = ordenarSubpresupuestos(snap.subBudgets || []);
  const totals: any = snap.totals || {};
  // El `preview` de una imagen es base64 (autocontenido) o una URL publica del bucket budget-images.
  // Se usa tal cual (igual que la impresion al cliente); solo se neutraliza la comilla doble del atributo.
  const srcAttr = (s: string) => String(s || "").replace(/"/g, "%22");
  const logos: any[] = bd.logos || [];
  const refImages: any[] = bd.referenceImages || [];
  const logosHtml = logos
    .map((img: any) => `<img class="logo" src="${srcAttr(img.preview)}" alt="${esc(img.name || "")}">`)
    .join("");
  const refHtml = refImages
    .map((img: any) => `<img src="${srcAttr(img.preview)}" alt="${esc(img.name || "")}">`)
    .join("");
  const meta = (label: string, value: string) =>
    `<div><div class="eyebrow">${esc(label)}</div><div class="metaval">${esc(
      value || "-"
    )}</div></div>`;
  // Moneda del bloque: por defecto pesos. Un bloque en U$S debe exportarse con su signo (U$S), no "$".
  const sectionCurrency = (s: any): "ARS" | "USD" =>
    String(s?.currency || "").toUpperCase() === "USD" ? "USD" : "ARS";
  const sectionsHtml = sections
    .map((s: any, i: number) => {
      const mats = (s.materials || []).map((m: any) => `<li>${esc(m.description)}</li>`).join("");
      const cur = sectionCurrency(s);
      // Cantidad cotizada del bloque (1 = una unidad). El total del bloque = unitario x cantidad.
      const qty = Number(s.quantity) > 0 ? Number(s.quantity) : 1;
      const unitFinal = Number(s.totals?.finalPrice || 0);
      return `
      <div class="card">
        <div class="cardhead">
          <div class="eyebrow">${esc(s.title || `Subpresupuesto ${i + 1}`)}${
        qty > 1 ? ` <span class="pill" style="margin-left:6px">Cantidad: ${qty}</span>` : ""
      }${
        cur === "USD" ? ' <span class="pill" style="margin-left:6px">U$S</span>' : ""
      }</div>
          <div class="pill">Total c/IVA ${money(unitFinal * qty, cur)}</div>
        </div>
        ${
          qty > 1
            ? `<div class="muted">Cantidad: ${qty} &middot; Unitario c/IVA: ${money(unitFinal, cur)} &middot; Total: ${money(unitFinal * qty, cur)}</div>`
            : ""
        }
        ${s.notes ? `<div class="muted">${esc(s.notes)}</div>` : ""}
        <div class="eyebrow" style="margin-top:10px">Materiales incluidos</div>
        <ul class="mats">${mats || `<li class="muted">Sin materiales cargados.</li>`}</ul>
      </div>`;
    })
    .join("");
  const body = `
    <div class="head">
      <div class="brandrow">
        ${logosHtml}
        <div>
          <div class="brand">${esc(theme.short)}</div>
          <div class="muted">CUIT ${esc(bd.cuit || "-")}</div>
        </div>
      </div>
      <div style="text-align:right">
        <div class="eyebrow">Presupuesto</div>
        <div class="num">N&deg; ${esc(b.number)}</div>
        <div class="muted">${esc(bd.date || b.date || "-")}</div>
      </div>
    </div>
    <div class="accent"></div>
    <h1>${esc(b.project)}</h1>
    <div>${esc(b.client)}</div>
    ${bd.clientTaxId ? `<div class="muted">CUIT/CUIL cliente: ${esc(bd.clientTaxId)}</div>` : ""}
    <div class="metagrid">
      ${meta("Fecha", bd.date || b.date)}
      ${meta("Plazo de entrega", bd.deliveryTerm || b.deliveryTerm)}
      ${meta("Forma de pago", bd.paymentTerms)}
      ${meta("Validez", bd.validity)}
    </div>
    ${
      bd.notes
        ? `<div class="accentcard"><div class="eyebrow">Descripcion</div><div>${esc(bd.notes)}</div></div>`
        : ""
    }
    ${
      bd.scope
        ? `<div class="accentcard"><div class="eyebrow">Alcance</div><div>${esc(bd.scope)}</div></div>`
        : ""
    }
    ${
      refHtml
        ? `<div class="card"><div class="eyebrow">Imagenes de referencia</div><div class="refgrid">${refHtml}</div></div>`
        : ""
    }
    ${sectionsHtml}
    ${(() => {
      // Los bloques en U$S NO se suman con los pesos (misma regla que el editor y la reserva). El
      // total consolidado (`totals`) es SOLO pesos; los dólares se totalizan aparte desde los bloques
      // dolarizados. Si el presupuesto es todo en dólares, no mostramos un "$ 0" que confunda.
      const usdSections = sections.filter((s: any) => sectionCurrency(s) === "USD");
      const pesoSections = sections.filter((s: any) => sectionCurrency(s) !== "USD");
      // Escala cada bloque por su cantidad cotizada (igual que el consolidado del editor).
      const qtyOf = (s: any) => (Number(s.quantity) > 0 ? Number(s.quantity) : 1);
      const usdNet = usdSections.reduce((a: number, s: any) => a + Number(s.totals?.netPrice || 0) * qtyOf(s), 0);
      const usdFinal = usdSections.reduce((a: number, s: any) => a + Number(s.totals?.finalPrice || 0) * qtyOf(s), 0);
      const hasUsd = usdSections.length > 0 && (usdNet !== 0 || usdFinal !== 0);
      const showPesos = pesoSections.length > 0 || !hasUsd;
      const pesoLabel = hasUsd ? " (pesos)" : "";
      const pesoBlock = showPesos
        ? `<div><span class="muted">Neto${pesoLabel}</span> ${money(totals.netPrice ?? b.netPrice)}</div>
      <div class="final">Precio final c/IVA${pesoLabel} ${money(totals.finalPrice ?? b.finalPrice)}</div>`
        : "";
      const usdBlock = hasUsd
        ? `<div style="margin-top:6px"><span class="muted">Neto (U$S)</span> ${money(usdNet, "USD")}</div>
      <div class="final">Precio final c/IVA (U$S) ${money(usdFinal, "USD")}</div>`
        : "";
      return `<div class="total">
      ${pesoBlock}
      ${usdBlock}
    </div>`;
    })()}`;
  const css = `
    *{box-sizing:border-box}
    body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1a2230;line-height:1.5;max-width:820px;margin:0 auto;padding:28px 22px;background:#fff}
    .head{display:flex;justify-content:space-between;align-items:center;gap:14px}
    .brandrow{display:flex;align-items:center;gap:12px}
    .logo{height:46px;width:auto;max-width:150px;object-fit:contain}
    .refgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:8px}
    .refgrid img{width:100%;height:auto;border-radius:8px;border:1px solid #e6e9ee}
    .brand{font-size:18px;font-weight:600;color:${theme.primary}}
    .num{font-size:20px;font-weight:600;color:${theme.primary}}
    .muted{color:#8a94a6;font-size:12px}
    .eyebrow{font-size:9.5px;letter-spacing:1.6px;text-transform:uppercase;color:${theme.primary};font-weight:700;margin-bottom:4px}
    .accent{height:2px;background:${theme.primary};margin:14px 0}
    h1{font-size:22px;margin:6px 0 2px}
    .metagrid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}
    .metaval{font-size:13px}
    .accentcard{border-left:4px solid ${theme.primary};background:${theme.soft}66;border-radius:8px;padding:10px 14px;margin-top:14px}
    .card{border:1px solid #e6e9ee;border-radius:10px;padding:14px;margin-top:14px}
    .cardhead{display:flex;justify-content:space-between;align-items:center;gap:12px}
    .pill{font-size:12px;font-weight:700;color:${theme.primary};background:${theme.soft}b3;border:1px solid ${theme.primary};border-radius:999px;padding:3px 12px;white-space:nowrap}
    .mats{margin:6px 0 0;padding-left:16px;columns:2;column-gap:28px;font-size:9.5px;line-height:1.3;font-weight:400}
    .mats li{margin:1px 0;break-inside:avoid;font-weight:400}
    .total{display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:12px;border-top:2px solid ${theme.primary}}
    .final{font-size:16px;font-weight:700;color:${theme.primary}}
    footer{color:#94a3b8;font-size:12px;text-align:center;margin-top:24px}
    @media print{body{padding:0}}
  `;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Presupuesto ${esc(
    b.number
  )} - ${esc(
    b.client
  )}</title><style>${css}</style></head><body>${body}<footer>${esc(theme.short)} &middot; Presupuesto N&deg; ${esc(
    b.number
  )}</footer></body></html>`;
}

// Resumen del historial: lista de todos los presupuestos que se van exportando para el cliente.
export function buildBudgetsHistorialHtml(budgets: SavedBudget[]): string {
  const rows = budgets
    .slice()
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .map(
      (b) =>
        `<tr><td>P-${esc(b.number)}</td><td>${esc(b.client)}</td><td>${esc(
          b.project
        )}</td><td>${esc(b.date || "-")}</td><td class="num">${money(
          b.finalPrice
        )}</td><td>${statusPill(b.status)}</td><td>${b.exportedAt ? "Si" : "-"}</td></tr>`
    )
    .join("");
  const total = budgets.reduce((acc, b) => acc + Number(b.finalPrice || 0), 0);
  const body = `
    <h1>Historial de presupuestos</h1>
    <p class="sub">${budgets.length} presupuesto(s) para presentar al cliente</p>
    <table>
      <thead><tr><th>N&deg;</th><th>Cliente</th><th>Proyecto</th><th>Fecha</th><th class="num">Final</th><th>Estado</th><th>Exportado</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7">Sin presupuestos.</td></tr>`}</tbody>
      <tfoot><tr class="tot"><td colspan="4">Total</td><td class="num">${money(
        total
      )}</td><td></td><td></td></tr></tfoot>
    </table>`;
  return page("Historial de presupuestos", body);
}

// ---- Trabajos aprobados ----

export const jobFileName = (job: any): string =>
  safeName(`Trabajo ${job.budgetNumber}${job.project ? " - " + job.project : ""}`) + ".html";

// Nombre de la CARPETA de un trabajo dentro de la del cliente: "<N presup> - <proyecto>" (sin extension).
// Es la clave que usa el import para reconocer a que trabajo pertenece un archivo dejado en sus subcarpetas.
export const jobFolderName = (job: any): string =>
  safeName(`${job.budgetNumber || "s-n"}${job.project ? " - " + job.project : ""}`);

export function buildJobHtml(job: any): string {
  const body = `
    <h1>Trabajo N&deg; ${esc(job.budgetNumber)}</h1>
    <p class="sub">${esc(job.client)} &middot; ${esc(job.project)} &middot; ${esc(
    job.company
  )} &middot; ${esc(nombreEstado(job.executionStatus) || "-")}</p>
    <div class="grid">
      <div class="card"><div class="k">Neto</div><div class="v">${money(job.soldNetPrice)}</div></div>
      <div class="card"><div class="k">Valor a cobrar</div><div class="v">${money(job.valueToCollect)}</div></div>
      <div class="card"><div class="k">Cobrado</div><div class="v">${money(job.collectedTotal)}</div></div>
      <div class="card"><div class="k">Saldo</div><div class="v">${textoSaldo(job, money)}</div></div>
    </div>
    <h2>Facturacion</h2>
    <table><tbody>
      <tr><td>% facturado</td><td class="num">${Number(job.billedPct || 0).toFixed(2)}%</td></tr>
      <tr><td>Neto facturado</td><td class="num">${money(job.billedNet)}</td></tr>
      <tr><td>IVA (sobre lo facturado)</td><td class="num">${money(job.invoiceVatAmount)}</td></tr>
      <tr><td>Circuito negro</td><td class="num">${money(job.blackNet)}</td></tr>
    </tbody></table>`;
  return page(`Trabajo ${job.budgetNumber} - ${job.client}`, body);
}

// Resumen de la ficha PARA PRESENTAR AL CLIENTE: cómo viene el trabajo, las facturas emitidas, el
// detalle de pagos recibidos, el de RETENCIONES y el saldo. NO muestra blanco/negro ni datos internos.
// Las retenciones son plata que el cliente ya pagó (se la quedó el fisco a cuenta nuestra): si no
// figuran, el cliente ve un saldo que no coincide con lo que transfirió. Por eso van con su propia
// tabla y con un cierre que muestra la resta completa.
// Que se contrato: la descripcion del trabajo y cada subpresupuesto con la suya. Va arriba de los
// numeros porque es lo que el cliente entiende (Nicolas, 2026-08-28: "tiene que quedar asentado que
// es lo que se hizo"). La forma la arma domain/jobDescription.ts, la misma que usa la pantalla.
function bloqueQueSeHizo(job: any): string {
  const d = describirTrabajo(job);
  if (d.vacio) return "";
  const bloques = d.bloques.length
    ? `<table><thead><tr><th>Bloque</th><th>Descripci&oacute;n</th></tr></thead><tbody>${d.bloques
        .map(
          (b) => `<tr>
        <td>${esc(b.titulo)}${b.cantidad > 1 ? ` <b>&times;${b.cantidad}</b>` : ""}${
            b.moneda === "USD" ? " (U$S)" : ""
          }</td>
        <td>${esc(b.descripcion || "-")}</td></tr>`
        )
        .join("")}</tbody></table>`
    : "";
  return `
    <h2>Qu&eacute; se hizo</h2>
    ${d.descripcion ? `<p><b>${esc(d.descripcion)}</b></p>` : ""}
    ${d.alcance ? `<p class="sub">${esc(d.alcance)}</p>` : ""}
    ${bloques}
    ${d.notas ? `<p class="sub">Nota: ${esc(d.notas)}</p>` : ""}`;
}

// Datos de la cuenta de la empresa del trabajo, para el pie "Datos para transferencia".
export type ClientSummaryBanking = {
  holder?: string;
  bankName?: string;
  bankAlias?: string;
  bankCbu?: string;
  bankAccount?: string;
  taxId?: string;
};

export function buildJobClientSummaryHtml(job: any, banking?: ClientSummaryBanking): string {
  const invoices = job.invoices || [];
  const payments = job.payments || [];
  const retentions = job.retentions || [];
  const byDate = (a: any, b: any, field: string) =>
    String(a[field] || "").localeCompare(String(b[field] || ""));
  const empty = (cols: number, text: string) =>
    `<tr><td colspan="${cols}" style="color:#94a3b8">${esc(text)}</td></tr>`;

  const invRows = invoices.length
    ? invoices
        .slice()
        .sort((a: any, b: any) => byDate(a, b, "invoiceDate"))
        .map(
          (inv: any) => `<tr>
        <td>${esc(inv.invoiceDate || "-")}</td>
        <td>${esc(`${inv.invoiceType || ""} ${inv.invoiceNumber || ""}`.trim() || "Factura")}</td>
        <td class="num">${money(inv.total)}</td></tr>`
        )
        .join("")
    : empty(3, "Sin facturas emitidas.");

  // Un pago en U$S PESIFICADO se cobró en dólares pero se aplicó al saldo en pesos: va en la tabla de
  // pesos por su equivalente (monto x cotización). El dólar puro va aparte y NUNCA se suma a los pesos.
  const isUsd = (p: any) => p.currency === "USD";
  const isPesified = (p: any) => isUsd(p) && p.arsApplied === true && Number(p.exchangeRate || 0) > 0;
  const arsAmount = (p: any) =>
    isPesified(p) ? Number(p.amount || 0) * Number(p.exchangeRate || 0) : Number(p.amount || 0);
  // FINANCIACION (29/12/2026): los pagos de las cuotas van en su propio cuadro, en la moneda del plan.
  const planes: Financiacion[] = planesDelTrabajo(job);
  const esDeCuota = (p: any) => !!planDelCobro(p, planes);
  const cuotasPagadas = payments.filter(esDeCuota);
  const cobradoEn = (moneda: "ARS" | "USD", cobros: any[]) =>
    planes.filter((f) => f.moneda === moneda).reduce((a, f) => a + cobradoDelPlan(f, cobrosDe<any>(f, planes, cobros)), 0);
  const cuotasEnPesos = cobradoEn("ARS", cuotasPagadas);
  const arsPayments = payments.filter((p: any) => !esDeCuota(p) && (!isUsd(p) || isPesified(p)));
  const usdPayments = payments.filter((p: any) => !esDeCuota(p) && isUsd(p) && !isPesified(p));
  const paymentsTotal = arsPayments.reduce((a: number, p: any) => a + arsAmount(p), 0);
  const usdTotal = usdPayments.reduce((a: number, p: any) => a + Number(p.amount || 0), 0);

  const payRows = arsPayments.length
    ? arsPayments
        .slice()
        .sort((a: any, b: any) => byDate(a, b, "paymentDate"))
        .map((p: any) => {
          const detalle = isPesified(p)
            ? `${p.transactionType || "Cobranza"} (U$S ${Number(p.amount || 0).toLocaleString("es-AR")} a ${money(
                Number(p.exchangeRate || 0)
              )})`
            : p.transactionType || "Cobranza";
          return `<tr>
        <td>${esc(p.paymentDate || "-")}</td>
        <td>${esc(detalle)}</td>
        <td class="num">${money(arsAmount(p))}</td></tr>`;
        })
        .join("")
    : empty(3, "Sin pagos registrados.");

  const usdRows = usdPayments
    .slice()
    .sort((a: any, b: any) => byDate(a, b, "paymentDate"))
    .map(
      (p: any) => `<tr>
        <td>${esc(p.paymentDate || "-")}</td>
        <td>${esc(p.transactionType || "Cobranza")}</td>
        <td class="num">${money(p.amount, "USD")}</td></tr>`
    )
    .join("");
  const usdBlock = usdPayments.length
    ? `<h2>Pagos recibidos en d&oacute;lares</h2>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="num">Monto</th></tr></thead>
      <tbody>${usdRows}
        <tr class="tot"><td colspan="2">Total cobrado U$S</td><td class="num">${money(
          usdTotal,
          "USD"
        )}</td></tr>
      </tbody></table>`
    : "";

  const retentionsTotal = retentions.reduce((a: number, r: any) => a + Number(r.amount || 0), 0);
  const retRows = retentions.length
    ? retentions
        .slice()
        .sort((a: any, b: any) => byDate(a, b, "retentionDate"))
        .map(
          (r: any) => `<tr>
        <td>${esc(r.retentionDate || "-")}</td>
        <td>${esc(r.retentionType || "Retencion")}</td>
        <td>${esc(r.retentionNumber || "-")}</td>
        <td class="num">${money(r.amount)}</td></tr>`
        )
        .join("")
    : empty(4, "Sin retenciones aplicadas.");

  // Lo cobrado que el sistema tiene registrado y que no sale ni de los pagos ni de las retenciones
  // (una cobranza cargada a mano en el calendario). Se muestra para que la resta cierre igual.
  const collectedTotal = Number(job.collectedTotal || 0);
  // DEVOLUCIONES (30/12/2026): lo que el cliente dejo de comprar y la plata que se le devolvio.
  const devoluciones = devolucionesDe(job);
  const devueltoArs = devueltoAlCliente(job, "ARS");
  const devueltoUsd = devueltoAlCliente(job, "USD");
  const valorMenosArs = valorQueNoCompra(job, "ARS");
  const valorMenosUsd = valorQueNoCompra(job, "USD");
  const devolucionesBlock = devoluciones.length
    ? `<h2>Devoluciones al cliente</h2>
    <table data-devoluciones><thead><tr><th>Fecha</th><th>Detalle</th><th>Forma</th><th class="num">Monto devuelto</th></tr></thead>
      <tbody>${devoluciones
        .slice()
        .sort((a: any, b: any) => byDate(a, b, "fecha"))
        .map((d) => `<tr><td>${esc(d.fecha)}</td><td>${esc(d.motivo)}</td><td>${esc(d.transactionType)}</td><td class="num">${money(d.monto, d.currency)}</td></tr>`)
        .join("")}</tbody></table>`
    : "";
  const otras = collectedTotal + devueltoArs - paymentsTotal - retentionsTotal - cuotasEnPesos;
  const otrasRow =
    Math.abs(otras) > 0.5
      ? `<tr><td>Otras cobranzas registradas</td><td class="num">- ${money(otras)}</td></tr>`
      : "";
  const valueToCollect = Number(job.valueToCollect || 0);
  const saldo = valueToCollect - collectedTotal;
  const saldoRow =
    saldo < -0.5
      ? `<tr class="tot"><td>Saldo a favor del cliente</td><td class="num">${money(
          Math.abs(saldo)
        )}</td></tr>`
      : `<tr class="tot"><td>Saldo pendiente</td><td class="num">${money(Math.max(0, saldo))}</td></tr>`;

  // ---- COMO SE ABONA EL SALDO (Nicolas, 17/12/2026: "el saldo debe diferenciarse si es en negro o blanco, dependiendo la
  // facturacion, para que quede aclarado como debe abonar"). Es el mismo "falta cobrar" por circuito del sistema
  // (pendienteBlanco = lo facturado + adicionales blancos con IVA, menos lo cobrado en blanco y las retenciones; pendienteNegro
  // = el resto). Al cliente: "transferible" y "en efectivo", nunca blanco/negro.
  const saldoTransferible = Math.max(0, Number(job.pendienteBlanco || 0));
  const saldoEfectivo = Math.max(0, Number(job.pendienteNegro || 0));
  const haySaldoPartido = saldo > 0.5 && saldoTransferible + saldoEfectivo > 0.5;
  const saldoCards = haySaldoPartido
    ? `<div class="grid" data-saldo-por-forma>${
        saldoTransferible > 0.5
          ? `<div class="card"><div class="k">Saldo a abonar por transferencia (c/IVA)</div><div class="v">${money(saldoTransferible)}</div></div>`
          : ""
      }${
        saldoEfectivo > 0.5
          ? `<div class="card"><div class="k">Saldo a abonar en efectivo</div><div class="v">${money(saldoEfectivo)}</div></div>`
          : ""
      }</div>`
    : "";
  const saldoPartidoRows = haySaldoPartido
    ? `${saldoTransferible > 0.5 ? `<tr><td>&nbsp;&nbsp;por transferencia (c/IVA)</td><td class="num">${money(saldoTransferible)}</td></tr>` : ""}${
        saldoEfectivo > 0.5 ? `<tr><td>&nbsp;&nbsp;en efectivo</td><td class="num">${money(saldoEfectivo)}</td></tr>` : ""
      }`
    : "";

  // ---- Anticipo pactado, partido por circuito. Es el mismo "Anticipo a cobrar" del sistema
  // (% anticipo x neto + IVA de lo facturado; primero se llena el blanco y el resto va al negro). Cada
  // tarjeta sale solo si hay monto. Al cliente NUNCA se le dice blanco/negro: el blanco figura como "transferible" y
  // el negro como "efectivo".
  const advancePct = Number(job.anticipoPctResolved || 0);
  const billedPct = Math.max(0, Math.min(100, Number(job.billedPct ?? 100)));
  const advanceNet = Number(job.soldNetPrice || 0) * (advancePct / 100);
  const advanceWhite = advancePct > 0 ? Number(job.anticipoBlanco ?? Math.min(advanceNet, Number(job.soldNetPrice || 0) * (billedPct / 100)) + Number(job.invoiceVatAmount || 0)) : 0;
  const advanceBlack = advancePct > 0 ? Number(job.anticipoNegro ?? Math.max(0, advanceNet - Number(job.soldNetPrice || 0) * (billedPct / 100))) : 0;
  // CUANDO YA HAY COBROS, EL ANTICIPO SE VA (Nicolas, 17/12/2026: "cuando empiezan a pagarse cosas los anticipos deberian
  // quitarse y responder exacto a las cobranzas, porque no siempre es exacto el monto de anticipo pagado"). Antes de cobrar
  // se aclara el anticipo pactado; con el primer cobro (o retencion) se muestra lo cobrado de verdad, por forma de pago.
  const hayCobros = payments.length > 0 || retentions.length > 0 || collectedTotal > 0.5;
  const cuotasPorForma = (efectivo: boolean) =>
    cobradoEn("ARS", cuotasPagadas.filter((p: any) => (p.administration === "negro") === efectivo));
  const cobradoTransferible = arsPayments
    .filter((p: any) => (p.administration || "blanco") !== "negro")
    .reduce((a: number, p: any) => a + arsAmount(p), 0) + retentionsTotal + cuotasPorForma(false) - devueltoAlCliente(job, "ARS", "blanco");
  const cobradoEfectivo = arsPayments
    .filter((p: any) => p.administration === "negro")
    .reduce((a: number, p: any) => a + arsAmount(p), 0) + cuotasPorForma(true) - devueltoAlCliente(job, "ARS", "negro");
  const cobradoCards = hayCobros
    ? `<div class="grid" data-cobrado-por-forma>${
        cobradoTransferible > 0.5
          ? `<div class="card"><div class="k">Cobrado transferible${retentionsTotal > 0.5 ? " (incluye retenciones)" : ""}</div><div class="v">${money(cobradoTransferible)}</div></div>`
          : ""
      }${
        cobradoEfectivo > 0.5
          ? `<div class="card"><div class="k">Cobrado en efectivo</div><div class="v">${money(cobradoEfectivo)}</div></div>`
          : ""
      }</div>`
    : "";
  const advanceCards = hayCobros
    ? cobradoCards
    : advanceWhite > 0.5 || advanceBlack > 0.5
      ? `<div class="grid">${
          advanceWhite > 0.5
            ? `<div class="card"><div class="k">Anticipo transferible (c/IVA)</div><div class="v">${money(
                advanceWhite
              )}</div></div>`
            : ""
        }${
          advanceBlack > 0.5
            ? `<div class="card"><div class="k">Anticipo en efectivo</div><div class="v">${money(
                advanceBlack
              )}</div></div>`
            : ""
        }</div>`
      : "";

  // ---- Composicion del valor del trabajo (pesos): neto + IVA facturado + adicionales - descuentos.
  // El IVA de los adicionales va dentro del "IVA sobre lo facturado" (se cobra al facturarlos).
  const soldNet = Number(job.soldNetPrice || 0);
  const invoiceVat = Number(job.invoiceVatAmount || 0);
  const addArsNet = Number(job.additionalsWhiteNet || 0) + Number(job.additionalsBlackNet || 0);
  // Solo el IVA de los adicionales que todavia no se facturaron (el de los facturados ya esta en el IVA
  // facturado): mismo calculo que A cobrar en la ficha.
  const addArsVat = Number(job.additionalsVatPendiente || 0);
  const discountsTotal = Number(job.discountsTotal || 0);
  // Lo que cada financiacion suma o saca del valor en pesos, un renglon por concepto (nunca neteados entre si).
  const efectoEnPesos: [string, (f: Financiacion) => number][] = [
    ["Saldo que pasa a la financiaci&oacute;n en d&oacute;lares", (f) => (f.monedaSaldo === "ARS" && f.moneda === "USD" ? -Number(f.saldoFinanciado) : 0)],
    ["Saldo en d&oacute;lares financiado en pesos", (f) => (f.monedaSaldo === "USD" && f.moneda === "ARS" ? Number(f.saldoAcordado) : 0)],
    ["Inter&eacute;s de la financiaci&oacute;n", (f) => (f.monedaSaldo === "ARS" && f.moneda === "ARS" ? Number(f.saldoAcordado) - Number(f.saldoFinanciado) : 0)],
  ];
  const porFinanciar = efectoEnPesos.map(([texto, de]) => {
    const n = planes.reduce((acc, f) => acc + de(f), 0);
    return Math.abs(n) > 0.5 ? `<tr><td>${texto}</td><td class="num">${n < 0 ? "- " : ""}${money(Math.abs(n))}</td></tr>` : "";
  });
  const valorRows = [
    `<tr><td>Precio del trabajo (neto)</td><td class="num">${money(soldNet)}</td></tr>`,
    invoiceVat > 0.5
      ? `<tr><td>IVA sobre lo facturado</td><td class="num">${money(invoiceVat)}</td></tr>`
      : "",
    addArsNet + addArsVat > 0.5
      ? `<tr><td>Adicionales${addArsVat > 0.5 ? " (con IVA)" : ""}</td><td class="num">${money(
          addArsNet + addArsVat
        )}</td></tr>`
      : "",
    discountsTotal > 0.5
      ? `<tr><td>Descuentos</td><td class="num">- ${money(discountsTotal)}</td></tr>`
      : "",
    valorMenosArs > 0.5 ? `<tr><td>Lo que se dej&oacute; de comprar</td><td class="num">- ${money(valorMenosArs)}</td></tr>` : "",
    ...porFinanciar,
    `<tr class="tot"><td>Valor del trabajo</td><td class="num">${money(valueToCollect)}</td></tr>`,
  ].join("");

  // ---- Adicionales: cada uno en SU moneda. El total en $ y el total en U$S van separados.
  const additionals = (job.additionals || []).slice().sort((a: any, b: any) => byDate(a, b, "date"));
  const addVatDefault = Number(job.snapshot?.params?.vatPct ?? 21);
  const addLine = (a: any) => {
    const cur: "ARS" | "USD" = a.currency === "USD" ? "USD" : "ARS";
    // Lo facturado se paga por transferencia (con IVA) y el resto en efectivo (domain/adicionales).
    const p = partesAdicional(a, addVatDefault);
    const forma =
      p.pct >= 100
        ? "Transferible"
        : p.pct <= 0
        ? "Efectivo"
        : `Transferible (c/IVA): ${money(p.totalBlanco, cur)}<br>Efectivo: ${money(p.negro, cur)}`;
    return { cur, net: p.neto, vat: p.iva, total: p.total, forma };
  };
  const addTotals = (cur: "ARS" | "USD") =>
    additionals
      .map(addLine)
      .filter((l: any) => l.cur === cur)
      .reduce(
        (acc: any, l: any) => ({ net: acc.net + l.net, vat: acc.vat + l.vat, total: acc.total + l.total }),
        { net: 0, vat: 0, total: 0 }
      );
  // la fila de total lleva una celda vacia bajo la columna "Forma de pago"
  const hasAddArs = additionals.some((a: any) => a.currency !== "USD");
  const hasAddUsd = additionals.some((a: any) => a.currency === "USD");
  const addTotRow = (cur: "ARS" | "USD") => {
    const t = addTotals(cur);
    return `<tr class="tot"><td colspan="3">Total adicionales${cur === "USD" ? " U$S" : ""}</td>
        <td class="num">${money(t.net, cur)}</td><td class="num">${money(t.vat, cur)}</td><td class="num">${money(
      t.total,
      cur
    )}</td></tr>`;
  };
  const additionalsBlock = additionals.length
    ? `<h2>Adicionales</h2>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th>Forma de pago</th><th class="num">Neto</th><th class="num">IVA</th><th class="num">Total</th></tr></thead>
      <tbody>${additionals
        .map((a: any) => {
          const l = addLine(a);
          return `<tr>
        <td>${esc(a.date || "-")}</td>
        <td><b>${esc(a.description || "Adicional")}${l.cur === "USD" ? " (U$S)" : ""}</b>${
          // Las notas explican al cliente QUE se le cobra: van debajo, respetando los saltos de linea.
          String(a.notes || "").trim()
            ? `<div style="color:#475569;font-size:13px;margin-top:2px">${esc(String(a.notes).trim()).replace(/\r?\n/g, "<br>")}</div>`
            : ""
        }</td>
        <td>${l.forma}</td>
        <td class="num">${money(l.net, l.cur)}</td>
        <td class="num">${l.vat > 0 ? money(l.vat, l.cur) : "-"}</td>
        <td class="num">${money(l.total, l.cur)}</td></tr>`;
        })
        .join("")}
        ${hasAddArs ? addTotRow("ARS") : ""}
        ${hasAddUsd ? addTotRow("USD") : ""}
      </tbody></table>`
    : "";

  const discounts = job.discounts || [];
  const discountsBlock = discounts.length
    ? `<h2>Descuentos</h2>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="num">Monto</th></tr></thead>
      <tbody>${discounts
        .slice()
        .sort((a: any, b: any) => byDate(a, b, "date"))
        .map(
          (d: any) => `<tr>
        <td>${esc(d.date || "-")}</td>
        <td>${esc(d.description || "Descuento")}</td>
        <td class="num">- ${money(d.amount)}</td></tr>`
        )
        .join("")}
        <tr class="tot"><td colspan="2">Total descuentos</td><td class="num">- ${money(discountsTotal)}</td></tr>
      </tbody></table>`
    : "";

  // ---- Parte en dolares: nunca se mezcla con los pesos; tiene su propio cierre.
  const soldUsd = Number(job.soldNetPriceUsd || 0);
  const addUsd = hasAddUsd ? addTotals("USD").total : 0;
  const cuotasUsd = cobradoEn("USD", cuotasPagadas);
  const cobradoUsd = usdTotal + cuotasUsd - devueltoUsd;
  const valorPropioUsd = soldUsd + addUsd - valorMenosUsd;
  const valueUsd = planes.length ? Number(job.valorUsd ?? valorPropioUsd) : valorPropioUsd;
  const hasUsd = valueUsd > 0 || cobradoUsd > 0 || devueltoUsd > 0;
  const saldoUsd = valueUsd - cobradoUsd;
  const usdCards = hasUsd
    ? `<div class="grid">
      <div class="card"><div class="k">Valor del trabajo U$S</div><div class="v">${money(valueUsd, "USD")}</div></div>
      <div class="card"><div class="k">Cobrado U$S</div><div class="v">${money(cobradoUsd, "USD")}</div></div>
      <div class="card"><div class="k">Saldo pendiente U$S</div><div class="v">${money(
        Math.max(0, saldoUsd),
        "USD"
      )}</div></div>
    </div>`
    : "";
  const usdSaldoRow =
    saldoUsd < -0.5
      ? `<tr class="tot"><td>Saldo a favor del cliente U$S</td><td class="num">${money(
          Math.abs(saldoUsd),
          "USD"
        )}</td></tr>`
      : `<tr class="tot"><td>Saldo pendiente U$S</td><td class="num">${money(
          Math.max(0, saldoUsd),
          "USD"
        )}</td></tr>`;
  const usdCierre = hasUsd
    ? `<h2>C&oacute;mo cierra el saldo en d&oacute;lares</h2>
    <table><tbody>
      ${soldUsd > 0 ? `<tr><td>Precio del trabajo U$S (neto)</td><td class="num">${money(soldUsd, "USD")}</td></tr>` : ""}
      ${addUsd > 0 ? `<tr><td>Adicionales U$S</td><td class="num">${money(addUsd, "USD")}</td></tr>` : ""}
      ${Math.abs(valueUsd - valorPropioUsd) > 0.005 ? `<tr><td>Financiaci&oacute;n U$S</td><td class="num">${valueUsd < valorPropioUsd ? "- " : ""}${money(Math.abs(valueUsd - valorPropioUsd), "USD")}</td></tr>` : ""}
      ${valorMenosUsd > 0 ? `<tr><td>Lo que se dej&oacute; de comprar U$S</td><td class="num">- ${money(valorMenosUsd, "USD")}</td></tr>` : ""}
      <tr><td>Pagos recibidos U$S</td><td class="num">- ${money(cobradoUsd + devueltoUsd, "USD")}</td></tr>
      ${devueltoUsd > 0 ? `<tr><td>Devuelto al cliente U$S</td><td class="num">${money(devueltoUsd, "USD")}</td></tr>` : ""}
      ${usdSaldoRow}
    </tbody></table>`
    : "";

  // ---- Plan de financiacion: lo acordado y cada cuota, en la moneda del plan.
  const planBlock = planes
    .map((plan) => {
      const pagos = cobrosDe<any>(plan, planes, cuotasPagadas);
      const cobradoCuotas = cobradoDelPlan(plan, pagos);
      return `<h2>Financiaci&oacute;n del saldo${planes.length > 1 ? ` &middot; ${plan.administration === "negro" ? "Efectivo" : "Transferible"}` : ""}</h2>
    <p class="sub">Acordado el ${esc(plan.fecha)}: ${money(plan.saldoAcordado, plan.moneda)} en ${plan.cuotas.length} cuota${plan.cuotas.length === 1 ? "" : "s"}.</p>
    <table data-financiacion><thead><tr><th>Cuota</th><th>Vence</th><th class="num">Monto</th><th class="num">Pagado</th><th class="num">Falta</th></tr></thead>
      <tbody>${estadoDeCuotas(plan, pagos, "")
        .map((c) => `<tr><td>${c.nro} de ${plan.cuotas.length}</td><td>${esc(c.vencimiento)}</td><td class="num">${money(c.monto, plan.moneda)}</td><td class="num">${c.cobrado > 0 ? money(c.cobrado, plan.moneda) : "-"}</td><td class="num">${c.falta > 0 ? money(c.falta, plan.moneda) : "-"}</td></tr>`)
        .join("")}
        <tr class="tot"><td colspan="2">Total</td><td class="num">${money(plan.saldoAcordado, plan.moneda)}</td><td class="num">${money(cobradoCuotas, plan.moneda)}</td><td class="num">${money(Math.max(0, plan.saldoAcordado - cobradoCuotas), plan.moneda)}</td></tr>
      </tbody></table>`;
    })
    .join("");

  // ---- Cuenta bancaria de la empresa del trabajo, al pie.
  const bankLines: [string, string][] = banking
    ? ([
        ["Titular", banking.holder],
        ["CUIT", banking.taxId],
        ["Banco", banking.bankName],
        ["Cuenta", banking.bankAccount],
        ["CBU", banking.bankCbu],
        ["Alias", banking.bankAlias],
      ].filter(([, v]) => !!v) as [string, string][])
    : [];
  const bankBlock = bankLines.length
    ? `<h2>Datos para transferencia</h2>
    <table><tbody>${bankLines
      .map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`)
      .join("")}</tbody></table>`
    : "";

  const body = `
    <h1>Resumen del trabajo N&deg; ${esc(job.budgetNumber)}</h1>
    <p class="sub">${esc(job.client)} &middot; ${esc(job.project || "-")} &middot; ${esc(job.company)}${
    job.executionStatus ? " &middot; " + esc(nombreEstado(job.executionStatus)) : ""
  }</p>
    <div class="grid">
      <div class="card"><div class="k">Valor del trabajo</div><div class="v">${money(
        valueToCollect
      )}</div></div>
      <div class="card"><div class="k">Cobrado</div><div class="v">${money(collectedTotal)}</div></div>
      <div class="card"><div class="k">Saldo pendiente</div><div class="v">${money(
        job.remainingToPay
      )}</div></div>
    </div>
    ${advanceCards}
    ${saldoCards}
    ${usdCards}
    ${bloqueQueSeHizo(job)}
    <h2>Composici&oacute;n del valor</h2>
    <table><tbody>${valorRows}</tbody></table>
    ${additionalsBlock}
    ${discountsBlock}
    <h2>Facturas emitidas</h2>
    <table><thead><tr><th>Fecha</th><th>Comprobante</th><th class="num">Total</th></tr></thead>
      <tbody>${invRows}</tbody></table>
    <h2>Pagos recibidos</h2>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="num">Monto</th></tr></thead>
      <tbody>${payRows}
        <tr class="tot"><td colspan="2">Total pagos</td><td class="num">${money(paymentsTotal)}</td></tr>
      </tbody></table>
    ${usdBlock}
    ${planBlock}
    ${devolucionesBlock}
    <h2>Retenciones</h2>
    <table><thead><tr><th>Fecha</th><th>Tipo</th><th>N&deg;</th><th class="num">Monto</th></tr></thead>
      <tbody>${retRows}
        <tr class="tot"><td colspan="3">Total retenciones</td><td class="num">${money(
          retentionsTotal
        )}</td></tr>
      </tbody></table>
    <h2>C&oacute;mo cierra el saldo</h2>
    <table><tbody>
      <tr><td>Valor del trabajo</td><td class="num">${money(valueToCollect)}</td></tr>
      <tr><td>Pagos recibidos</td><td class="num">- ${money(paymentsTotal)}</td></tr>
      <tr><td>Retenciones</td><td class="num">- ${money(retentionsTotal)}</td></tr>
      ${cuotasEnPesos > 0.5 ? `<tr><td>Cuotas de la financiaci&oacute;n pagadas</td><td class="num">- ${money(cuotasEnPesos)}</td></tr>` : ""}
      ${devueltoArs > 0.5 ? `<tr><td>Devuelto al cliente</td><td class="num">${money(devueltoArs)}</td></tr>` : ""}
      ${otrasRow}
      ${saldoRow}
      ${saldoPartidoRows}
    </tbody></table>
    ${usdCierre}
    ${bankBlock}`;
  return page(`Resumen trabajo ${job.budgetNumber} - ${job.client}`, body);
}

// ---- Resumen de materiales de un trabajo (para pasarlo al taller / al proveedor) ----

// Numero de cantidad en es-AR, sin decimales inutiles ("12", "3,5"). No es plata: sin simbolo.
const cant = (n: number): string =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);

export const jobMaterialsFileName = (job: any): string =>
  safeName(`Materiales ${job.budgetNumber || "sin numero"} - ${job.client || "sin cliente"}`) + ".html";

// Lo cotizado subpresupuesto por subpresupuesto, SOLO cantidad y descripcion (sin precios): es la
// lista que se pasa para fabricar o para pedir, no un presupuesto. Se abre lista para imprimir, asi
// "Guardar como PDF" del navegador la deja en un archivo que se puede mandar.
export function buildJobMaterialsHtml(job: any): string {
  const resumen = resumirMaterialesDelTrabajo(job);

  const tabla = (filas: typeof resumen.consolidado, porUnidad: boolean): string => `
    <table><thead><tr><th>Descripci&oacute;n</th><th class="num">Cantidad</th><th>Unidad</th></tr></thead>
      <tbody>${filas
        .map(
          (f) => `<tr>
        <td>${esc(f.descripcion)}${f.tipo === "insumo" ? ' <span class="sub">(insumo)</span>' : ""}</td>
        <td class="num">${cant(f.cantidad)}${
            porUnidad ? ` <span class="sub">(${cant(f.cantidadPorUnidad)} c/u)</span>` : ""
          }</td>
        <td>${esc(f.unidad || "-")}</td></tr>`
        )
        .join("")}</tbody></table>`;

  const bloques = resumen.bloques
    .map(
      (b) => `<div class="blk">
      <h2>${esc(b.titulo)}${b.unidades > 1 ? ` &times;${b.unidades}` : ""}${
        b.moneda === "USD" ? " (U$S)" : ""
      }</h2>
      ${b.notas ? `<p class="sub">${esc(b.notas)}</p>` : ""}
      ${tabla(b.filas, b.unidades > 1)}</div>`
    )
    .join("");

  const total =
    resumen.bloques.length > 1
      ? `<div class="blk"><h2>Total del trabajo</h2>
      <p class="sub">El mismo material sumado entre todos los subpresupuestos.</p>
      ${tabla(resumen.consolidado, false)}</div>`
      : "";

  const body = `
    <h1>Materiales cotizados &middot; trabajo N&deg; ${esc(job.budgetNumber)}</h1>
    <p class="sub">${esc(job.client)} &middot; ${esc(job.project || "-")} &middot; ${esc(job.company)}${
    job.deliveryDate ? " &middot; entrega " + esc(job.deliveryDate) : ""
  }</p>
    <p class="noprint">Para guardarlo como PDF: Ctrl+P (Cmd+P en Mac) y elegi "Guardar como PDF".</p>
    ${
      resumen.vacio
        ? `<p class="sub">El presupuesto de este trabajo no tiene materiales cargados.</p>`
        : `<p class="sub">Cantidades y descripci&oacute;n de lo cotizado, subpresupuesto por subpresupuesto. Sin precios.</p>
    ${bloques}
    ${total}`
    }
    <script>window.addEventListener("load", function () { window.print(); });</script>`;
  return page(`Materiales ${job.budgetNumber || ""} - ${job.client || ""}`.trim(), body);
}

// ---- Facturas (una por comprobante) ----

// Nombre de archivo de una factura. Usa numero de comprobante (o el de AFIP) + cliente + fecha.
export const invoiceFileName = (job: any, inv: Invoice): string => {
  const tipo = (inv.invoiceType || "").trim();
  const nro =
    inv.invoiceNumber ||
    (inv.afipPtoVta != null && inv.afipCbteNro != null
      ? `${String(inv.afipPtoVta).padStart(4, "0")}-${String(inv.afipCbteNro).padStart(8, "0")}`
      : String(inv.id));
  return (
    safeName(
      `Factura ${tipo ? tipo + " " : ""}${nro} - ${job.client || "s-cliente"} - ${
        inv.invoiceDate || "s-f"
      }`
    ) + ".html"
  );
};

export function buildInvoiceHtml(job: any, inv: Invoice): string {
  const afip = inv.afipCae
    ? `<h2>Emision AFIP</h2>
    <table><tbody>
      <tr><td>CAE</td><td>${esc(inv.afipCae)}</td></tr>
      <tr><td>Vencimiento CAE</td><td>${esc(inv.afipCaeVto || "-")}</td></tr>
      <tr><td>Comprobante</td><td>${esc(
        `${String(inv.afipPtoVta ?? 0).padStart(4, "0")}-${String(inv.afipCbteNro ?? 0).padStart(8, "0")}`
      )}${inv.afipEnv === "homo" ? " (homologacion)" : ""}</td></tr>
      <tr><td>Resultado</td><td>${esc(inv.afipResultado || "-")}</td></tr>
    </tbody></table>`
    : "";
  const body = `
    <h1>Factura ${esc(inv.invoiceType || "")} ${esc(inv.invoiceNumber || "")}</h1>
    <p class="sub">${esc(inv.businessName || job.client || "-")} &middot; Trabajo N&deg; ${esc(
    job.budgetNumber
  )} &middot; ${esc(job.company)} &middot; ${esc(inv.invoiceDate || "sin fecha")}</p>
    <div class="grid">
      <div class="card"><div class="k">Neto</div><div class="v">${money(inv.subtotal)}</div></div>
      <div class="card"><div class="k">IVA</div><div class="v">${money(inv.vat)}</div></div>
      <div class="card"><div class="k">Total</div><div class="v">${money(inv.total)}</div></div>
    </div>
    <h2>Datos</h2>
    <table><tbody>
      <tr><td>Razon social</td><td>${esc(inv.businessName || "-")}</td></tr>
      <tr><td>CUIT</td><td>${esc(inv.taxId || "-")}</td></tr>
      <tr><td>Tipo</td><td>${esc(inv.invoiceType || "-")}</td></tr>
      <tr><td>Numero</td><td>${esc(inv.invoiceNumber || "-")}</td></tr>
      <tr><td>Proyecto</td><td>${esc(job.project || "-")}</td></tr>
    </tbody></table>
    ${afip}`;
  return page(`Factura ${inv.invoiceNumber || inv.id} - ${job.client || ""}`, body);
}

// ---- Recibos de pago ----

export const receiptFileName = (job: any, payment: Payment): string =>
  safeName(
    `Recibo ${job.budgetNumber} - ${job.client} - ${payment.paymentDate || "s-f"} - ${Math.round(
      Number(payment.amount || 0)
    )}`
  ) + ".html";

export function buildReceiptHtml(job: any, payment: Payment): string {
  const body = `
    <h1>Recibo de pago</h1>
    <p class="sub">${esc(job.client)} &middot; Trabajo N&deg; ${esc(job.budgetNumber)} &middot; ${esc(
    job.company
  )} &middot; ${esc(payment.paymentDate || "sin fecha")}</p>
    <div class="grid">
      <div class="card"><div class="k">Monto pagado</div><div class="v">${money(payment.amount)}</div></div>
      <div class="card"><div class="k">Forma</div><div class="v">${esc(payment.transactionType || "-")}</div></div>
      <div class="card"><div class="k">Administracion</div><div class="v">${
        payment.administration === "negro" ? "Negro" : "Blanco"
      }</div></div>
    </div>
    <h2>Estado del trabajo</h2>
    <table><tbody>
      <tr><td>Proyecto</td><td>${esc(job.project)}</td></tr>
      <tr><td>Valor a cobrar</td><td class="num">${money(job.valueToCollect)}</td></tr>
      <tr><td>Cobrado (total)</td><td class="num">${money(job.collectedTotal)}</td></tr>
      <tr class="tot"><td>Saldo actual</td><td class="num">${textoSaldo(job, money)}</td></tr>
    </tbody></table>`;
  return page(`Recibo ${job.budgetNumber} - ${job.client}`, body);
}

// ---- Remitos ----

export const remitoFileName = (draft: RemitoDraft): string =>
  safeName(`Remito ${draft.fileName || draft.id}`) + ".html";

export function buildRemitoHtml(draft: RemitoDraft): string {
  const rows = (draft.rows || [])
    .map(
      (r) =>
        `<tr><td>${esc(r.description)}</td><td class="num">${esc(r.quantity)}</td><td>${esc(
          r.unit
        )}</td><td class="num">${money(r.unitPrice)}</td><td class="num">${money(
          Number(r.quantity || 0) * Number(r.unitPrice || 0)
        )}</td></tr>`
    )
    .join("");
  const total = (draft.rows || []).reduce(
    (acc, r) => acc + Number(r.quantity || 0) * Number(r.unitPrice || 0),
    0
  );
  const body = `
    <h1>Remito</h1>
    <p class="sub">${esc(draft.fileName || "sin nombre")} &middot; ${esc(draft.company)}</p>
    <table>
      <thead><tr><th>Descripcion</th><th class="num">Cant.</th><th>Unidad</th><th class="num">P. unit</th><th class="num">Subtotal</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr class="tot"><td colspan="4">Total</td><td class="num">${money(total)}</td></tr></tfoot>
    </table>
    ${draft.notes ? `<h2>Notas</h2><p>${esc(draft.notes)}</p>` : ""}`;
  return page(`Remito ${draft.fileName || draft.id}`, body);
}

// ---- Remito con historial (Fase 5): recepcion, salida por trabajo o entrega al cliente ----

export function buildRemitoDocHtml(
  r: import("../domain/remitos").Remito,
  ctx: { empresa: string; tituloTipo: string; trabajo?: string; factura?: string | null }
): string {
  const conPrecio = r.tipo !== "entrega";
  const rows = r.renglones
    .map(
      (g) =>
        `<tr><td>${esc(g.codigo || "")}</td><td>${esc(g.descripcion)}</td><td class="num">${esc(g.cantidad)}</td><td>${esc(g.unidad)}</td>${
          conPrecio ? `<td class="num">${money(g.precioUnitario)}</td><td class="num">${money(Number(g.cantidad || 0) * Number(g.precioUnitario || 0))}</td>` : ""
        }</tr>`
    )
    .join("");
  const total = r.renglones.reduce((a, g) => a + Number(g.cantidad || 0) * Number(g.precioUnitario || 0), 0);
  const fecha = r.fecha ? `${r.fecha.slice(8, 10)}/${r.fecha.slice(5, 7)}/${r.fecha.slice(0, 4)}` : "";
  const datos = [
    `<b>${esc(ctx.empresa)}</b>`,
    `Fecha: ${esc(fecha)}`,
    r.tipo === "recepcion" ? `Proveedor: ${esc(r.proveedor || "")}${r.taxId ? " · CUIT " + esc(r.taxId) : ""}` : "",
    ctx.trabajo ? `Trabajo: ${esc(ctx.trabajo)}` : "",
    r.tipo === "entrega" && r.cliente ? `Cliente: ${esc(r.cliente)}` : "",
    r.tipo === "entrega" && r.destino ? `Lugar de entrega: ${esc(r.destino)}` : "",
    ctx.factura ? `Factura: ${esc(ctx.factura)}` : "",
  ]
    .filter(Boolean)
    .join("<br/>");
  const body = `
    <h1>${esc(ctx.tituloTipo)} · N.º ${esc(r.numero || "s/n")}</h1>
    <p class="sub">${datos}</p>
    <table>
      <thead><tr><th>Código</th><th>Descripción</th><th class="num">Cant.</th><th>Unidad</th>${conPrecio ? '<th class="num">P. unit</th><th class="num">Subtotal</th>' : ""}</tr></thead>
      <tbody>${rows}</tbody>
      ${conPrecio ? `<tfoot><tr class="tot"><td colspan="5">Total</td><td class="num">${money(total)}</td></tr></tfoot>` : ""}
    </table>
    ${r.notas ? `<h2>Notas</h2><p>${esc(r.notas)}</p>` : ""}
    ${r.tipo === "entrega" ? `<p style="margin-top:60px">Recibí conforme: ____________________________ &nbsp;&nbsp; Aclaración: ____________________ &nbsp;&nbsp; DNI: ____________</p>` : ""}`;
  return page(`${ctx.tituloTipo} ${r.numero || r.id}`, body);
}

// ---- Resumen general (balance + trabajos) ----

export function buildGeneralSummaryHtml(input: {
  periodLabel: string;
  companyLabel: string;
  balance: any;
  jobsCount: number;
  toCollect: number;
  collected: number;
  pending: number;
}): string {
  const b = input.balance || {};
  const body = `
    <h1>Resumen general</h1>
    <p class="sub">${esc(input.companyLabel)} &middot; ${esc(input.periodLabel)}</p>
    <h2>Facturacion y cobranza</h2>
    <div class="grid">
      <div class="card"><div class="k">Facturado (con IVA)</div><div class="v">${money(b.invoicedTotal)}</div></div>
      <div class="card"><div class="k">Cobrado blanco</div><div class="v">${money(b.collectedWhite)}</div></div>
      <div class="card"><div class="k">Cobrado negro</div><div class="v">${money(b.collectedBlack)}</div></div>
      <div class="card"><div class="k">Adeudado total</div><div class="v">${money(b.owedTotal)}</div></div>
    </div>
    <h2>Trabajos aprobados</h2>
    <div class="grid">
      <div class="card"><div class="k">Trabajos</div><div class="v">${esc(input.jobsCount)}</div></div>
      <div class="card"><div class="k">A cobrar</div><div class="v">${money(input.toCollect)}</div></div>
      <div class="card"><div class="k">Cobrado</div><div class="v">${money(input.collected)}</div></div>
      <div class="card"><div class="k">Saldo</div><div class="v">${money(input.pending)}</div></div>
    </div>`;
  return page(`Resumen general ${input.periodLabel}`, body);
}

// ---- Resumen de compras ----

export function buildComprasSummaryHtml(purchases: any[], periodLabel: string): string {
  const rows = purchases
    .slice()
    .sort((a, b) => (a.invoiceDate || "").localeCompare(b.invoiceDate || ""))
    .map(
      (p) =>
        `<tr><td>${esc(p.invoiceDate || "-")}</td><td>${esc(p.supplier || "-")}</td><td>${esc(
          p.invoiceNumber || "-"
        )}</td><td class="num">${money(p.subtotal)}</td><td class="num">${money(
          p.vat
        )}</td><td class="num">${money(p.total)}</td><td>${
          p.administration === "negro" ? "Negro" : "Blanco"
        }</td></tr>`
    )
    .join("");
  // Totales en PESOS: las compras en USD no se suman (no se mezclan monedas).
  const isPeso = (p: any) => String(p.currency || "").toUpperCase() !== "USD";
  const totalWhite = purchases
    .filter((p) => isPeso(p) && p.administration !== "negro")
    .reduce((a, p) => a + Number(p.total || 0), 0);
  const totalBlack = purchases
    .filter((p) => isPeso(p) && p.administration === "negro")
    .reduce((a, p) => a + Number(p.total || 0), 0);
  const body = `
    <h1>Resumen de compras</h1>
    <p class="sub">${esc(periodLabel)} &middot; ${purchases.length} comprobante(s)</p>
    <div class="grid">
      <div class="card"><div class="k">Total blanco</div><div class="v">${money(totalWhite)}</div></div>
      <div class="card"><div class="k">Total negro</div><div class="v">${money(totalBlack)}</div></div>
      <div class="card"><div class="k">Total</div><div class="v">${money(totalWhite + totalBlack)}</div></div>
    </div>
    <table>
      <thead><tr><th>Fecha</th><th>Proveedor</th><th>N&deg;</th><th class="num">Neto</th><th class="num">IVA</th><th class="num">Total</th><th>Adm.</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  return page("Resumen de compras", body);
}

// ---- Resumen de personal (vencimientos de documentacion / EPP / insumos) ----

const vigenciaEstado = (dueDate: string, hasAttachment: boolean, today: string): string => {
  if (!hasAttachment && !dueDate) return "Falta";
  if (!dueDate) return "Sin vencimiento";
  const d = dueDate.slice(0, 10);
  if (d < today) return "VENCIDO";
  // vence pronto: dentro de ~30 dias (comparacion de texto aproximada por mes/dia no exacta, usa fecha)
  const [ty, tm, td] = today.split("-").map(Number);
  const [vy, vm, vd] = d.split("-").map(Number);
  const days = Math.round(
    (new Date(vy, vm - 1, vd).getTime() - new Date(ty, tm - 1, td).getTime()) / 86400000
  );
  if (days <= 30) return "Vence pronto";
  return "Vigente";
};

export function buildPersonalSummaryHtml(employees: any[], today: string): string {
  const rows: string[] = [];
  for (const emp of employees) {
    (emp.documents || []).forEach((doc: any) => {
      rows.push(
        `<tr><td>${esc(emp.name)}</td><td>Documentacion</td><td>${esc(
          doc.name || "-"
        )}</td><td>${esc(doc.dueDate || "-")}</td><td>${vigenciaEstado(
          doc.dueDate || "",
          !!doc.attachmentName,
          today
        )}</td></tr>`
      );
    });
    (emp.provisionItems || []).forEach((item: any) => {
      rows.push(
        `<tr><td>${esc(emp.name)}</td><td>${esc(item.kind || "-")}</td><td>${esc(
          item.stockCode || item.notes || "-"
        )}</td><td>${esc(item.dueDate || "-")}</td><td>${vigenciaEstado(
          item.dueDate || "",
          !!item.attachmentName,
          today
        )}</td></tr>`
      );
    });
  }
  const body = `
    <h1>Resumen de personal - vencimientos</h1>
    <p class="sub">${employees.length} empleado(s) &middot; al ${esc(today)}</p>
    <table>
      <thead><tr><th>Empleado</th><th>Tipo</th><th>Item</th><th>Vence</th><th>Estado</th></tr></thead>
      <tbody>${rows.join("") || `<tr><td colspan="5">Sin datos.</td></tr>`}</tbody>
    </table>`;
  return page("Resumen personal - vencimientos", body);
}

// Reporte de trabajos con planos de fabricacion pendientes (sin planos o cargados sin confirmar),
// ordenados por urgencia contra la fecha de inicio de fabricacion. Pensado para leerlo desde la
// carpeta o para que un agente lo use como recordatorio.
export function buildPlanosPendientesHtml(jobs: any[], today: string): string {
  const pend = jobs
    .filter((j) => isPlanoPending(j))
    .map((j) => ({ job: j, sem: getPlanoSemaphore(j, today) }))
    .sort((a, b) => comparePlanoUrgency(a.sem, b.sem));
  const rows = pend.map(({ job, sem }) => {
    const dias =
      sem.daysToStart === null
        ? "sin fecha de inicio"
        : sem.daysToStart < 0
        ? `vencido hace ${-sem.daysToStart} d`
        : sem.daysToStart === 0
        ? "hoy"
        : `faltan ${sem.daysToStart} d`;
    const estado = sem.level === "sin" ? "Sin planos" : "Sin confirmar";
    const cls = sem.overdue || sem.level === "sin" ? "no" : "dr";
    return `<tr><td>${esc(job.company)}</td><td>${esc(job.client || "-")}</td><td>${esc(
      job.project || "-"
    )}</td><td><span class="pill ${cls}">${estado}</span></td><td>${esc(
      (job.startDate || "").slice(0, 10) || "-"
    )}</td><td>${dias}</td><td>${sem.fileCount}</td></tr>`;
  });
  const body = `
    <h1>Planos de fabricacion pendientes</h1>
    <p class="sub">${pend.length} trabajo(s) sin planos confirmados &middot; al ${esc(
    today
  )} &middot; urgencia medida contra la fecha de inicio de fabricacion</p>
    <table>
      <thead><tr><th>Empresa</th><th>Cliente</th><th>Proyecto</th><th>Planos</th><th>Inicio fabricacion</th><th>Estado</th><th>Archivos</th></tr></thead>
      <tbody>${rows.join("") || `<tr><td colspan="7">No hay trabajos con planos pendientes. Todo al dia.</td></tr>`}</tbody>
    </table>`;
  return page("Planos de fabricacion pendientes", body);
}

// ---- Caja chica ----

// Nombre de carpeta del fondo: "responsable - descripcion" (mas claro). Si falta alguno, usa el que
// haya; si no hay ninguno, "Fondo N".
export const pettyCashFundFolder = (fund: any): string => {
  const parts = [fund.responsible, fund.description]
    .map((p) => String(p ?? "").trim())
    .filter(Boolean);
  return safeName(parts.length ? parts.join(" - ") : `Fondo ${fund.id}`);
};

const adminLabel = (a?: string): string => (a === "negro" ? "Negro" : "Blanco");

export function buildPettyCashFundHtml(fund: any, expenses: any[]): string {
  const spent = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const saldo = Number(fund.assignedAmount || 0) - spent;
  const rows = expenses
    .slice()
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
    .map(
      (e) =>
        `<tr><td>${esc(e.date || "-")}</td><td>${esc(e.category || "-")}</td><td>${esc(
          e.description || "-"
        )}</td><td class="num">${money(e.amount)}</td><td>${adminLabel(e.administration)}</td></tr>`
    )
    .join("");
  const body = `
    <h1>Caja chica: ${esc(fund.description || "Fondo")}</h1>
    <p class="sub">Responsable: ${esc(fund.responsible || "-")} &middot; ${esc(fund.company)}${
    fund.active ? "" : " &middot; cerrado"
  }</p>
    <div class="grid">
      <div class="card"><div class="k">Monto asignado</div><div class="v">${money(fund.assignedAmount)}</div></div>
      <div class="card"><div class="k">Gastado</div><div class="v">${money(spent)}</div></div>
      <div class="card"><div class="k">Saldo</div><div class="v">${money(saldo)}</div></div>
    </div>
    <h2>Gastos cargados</h2>
    <table>
      <thead><tr><th>Fecha</th><th>Categoria</th><th>Descripcion</th><th class="num">Monto</th><th>Adm.</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5">Sin gastos cargados. Deja los tickets en esta carpeta.</td></tr>`}</tbody>
    </table>`;
  return page(`Caja chica ${fund.description || fund.id}`, body);
}

// Recibo de un pago/gasto de caja chica (constancia de que se pago el servicio/gasto).
export const pettyReceiptFileName = (expense: any): string =>
  safeName(
    `Recibo ${expense.date || "s-f"} - ${expense.supplier || expense.description || "pago"} - ${Math.round(
      Number(expense.amount || 0)
    )}`
  ) + ".html";

export function buildPettyCashReceiptHtml(fund: any, expense: any): string {
  const body = `
    <h1>Recibo de pago</h1>
    <p class="sub">Caja: ${esc(fund.description || "-")} &middot; Responsable: ${esc(
    fund.responsible || "-"
  )} &middot; ${esc(fund.company)} &middot; ${esc(expense.date || "sin fecha")}</p>
    <div class="grid">
      <div class="card"><div class="k">Monto pagado</div><div class="v">${money(expense.amount)}</div></div>
      <div class="card"><div class="k">Administracion</div><div class="v">${
        expense.administration === "negro" ? "Negro" : "Blanco"
      }</div></div>
    </div>
    <table><tbody>
      <tr><td>Concepto</td><td>${esc(expense.category || "-")}</td></tr>
      <tr><td>Detalle</td><td>${esc(expense.description || "-")}</td></tr>
      <tr><td>Beneficiario / proveedor</td><td>${esc(expense.supplier || "-")}</td></tr>
      <tr><td>Comprobante</td><td>${esc(expense.invoiceNumber || "-")}</td></tr>
    </tbody></table>
    <p style="margin-top:20px">Se deja constancia del pago indicado, abonado desde la caja chica.</p>
    <p style="margin-top:32px">Firma: ______________________________</p>`;
  return page(`Recibo ${expense.date || ""} - ${fund.description || ""}`, body);
}

export function buildPettyCashSummaryHtml(
  expenses: any[],
  monthKey: string,
  fundName: (fundId: number | null) => string
): string {
  const rows = expenses
    .map(
      (e) =>
        `<tr><td>${esc(e.date || "-")}</td><td>${esc(fundName(e.fundId))}</td><td>${esc(
          e.category || "-"
        )}</td><td>${esc(e.description || "-")}</td><td class="num">${money(
          e.amount
        )}</td><td>${adminLabel(e.administration)}</td></tr>`
    )
    .join("");
  const total = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const body = `
    <h1>Resumen de caja chica</h1>
    <p class="sub">${monthLabelEs(monthKey)} &middot; ${expenses.length} gasto(s)</p>
    <table>
      <thead><tr><th>Fecha</th><th>Fondo</th><th>Categoria</th><th>Descripcion</th><th class="num">Monto</th><th>Adm.</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr class="tot"><td colspan="4">Total</td><td class="num">${money(total)}</td><td></td></tr></tfoot>
    </table>`;
  return page(`Resumen caja chica ${monthKey}`, body);
}

export function buildJobsSummaryHtml(jobs: any[], monthKey: string): string {
  const rows = jobs
    .map(
      (j) =>
        `<tr><td>${esc(j.budgetNumber)}</td><td>${esc(j.client)}</td><td>${esc(
          j.project
        )}</td><td class="num">${money(j.valueToCollect)}</td><td class="num">${money(
          j.collectedTotal
        )}</td><td class="num">${textoSaldo(j, money)}</td><td>${esc(
          nombreEstado(j.executionStatus) || "-"
        )}</td></tr>`
    )
    .join("");
  const toCollect = jobs.reduce((acc, j) => acc + Number(j.valueToCollect || 0), 0);
  const collected = jobs.reduce((acc, j) => acc + Number(j.collectedTotal || 0), 0);
  const pending = jobs.reduce((acc, j) => acc + Number(j.remainingToPay || 0), 0);
  const body = `
    <h1>Resumen de trabajos aprobados</h1>
    <p class="sub">${monthLabelEs(monthKey)} &middot; ${jobs.length} trabajo(s)</p>
    <table>
      <thead><tr><th>N&deg;</th><th>Cliente</th><th>Proyecto</th><th class="num">A cobrar</th><th class="num">Cobrado</th><th class="num">Saldo</th><th>Estado</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr class="tot"><td colspan="3">Total</td><td class="num">${money(
        toCollect
      )}</td><td class="num">${money(collected)}</td><td class="num">${money(pending)}</td><td></td></tr></tfoot>
    </table>`;
  return page(`Resumen trabajos ${monthKey}`, body);
}

// ---- Facturacion y cobranzas (por mes) ----

export type FacturacionRow = {
  kind: "factura" | "cobranza";
  date: string;
  client: string;
  project: string;
  detail: string;
  amount: number;
  admin?: string;
};

// Resumen mensual mezclando facturas emitidas y cobranzas (pagos recibidos). El detalle por trabajo ya
// vive en la carpeta de cada trabajo; aca es la vista cronologica del mes para revisar mes a mes.
export function buildFacturacionCobranzasHtml(rows: FacturacionRow[], monthKey: string): string {
  const ordered = rows.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const trs = ordered
    .map(
      (r) =>
        `<tr><td>${esc(r.date || "-")}</td><td>${
          r.kind === "factura" ? "Factura" : "Cobranza"
        }</td><td>${esc(r.client || "-")}</td><td>${esc(r.project || "-")}</td><td>${esc(
          r.detail || "-"
        )}</td><td class="num">${money(r.amount)}</td><td>${
          r.admin === "negro" ? "Negro" : r.admin === "blanco" ? "Blanco" : "-"
        }</td></tr>`
    )
    .join("");
  const facturado = rows.filter((r) => r.kind === "factura").reduce((a, r) => a + Number(r.amount || 0), 0);
  const cobrado = rows.filter((r) => r.kind === "cobranza").reduce((a, r) => a + Number(r.amount || 0), 0);
  const body = `
    <h1>Facturacion y cobranzas</h1>
    <p class="sub">${monthLabelEs(monthKey)} &middot; ${rows.length} movimiento(s)</p>
    <div class="grid">
      <div class="card"><div class="k">Facturado (mes)</div><div class="v">${money(facturado)}</div></div>
      <div class="card"><div class="k">Cobrado (mes)</div><div class="v">${money(cobrado)}</div></div>
    </div>
    <table>
      <thead><tr><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Proyecto</th><th>Detalle</th><th class="num">Monto</th><th>Adm.</th></tr></thead>
      <tbody>${trs || `<tr><td colspan="7">Sin movimientos en el mes.</td></tr>`}</tbody>
    </table>`;
  return page(`Facturacion y cobranzas ${monthKey}`, body);
}

// ---- Presentismo (resumen mensual por empleado) ----

// Resumen de presentismo del mes: por cada empleado, cuenta los dias segun el estado del parte diario
// (emp.attendance). Horas normales/extra sumadas del mes. Se exporta a Personal/<empleado>/Presentismo/
// cada vez que se solicita.
export function buildPresentismoResumenHtml(employees: any[], monthKey: string): string {
  const inMonth = (iso: string) => (iso || "").slice(0, 7) === monthKey;
  const rows = employees
    .map((emp: any) => {
      const recs = (emp.attendance || []).filter((r: any) => inMonth(r.date));
      const count = (status: string) => recs.filter((r: any) => r.status === status).length;
      const presente = count("presente");
      const ausInj = count("ausente_injustificado");
      const ausJust = count("ausente_justificado");
      const vacaciones = count("vacaciones");
      const horas = recs.reduce(
        (a: number, r: any) =>
          a + Number(r.normalHours || 0) + Number(r.extra50Hours || 0) + Number(r.extra100Hours || 0),
        0
      );
      return `<tr><td>${esc(emp.name || "-")}</td><td class="num">${presente}</td><td class="num">${ausInj}</td><td class="num">${ausJust}</td><td class="num">${vacaciones}</td><td class="num">${recs.length}</td><td class="num">${horas.toFixed(1)}</td></tr>`;
    })
    .join("");
  const body = `
    <h1>Presentismo</h1>
    <p class="sub">${monthLabelEs(monthKey)} &middot; ${employees.length} empleado(s)</p>
    <table>
      <thead><tr><th>Empleado</th><th class="num">Presente</th><th class="num">Aus. injust.</th><th class="num">Aus. just.</th><th class="num">Vacaciones</th><th class="num">Partes</th><th class="num">Horas</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7">Sin empleados.</td></tr>`}</tbody>
    </table>`;
  return page(`Presentismo ${monthKey}`, body);
}

// ---- Marcadores (parametros economicos) ----
// RESUMEN DE VALORES del mes, no el detalle de cada marcador: la gracia es poner los archivos de
// varios meses uno al lado del otro y ver la EVOLUCION. Los marcadores son la fuente de verdad del
// precio de los presupuestos y en el sistema solo vive el valor de HOY; esta foto mensual es la unica
// forma de explicar despues por que un presupuesto viejo salio lo que salio.
export function buildMarcadoresHtml(input: {
  companyLabel: string;
  monthKey: string;
  percentages: {
    markupPct: number;
    deviationPct: number;
    laborDeviationPct: number;
    vatPct: number;
    commissionPct: number;
    stockIncreasePct: number;
    allocationMode: string;
    manualAllocationPct: number;
  };
  fixedMarkers: any[];
  supplyMarkers: any[];
  laborMarkers: any[];
  personalProvisionMarkers: any[];
}): string {
  const p = input.percentages;
  const pct = (n: number) => `${Number(n || 0).toFixed(2)}%`;
  const activos = (list: any[]) => (list || []).filter((m) => m.active !== false);

  const fixed = activos(input.fixedMarkers);
  const fixedTotal = fixed.reduce((a, m) => a + Number(m.amount || 0), 0);
  // Por grupo: es el corte que importa (el grupo define si el costo es fijo o variable).
  const porGrupo = new Map<string, number>();
  fixed.forEach((m) => {
    const g = String(m.group || "Sin grupo");
    porGrupo.set(g, (porGrupo.get(g) || 0) + Number(m.amount || 0));
  });
  const grupoRows = Array.from(porGrupo.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([g, total]) => `<tr><td>${esc(g)}</td><td class="num">${money(total)}</td></tr>`)
    .join("");

  const suppliesTotal = activos(input.supplyMarkers).reduce(
    (a, m) => a + Number(m.qty || 0) * Number(m.unitPrice || 0),
    0
  );
  const labor = activos(input.laborMarkers);
  const laborMensual = labor.reduce(
    (a, m) =>
      a +
      Number(m.employees || 0) * Number(m.monthlyHoursPerEmployee || 0) * Number(m.hourlyRate || 0),
    0
  );
  const provisionesMensual = activos(input.personalProvisionMarkers).reduce((a, m) => {
    const meses = Number(m.periodicityMonths || 0);
    return a + (meses > 0 ? Number(m.amountPerDelivery || 0) / meses : 0);
  }, 0);

  const fila = (k: string, v: string, nota = "") =>
    `<tr><td>${esc(k)}</td><td class="num">${v}</td><td>${esc(nota)}</td></tr>`;

  const body = `
    <h1>Marcadores - resumen de valores</h1>
    <p class="sub">${esc(input.companyLabel)} &middot; ${monthLabelEs(
    input.monthKey
  )} &middot; foto del mes (para comparar contra los otros meses)</p>
    <div class="grid">
      <div class="card"><div class="k">Markup</div><div class="v">${pct(p.markupPct)}</div></div>
      <div class="card"><div class="k">Comision</div><div class="v">${pct(p.commissionPct)}</div></div>
      <div class="card"><div class="k">Costos fijos / mes</div><div class="v">${money(fixedTotal)}</div></div>
      <div class="card"><div class="k">Mano de obra / mes</div><div class="v">${money(laborMensual)}</div></div>
    </div>

    <h2>Porcentajes</h2>
    <table>
      <thead><tr><th>Concepto</th><th class="num">Valor</th><th>Nota</th></tr></thead>
      <tbody>
        ${fila("Markup", pct(p.markupPct))}
        ${fila("Desvio de materiales", pct(p.deviationPct))}
        ${fila("Desvio de mano de obra", pct(p.laborDeviationPct))}
        ${fila("IVA", pct(p.vatPct))}
        ${fila("Comision", pct(p.commissionPct))}
        ${fila("Aumento de stock", pct(p.stockIncreasePct))}
        ${fila(
          "Imputacion de costos fijos",
          String(p.allocationMode || "-").toLowerCase().includes("manual")
            ? pct(p.manualAllocationPct)
            : "auto",
          String(p.allocationMode || "")
        )}
      </tbody>
    </table>

    <h2>Montos mensuales</h2>
    <table>
      <thead><tr><th>Concepto</th><th class="num">Monto</th><th>Nota</th></tr></thead>
      <tbody>
        ${fila("Costos fijos", money(fixedTotal), `${fixed.length} marcador(es) activo(s)`)}
        ${fila("Mano de obra", money(laborMensual), `${labor.length} categoria(s)`)}
        ${fila(
          "Provisiones de personal",
          money(provisionesMensual),
          "EPP, insumos, examenes y capacitaciones prorrateados"
        )}
        ${fila("Insumos, flete, entrega, embalaje", money(suppliesTotal), "por presupuesto, no mensual")}
        <tr class="tot"><td>Costo fijo mensual del negocio</td><td class="num">${money(
          fixedTotal + laborMensual + provisionesMensual
        )}</td><td></td></tr>
      </tbody>
    </table>

    <h2>Costos fijos por grupo</h2>
    <table>
      <thead><tr><th>Grupo</th><th class="num">Monto mensual</th></tr></thead>
      <tbody>${grupoRows || `<tr><td colspan="2">Sin costos fijos activos.</td></tr>`}</tbody>
    </table>`;
  return page(`Marcadores ${input.companyLabel} ${input.monthKey}`, body);
}


// ---- Liquidacion del mes del personal (PDF para el contador / para controlar) ----

// Un renglon por empleado. Las HORAS salen de la liquidacion del mes (que se arma desde el calendario
// de presentismo); los DIAS de ausencia y vacaciones, de los estados del calendario. El presentismo es
// el porcentaje que COBRA este mes (0..100) o null si no le corresponde (temporal, socio, sin
// presentismo configurado).
export type PayrollReportRow = {
  company: string;
  legajo: string;
  name: string;
  category: string;
  normalHours: number;
  holidayWorkedHours: number;
  holidayPaidHours: number; // feriado pago NO trabajado (carga manual)
  extra50Hours: number;
  extra100Hours: number;
  night50Hours: number;
  night100Hours: number;
  justifiedAbsenceDays: number;
  unjustifiedAbsenceDays: number;
  vacationDays: number;
  presentismoCobraPct: number | null;
  presentismoRepresentaPct: number;
  anticipos: number;
};

const horas = (n: number): string => {
  const v = Number(n || 0);
  return v ? new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(v) : "-";
};

export function buildPayrollMonthHtml(monthKey: string, rows: PayrollReportRow[]): string {
  const companies = Array.from(new Set(rows.map((r) => r.company)));
  const header = `<tr>
      <th>Empleado</th><th>Categor&iacute;a</th>
      <th class="num">Normales</th><th class="num">Feriado</th>
      <th class="num">Extra 50%</th><th class="num">Extra 100%</th>
      <th class="num">Noct. 50%</th><th class="num">Noct. 100%</th>
      <th class="num">Aus. just.</th><th class="num">Aus. injust.</th><th class="num">Vacaciones</th>
      <th class="num">Presentismo</th><th class="num">Anticipos</th></tr>`;
  const presentismo = (r: PayrollReportRow) =>
    r.presentismoCobraPct === null
      ? "No corresponde"
      : `${r.presentismoCobraPct}%<div class="mini">del ${r.presentismoRepresentaPct}%</div>`;
  const dias = (n: number) => (n ? `${n} d&iacute;a${n === 1 ? "" : "s"}` : "-");
  const row = (r: PayrollReportRow) => `<tr>
      <td><b>${esc(r.name)}</b><div class="mini">Legajo ${esc(r.legajo || "-")}</div></td>
      <td>${esc(r.category || "-")}</td>
      <td class="num">${horas(r.normalHours)}</td>
      <td class="num">${horas(r.holidayWorkedHours)}${
        r.holidayPaidHours ? `<div class="mini">+${horas(r.holidayPaidHours)} pago no trab.</div>` : ""
      }</td>
      <td class="num">${horas(r.extra50Hours)}</td>
      <td class="num">${horas(r.extra100Hours)}</td>
      <td class="num">${horas(r.night50Hours)}</td>
      <td class="num">${horas(r.night100Hours)}</td>
      <td class="num">${dias(r.justifiedAbsenceDays)}</td>
      <td class="num">${dias(r.unjustifiedAbsenceDays)}</td>
      <td class="num">${dias(r.vacationDays)}</td>
      <td class="num">${presentismo(r)}</td>
      <td class="num">${r.anticipos ? money(r.anticipos) : "-"}</td></tr>`;
  const sum = (list: PayrollReportRow[], k: keyof PayrollReportRow) =>
    list.reduce((a, r) => a + Number(r[k] || 0), 0);
  const totalRow = (list: PayrollReportRow[]) => `<tr class="tot">
      <td colspan="2">Total (${list.length} empleado${list.length === 1 ? "" : "s"})</td>
      <td class="num">${horas(sum(list, "normalHours"))}</td>
      <td class="num">${horas(sum(list, "holidayWorkedHours"))}</td>
      <td class="num">${horas(sum(list, "extra50Hours"))}</td>
      <td class="num">${horas(sum(list, "extra100Hours"))}</td>
      <td class="num">${horas(sum(list, "night50Hours"))}</td>
      <td class="num">${horas(sum(list, "night100Hours"))}</td>
      <td class="num">${dias(sum(list, "justifiedAbsenceDays"))}</td>
      <td class="num">${dias(sum(list, "unjustifiedAbsenceDays"))}</td>
      <td class="num">${dias(sum(list, "vacationDays"))}</td>
      <td></td>
      <td class="num">${money(sum(list, "anticipos"))}</td></tr>`;
  const sections = companies
    .map((company) => {
      const list = rows
        .filter((r) => r.company === company)
        .sort((a, b) => a.name.localeCompare(b.name, "es"));
      return `<div class="blk"><h2>${esc(company)}</h2>
    <table><thead>${header}</thead><tbody>${list.map(row).join("")}${totalRow(list)}</tbody></table></div>`;
    })
    .join("");
  const body = `
    <style>
      body{max-width:none;padding:16px}
      table{font-size:11.5px}
      th{font-size:10px;padding:5px 6px;vertical-align:bottom}
      td{padding:5px 6px;vertical-align:top}
      .mini{color:#64748b;font-size:10px;font-weight:400}
      @page{size:A4 landscape;margin:10mm}
    </style>
    <h1>Liquidaci&oacute;n del mes &middot; ${monthLabelEs(monthKey)}</h1>
    <p class="sub">Horas, ausencias, vacaciones, presentismo y anticipos de cada empleado. Las horas salen
    del calendario de presentismo de cada ficha.</p>
    <p class="noprint">Para guardarlo como PDF: Ctrl+P (Cmd+P en Mac) y eleg&iacute; "Guardar como PDF".</p>
    ${rows.length ? sections : `<p class="sub">No hay empleados para mostrar.</p>`}
    <script>window.addEventListener("load", function () { window.print(); });</script>`;
  return page(`Liquidacion ${monthKey}`, body);
}

// Para los resumenes de las solapas nuevas (content/resumenesHtml.ts): misma pagina y mismo escape.
export const paginaHtml = page;
export const escHtml = esc;
