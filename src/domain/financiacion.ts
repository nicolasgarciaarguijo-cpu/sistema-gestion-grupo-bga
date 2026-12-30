// FINANCIACION DE SALDO (Nicolas, 29/12/2026): un cliente no puede pagar el saldo y se le financia, con interes, en cuotas y
// en pesos o en dolares. Un trabajo puede tener VARIAS, una en blanco y otra en negro (financiaciones), y cada pago de cuota es un COBRO comun del
// trabajo (payments) con `cuotaFinanciacion` y `financiacionId`: asi entra en Cobranzas, en su cuenta y en el cash flow sin cargarlo dos veces.
// Pesos y dolares NUNCA se suman: si el plan pasa de moneda, el saldo financiado sale de una y el acordado entra en la otra.
// Puro: no toca React ni Supabase.

export type MonedaPlan = "ARS" | "USD";
export type CuotaPlan = { nro: number; vencimiento: string; monto: number };
export type Financiacion = {
  id: number;
  fecha: string; // dia del acuerdo
  moneda: MonedaPlan; // en que se pactaron las cuotas
  monedaSaldo: MonedaPlan; // que saldo del trabajo se financia
  saldoFinanciado: number; // en monedaSaldo
  cotizacion?: number; // pesos por dolar, solo si las dos monedas son distintas
  saldoAcordado: number; // lo que va a pagar en total, en la moneda del plan
  administration: "blanco" | "negro"; // circuito del saldo financiado
  cuotas: CuotaPlan[];
  notas?: string;
  firmante?: string;
  firmadoEn?: string;
};

export type CobroDePlan = {
  id: number;
  amount: number;
  currency?: string;
  exchangeRate?: number;
  arsApplied?: boolean;
  paymentDate?: string;
  administration?: string;
  cuotaFinanciacion?: number;
  financiacionId?: number;
};

const num = (v: unknown) => Number(v || 0) || 0;
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const FECHA_OK = /^(19|20)\d{2}-\d{2}-\d{2}$/;

export const cambiaMonedaElPlan = (f: { moneda: MonedaPlan; monedaSaldo: MonedaPlan }) => f.moneda !== f.monedaSaldo;

/** Pasa un monto de una moneda a la otra. La cotizacion es siempre pesos por dolar. Sin cotizacion: 0. */
export function convertir(monto: number, de: MonedaPlan, a: MonedaPlan, cotizacion?: number): number {
  if (de === a) return r2(num(monto));
  const cot = num(cotizacion);
  if (!(cot > 0)) return 0;
  return r2(a === "ARS" ? num(monto) * cot : num(monto) / cot);
}

/** El saldo financiado, sin interes, llevado a la moneda del plan. */
export const saldoEnMonedaDelPlan = (f: Pick<Financiacion, "saldoFinanciado" | "moneda" | "monedaSaldo" | "cotizacion">) =>
  convertir(f.saldoFinanciado, f.monedaSaldo, f.moneda, f.cotizacion);

export const acordadoConInteres = (base: number, interesPct: number) => r2(num(base) * (1 + num(interesPct) / 100));

/** El interes en % que resulta del saldo acordado. */
export const interesDelAcuerdo = (base: number, acordado: number) => (num(base) > 0 ? r2((num(acordado) / num(base) - 1) * 100) : 0);

/** El beneficio de financiar: lo que se cobra de mas, en la moneda del plan. */
export const beneficioDelPlan = (f: Financiacion) => r2(num(f.saldoAcordado) - saldoEnMonedaDelPlan(f));

/** Suma meses sin pasarse de mes: 31/01 + 1 = 28/02. */
export function sumarMeses(iso: string, meses: number): string {
  if (!FECHA_OK.test(iso || "")) return "";
  const [a, m, d] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = total - anio * 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return `${anio}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

export const cobrosDelPlan = <T extends { cuotaFinanciacion?: number }>(cobros: readonly T[] | undefined): T[] =>
  (cobros || []).filter((c) => c.cuotaFinanciacion != null);

type ConPlanes = { financiaciones?: Financiacion[]; financiacion?: Financiacion } | null | undefined;
type DeCuota = { cuotaFinanciacion?: number; financiacionId?: number };

/** Las financiaciones del trabajo. Lee tambien las guardadas cuando habia una sola por trabajo. */
export const planesDelTrabajo = (job: ConPlanes): Financiacion[] => job?.financiaciones ?? (job?.financiacion ? [job.financiacion] : []);

/** De que financiacion es un cobro. Sin id: la primera. Si su plan ya no existe, es un cobro comun (la plata no se pierde). */
export const planDelCobro = (c: DeCuota, planes: readonly Financiacion[]): Financiacion | undefined =>
  c.cuotaFinanciacion == null ? undefined : c.financiacionId == null ? planes[0] : planes.find((p) => p.id === c.financiacionId);

/** Los cobros de UNA financiacion. */
export const cobrosDe = <T extends DeCuota>(plan: Financiacion, planes: readonly Financiacion[], cobros: readonly T[] | undefined): T[] =>
  (cobros || []).filter((c) => planDelCobro(c, planes)?.id === plan.id);

/** Como se nombra cada una: con una sola, "Financiación"; con varias, numero y circuito. */
export const nombreDelPlan = (plan: Financiacion, planes: readonly Financiacion[]) =>
  planes.length < 2 ? "Financiación" : `Financiación ${planes.findIndex((p) => p.id === plan.id) + 1} · ${plan.administration}`;

export type SaldosAFinanciar = { ars: number; usd: number; blanco: number; negro: number };

/** Saca `monto` de un circuito; si no alcanza, el resto sale del otro. */
function sacarDelCircuito(s: { blanco: number; negro: number }, monto: number, de: "blanco" | "negro") {
  const otro = de === "negro" ? "blanco" : "negro";
  const saca = Math.min(s[de], monto);
  s[de] = r2(s[de] - saca);
  s[otro] = r2(Math.max(0, s[otro] - (monto - saca)));
}

/** Lo que queda por financiar: el saldo del trabajo menos lo que ya toman las otras financiaciones. */
export function saldosAFinanciar(saldos: SaldosAFinanciar, otras: readonly Financiacion[]): SaldosAFinanciar {
  const out = { ...saldos };
  otras.forEach((f) => {
    if (f.monedaSaldo === "USD") out.usd = r2(Math.max(0, out.usd - num(f.saldoFinanciado)));
    else {
      out.ars = r2(Math.max(0, out.ars - num(f.saldoFinanciado)));
      sacarDelCircuito(out, num(f.saldoFinanciado), f.administration);
    }
  });
  return out;
}

/** Cuanto cancela un cobro dentro del plan, en la moneda del plan. */
export const aplicaAlPlan = (c: CobroDePlan, moneda: MonedaPlan) =>
  convertir(num(c.amount), c.currency === "USD" ? "USD" : "ARS", moneda, c.exchangeRate);

export const cobradoDelPlan = (f: Pick<Financiacion, "moneda">, cobros: readonly CobroDePlan[] | undefined) =>
  r2(cobrosDelPlan(cobros).reduce((a, c) => a + aplicaAlPlan(c, f.moneda), 0));

/**
 * Reparte el saldo acordado en `cantidad` cuotas iguales; los centavos van a la ultima. Las cuotas que ya tienen cobros no
 * cambian: lo que queda se reparte entre las demas. `primera` vuelve a poner las fechas mes a mes.
 */
export function repartirCuotas(input: { acordado: number; cantidad: number; primera?: string; previas?: CuotaPlan[]; conCobros?: ReadonlySet<number> }): CuotaPlan[] {
  const fijas = input.conCobros || new Set<number>();
  const previas = new Map((input.previas || []).map((c) => [c.nro, c]));
  const cantidad = Math.max(1, Math.min(120, Math.floor(num(input.cantidad)) || 1), ...Array.from(fijas));
  const nros = Array.from({ length: cantidad }, (_, i) => i + 1);
  const libres = nros.filter((n) => !(fijas.has(n) && previas.has(n)));
  const fijo = nros.filter((n) => !libres.includes(n)).reduce((a, n) => a + num(previas.get(n)!.monto), 0);
  const resto = r2(Math.max(0, num(input.acordado) - fijo));
  const parte = libres.length ? Math.floor((resto / libres.length) * 100) / 100 : 0;
  const primera = input.primera || previas.get(1)?.vencimiento || "";
  return nros.map((nro) => {
    const previa = previas.get(nro);
    if (!libres.includes(nro)) return previa!;
    const ultima = nro === libres[libres.length - 1];
    return {
      nro,
      vencimiento: (!input.primera && previa?.vencimiento) || sumarMeses(primera, nro - 1),
      monto: ultima ? r2(resto - parte * (libres.length - 1)) : parte,
    };
  });
}

export type EstadoCuota = CuotaPlan & { cobrado: number; falta: number; estado: "pagada" | "parcial" | "vencida" | "pendiente" };

/** Cada cuota con lo cobrado. Lo que se pago de mas en una cuota baja las que siguen. */
export function estadoDeCuotas(f: Financiacion, cobros: readonly CobroDePlan[] | undefined, hoy: string): EstadoCuota[] {
  const propio = new Map<number, number>();
  cobrosDelPlan(cobros).forEach((c) => propio.set(c.cuotaFinanciacion!, num(propio.get(c.cuotaFinanciacion!)) + aplicaAlPlan(c, f.moneda)));
  const nros = new Set(f.cuotas.map((c) => c.nro));
  // De mas en una cuota, o cobros de una cuota que ya no existe: queda a favor de las otras.
  let aFavor = Array.from(propio.entries()).reduce((a, [nro, v]) => a + (nros.has(nro) ? 0 : v), 0);
  f.cuotas.forEach((c) => (aFavor += Math.max(0, num(propio.get(c.nro)) - num(c.monto))));
  return f.cuotas.map((c) => {
    const base = Math.min(num(c.monto), num(propio.get(c.nro)));
    const extra = Math.min(Math.max(0, num(c.monto) - base), aFavor);
    aFavor -= extra;
    const cobrado = r2(base + extra);
    const falta = r2(num(c.monto) - cobrado);
    const pagada = falta <= 0.01;
    return { ...c, cobrado, falta: pagada ? 0 : falta, estado: pagada ? "pagada" : c.vencimiento && c.vencimiento < hoy ? "vencida" : cobrado > 0 ? "parcial" : "pendiente" };
  });
}

export type ResumenPlan = {
  moneda: MonedaPlan;
  acordado: number;
  cobrado: number;
  resta: number;
  beneficio: number;
  beneficioCobrado: number; // la parte del beneficio que ya entro, en proporcion a lo cobrado
  interesPct: number;
  cuotas: number;
  pagadas: number;
  vencidas: number;
  terminado: boolean;
};

export function resumenDelPlan(f: Financiacion, cobros: readonly CobroDePlan[] | undefined, hoy: string): ResumenPlan {
  const cobrado = cobradoDelPlan(f, cobros);
  const estados = estadoDeCuotas(f, cobros, hoy);
  const beneficio = beneficioDelPlan(f);
  const acordado = num(f.saldoAcordado);
  const resta = r2(Math.max(0, acordado - cobrado));
  return {
    moneda: f.moneda,
    acordado,
    cobrado,
    resta,
    beneficio,
    beneficioCobrado: acordado > 0 ? r2(beneficio * Math.min(1, cobrado / acordado)) : 0,
    interesPct: interesDelAcuerdo(saldoEnMonedaDelPlan(f), acordado),
    cuotas: f.cuotas.length,
    pagadas: estados.filter((c) => c.estado === "pagada").length,
    vencidas: estados.filter((c) => c.estado === "vencida").length,
    terminado: resta <= 0.01,
  };
}

/** Que falta para guardar el plan. `saldoDisponible` = lo que hoy debe el trabajo en esa moneda, sin contar el plan. */
export function faltantesDelPlan(f: Financiacion, saldoDisponible: number): string[] {
  const out: string[] = [];
  if (!FECHA_OK.test(f.fecha || "")) out.push("la fecha del acuerdo");
  if (!(num(f.saldoFinanciado) > 0)) out.push("el saldo a financiar");
  else if (num(f.saldoFinanciado) > num(saldoDisponible) + 0.01) out.push("un saldo a financiar que no supere lo que debe el trabajo");
  if (cambiaMonedaElPlan(f) && !(num(f.cotizacion) > 0)) out.push("la cotización");
  if (!(num(f.saldoAcordado) > 0)) out.push("el saldo acordado");
  if (!f.cuotas.length) out.push("las cuotas");
  if (f.cuotas.some((c) => !FECHA_OK.test(c.vencimiento || ""))) out.push("la fecha de todas las cuotas");
  if (f.cuotas.some((c) => !(num(c.monto) > 0))) out.push("el monto de todas las cuotas");
  const suma = r2(f.cuotas.reduce((a, c) => a + num(c.monto), 0));
  if (f.cuotas.length && Math.abs(suma - num(f.saldoAcordado)) > 0.01) out.push("que las cuotas sumen el saldo acordado");
  return out;
}

/** Que le falta al pago de una cuota. */
export function faltantesDelPagoDeCuota(p: { fecha: string; monto: number; moneda: MonedaPlan; cotizacion?: number; cuentaId?: string }, monedaPlan: MonedaPlan, hoy: string): string[] {
  const out: string[] = [];
  if (!FECHA_OK.test(p.fecha || "")) out.push("la fecha");
  else if (p.fecha > hoy) out.push("una fecha que no sea futura (se carga cuando la plata entró)");
  if (!(num(p.monto) > 0)) out.push("el monto");
  if (p.moneda !== monedaPlan && !(num(p.cotizacion) > 0)) out.push("la cotización");
  if (!p.cuentaId) out.push("la cuenta a la que entró");
  return out;
}

export type SaldosDelTrabajo = {
  aCobrar: number; // pesos
  cobrado: number; // pesos: cobros + retenciones
  aCobrarUsd: number;
  cobradoUsd: number;
  pendienteBlanco: number;
  pendienteNegro: number;
};

/**
 * Los saldos del trabajo con sus financiaciones adentro. `base` viene SIN los cobros de cuotas. Lo financiado sale del saldo
 * de su moneda y el acordado (con el interes) entra en la moneda del plan; los cobros de cuotas cuentan alla.
 */
export function saldosConPlanes(base: SaldosDelTrabajo, planes: readonly Financiacion[], cobros: readonly CobroDePlan[] | undefined): SaldosDelTrabajo {
  if (!planes.length) return base;
  const out = { ...base };
  // Primero sale todo lo financiado y despues entra lo acordado: el interes de una no tapa el saldo que toma la otra.
  const circuito = { blanco: base.pendienteBlanco, negro: base.pendienteNegro };
  planes.forEach((f) => {
    if (f.monedaSaldo === "USD") out.aCobrarUsd -= num(f.saldoFinanciado);
    else {
      out.aCobrar -= num(f.saldoFinanciado);
      sacarDelCircuito(circuito, num(f.saldoFinanciado), f.administration);
    }
  });
  planes.forEach((f) => {
    const cobrado = cobradoDelPlan(f, cobrosDe(f, planes, cobros));
    if (f.moneda === "USD") {
      out.aCobrarUsd += num(f.saldoAcordado);
      out.cobradoUsd += cobrado;
    } else {
      out.aCobrar += num(f.saldoAcordado);
      out.cobrado += cobrado;
      circuito[f.administration] += Math.max(0, num(f.saldoAcordado) - cobrado);
    }
  });
  out.pendienteBlanco = circuito.blanco;
  out.pendienteNegro = circuito.negro;
  (Object.keys(out) as Array<keyof SaldosDelTrabajo>).forEach((k) => (out[k] = r2(out[k])));
  return out;
}

/** True si al trabajo le falta cobrar algo, en pesos o en dolares. */
export const faltaCobrarAlgo = (j: { remainingToPay?: number; remainingToPayUsd?: number }) =>
  num(j.remainingToPay) > 1 || num(j.remainingToPayUsd) > 1;

/** El saldo escrito con sus dos monedas, sin sumarlas: "$ 100 + U$S 50". */
export function textoSaldo(j: { remainingToPay?: number; remainingToPayUsd?: number }, money: (n: number, moneda?: "ARS" | "USD") => string): string {
  const partes = [num(j.remainingToPay) > 1 ? money(num(j.remainingToPay)) : "", num(j.remainingToPayUsd) > 1 ? money(num(j.remainingToPayUsd), "USD") : ""].filter(Boolean);
  return partes.join(" + ") || money(0);
}
