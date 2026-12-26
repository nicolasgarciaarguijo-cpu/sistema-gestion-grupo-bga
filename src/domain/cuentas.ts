// CUENTAS Y PLATA DISPONIBLE (pedido de Nicolas, 2026-10-06/07).
//
// "Todo lo que se carga en el sistema debe ir actualizando la plata disponible por empresa y banco":
// cada movimiento de plata sale de una CUENTA o entra a una CUENTA. Las cuentas son, por empresa:
//   - cada cuenta BANCARIA (en $ o en U$S),
//   - el EFECTIVO blanco y el efectivo negro,
//   - las CAJAS POR PERSONA (la plata que tiene en mano alguien de la empresa, ej. su caja chica).
// El saldo de una cuenta = saldo de APERTURA + lo que entro - lo que salio, con los movimientos
// posteriores a su fecha de apertura. El extracto del banco ya NO carga: queda como CONTROL (se
// compara el saldo que calcula el sistema contra el del resumen y se marca la diferencia).
//
// Si un movimiento no eligio cuenta, va a la cuenta POR DEFECTO: efectivo (de su color) si se pago en
// efectivo o es negro; si no, la cuenta bancaria principal de la empresa en esa moneda.
// Funciones puras y testeadas.

import { fechaIsoValida } from "./cobrosProgramados";
export type TipoCuenta = "banco" | "efectivo" | "persona";
export type Moneda = "ARS" | "USD";
export type Color = "blanco" | "negro";

export type Cuenta = {
  id: string; // estable, ver idCuenta*
  company: string;
  tipo: TipoCuenta;
  nombre: string;
  banco?: string; // solo banco
  persona?: string; // solo persona
  moneda: Moneda;
  color: Color; // el banco es blanco; efectivo y cajas por persona, el que corresponda
  saldoApertura: number;
  fechaApertura: string; // cuentan los movimientos POSTERIORES a esta fecha
  principal?: boolean; // cuenta bancaria por defecto de la empresa (en su moneda)
  activa: boolean;
  notas?: string;
};

const norm = (s: string) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export const idCuentaBanco = (company: string, banco: string, moneda: Moneda) => `banco|${company}|${norm(banco)}|${moneda}`;
export const idCuentaEfectivo = (company: string, color: Color, moneda: Moneda) => `efectivo|${company}|${color}|${moneda}`;
export const idCajaPersona = (company: string, persona: string, color: Color) => `persona|${company}|${norm(persona)}|${color}`;

/** Un movimiento de plata del sistema, ya normalizado (lo arma App desde cada solapa). */
export type PlataMovida = {
  refId: string; // "cobro-12", "gasto-40", ...
  origen: string; // de que solapa viene, para mostrarlo
  detalle: string;
  company: string;
  date: string;
  amount: number; // siempre positivo
  sentido: "entra" | "sale" | "pase"; // pase = de una cuenta propia a otra
  moneda: Moneda;
  color: Color;
  metodo?: string; // efectivo | transferencia | cheque | debito | otros
  cuentaId?: string; // elegida a mano (para "entra" es el destino; para "sale" y "pase", el origen)
  cuentaDestinoId?: string; // solo pase
  // Solo pase que CAMBIA DE MONEDA: lo que entra en la cuenta de destino (el monto ya convertido).
  // Ausente = entra lo mismo que salio. Ver domain/pases.ts (montoDestinoDelPase).
  amountDestino?: number;
  persona?: string; // la plata entra/sale de la caja de esta persona
  personaDestino?: string; // pase hacia la caja de una persona
  // Tipo de cuenta de cada punta cuando no se eligio una (ej. pase efectivo -> banco). Manda sobre la
  // regla "negro va al efectivo": un pase de efectivo negro al banco tiene destino banco igual.
  desde?: "banco" | "efectivo";
  hacia?: "banco" | "efectivo";
  // Fecha ANTERIOR a la apertura de la cuenta y el usuario eligio que cuente igual en el saldo.
  forzarSaldo?: boolean;
};

export type MovimientoCuenta = {
  cuentaId: string;
  date: string;
  amount: number; // + entra, - sale
  refId: string;
  origen: string;
  detalle: string;
  // Cuenta en el saldo aunque sea anterior a la apertura de la cuenta (lo eligio el usuario al cargarlo).
  forzarSaldo?: boolean;
};

/** Cuenta bancaria principal de una empresa en una moneda (la marcada; si no, la primera activa). */
export function cuentaBancariaPrincipal(cuentas: Cuenta[], company: string, moneda: Moneda): Cuenta | undefined {
  const bancos = cuentas.filter((c) => c.tipo === "banco" && c.company === company && c.moneda === moneda && c.activa);
  return bancos.find((c) => c.principal) || bancos.sort((a, b) => a.nombre.localeCompare(b.nombre))[0];
}

/**
 * A que cuenta va una punta del movimiento cuando nadie la eligio. Efectivo o negro -> efectivo de su
 * color; si no, el banco principal de la empresa (y si no tiene banco en esa moneda, efectivo).
 */
export function cuentaPorDefecto(
  cuentas: Cuenta[],
  m: { company: string; moneda: Moneda; color: Color; metodo?: string; persona?: string; tipo?: "banco" | "efectivo" }
): string {
  if (m.persona) return idCajaPersona(m.company, m.persona, m.color);
  if (m.tipo === "efectivo") return idCuentaEfectivo(m.company, m.color, m.moneda);
  if (m.tipo === "banco") {
    const b = cuentaBancariaPrincipal(cuentas, m.company, m.moneda);
    return b ? b.id : idCuentaEfectivo(m.company, m.color, m.moneda);
  }
  const metodo = norm(m.metodo || "");
  if (metodo === "efectivo" || m.color === "negro") return idCuentaEfectivo(m.company, m.color, m.moneda);
  const banco = cuentaBancariaPrincipal(cuentas, m.company, m.moneda);
  return banco ? banco.id : idCuentaEfectivo(m.company, m.color, m.moneda);
}

/**
 * CONTROL (Nicolas, 2026-11-10): la cuenta elegida tiene que ser de la empresa del movimiento. Una cuenta de la
 * otra empresa haria salir (o entrar) plata ajena. Solo se mira la punta propia: el destino de un pase puede ser
 * de la otra empresa (los pases entre empresas existen y quedan como deuda entre ellas).
 */
export function cuentaDeOtraEmpresa(p: Pick<PlataMovida, "company" | "cuentaId">, cuentas: Cuenta[]): Cuenta | undefined {
  if (!p.cuentaId) return undefined;
  const c = cuentas.find((x) => x.id === p.cuentaId);
  return c && String(c.company) !== String(p.company) ? c : undefined;
}

/** Los movimientos con una cuenta de la otra empresa: NO suman en ninguna cuenta hasta corregirlos. */
export function movimientosConCuentaAjena(plata: PlataMovida[], cuentas: Cuenta[]): Array<PlataMovida & { cuenta: Cuenta }> {
  return plata.flatMap((p) => {
    const c = cuentaDeOtraEmpresa(p, cuentas);
    return c && Math.abs(Number(p.amount || 0)) > 0 && p.date ? [{ ...p, cuenta: c }] : [];
  });
}

/** Convierte la plata movida en movimientos por cuenta (un pase genera dos: sale de una, entra a otra). */
export function movimientosPorCuenta(plata: PlataMovida[], cuentas: Cuenta[]): MovimientoCuenta[] {
  const existe = new Set(cuentas.map((c) => c.id));
  const elegida = (id?: string) => (id && existe.has(id) ? id : undefined);
  const out: MovimientoCuenta[] = [];
  plata.forEach((p) => {
    const monto = Math.abs(Number(p.amount || 0));
    // Sin fecha, o con la fecha ROTA (21/11/2026: un cobro con el año "22026" le sumaba plata a la cuenta, y
    // al borrarlo se la sacaba): un movimiento que no se puede ubicar en el tiempo no mueve ninguna cuenta.
    if (!(monto > 0) || !fechaIsoValida(p.date)) return;
    // CUENTA DE LA OTRA EMPRESA (Nicolas, 14/11/2026): la plata se asienta donde REALMENTE está (la cuenta
    // elegida, aunque sea de la otra empresa) y el cruce queda como deuda entre las dos (intercompany.ts,
    // girosDePlataEnCuentaAjena). Antes no sumaba en ningun lado y la plata se perdia de vista.
    // Se sigue listando en movimientosConCuentaAjena para poder revisarlo.
    const base = { date: p.date, refId: p.refId, origen: p.origen, detalle: p.detalle, ...(p.forzarSaldo ? { forzarSaldo: true } : {}) };
    const punta =
      elegida(p.cuentaId) || cuentaPorDefecto(cuentas, { ...p, tipo: p.sentido === "entra" ? p.hacia : p.desde });
    if (p.sentido === "entra") out.push({ ...base, cuentaId: punta, amount: monto });
    else if (p.sentido === "sale") out.push({ ...base, cuentaId: punta, amount: -monto });
    else {
      const destino =
        elegida(p.cuentaDestinoId) ||
        cuentaPorDefecto(cuentas, { ...p, persona: p.personaDestino, tipo: p.hacia });
      if (destino === punta) return;
      const entra = p.amountDestino != null ? Math.abs(Number(p.amountDestino)) : monto;
      out.push({ ...base, cuentaId: punta, amount: -monto });
      out.push({ ...base, cuentaId: destino, amount: entra });
    }
  });
  return out;
}

export type SaldoCuenta = Cuenta & { saldo: number; movimientos: number; ultimoMovimiento: string };

/** Saldo de cada cuenta a una fecha (incluida). Cuentas que aparecen solo por movimientos se crean. */
export function saldosDeCuentas(cuentas: Cuenta[], movimientos: MovimientoCuenta[], hasta?: string): SaldoCuenta[] {
  const porId = new Map<string, SaldoCuenta>(
    cuentas.map((c) => [c.id, { ...c, saldo: Number(c.saldoApertura || 0), movimientos: 0, ultimoMovimiento: "" }])
  );
  movimientos.forEach((m) => {
    if (hasta && m.date > hasta) return;
    let c = porId.get(m.cuentaId);
    if (!c) {
      // Una cuenta que nadie dio de alta pero tiene movimientos (ej. la caja de una persona nueva).
      c = { ...cuentaImplicita(m.cuentaId), saldo: 0, movimientos: 0, ultimoMovimiento: "" };
      porId.set(m.cuentaId, c);
    }
    // Lo de antes de la apertura ya esta en el saldo de apertura; salvo que se haya pedido que cuente igual.
    if (m.date <= c.fechaApertura && !m.forzarSaldo) return;
    c.saldo += m.amount;
    c.movimientos += 1;
    if (m.date > c.ultimoMovimiento) c.ultimoMovimiento = m.date;
  });
  return Array.from(porId.values()).map((c) => ({ ...c, saldo: Math.round(c.saldo * 100) / 100 }));
}

/** Arma una cuenta a partir de su id (para las que aparecen solo por movimientos). */
export function cuentaImplicita(id: string): Cuenta {
  const [tipo, company, nombre, extra] = id.split("|");
  if (tipo === "efectivo") {
    return { id, company, tipo: "efectivo", nombre: `Efectivo ${nombre}`, moneda: (extra as Moneda) || "ARS", color: nombre as Color, saldoApertura: 0, fechaApertura: "", activa: true };
  }
  if (tipo === "persona") {
    return { id, company, tipo: "persona", nombre: `Caja de ${titulo(nombre)}${extra === "negro" ? " (negro)" : ""}`, persona: titulo(nombre), moneda: "ARS", color: (extra as Color) || "blanco", saldoApertura: 0, fechaApertura: "", activa: true };
  }
  return { id, company, tipo: "banco", nombre: `${titulo(nombre)} ${extra === "USD" ? "U$S" : "$"}`, banco: titulo(nombre), moneda: (extra as Moneda) || "ARS", color: "blanco", saldoApertura: 0, fechaApertura: "", activa: true };
}
const titulo = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Las cuentas de cada empresa: las guardadas (con su apertura y nombre) + las que se deducen solas:
 *   - una cuenta bancaria por cada banco/moneda que aparece en los extractos (apertura = su saldo en el
 *     resumen a la fecha de corte),
 *   - efectivo blanco y negro en pesos y en dolares (apertura = lo que da la reserva a la fecha de corte),
 *   - una caja por cada persona que maneja plata (responsables de caja chica).
 * Lo guardado le gana a lo deducido (es lo que el usuario corrigio).
 */
export function armarCuentas(input: {
  companies: string[];
  guardadas: Cuenta[];
  fechaCorte: string;
  bancosExtracto: Array<{ company: string; bank: string; currency: Moneda; balance: number }>;
  efectivoApertura: Array<{ company: string; color: Color; moneda: Moneda; saldo: number }>;
  personas: Array<{ company: string; persona: string; color: Color }>;
}): Cuenta[] {
  const out = new Map<string, Cuenta>();
  const poner = (c: Cuenta) => {
    if (!out.has(c.id)) out.set(c.id, c);
  };
  input.guardadas.forEach((c) => out.set(c.id, { ...c }));
  input.bancosExtracto.forEach((b) => {
    const id = idCuentaBanco(b.company, b.bank, b.currency);
    poner({ ...cuentaImplicita(id), nombre: `${b.bank} ${b.currency === "USD" ? "U$S" : "$"}`, banco: b.bank, saldoApertura: Number(b.balance || 0), fechaApertura: input.fechaCorte });
  });
  input.companies.forEach((company) =>
    (["ARS", "USD"] as Moneda[]).forEach((moneda) =>
      (["blanco", "negro"] as Color[]).forEach((color) => {
        const ap = input.efectivoApertura.find((e) => e.company === company && e.color === color && e.moneda === moneda);
        const id = idCuentaEfectivo(company, color, moneda);
        poner({
          ...cuentaImplicita(id),
          nombre: `Efectivo ${color}${moneda === "USD" ? " U$S" : ""}`,
          saldoApertura: Number(ap?.saldo || 0),
          fechaApertura: input.fechaCorte,
        });
      })
    )
  );
  input.personas.forEach((p) => {
    if (!p.persona.trim()) return;
    const id = idCajaPersona(p.company, p.persona, p.color);
    poner({ ...cuentaImplicita(id), nombre: `Caja de ${p.persona.trim()}${p.color === "negro" ? " (negro)" : ""}`, persona: p.persona.trim(), fechaApertura: input.fechaCorte });
  });
  return Array.from(out.values());
}

/**
 * CAJAS CON SU EMPRESA (Nicolas, 25/11/2026): una persona puede tener una caja chica en BGA y otra en De Raiz, y al
 * elegir de donde sale un pago las dos se llamaban igual ("Caja de Nicolas"): se elegia la equivocada y el gasto
 * terminaba cargado dos veces. Toda caja de persona muestra a que empresa pertenece. Solo cambia el nombre que se ve.
 */
export function cajasConEmpresa<T extends { id: string; company: string; nombre: string }>(cuentas: T[], corto: (company: string) => string): T[] {
  return cuentasConEmpresa(cuentas, corto, true);
}

/**
 * TODAS LAS CUENTAS CON SU EMPRESA (Nicolas, 25/11/2026: "esta mezclando Patagonia BGA y Patagonia De Raiz"). Las dos
 * empresas tienen cuenta en Patagonia y se llamaban igual ("Patagonia $"). Bancos, efectivo y cajas muestran su empresa.
 */
export function cuentasConEmpresa<T extends { id: string; company: string; nombre: string }>(cuentas: T[], corto: (company: string) => string, soloCajas = false): T[] {
  return cuentas.map((c) => {
    if (soloCajas && !c.id.startsWith("persona|")) return c;
    const sufijo = ` · ${corto(c.company) || c.company}`;
    return c.nombre.endsWith(sufijo) ? c : { ...c, nombre: `${c.nombre}${sufijo}` };
  });
}

/**
 * CONTROL contra el extracto: para cada cuenta bancaria, el saldo que calcula el sistema vs el ultimo
 * saldo del resumen (a la fecha de ese resumen). Diferencia ≠ 0 (con $1 de tolerancia) = algo que se
 * movio en el banco y no esta cargado en el sistema, o al reves.
 */
export function controlContraExtracto(
  cuentas: Cuenta[],
  movimientos: MovimientoCuenta[],
  extracto: Array<{ company: string; bank: string; currency: Moneda; date: string; balance: number }>
): Array<{ cuentaId: string; nombre: string; company: string; fecha: string; saldoExtracto: number; saldoSistema: number; diferencia: number; cierra: boolean }> {
  return extracto
    .map((e) => {
      const id = idCuentaBanco(e.company, e.bank, e.currency);
      const cuenta = cuentas.find((c) => c.id === id);
      if (!cuenta || e.date <= cuenta.fechaApertura) return null;
      const sistema = saldosDeCuentas([cuenta], movimientos.filter((m) => m.cuentaId === id), e.date)[0]?.saldo || 0;
      const diferencia = Math.round((Number(e.balance || 0) - sistema) * 100) / 100;
      return { cuentaId: id, nombre: cuenta.nombre, company: e.company, fecha: e.date, saldoExtracto: Number(e.balance || 0), saldoSistema: sistema, diferencia, cierra: Math.abs(diferencia) <= 1 };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

// CUENTAS SIN CONTROL (Nicolas, 21/11/2026): el banco corrobora, pero solo si se sube el extracto. Una cuenta
// bancaria esta "controlada hasta" su ultimo extracto (o su apertura, que se anclo al banco). Si despues de
// esa fecha el sistema le cargo movimientos y pasaron mas de DIAS_SIN_CONTROL dias, nadie los corroboro.
export const DIAS_SIN_CONTROL = 35; // un extracto mensual, con unos dias para bajarlo
const diasDe = (a: string, b: string) =>
  Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
export type CuentaSinControl = {
  cuentaId: string;
  nombre: string;
  company: string;
  moneda: Moneda;
  controladaHasta: string; // ultimo extracto o apertura
  porExtracto: boolean; // false = nunca se le subio un extracto despues de la apertura
  dias: number;
  movimientos: number; // cargados en el sistema despues, sin corroborar
  monto: number; // suma de sus importes en valor absoluto
};
export function cuentasSinControl(
  cuentas: Cuenta[],
  movimientos: MovimientoCuenta[],
  ultimosExtractos: Array<{ company: string; bank: string; currency: Moneda; date: string }>,
  hoy: string,
  tolerancia = DIAS_SIN_CONTROL
): CuentaSinControl[] {
  const ultimo = new Map<string, string>();
  ultimosExtractos.forEach((e) => {
    const id = idCuentaBanco(e.company, e.bank, e.currency);
    if (e.date && e.date > (ultimo.get(id) || "")) ultimo.set(id, e.date);
  });
  return cuentas
    .filter((c) => c.tipo === "banco" && c.activa)
    .map((c) => {
      const extracto = ultimo.get(c.id) || "";
      const porExtracto = !!extracto && extracto > (c.fechaApertura || "");
      const controladaHasta = porExtracto ? extracto : c.fechaApertura || "";
      const sinCorroborar = movimientos.filter((m) => m.cuentaId === c.id && m.date > controladaHasta && m.date <= hoy);
      // Sin fecha de apertura ni extracto no hay desde cuando contar: cuentan los dias del movimiento mas viejo.
      const desde = controladaHasta || sinCorroborar.map((m) => m.date).sort()[0] || hoy;
      return {
        cuentaId: c.id,
        nombre: c.nombre,
        company: c.company,
        moneda: c.moneda,
        controladaHasta,
        porExtracto,
        dias: diasDe(desde, hoy),
        movimientos: sinCorroborar.length,
        monto: Math.round(sinCorroborar.reduce((a, m) => a + Math.abs(m.amount), 0) * 100) / 100,
      };
    })
    .filter((x) => x.movimientos > 0 && x.dias > tolerancia)
    .sort((a, b) => b.dias - a.dias || a.nombre.localeCompare(b.nombre));
}

/** Saldo de cada cuenta dia por dia (para la planilla). */
export function saldosDiarios(
  cuentas: Cuenta[],
  movimientos: MovimientoCuenta[],
  dias: string[]
): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  if (dias.length === 0) return out;
  const ordenados = movimientos.slice().sort((a, b) => a.date.localeCompare(b.date));
  const saldo = new Map<string, number>(cuentas.map((c) => [c.id, Number(c.saldoApertura || 0)]));
  const apertura = new Map(cuentas.map((c) => [c.id, c.fechaApertura]));
  let i = 0;
  dias.forEach((dia) => {
    while (i < ordenados.length && ordenados[i].date <= dia) {
      const m = ordenados[i++];
      if (m.date <= (apertura.get(m.cuentaId) || "") && !m.forzarSaldo) continue;
      saldo.set(m.cuentaId, (saldo.get(m.cuentaId) || 0) + m.amount);
    }
    out.set(dia, new Map(saldo));
  });
  return out;
}
