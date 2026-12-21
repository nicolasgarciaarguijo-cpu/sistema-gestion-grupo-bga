// FACTURAS EMITIDAS POR MES (Nicolas, 21/12/2026: "donde veo el resumen de todas las facturas que se emitieron en el mes... y un total
// de lo facturado"). Salen de donde se cargan: la ficha de cada TRABAJO aprobado y las de ENTRE EMPRESAS. No se carga nada aca.
//
// - Un comprobante del padron que ya esta en un trabajo no se cuenta dos veces (misma clave que usa ARCA).
// - Repartido entre dos trabajos: cada trabajo muestra su parte; las partes suman el comprobante.
// - Las notas de credito RESTAN. Pesos y dolares no se suman.
// - Sin fecha (o con el año mal cargado) no entra en ningun mes: va aparte para que se corrija.
import {
  claveDeFacturaEmitida, codigoAfipDeFactura, faltaDeFacturaEmitida, numeroDeFactura, puntoDeVentaDeFactura, tipoDeFactura, valoresDeEmitida,
  type FacturaEmitidaF,
} from "./facturaEmitida";
import { correrMes } from "./mesesDesendeudamiento";

const NOTAS_DE_CREDITO = [3, 8, 13, 21, 53, 203, 208, 213];

export type FacturaDelMes = {
  clave: string;
  id: number;
  jobId: number | null; // null = entre empresas, sin trabajo
  company: string;
  fecha: string; // "" = sin fecha valida
  comprobante: string;
  tipo: string;
  cliente: string;
  cuit: string;
  trabajo: string;
  proyecto: string;
  neto: number;
  iva: number;
  total: number;
  moneda: "ARS" | "USD";
  notaCredito: boolean;
  repartida: boolean;
  cae: string;
  falta: string[];
};

type FacturaCargada = FacturaEmitidaF & { id: number; subtotal?: number; vat?: number; total?: number; afipCae?: string };
type Trabajo = { id: number; company: string; budgetNumber: string; client: string; project?: string; invoices?: FacturaCargada[] };

const fechaValida = (iso?: string) => (/^20[1-9]\d-\d\d-\d\d/.test(String(iso || "")) ? String(iso).slice(0, 10) : "");

function linea(i: FacturaCargada, company: string, job: Trabajo | null): FacturaDelMes {
  const notaCredito = NOTAS_DE_CREDITO.includes(codigoAfipDeFactura(i));
  const monto = (n?: number) => (notaCredito ? -Math.abs(Number(n || 0)) : Number(n || 0));
  const pv = puntoDeVentaDeFactura(i);
  const nro = numeroDeFactura(i);
  return {
    clave: `${job ? "t" : "e"}-${i.id}`,
    id: i.id,
    jobId: job ? job.id : null,
    company,
    fecha: fechaValida(i.invoiceDate),
    comprobante: nro ? (pv ? `${pv}-${nro}` : nro) : String(i.invoiceNumber || "").trim() || "sin número",
    tipo: tipoDeFactura(i) || "sin tipo",
    cliente: (job?.client || i.businessName || "Sin cliente").trim(),
    cuit: String(i.taxId || "").trim(),
    trabajo: job?.budgetNumber || "",
    proyecto: job?.project || "",
    neto: monto(i.subtotal),
    iva: monto(i.vat),
    total: monto(i.total),
    moneda: i.currency === "USD" ? "USD" : "ARS",
    notaCredito,
    repartida: !!i.repartida,
    cae: i.afipCae || "",
    falta: faltaDeFacturaEmitida(i),
  };
}

export function facturasEmitidas(trabajos: Trabajo[], padron: Array<{ id: number; company: string } & Parameters<typeof valoresDeEmitida>[0]>): FacturaDelMes[] {
  const enTrabajos = new Set<string>();
  const out: FacturaDelMes[] = [];
  trabajos.forEach((job) =>
    (job.invoices || []).forEach((i) => {
      const clave = claveDeFacturaEmitida(i);
      if (clave) enTrabajos.add(clave);
      out.push(linea(i, job.company, job));
    })
  );
  padron.forEach((p) => {
    const i = { ...valoresDeEmitida(p), id: p.id };
    const clave = claveDeFacturaEmitida(i);
    if (clave && enTrabajos.has(clave)) return;
    out.push(linea(i, p.company, null));
  });
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.comprobante.localeCompare(b.comprobante, "es", { numeric: true }));
}

export function totalFacturado(fs: FacturaDelMes[], moneda: "ARS" | "USD"): { neto: number; iva: number; total: number } {
  const suma = (k: "neto" | "iva" | "total") => fs.filter((f) => f.moneda === moneda).reduce((a, f) => a + f[k], 0);
  return { neto: suma("neto"), iva: suma("iva"), total: suma("total") };
}

// Los meses del ejercicio que se muestra: desde que arranca hasta hoy (o hasta la ultima factura, o el cierre si es uno viejo).
export function mesesFacturados(fs: FacturaDelMes[], desdeIso: string, hastaIso: string, hoy: string): string[] {
  const desde = desdeIso.slice(0, 7);
  const tope = hastaIso.slice(0, 7);
  const ultima = fs.reduce((m, f) => (f.fecha.slice(0, 7) > m ? f.fecha.slice(0, 7) : m), hoy.slice(0, 7));
  const fin = ultima > tope ? tope : ultima < desde ? desde : ultima;
  const out: string[] = [];
  for (let m = desde; m <= fin && out.length < 24; m = correrMes(m, 1)) out.push(m);
  return out;
}
