import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { styles } from "../ui/styles";
import { Panel, QuickMenu, QuickMenuTitle, QuickMenuSep, quickMenuItem } from "../ui/primitives";
import { todayIso } from "../lib/format";
import { ResumenMovimientos, type FilaResumen } from "../ui/ResumenMovimientos";
import { CALENDAR_SECTIONS, CALENDAR_ITEM_INDEX, DEFAULT_CALENDAR_ROW_CONFIG, allSectionsWith, esCobranzaReal, esSeccionPropia, extraRowsOf, sectionKeyFromLabel, type CalendarRowConfig } from "../domain/calendarStructure";
import { suggestCalendarConcept } from "../domain/calendarBankRules";
import { findSupplierInText } from "../domain/suppliers";
import { invoiceCandidates, type LinkableInvoice } from "../domain/bankLinking";

// Calendario anual = la planilla de cash flow adentro del sistema. Estructura FIJA (chart of accounts):
// secciones → ítems, con total por sección. Días en columnas (año fiscal, scroll ←→). Cada movimiento
// se clasifica a un renglón (conceptKey); la sección Cobranzas es dinámica (por ppto · cliente).
// Lo que no está clasificado cae en "SIN CLASIFICAR" (ahí se enganchará el cruce con el banco).

type Entry = {
  id: string;
  date: string; // yyyy-mm-dd
  company: string;
  title: string;
  kind: string;
  amount: number;
  statusLabel?: string;
  subcat?: string;
  conceptKey?: string;
  administration?: "blanco" | "negro";
  currency?: "ARS" | "USD";
  costKind?: "fijo" | "variable";
  // Responsable / firmante del movimiento (si su solapa lo guarda). Se muestra en el click derecho.
  firmante?: string;
};

// De que tipo es la plata que entra, segun la seccion de la planilla donde se carga. Sirve para que
// un prestamo no se cuente como cobranza de un trabajo.
const incomeCategoryOfSection = (sectionKey: string): "trabajo" | "prestamo" | "financiero" | "varios" => {
  if (sectionKey === "prestamos") return "prestamo";
  if (sectionKey === "inversiones") return "financiero";
  if (sectionKey === "ingresos_varios") return "varios";
  return "trabajo";
};

const MES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const pad = (n: number) => String(n).padStart(2, "0");

// Meses del ejercicio, pero pudiendo estirarse para atras y para adelante: `desde`/`hasta` son
// offsets en meses contra el arranque del ejercicio (0..11 = el ejercicio). Asi el calendario puede
// seguir para los dos lados sin cambiar de año a mano.
function fiscalMonths(startMonth: number, startYear: number, desde = 0, hasta = 11) {
  const out: Array<{ year: number; month: number; days: number; label: string }> = [];
  for (let i = desde; i <= hasta; i += 1) {
    const d = new Date(startYear, startMonth - 1 + i, 1);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    out.push({ year, month, days: new Date(year, month, 0).getDate(), label: `${MES[month - 1]} ${year}` });
  }
  return out;
}

type AddForm = {
  // Si viene, el modal edita ese movimiento en vez de crear uno nuevo (id de la Entry: bank-… / financial-…).
  editId?: string;
  date: string;
  company: string;
  sectionKey: string;
  itemKey: string;
  ppto: string;
  cliente: string;
  // Trabajo elegido de la lista. Si esta, la cobranza se carga COMO PAGO DEL TRABAJO.
  jobPpto: string;
  // Lo mismo que pide el trabajo: sin esto la cobranza en efectivo no llega a la billetera.
  transactionType: "efectivo" | "transferencia" | "cheque" | "otros";
  // Estado del cobro de un trabajo: realizado (suma) / estimado (violeta) / inamovible (rojo).
  estadoCobro?: "realizado" | "estimado" | "inamovible";
  // Movimientos internos: la OTRA cuenta de un pase, y quien puso (o a quien se devuelve) la plata.
  cuentaOtraId?: string;
  origenMovInt?: string;
  // Inversiones: que inversion se rescata, y el tipo de la que se coloca.
  inversionId?: number;
  tipoInversion?: string;
  socioRetiro?: string;
  proveedorNombre?: string;
  // EGRESOS: adonde va lo que se carga. "" = queda como movimiento del calendario.
  destinoEgreso: "" | "gasto" | "comision";
  // Lo que pide la solapa Costos y la planilla no preguntaba. El medio decide si el pago tiene que
  // figurar en el extracto, asi que sin el no se puede escribir un gasto sin inventarlo.
  paymentMethod: PaymentMethod | "";
  grupoCosto: string;
  customLabel: string;
  amount: number;
  administration: "blanco" | "negro";
  costKind: "" | "fijo" | "variable";
  notes: string;
  // De donde sale / a donde entra la plata (ver domain/cuentas.ts). "" = la cuenta por defecto.
  cuentaId?: string;
  // Ultimo firmante del movimiento que se edita (solo para mostrar: al guardar firma el usuario que opera).
  firmante?: string;
};

import { CalendarMark, CalendarNote, CALENDAR_MARK_COLORS, markHex, markLabel } from "../domain/calendarMarks";
import { mapaDeFeriados, esFinDeSemana } from "../domain/feriadosArgentina";
import { destinoInversion } from "../domain/inversionesCalendario";
import { parseRenglonProveedor, renglonProveedor, parseClaveGrupo } from "../domain/gruposProveedores";
import { destinoEnSolapa } from "../domain/movimientosInternosCalendario";
import { dondeSeEdita, permisoDeRenglon, porQueNoSePuede } from "../domain/calendarWriteback";
import { estadoDePrevision, previsionPorConceptoYDia, previsionPorConceptoYMes } from "../domain/segurosCalendar";
import { PAYMENT_METHOD_OPTIONS, type PaymentMethod } from "../domain/types";
import type { Cuenta } from "../domain/cuentas";
import { SelectorCuenta } from "./CuentasPanel";
import { FirmanteFijo } from "../ui/FirmanteSelect";

import NumInput from "../ui/NumInput";
export function CalendarioAnualTab({
  entries,
  companyScope,
  setCompanyScope,
  fiscalStartYear,
  setFiscalStartYear,
  fiscalYearOptions,
  companyOptions,
  fiscalStartMonth = 11,
  onAddMovement,
  onAddJobPayment,
  costGroupNames = [],
  onAddCostEntry,
  onAddMovInterno,
  onAddInversion,
  onAddRetiro,
  inversionesActivas = [],
  gruposCosto = [],
  onFichaPagoHaberes,
  onPagoHaber,
  proveedoresSugeridos = [],
  onRenombrarGrupo,
  onAddCommission,
  onAssignConcept,
  bnaCompra,
  money,
  employees = [],
  jobs = [],
  cobrosPrevistos: cobrosPrevistosTodos = [],
  onSetCobroEstado,
  fvPorRenglon = {},
  onFVRenglon,
  onAssignToJob,
  onOpenJob,
  suppliers = [],
  purchaseInvoices = [],
  onAssignToSupplier,
  onUnlinkInvoice,
  onEditEntry,
  onDeleteEntry,
  rowConfig = DEFAULT_CALENDAR_ROW_CONFIG,
  onRowConfigChange,
  onlySection,
  flags,
  onToggleFlag,
  onSetFlagNote,
  marks,
  onSetMark,
  notes,
  onSetNote,
  billeteraDiaria,
  previsiones: previsionesTodas = [],
  cuentas = [],
  soloLectura = false,
  onAbrirOrigen,
  onAbrirProgramado,
  arrancaPlegado = false,
  movimientosCuentas = [],
}: {
  entries: Entry[];
  // PREVISION (hoy: los seguros). Lo que se VIENE, mes a mes: no es plata gastada, asi que entra por
  // este carril aparte y NUNCA suma al neto -- el neto lo mueve el debito real del banco. Se dibuja
  // como "≈" en el renglon, y cuando cae el debito del mes la prevision se da por conciliada.
  // PAGOS PROGRAMADOS (Nicolas, 2026-10-06): todo egreso futuro conocido, tambien en la planilla. Va en
  // un bloque propio de PREVISION que NO suma al neto (el neto lo mueve el pago real cuando se carga).
  // Cuentas (bancos, efectivo, cajas por persona) para elegir de donde sale / a donde entra la plata.
  cuentas?: Cuenta[];
  // SOLO PARA VER (Nicolas, 2026-10-17): la planilla muestra lo que se carga en el resto del sistema y no
  // deja cargar, editar, borrar ni mover. Quedan las marcas, notas y banderitas (son del que lee), el
  // nombre y el ocultar de los renglones fijos (es la vista) y los atajos a la ficha de origen.
  soloLectura?: boolean;
  previsiones?: Array<{
    conceptKey: string;
    company: string;
    date: string;
    amount: number;
    tipo?: string;
    descripcion?: string;
    // PAGOS PROGRAMADOS en su renglon (Nicolas, 2026-10-20): con `titulo` la prevision va a la fila de
    // detalle (el proveedor dentro de su grupo); sin, al renglon entero. `estado` le da el color.
    titulo?: string;
    estado?: string;
    administration?: "blanco" | "negro";
    cuentaId?: string; // de que cuenta sale (si se eligio)
    // Atada a una factura / cuota / resumen: se ve hasta que se paga ESE documento, aunque en el mes ya
    // haya otros pagos en la misma fila (no se concilia por mes).
    porDocumento?: boolean;
  }>;
  // Ver SOLO una seccion de la planilla (ej. "cobranzas" para el reflejo en Facturacion y cobranzas).
  // Es el MISMO componente con los mismos datos y los mismos handlers: por eso las dos vistas quedan
  // vinculadas sin esfuerzo -- lo que se edita en una aparece en la otra.
  onlySection?: string;
  // Banderitas de revision: celdas marcadas por alguien que no entendio un numero.
  flags?: Array<{ id: number; key: string; date: string; label: string; note: string; createdBy: string; createdAt: string }>;
  // Plata disponible DIA POR DIA por empresa: banco, efectivo blanco y efectivo negro. Es lo mismo
  // que muestra el tablero del encabezado, pero como serie, para verlo en la planilla.
  billeteraDiaria?: Array<{
    company: string;
    short: string;
    color: string;
    soft: string;
    byDay: Record<string, { banco: number; bancos: Array<{ bank: string; saldo: number }>; efectivoBlanco: number; efectivoNegro: number }>;
  }>;
  onToggleFlag?: (key: string, date: string, label: string, note: string) => void;
  onSetFlagNote?: (id: number, note: string) => void;
  // Marcadores de color: el significado de cada color vive en domain/calendarMarks.ts.
  marks?: CalendarMark[];
  onSetMark?: (key: string, date: string, label: string, color: string) => void;
  // Notas escritas sobre una celda. Son informacion para el que lee: no entran en ningun calculo.
  notes?: CalendarNote[];
  onSetNote?: (key: string, date: string, label: string, text: string) => void;
  companyScope: string;
  setCompanyScope: (v: string) => void;
  fiscalStartYear: number;
  setFiscalStartYear: (v: number) => void;
  fiscalYearOptions: Array<{ value: number; label: string }>;
  companyOptions: Array<{ value: string; short?: string; primary?: string; soft?: string }>;
  employees?: Array<{ name: string; company: string }>;
  jobs?: Array<{
    budgetNumber: string; client: string; company: string; active?: boolean; falta?: string;
    // Resumen del trabajo, para el boton derecho sobre su renglón de cobranzas.
    id?: number; estado?: string; vendido?: number;
    faltaFacturar?: number; faltaCobrar?: number; faltaCobrarUsd?: number; faltaComision?: number;
    // Aprobado el / ultimo movimiento. Un trabajo cerrado se deja de ver el mes siguiente a `cierre`.
    desde?: string; cierre?: string;
  }>;
  // Cobros PREVISTOS de los trabajos (estimado = violeta, inamovible = rojo). Se ven con "≈" en el
  // renglon del trabajo y NO suman en ningun total.
  cobrosPrevistos?: Array<{
    jobId: number; paymentId: number; budgetNumber: string; client: string; company: string;
    date: string; amount: number; currency: "ARS" | "USD"; estado: "estimado" | "inamovible";
    administration?: "blanco" | "negro";
    cuentaId?: string; // a que cuenta entra (si se eligio)
    cuota?: string; // es una cuota de la financiacion ("2 de 6"): el pago se carga en su ficha
  }>;
  onSetCobroEstado?: (jobId: number, paymentId: number, estado: "realizado" | "estimado" | "inamovible", fecha?: string) => void;
  // Fijo / variable del TIPO DE GASTO (renglon), con candado: todos sus pagos quedan asi.
  fvPorRenglon?: Record<string, { kind: "fijo" | "variable"; locked: boolean }>;
  onFVRenglon?: (conceptKey: string, kind: "fijo" | "variable" | null, locked: boolean) => void;
  // Abrir la ficha del trabajo en la solapa Trabajos aprobados.
  onOpenJob?: (jobId: number) => void;
  // Click derecho sobre un monto -> la ficha de donde salio (proveedor, persona, trabajo o solapa).
  onAbrirOrigen?: (entryId: string) => void;
  // Click derecho sobre un pago programado (≈): la ficha donde se paga o se borra (proveedor, deuda...).
  onAbrirProgramado?: (fila: string, titulo: string) => void;
  // Arrancar con todas las secciones minimizadas (la planilla del sistema).
  arrancaPlegado?: boolean;
  // Movimientos de cada cuenta (bancos, efectivo, cajas): para el resumen de la plata disponible.
  movimientosCuentas?: Array<{ cuentaId: string; date: string; amount: number; origen: string; detalle: string; refId: string; forzarSaldo?: boolean }>;
  onAssignToJob?: (bankIds: number[], budgetNumber: string, client: string) => void;
  // Proveedores y facturas de COMPRA del sistema: con esto un débito sin clasificar se vincula a
  // quién le pagamos y, si corresponde, a la factura que cancela.
  suppliers?: Array<{ name: string; taxId: string; aliases?: string; active?: boolean }>;
  purchaseInvoices?: LinkableInvoice[];
  onAssignToSupplier?: (
    bankIds: number[],
    args: { supplier: string; conceptKey: string; invoiceId?: number | null }
  ) => void;
  // Soltar el vínculo con la factura de compra: esa factura vuelve a ser deuda con el proveedor.
  onUnlinkInvoice?: (bankIds: number[]) => void;
  fiscalStartMonth?: number;
  onAddMovement: (m: {
    company: string;
    date: string;
    type: "facturacion" | "cobranza" | "pago";
    amount: number;
    administration: "blanco" | "negro";
    title: string;
    client: string;
    jobCode: string;
    notes: string;
    conceptKey?: string;
    incomeCategory?: "trabajo" | "prestamo" | "financiero" | "varios";
    costKind?: "fijo" | "variable";
    cuentaId?: string;
  }) => void;
  onAssignConcept: (bankIds: number[], conceptKey: string) => void;
  // Cargar una cobranza COMO PAGO del trabajo aprobado: el trabajo es el dueño del dato y la
  // planilla lo muestra por el reflejo automatico. Devuelve false si no encontro el trabajo.
  // Crear un GASTO (solapa Costos) o una COMISION de un trabajo directo desde la planilla.
  costGroupNames?: string[];
  // Carga en un renglon de INVERSIONES: la colocacion crea la inversion, el rescate cierra la elegida.
  onAddInversion?: (m: {
    tipo: "colocacion" | "rescate"; company: string; date: string; amount: number; administration: "blanco" | "negro";
    cuentaId?: string; notes: string; conceptKey: string; inversionId?: number; tipoInversion?: string;
  }) => boolean;
  inversionesActivas?: Array<{ id: number; company: string; moneda: string; renglon: string; label: string }>;
  // PROVEEDORES / CUENTAS CORRIENTES: los grupos de costos (renglones) y los nombres de proveedores.
  gruposCosto?: Array<{ clave: string; nombre: string; tipo: "fijo" | "variable" }>;
  // HABERES: click en la persona abre su ficha de pago; click en un dia vacio, cargar un pago ahi.
  onFichaPagoHaberes?: (nombre: string, company: string) => void;
  onPagoHaber?: (nombre: string, company: string, fechaIso: string) => void;
  proveedoresSugeridos?: string[];
  onRenombrarGrupo?: (clave: string, nuevoNombre: string) => void;
  // Carga en RETIROS SOCIETARIOS: se crea el retiro en el bloque de Balance.
  onAddRetiro?: (m: { company: string; date: string; amount: number; administration: "blanco" | "negro"; cuentaId?: string; notes: string; socio: string }) => boolean;
  // Carga en un renglon de MOVIMIENTOS INTERNOS: se escribe en la solapa (pase o aporte/prestamo).
  onAddMovInterno?: (m: {
    tipo: "pase" | "capital"; company: string; date: string; amount: number; administration: "blanco" | "negro";
    cuentaDesdeId?: string; cuentaHaciaId?: string; notes: string;
    kind?: "aporte" | "prestamo"; direction?: "recibido" | "devuelto"; origin?: string;
  }) => boolean;
  onAddCostEntry?: (g: {
    company: string; date: string; amount: number; administration: "blanco" | "negro";
    description: string; notes: string; conceptKey: string; group: string; paymentMethod: PaymentMethod;
    cuentaId?: string; supplier?: string; groupKind?: "fijo" | "variable";
  }) => boolean;
  onAddCommission?: (
    budgetNumber: string,
    pago: { date: string; amount: number; administration: "blanco" | "negro"; note: string; cuentaId?: string }
  ) => boolean;
  onAddJobPayment?: (
    budgetNumber: string,
    pay: {
      date: string; amount: number; administration: "blanco" | "negro";
      transactionType: "efectivo" | "transferencia" | "cheque" | "otros"; notes: string;
      cuentaId?: string;
      estado?: "realizado" | "estimado" | "inamovible";
    }
  ) => boolean;
  // Editar / borrar el movimiento que está DETRÁS de un número (click derecho). Devuelven false si ese
  // movimiento vive en otra solapa (compras, caja chica, comisiones) y hay que editarlo allá.
  onEditEntry?: (
    entryId: string,
    patch: {
      amount?: number;
      date?: string;
      company?: string;
      administration?: "blanco" | "negro";
      conceptKey?: string;
      title?: string;
      client?: string;
      jobCode?: string;
      // Texto del renglón como se lee en la columna Concepto (en el banco, el concepto del extracto).
      concept?: string;
      notes?: string;
      costKind?: "fijo" | "variable";
    }
  ) => boolean;
  onDeleteEntry?: (entryId: string) => boolean;
  // Renglones fijos renombrados u ocultos por el usuario. Es estado del SISTEMA (lo ven todos), a
  // diferencia del ancho de las columnas, que es preferencia del navegador.
  rowConfig?: CalendarRowConfig;
  onRowConfigChange?: (next: CalendarRowConfig) => void;
  bnaCompra: number;
  money: (n: number, currency?: string) => string;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [addForm, setAddForm] = useState<null | AddForm>(null);
  // Año completo por defecto: es donde vive el scroll sin fin (en la vista de un mes no hay para
  // donde seguir). El tilde "Año completo" sigue estando para volver a un mes por vez.
  const [monthMode, setMonthMode] = useState(false);
  // EN QUE MES ESTAMOS PARADOS, en offsets contra el arranque del ejercicio. Puede ser negativo o
  // pasar de 11: el calendario no termina en el ejercicio, sigue para los dos lados. De acá sale la
  // ventana de meses que se dibuja.
  const [mesActual, setMesActual] = useState(() => {
    const [ty, tm] = todayIso().split("-").map(Number);
    const ms = fiscalMonths(fiscalStartMonth || 11, fiscalStartYear);
    const i = ms.findIndex((m) => m.year === ty && m.month === tm);
    return i >= 0 ? i : 0;
  });
  // Cambiar de ejercicio lleva la planilla al arranque de ese ejercicio. OJO: este efecto NO puede
  // correr al abrir -- si corre, pisa el mes de hoy con el que se inicializo y el calendario abre en
  // noviembre en vez de en el dia de hoy.
  const ejercicioMontado = useRef(false);
  useEffect(() => {
    if (!ejercicioMontado.current) {
      ejercicioMontado.current = true;
      return;
    }
    setMesActual(0);
  }, [fiscalStartYear, fiscalStartMonth]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set()); // secciones minimizadas (solo total)
  const toggleCollapse = (k: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });
  // Con secciones propias la cuenta ya no es fija: "todo minimizado" es cuando estan todas.
  const allCollapsed = collapsed.size > 0 && collapsed.size >= CALENDAR_SECTIONS.length;
  const toggle = (k: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(k) ? next.delete(k) : next.add(k);
      return next;
    });

  // SCROLL SIN FIN, con VENTANA DESLIZANTE. El calendario se puede correr para los dos lados sin
  // limite, pero nunca hay mas de 12 meses dibujados: al entrar meses de un lado, salen del otro.
  //
  // La ventana no es un capricho: cada mes son ~30 columnas POR CADA renglon de la planilla. Dejar
  // crecer el rango sin soltar el otro extremo llega a decenas de miles de celdas y el navegador se
  // arrastra (de hecho, la primera version reventaba por memoria). Asi el peso es SIEMPRE el mismo
  // que el de un ejercicio, se corra uno hasta donde se corra.
  // La ventana se deriva del mes en el que uno esta parado: un mes para atras y dos para
  // adelante (~120 columnas; hasta el 26/12/2026 eran seis meses, ~180). Uno ve
  // unos 25 dias a la vez, asi que cuatro meses cargados sobran y el scroll no se entera del corte.
  const MESES_ATRAS = 1;
  const MESES_ADELANTE = 2;
  const rango = useMemo(
    () => ({ desde: mesActual - MESES_ATRAS, hasta: mesActual + MESES_ADELANTE }),
    [mesActual]
  );

  const months = useMemo(
    () => fiscalMonths(fiscalStartMonth || 11, fiscalStartYear, rango.desde, rango.hasta),
    [fiscalStartMonth, fiscalStartYear, rango]
  );
  const dayCols = useMemo(() => {
    const cols: Array<{ iso: string; day: number; monthIdx: number }> = [];
    months.forEach((m, monthIdx) => {
      for (let d = 1; d <= m.days; d += 1) cols.push({ iso: `${m.year}-${pad(m.month)}-${pad(d)}`, day: d, monthIdx });
    });
    return cols;
  }, [months]);

  // Feriados argentinos de los años que toca el ejercicio (arranca en noviembre: son dos).
  const feriados = useMemo(
    () => mapaDeFeriados(Array.from(new Set(months.map((m) => m.year)))),
    [months]
  );
  // Que pasa con un dia: feriado, fin de semana, o dia habil. Marron para los dos primeros, como
  // pidio Nicolas, para no cargar un pago un dia en que el banco no opera.
  // ROJO (Nicolas, 2026-08-31): "para saber que no son dias habiles para nosotros". Es un aviso de
  // que ese dia no se opera, no un color de empresa ni de ingreso/egreso: por eso va solo en el
  // ENCABEZADO del dia y no toca el fondo de las celdas, que sigue diciendo de que empresa es cada
  // monto. El feriado va mas fuerte que el fin de semana porque es el que uno no tiene memorizado.
  const diaNoHabil = (iso: string): { color: string; tinte: string; texto: string } | null => {
    const fer = feriados.get(iso);
    if (fer) return { color: "#b91c1c", tinte: "#fee2e2", texto: fer };
    if (esFinDeSemana(iso)) return { color: "#ef4444", tinte: "#fef2f2", texto: "Fin de semana" };
    return null;
  };

  // El sombreado rojo de la COLUMNA. Va como fondo POR DEFECTO de la celda: si el dia tiene plata de
  // una empresa, el tinte de la empresa se pone despues y gana. Asi el rojo se ve en toda la columna
  // (que en un dia no laborable esta casi siempre vacia) sin tapar de quien es cada monto.
  const fondoNoHabil = (iso: string): React.CSSProperties => {
    const d = diaNoHabil(iso);
    return d ? { background: d.tinte } : {};
  };

  // Columnas a MOSTRAR: un mes (liviano) o todo el año. La agregación se hace sobre el año completo
  // (dayCols); acá solo cambia lo que se pinta.
  // Donde cae el mes en el que estamos parado dentro de la ventana que se dibuja.
  const idx = Math.min(Math.max(0, mesActual - rango.desde), months.length - 1);
  const visibleMonths = monthMode ? [months[idx]] : months;
  const visibleDayCols = useMemo(
    () => (monthMode ? dayCols.filter((c) => c.monthIdx === idx) : dayCols),
    [dayCols, monthMode, idx]
  );

  // La planilla que se dibuja: la estructura fija MAS las secciones propias del usuario.
  // Una seccion oculta (Acceso → Estructura del Calendario) vuelve a verse si le llega plata: nunca se esconde un movimiento.
  const sections = useMemo(() => {
    const ocultas = rowConfig.hiddenSections || [];
    const conPlata = new Set(
      ocultas.length
        ? entries.map((e) => {
            const k = e.conceptKey || "";
            return k.startsWith("custom:") ? k.split(":")[1] : CALENDAR_ITEM_INDEX[k]?.sectionKey;
          })
        : []
    );
    const todas = allSectionsWith(ocultas.length ? { ...rowConfig, hiddenSections: ocultas.filter((k) => !conPlata.has(k)) } : rowConfig);
    return onlySection ? todas.filter((sec) => sec.key === onlySection) : todas;
  }, [rowConfig, onlySection, entries]);
  const sectionByKey = useMemo(() => new Map(sections.map((x) => [x.key, x])), [sections]);

  // CASH FLOW MINIMIZADO AL ENTRAR (Nicolas, 2026-10-20): todas las secciones arrancan plegadas (solo el
  // total); si hace falta, se abre una o "expandir todo". Lo pide el App (prop arrancaPlegado).
  const plegadoInicial = useRef(false);
  useEffect(() => {
    if (!arrancaPlegado || plegadoInicial.current || sections.length === 0) return;
    plegadoInicial.current = true;
    setCollapsed(new Set([...sections.map((x) => x.key), "uncl"]));
  }, [arrancaPlegado, sections]);

  const agg = useMemo(() => {
    const firstIso = dayCols[0]?.iso || "";
    const lastIso = dayCols[dayCols.length - 1]?.iso || "";
    const byConcept = new Map<string, Map<string, number>>(); // itemKey -> date -> monto
    // De que empresa es la plata de cada celda: itemKey -> date -> empresa -> monto. Pedido de
    // Nicolas (2026-08-28): quiere ver de un vistazo si el ingreso/egreso es de BGA o de De Raiz.
    const conceptCompany = new Map<string, Map<string, Map<string, number>>>();
    // Lo mismo para las filas de DETALLE (cobranzas, sin clasificar, comisiones, internos, USD y
    // renglones propios), que es donde esta el grueso del movimiento: titulo -> dia -> empresa -> monto.
    const detailCompany = new Map<string, Map<string, Map<string, number>>>();
    const marcarEmpresa = (
      mapa: Map<string, Map<string, Map<string, number>>>,
      clave: string, fecha: string, empresa: string, monto: number
    ) => {
      if (!clave || !empresa) return;
      if (!mapa.has(clave)) mapa.set(clave, new Map());
      const porDia = mapa.get(clave)!;
      if (!porDia.has(fecha)) porDia.set(fecha, new Map());
      const porEmp = porDia.get(fecha)!;
      porEmp.set(empresa, (porEmp.get(empresa) || 0) + Math.abs(monto));
    };
    const cobranzaDetail = new Map<string, Map<string, number>>(); // título -> date -> monto
    const cobranzaDetailB = new Map<string, Map<string, number>>(); // título -> date -> blanco
    const cobranzaDetailN = new Map<string, Map<string, number>>(); // título -> date -> negro
    const cobranzaByDate = new Map<string, number>();
    const cobranzaByDateB = new Map<string, number>();
    const cobranzaByDateN = new Map<string, number>();
    const unclDetail = new Map<string, Map<string, number>>();
    const unclByDate = new Map<string, number>();
    const unclTitleTotal = new Map<string, number>(); // título -> total firmado (para ver el impacto)
    const unclBankIds = new Map<string, number[]>(); // título -> ids de bankStatementEntry (para asignar en bloque)
    const incomeByDate = new Map<string, number>();
    const egresoByDate = new Map<string, number>();
    // Totales SIEMPRE separados blanco/negro (el "×4" se completa con el selector de empresa).
    const incB = new Map<string, number>(); const incN = new Map<string, number>();
    const egrB = new Map<string, number>(); const egrN = new Map<string, number>();
    // USD aparte: $ y U$S NUNCA se suman. Se muestran con pill U$S + estimado en pesos (compra BNA).
    const usdDetail = new Map<string, Map<string, number>>();
    const usdTitleTotal = new Map<string, number>();
    const usdByDate = new Map<string, number>();
    // Comisiones (egreso comercial), por nombre de trabajo.
    const comisionDetail = new Map<string, Map<string, number>>();
    // PROVEEDORES: "<seccion>|<grupo>" -> proveedor -> dia -> monto; y el total del grupo por circuito.
    const haberesPorEmpresa = new Map<string, Map<string, number>>();
    const haberesPorEmpresaB = new Map<string, Map<string, number>>();
    const haberesPorEmpresaN = new Map<string, Map<string, number>>();
    const provDetail = new Map<string, Map<string, Map<string, number>>>();
    const provB = new Map<string, Map<string, number>>();
    const provN = new Map<string, Map<string, number>>();
    const comisionByDate = new Map<string, number>();
    // Totales por SECCIÓN separados blanco/negro (para mostrar debajo del total de cada sección).
    const secB = new Map<string, Map<string, number>>();
    const secN = new Map<string, Map<string, number>>();
    // Costos fijos vs variables (egresos con clasificación), por día. Y por concepto, qué tipo(s) tiene.
    const fijoByDate = new Map<string, number>();
    const varByDate = new Map<string, number>();
    const conceptCostKind = new Map<string, { fijo: boolean; variable: boolean }>(); // itemKey -> tipos vistos
    // Renglones personalizados por sección: sección -> label -> date -> monto.
    const customRows = new Map<string, Map<string, Map<string, number>>>();
    // Lo mismo partido por circuito (para HABERES: el sueldo blanco y el negro de cada empleado).
    const customRowsB = new Map<string, Map<string, Map<string, number>>>();
    const customRowsN = new Map<string, Map<string, Map<string, number>>>();
    // Movimientos internos (entre cuentas propias / pasaje de moneda): NO cuentan como ingreso/egreso.
    const internoDetail = new Map<string, Map<string, number>>();
    const internoByDate = new Map<string, number>();
    // FACTURACION: se MUESTRA pero no suma. La factura es registro, no plata (la plata se mueve con
    // el cobro y con el pago). Si sumara, cada peso quedaria contado dos veces: una al facturar y
    // otra al cobrar. Mismo tratamiento que la cuenta corriente interna.
    const facturaDetail = new Map<string, Map<string, number>>();
    const facturaByDate = new Map<string, number>();
    // Cuando scope=Todas: desglose de los grandes totales POR EMPRESA (el "×4" a la vista, con color).
    const compIncB = new Map<string, Map<string, number>>();
    const compIncN = new Map<string, Map<string, number>>();
    const compEgrB = new Map<string, Map<string, number>>();
    const compEgrN = new Map<string, Map<string, number>>();
    const companiesSeen = new Set<string>();
    // De QUE EMPRESA es la plata de cada total de seccion y de cada grupo de proveedores, dia por dia
    // (Nicolas, 2026-10-20: "es imprescindible saber de que empresa se trata").
    const secCompany = new Map<string, Map<string, Map<string, number>>>();
    const grupoCompany = new Map<string, Map<string, Map<string, number>>>();
    const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) || 0) + v);
    const addDeep = (m: Map<string, Map<string, number>>, a: string, d: string, v: number) => {
      if (!m.has(a)) m.set(a, new Map());
      add(m.get(a)!, d, v);
    };
    // Registra el movimiento (ya firmado por dirección) en los mapas por sección y por empresa.
    const track = (sectionKey: string, dir: "in" | "out", neg: boolean, company: string, date: string, amt: number) => {
      addDeep(neg ? secN : secB, sectionKey, date, amt);
      marcarEmpresa(secCompany, sectionKey, date, company, amt);
      if (company) {
        companiesSeen.add(company);
        const cm = dir === "in" ? (neg ? compIncN : compIncB) : (neg ? compEgrN : compEgrB);
        addDeep(cm, company, date, amt);
      }
    };
    entries.forEach((e) => {
      if (companyScope !== "__ALL__" && e.company !== companyScope) return;
      if (!e.date || e.date < firstIso || e.date > lastIso) return;
      // El calendario se alimenta de la plata REAL. Entran: los movimientos del banco, las cobranzas,
      // las comisiones, lo cargado a mano con renglón, y (desde 2026-08-26) las tres fuentes que NO
      // dejan rastro en el extracto y por eso eran invisibles: los gastos pagados en efectivo o en
      // negro, la asignación de un fondo de caja chica y el sueldo en negro.
      // NO entran compras/facturación/desendeudamiento ni los gastos sueltos de caja chica: esa misma
      // plata ya viene por el débito del banco o por la asignación del fondo. Si entraran, se gastaría
      // dos veces.
      const isCalendarSource =
        e.kind === "banco" ||
        e.kind === "cobranza" ||
        e.kind === "comision" ||
        e.kind === "gasto" ||
        e.kind === "caja-chica-fondo" ||
        e.kind === "haberes-negro" ||
        !!e.conceptKey;
      if (!isCalendarSource) return;
      // Un débito del banco clasificado como "Caja chica" ES la extracción para armar el fondo, y ese
      // fondo ya entró como egreso por su asignación. Contarlo también acá sería gastarlo dos veces.
      if (e.kind === "banco" && e.conceptKey === "cc_caja_chica") return;
      const amt = Number(e.amount || 0);
      const title = (e.title || "—").trim();
      // USD: se acumula aparte (firmado por crédito/débito), nunca en los mapas de pesos.
      if (e.currency === "USD") {
        const signedUsd = e.statusLabel === "debito" ? -amt : amt;
        addDeep(usdDetail, title, e.date, signedUsd);
        marcarEmpresa(detailCompany, title, e.date, e.company, signedUsd);
        add(usdTitleTotal, title, signedUsd);
        add(usdByDate, e.date, signedUsd);
        return;
      }
      // COBRANZA de verdad = plata de un trabajo. Un ingreso clasificado en OTRO renglón (préstamo,
      // rescate de inversión, ingreso vario) NO es una cobranza aunque se haya cargado como tal: tiene
      // que sumar en SU sección. Si no, todo termina impactando en Cobranzas y el número no es real.
      const isCobranza = esCobranzaReal(e.kind, e.conceptKey);
      const neg = e.administration === "negro";
      const pv = parseRenglonProveedor(e.conceptKey);
      if (pv) {
        const k = `${pv.seccion}|${pv.grupo}`;
        if (!provDetail.has(k)) provDetail.set(k, new Map());
        const porProv = provDetail.get(k)!;
        if (!porProv.has(title)) porProv.set(title, new Map());
        add(porProv.get(title)!, e.date, amt);
        addDeep(neg ? provN : provB, k, e.date, amt);
        marcarEmpresa(grupoCompany, k, e.date, e.company, amt);
        marcarEmpresa(detailCompany, `${k}|${title}`, e.date, e.company, amt);
        add(egresoByDate, e.date, amt);
        add(neg ? egrN : egrB, e.date, amt);
        track(pv.seccion, "out", neg, e.company, e.date, amt);
        return;
      }
      if (e.kind === "comision") {
        addDeep(comisionDetail, title, e.date, amt);
        marcarEmpresa(detailCompany, title, e.date, e.company, amt);
        add(comisionByDate, e.date, amt);
        add(egresoByDate, e.date, amt);
        add(neg ? egrN : egrB, e.date, amt);
        track("gastos_comerciales", "out", neg, e.company, e.date, amt);
        return;
      }
      if (isCobranza) {
        addDeep(cobranzaDetail, title, e.date, amt);
        marcarEmpresa(detailCompany, title, e.date, e.company, amt);
        addDeep(neg ? cobranzaDetailN : cobranzaDetailB, title, e.date, amt);
        add(cobranzaByDate, e.date, amt);
        add(neg ? cobranzaByDateN : cobranzaByDateB, e.date, amt);
        add(incomeByDate, e.date, amt);
        add(neg ? incN : incB, e.date, amt);
        track("cobranzas", "in", neg, e.company, e.date, amt);
        return;
      }
      // CUENTA CORRIENTE (movimiento interno): neutral, no suma a ingresos/egresos. Es plata que pasa de
      // un bolsillo propio a otro (entre cuentas, entre las dos empresas, pasaje $↔U$S). Se muestra aparte.
      if (e.conceptKey === "__facturacion__") {
        const signed = e.statusLabel === "debito" ? -amt : amt;
        addDeep(facturaDetail, title, e.date, signed);
        marcarEmpresa(detailCompany, title, e.date, e.company, signed);
        add(facturaByDate, e.date, signed);
        return;
      }
      if (e.conceptKey === "__interno__") {
        const signed = e.statusLabel === "debito" ? -amt : amt;
        addDeep(internoDetail, title, e.date, signed);
        marcarEmpresa(detailCompany, title, e.date, e.company, signed);
        add(internoByDate, e.date, signed);
        return;
      }
      // Renglón PERSONALIZADO agregado por el usuario: conceptKey = "custom:<seccion>:<label>".
      // Se suma a su sección (por dir) igual que un renglón fijo, y se muestra como fila propia.
      if (e.conceptKey && e.conceptKey.startsWith("custom:")) {
        const rest = e.conceptKey.slice(7);
        const sep = rest.indexOf(":");
        const sectionKey = sep >= 0 ? rest.slice(0, sep) : rest;
        const label = (sep >= 0 ? rest.slice(sep + 1) : title) || "Otro";
        const sec = sectionByKey.get(sectionKey);
        const dir = sec?.dir === "in" ? "in" : "out";
        if (!customRows.has(sectionKey)) customRows.set(sectionKey, new Map());
        const secMap = customRows.get(sectionKey)!;
        if (!secMap.has(label)) secMap.set(label, new Map());
        add(secMap.get(label)!, e.date, amt);
        // HABERES: ademas, por EMPRESA + nombre. La misma persona en las dos empresas son dos renglones
        // (dos fichas de pago); leer solo por nombre los sumaba y los mostraba duplicados.
        if (sectionKey === "haberes") {
          const k = `${e.company}|${label}`;
          addDeep(haberesPorEmpresa, k, e.date, amt);
          addDeep(neg ? haberesPorEmpresaN : haberesPorEmpresaB, k, e.date, amt);
        }
        const porCircuito = neg ? customRowsN : customRowsB;
        if (!porCircuito.has(sectionKey)) porCircuito.set(sectionKey, new Map());
        const secMapBN = porCircuito.get(sectionKey)!;
        if (!secMapBN.has(label)) secMapBN.set(label, new Map());
        add(secMapBN.get(label)!, e.date, amt);
        add(dir === "in" ? incomeByDate : egresoByDate, e.date, amt);
        if (dir === "in") add(neg ? incN : incB, e.date, amt);
        else add(neg ? egrN : egrB, e.date, amt);
        track(sectionKey, dir, neg, e.company, e.date, amt);
        if (dir === "out" && (e.costKind === "fijo" || e.costKind === "variable")) {
          add(e.costKind === "fijo" ? fijoByDate : varByDate, e.date, amt);
        }
        return;
      }
      const idx = e.conceptKey ? CALENDAR_ITEM_INDEX[e.conceptKey] : undefined;
      if (idx) {
        addDeep(byConcept, e.conceptKey!, e.date, amt);
        marcarEmpresa(conceptCompany, e.conceptKey!, e.date, e.company, amt);
        add(idx.dir === "in" ? incomeByDate : egresoByDate, e.date, amt);
        if (idx.dir === "in") add(neg ? incN : incB, e.date, amt);
        else add(neg ? egrN : egrB, e.date, amt);
        track(idx.sectionKey, idx.dir, neg, e.company, e.date, amt);
        // Costos fijos/variables: solo egresos con clasificación explícita.
        if (idx.dir === "out" && (e.costKind === "fijo" || e.costKind === "variable")) {
          add(e.costKind === "fijo" ? fijoByDate : varByDate, e.date, amt);
          const ck = conceptCostKind.get(e.conceptKey!) || { fijo: false, variable: false };
          if (e.costKind === "fijo") ck.fijo = true; else ck.variable = true;
          conceptCostKind.set(e.conceptKey!, ck);
        }
        return;
      }
      // sin clasificar (acá cae el banco hasta que se asigne a un renglón). Firmamos el monto por el
      // tipo de movimiento: crédito = ingreso (+, negro), débito = egreso (−, rojo), para ver el impacto.
      const signed = e.statusLabel === "debito" ? -amt : amt;
      addDeep(unclDetail, title, e.date, signed);
      marcarEmpresa(detailCompany, title, e.date, e.company, signed);
      add(unclByDate, e.date, signed);
      add(unclTitleTotal, title, signed);
      if (e.kind === "banco" && e.id.startsWith("bank-")) {
        const bankId = Number(e.id.slice(5));
        if (bankId) {
          if (!unclBankIds.has(title)) unclBankIds.set(title, []);
          unclBankIds.get(title)!.push(bankId);
        }
      }
    });
    return { haberesPorEmpresa, haberesPorEmpresaB, haberesPorEmpresaN, provDetail, provB, provN, byConcept, conceptCompany, detailCompany, cobranzaDetail, cobranzaDetailB, cobranzaDetailN, cobranzaByDate, cobranzaByDateB, cobranzaByDateN, unclDetail, unclByDate, unclTitleTotal, unclBankIds, incomeByDate, egresoByDate, incB, incN, egrB, egrN, usdDetail, usdTitleTotal, usdByDate, comisionDetail, comisionByDate, secB, secN, compIncB, compIncN, compEgrB, compEgrN, companiesSeen, fijoByDate, varByDate, conceptCostKind, customRows, customRowsB, customRowsN, internoDetail, internoByDate, facturaDetail, facturaByDate, secCompany, grupoCompany };
  }, [entries, companyScope, dayCols, sectionByKey]);

  // LO PROGRAMADO SE PRENDE Y SE APAGA (Nicolas, 14/12/2026: "no quiero ver constantemente la evolución futura de cobros
  // o pagos programados, quiero poder tocar un botón para prender y apagar esa función"). Apagado (lo normal), la planilla
  // muestra solo lo que ya pasó: ni los cobros estimados de los trabajos ni las previsiones de pago (pagos programados,
  // seguros, facturas por pagar). Es preferencia de vista: se guarda en el navegador.
  const [verProgramado, setVerProgramado] = useState(() => typeof window !== "undefined" && window.localStorage.getItem("calendarioAnual.verProgramado") === "1");
  useEffect(() => {
    window.localStorage.setItem("calendarioAnual.verProgramado", verProgramado ? "1" : "0");
  }, [verProgramado]);
  const cobrosPrevistos = useMemo(() => (verProgramado ? cobrosPrevistosTodos : []), [verProgramado, cobrosPrevistosTodos]);
  const previsiones = useMemo(() => (verProgramado ? previsionesTodas : []), [verProgramado, previsionesTodas]);

  // CARRIL DE PREVISION (hoy lo alimenta la solapa Seguros). Va aparte de `agg` a proposito: aca no
  // se suma un peso al neto, solo se dice que se ESPERA en cada renglon y si el debito del mes ya lo
  // cubrio. La comparacion es por MES: el dia de debito es una estimacion (puede caer el 10 o el 12),
  // asi que cotejar por dia daria pendientes falsos.
  const prev = useMemo(() => {
    const firstIso = dayCols[0]?.iso || "";
    const lastIso = dayCols[dayCols.length - 1]?.iso || "";
    const enVista = (previsiones || []).filter(
      (p) =>
        !!p.conceptKey &&
        (companyScope === "__ALL__" || p.company === companyScope) &&
        !!p.date && p.date >= firstIso && p.date <= lastIso
    );
    // La clave de la fila: el renglon, o renglon|titulo para la fila de un proveedor.
    const porFila = enVista.map((p) => ({ ...p, conceptKey: p.titulo ? `${p.conceptKey}|${p.titulo}` : p.conceptKey }));
    const porDia = previsionPorConceptoYDia(porFila);
    const porMes = previsionPorConceptoYMes(porFila);
    // Lo de documentos (facturas, cuotas, resumenes) por dia: eso se dibuja aunque el mes ya tenga pagos.
    const porDiaDoc = previsionPorConceptoYDia(porFila.filter((p) => p.porDocumento));
    // El peor estado del dia en cada fila (vencido > hoy > proximo > el resto), para el color.
    const PESO: Record<string, number> = { vencido: 4, hoy: 3, proximo: 2, en_ventana: 1 };
    const estadoDia = new Map<string, string>();
    // De que empresa es cada "≈" (para el sombreado de la empresa).
    const empresaDia = new Map<string, Map<string, number>>();
    porFila.forEach((p) => {
      const k = `${p.conceptKey}|${p.date}`;
      if (!empresaDia.has(k)) empresaDia.set(k, new Map());
      const m = empresaDia.get(k)!;
      m.set(p.company, (m.get(p.company) || 0) + Number(p.amount || 0));
    });
    porFila.forEach((p) => {
      if (!p.estado) return;
      const k = `${p.conceptKey}|${p.date}`;
      const previo = estadoDia.get(k);
      if (!previo || (PESO[p.estado] || 0) > (PESO[previo] || 0)) estadoDia.set(k, p.estado);
    });
    // Lo que de verdad cayo en cada renglon, mes a mes: es contra esto que se concilia la prevision.
    const realPorMes = new Map<string, Map<string, number>>();
    const sumarReal = (fila: string, porFecha: Map<string, number>) =>
      porFecha.forEach((monto, iso) => {
        if (!realPorMes.has(fila)) realPorMes.set(fila, new Map());
        const m = realPorMes.get(fila)!;
        const mes = iso.slice(0, 7);
        m.set(mes, (m.get(mes) || 0) + monto);
      });
    agg.byConcept.forEach((porFecha, conceptKey) => sumarReal(conceptKey, porFecha));
    // Filas de proveedor ("prov:<seccion>:<grupo>|<proveedor>") y renglones de solapa ("custom:<seccion>:<nombre>").
    agg.provDetail.forEach((porProv, k) => {
      const sep = k.indexOf("|");
      const renglon = renglonProveedor(k.slice(0, sep) as any, k.slice(sep + 1));
      porProv.forEach((porFecha, titulo) => sumarReal(`${renglon}|${titulo}`, porFecha));
    });
    agg.customRows.forEach((porLabel, sec) => porLabel.forEach((porFecha, label) => sumarReal(`custom:${sec}:${label}`, porFecha)));
    // Que seguros componen cada celda prevista, para decirlo en el tooltip.
    const detalle = new Map<string, string>();
    porFila.forEach((p) => {
      const k = `${p.conceptKey}|${p.date}`;
      const texto = [p.tipo, p.descripcion].filter(Boolean).join(" · ");
      if (!texto) return;
      const previo = detalle.get(k);
      detalle.set(k, previo ? `${previo} + ${texto}` : texto);
    });
    // Titulos con prevision por renglon: un proveedor con una factura por pagar tiene su fila aunque
    // todavia no tenga ningun pago (y no se repite si ya la tiene).
    const titulosPorRenglon = new Map<string, Set<string>>();
    enVista.forEach((p) => {
      if (!p.titulo) return;
      if (!titulosPorRenglon.has(p.conceptKey)) titulosPorRenglon.set(p.conceptKey, new Set());
      titulosPorRenglon.get(p.conceptKey)!.add(p.titulo);
    });
    return { porDia, porDiaDoc, porMes, realPorMes, detalle, estadoDia, titulosPorRenglon, empresaDia };
  }, [previsiones, companyScope, dayCols, agg]);

  // SUMA ESTIMADA (Nicolas, 2026-10-20): "si bien no suma en el valor real, una fila con la suma estimada
  // para ver realmente como quedan los numeros y si cierran o no". Lo PROGRAMADO que todavia no paso
  // (pagos "≈" pendientes y cobros estimados / inamovibles de los trabajos), por dia: por seccion, por
  // circuito y por empresa. Los egresos van en negativo. No toca ningun total real: solo se dibuja aparte.
  const estim = useMemo(() => {
    const firstIso = dayCols[0]?.iso || "";
    const lastIso = dayCols[dayCols.length - 1]?.iso || "";
    const enVista = (company: string, date: string) =>
      (companyScope === "__ALL__" || company === companyScope) && !!date && date >= firstIso && date <= lastIso;
    const porSeccion = new Map<string, Map<string, number>>(); // con signo
    const incB = new Map<string, number>();
    const incN = new Map<string, number>();
    const egrB = new Map<string, number>();
    const egrN = new Map<string, number>();
    const porEmpresa = new Map<string, Array<{ date: string; monto: number; destino: string }>>(); // con signo
    const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) || 0) + v);
    // La fila de la plata disponible donde pega: el banco elegido (por nombre), o el efectivo de su color.
    // Sin cuenta elegida: lo blanco al banco principal de la empresa y lo negro al efectivo negro.
    const destinoDe = (company: string, negro: boolean, cuentaId?: string) => {
      const c = cuentaId ? cuentas.find((x) => x.id === cuentaId) : undefined;
      if (c) return c.tipo === "banco" ? `banco:${c.banco || c.nombre}` : c.color === "negro" ? "efectivoNegro" : "efectivoBlanco";
      if (negro) return "efectivoNegro";
      const bancos = cuentas.filter((x) => x.tipo === "banco" && x.company === company && x.moneda === "ARS" && x.activa !== false);
      const principal = bancos.find((x) => x.principal) || bancos.sort((a, b) => a.nombre.localeCompare(b.nombre))[0];
      return principal ? `banco:${principal.banco || principal.nombre}` : "banco:";
    };
    const seccionDe = (ck: string) => {
      const pv = parseRenglonProveedor(ck);
      if (pv) return pv.seccion as string;
      if (ck.startsWith("custom:")) return ck.slice(7).split(":")[0];
      return CALENDAR_ITEM_INDEX[ck]?.sectionKey || "";
    };
    // Pagos programados: solo los PENDIENTES (si el pago real del mes ya se cargo en su fila, no cuenta).
    (previsiones || []).forEach((p) => {
      if (!p.conceptKey || !enVista(p.company, p.date)) return;
      const fila = p.titulo ? `${p.conceptKey}|${p.titulo}` : p.conceptKey;
      const mes = p.date.slice(0, 7);
      const real = prev.realPorMes.get(fila)?.get(mes) || 0;
      if (real > 0 && !p.porDocumento) return;
      const monto = Number(p.amount || 0);
      if (!(monto > 0)) return;
      const negro = p.administration === "negro";
      const sec = seccionDe(p.conceptKey);
      if (!porSeccion.has(sec)) porSeccion.set(sec, new Map());
      add(porSeccion.get(sec)!, p.date, -monto);
      add(negro ? egrN : egrB, p.date, monto);
      porEmpresa.set(p.company, [...(porEmpresa.get(p.company) || []), { date: p.date, monto: -monto, destino: destinoDe(p.company, negro, p.cuentaId) }]);
    });
    // Cobros previstos de los trabajos (en pesos).
    (cobrosPrevistos || []).forEach((c) => {
      if (c.currency === "USD" || !enVista(c.company, c.date)) return;
      const monto = Number(c.amount || 0);
      if (!(monto > 0)) return;
      const negro = c.administration === "negro";
      if (!porSeccion.has("cobranzas")) porSeccion.set("cobranzas", new Map());
      add(porSeccion.get("cobranzas")!, c.date, monto);
      add(negro ? incN : incB, c.date, monto);
      porEmpresa.set(c.company, [...(porEmpresa.get(c.company) || []), { date: c.date, monto, destino: destinoDe(c.company, negro, c.cuentaId) }]);
    });
    return { porSeccion, incB, incN, egrB, egrN, porEmpresa };
  }, [previsiones, cobrosPrevistos, companyScope, dayCols, prev, cuentas]);

  // Lo programado que ya habria impactado la plata disponible de una empresa al cierre del dia `iso`:
  // desde hoy, todo lo pendiente con fecha hasta ese dia (lo vencido sin pagar se toma como de hoy).
  const hoyCal = todayIso();
  const impactoAcumulado = (company: string, iso: string, destino: string) => {
    if (iso < hoyCal) return 0;
    return (estim.porEmpresa.get(company) || []).reduce((a, x) => (x.destino === destino && x.date <= iso ? a + x.monto : a), 0);
  };

  // La celda con SUMA ESTIMADA: el numero real tachado en violeta y debajo, en violeta, como quedaria con
  // lo programado. Sin nada programado que impacte, la celda queda como siempre.
  const conEstimado = (normal: React.ReactNode, real: number, delta: number, titulo?: string) => {
    if (!delta || Math.abs(delta) < 0.5) return normal;
    const total = real + delta;
    return (
      <div
        style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.15 }}
        title={titulo || `Con lo programado (${delta > 0 ? "+" : "−"}${money(Math.abs(delta))}) quedaría ${money(total)}. Es una estimación: no suma en el real.`}
      >
        {Math.abs(real) >= 0.5 && (
          <span style={{ textDecoration: "line-through", textDecorationColor: VIOLETA_ESTIMADO, textDecorationThickness: 2, opacity: 0.75 }}>{normal}</span>
        )}
        <span style={{ color: VIOLETA_ESTIMADO, fontWeight: 800, fontStyle: "italic", whiteSpace: "nowrap" }}>≈ {money(total)}</span>
      </div>
    );
  };

  // Una celda de PAGO PROGRAMADO en su fila: "≈ $X" con el color de su estado mientras el pago real del
  // mes no se cargo. Cuando se carga, manda el real y lo programado queda conciliado (✓). Nunca los dos:
  // seria el mismo pago dos veces.
  const celdaPrevista = (fila: string, iso: string, real: number) => {
    const mes = iso.slice(0, 7);
    const previstoMes = prev.porMes.get(fila)?.get(mes) || 0;
    if (!(previstoMes > 0)) return null;
    const realMes = prev.realPorMes.get(fila)?.get(mes) || 0;
    const estado = estadoDePrevision(previstoMes, realMes);
    // Pendiente por mes, o una factura/cuota que todavia no se pago (aunque el mes ya tenga otros pagos).
    const previstoDia = estado === "pendiente" ? prev.porDia.get(fila)?.get(iso) || 0 : prev.porDiaDoc.get(fila)?.get(iso) || 0;
    const que = prev.detalle.get(`${fila}|${iso}`) || "";
    if (!real && previstoDia > 0) {
      const est = prev.estadoDia.get(`${fila}|${iso}`) || "";
      return {
        texto: `≈ ${money(previstoDia)}`,
        titulo: `Programado ${money(previstoDia)}${que ? " · " + que : ""} — todavía no se pagó, no suma al neto.`,
        estilo: { ...previstaCell, color: COLOR_PROGRAMADO[est] || COLOR_PROGRAMADO.futuro, ...fondoProgramado(fila, iso) } as React.CSSProperties,
        ok: false,
      };
    }
    if (real && estado === "conciliado") return { texto: "", titulo: `✓ cubre lo programado del mes (${money(previstoMes)})`, estilo: {}, ok: true };
    if (real && (estado === "parcial" || estado === "excedido"))
      return { texto: "", titulo: `Se programó ${money(previstoMes)} y en el mes se pagó ${money(realMes)}`, estilo: {}, ok: false };
    return null;
  };

  // Color y sigla por empresa para el desglose cuando scope=Todas.
  const companyMeta = useMemo(() => {
    const m = new Map<string, { short: string; color: string; soft: string }>();
    companyOptions.forEach((c) =>
      m.set(c.value, { short: c.short || c.value, color: c.primary || "#64748b", soft: c.soft || "#f1f5f9" })
    );
    return m;
  }, [companyOptions]);
  const showByCompany = companyScope === "__ALL__" && agg.companiesSeen.size > 1;

  // Sombreado por empresa (Nicolas, 2026-08-28): "si un egreso o ingreso es de BGA sombreado azul y
  // si es de De Raiz sombreado mostaza". Son tintes suaves a proposito: tienen que leerse como un
  // fondo, no tapar el numero ni pelearse con el resaltado del dia de hoy.
  // El tinte sale del color CLARO de la empresa (`soft`), no de una paleta propia: asi el azul de BGA
  // y el mostaza de De Raiz son los mismos en el calendario, en el encabezado y en todo el sistema.
  const tinteDeEmpresa = (company: string): string | undefined => companyMeta.get(company)?.soft;
  // Devuelve el fondo de una celda segun quien puso la plata, y el texto para el tooltip.
  const fondoEmpresa = (itemKey: string, iso: string): { style?: React.CSSProperties; detalle: string } => {
    const porEmp = agg.conceptCompany.get(itemKey)?.get(iso) || agg.detailCompany.get(itemKey)?.get(iso);
    if (!porEmp || porEmp.size === 0) return { detalle: "" };
    let ganadora = "";
    let mayor = -1;
    const partes: string[] = [];
    porEmp.forEach((monto, emp) => {
      partes.push(`${companyMeta.get(emp)?.short || emp} ${money(monto)}`);
      if (monto > mayor) { mayor = monto; ganadora = emp; }
    });
    const bg = tinteDeEmpresa(ganadora);
    return { style: bg ? { background: bg } : undefined, detalle: partes.join(" · ") };
  };
  const selectedColor = companyScope !== "__ALL__" ? companyMeta.get(companyScope)?.color : undefined;
  // Fondo de un pago programado: el color suave de la empresa que lo tiene que pagar.
  const fondoProgramado = (fila: string, iso: string): React.CSSProperties => {
    const porEmp = prev.empresaDia.get(`${fila}|${iso}`);
    if (!porEmp || porEmp.size === 0) return {};
    const ganadora = Array.from(porEmp.entries()).sort((a, b) => b[1] - a[1])[0][0];
    const bg = tinteDeEmpresa(ganadora);
    return bg ? { background: bg } : {};
  };
  // Celda de un TOTAL (seccion o grupo de proveedores) con el color de la empresa. De una sola empresa:
  // la celda entera con su sombreado. De las dos: un renglon por empresa, cada uno con el suyo.
  const totalConEmpresa = (
    mapa: Map<string, Map<string, Map<string, number>>>,
    clave: string,
    iso: string,
    normal: React.ReactNode
  ): { style: React.CSSProperties; contenido: React.ReactNode; titulo?: string } => {
    const porEmp = mapa.get(clave)?.get(iso);
    if (!porEmp || porEmp.size === 0) return { style: {}, contenido: normal };
    const partes = Array.from(porEmp.entries()).sort((a, b) => b[1] - a[1]);
    const titulo = partes.map(([emp, m]) => `${companyMeta.get(emp)?.short || emp} ${money(m)}`).join(" · ");
    if (partes.length === 1) {
      const bg = tinteDeEmpresa(partes[0][0]);
      return { style: bg ? { background: bg } : {}, contenido: normal, titulo };
    }
    return {
      style: {},
      titulo,
      contenido: (
        <div style={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "stretch" }}>
          {partes.map(([emp, m]) => (
            <span key={emp} style={{ background: tinteDeEmpresa(emp) || "transparent", borderRadius: 3, padding: "0 3px", whiteSpace: "nowrap", textAlign: "right" }}>
              {money(m)}
            </span>
          ))}
        </div>
      ),
    };
  };

  // Sugerencia de renglón para los movimientos del banco sin clasificar (mecánica bancaria).
  const suggestedCount = useMemo(() => {
    let n = 0;
    agg.unclBankIds.forEach((ids, title) => { if (suggestCalendarConcept(title)) n += ids.length; });
    return n;
  }, [agg]);
  const applyBankSuggestions = () => {
    if (soloLectura) return;
    const byKey = new Map<string, number[]>();
    agg.unclBankIds.forEach((ids, title) => {
      const sug = suggestCalendarConcept(title);
      if (!sug) return;
      byKey.set(sug, (byKey.get(sug) || []).concat(ids));
    });
    byKey.forEach((ids, key) => onAssignConcept(ids, key));
  };

  // Empleados a mostrar como renglones de HABERES (uno por empleado). Filtra por empresa si hay scope.
  const employeesInScope = useMemo(() => {
    const seen = new Set<string>();
    return employees
      .filter((e) => companyScope === "__ALL__" || e.company === companyScope)
      .filter((e) => {
        const k = `${e.company}|${e.name}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, companyScope]);

  // Trabajos para el selector "cobro → trabajo" en Sin clasificar (filtra por empresa si hay scope).
  const jobsInScope = useMemo(
    () =>
      jobs
        .filter((j) => companyScope === "__ALL__" || j.company === companyScope)
        .slice()
        .sort((a, b) => String(b.budgetNumber).localeCompare(String(a.budgetNumber))),
    [jobs, companyScope]
  );

  // ---- VINCULAR lo que quedó sin clasificar --------------------------------------------------
  // La plata del banco que no tiene lugar: un CRÉDITO es el cobro de un trabajo; un DÉBITO es un pago
  // a un proveedor (y, si se elige, la factura de compra que cancela). Lo abre el botón derecho, como
  // todo lo demás: el número solo muestra, la acción sale del menú.
  type LinkForm = {
    bankIds: number[];
    entryIds: string[]; // los movimientos de atrás (para moverlos de día / renglón)
    moveDate: string; // vacío = no cambiar el día
    title: string;
    total: number; // firmado: + ingreso / − egreso
    company: string;
    date: string;
    mode: "trabajo" | "proveedor" | "renglon";
    job: string;
    supplier: string;
    invoiceId: number | null;
    sectionKey: string;
    itemKey: string; // "__own__" = renglón propio con el nombre del proveedor
    conceptKey: string;
  };
  const [linkForm, setLinkForm] = useState<LinkForm | null>(null);
  const DEFAULT_PAY_SECTION = "compra_materiales";
  const bankIdsOf = (list: Entry[]) =>
    list.filter((e) => e.id.startsWith("bank-")).map((e) => Number(e.id.slice(5))).filter(Boolean);
  const signedTotal = (list: Entry[]) =>
    list.reduce((acc, e) => {
      const amt = Math.abs(Number(e.amount) || 0);
      return acc + (e.statusLabel === "debito" ? -amt : amt);
    }, 0);
  // Abre el vinculador para esos movimientos. El tipo arranca según el signo (entró = cobro, salió =
  // pago) y el proveedor viene pre-cargado si el texto del banco lo nombra (nombre, alias o CUIT).
  const openLink = (list: Entry[], title: string) => {
    if (soloLectura) return;
    const bankIds = bankIdsOf(list);
    if (bankIds.length === 0) return;
    const total = signedTotal(list);
    const prov = findSupplierInText(title, suppliers);
    setLinkForm({
      bankIds,
      entryIds: list.map((e) => e.id),
      moveDate: "",
      title,
      total,
      company: list[0]?.company || "",
      date: list[0]?.date || "",
      mode: total >= 0 ? "trabajo" : "proveedor",
      job: "",
      supplier: prov?.name || "",
      invoiceId: null,
      sectionKey: DEFAULT_PAY_SECTION,
      itemKey: "__own__",
      conceptKey: "",
    });
    setCellMenu(null);
    setRowMenu(null);
  };
  // Facturas impagas que ese débito podría estar cancelando (mismo importe primero).
  const linkInvoiceOptions = useMemo(() => {
    if (!linkForm || linkForm.mode !== "proveedor") return [];
    const prov = linkForm.supplier.trim()
      ? { name: linkForm.supplier.trim(), taxId: findSupplierInText(linkForm.supplier, suppliers)?.taxId || "" }
      : null;
    return invoiceCandidates(
      { company: linkForm.company, date: linkForm.date, amount: linkForm.total },
      prov,
      purchaseInvoices
    ).slice(0, 30);
  }, [linkForm, suppliers, purchaseInvoices]);
  const confirmLink = () => {
    if (!linkForm) return;
    const { bankIds, mode } = linkForm;
    if (mode === "trabajo") {
      const ppto = linkForm.job.split("·")[0].trim();
      const job = jobsInScope.find((j) => String(j.budgetNumber) === ppto) || jobs.find((j) => String(j.budgetNumber) === ppto);
      if (!onAssignToJob) return;
      if (!job) {
        avisar("Ese trabajo no existe. Elegí uno de la lista (empieza por el número de presupuesto).");
        return;
      }
      onAssignToJob(bankIds, job.budgetNumber, job.client);
    } else if (mode === "proveedor") {
      const supplier = linkForm.supplier.trim();
      if (!onAssignToSupplier || !supplier) return;
      const conceptKey =
        linkForm.itemKey === "__own__" ? `custom:${linkForm.sectionKey}:${supplier}` : linkForm.itemKey;
      onAssignToSupplier(bankIds, { supplier, conceptKey, invoiceId: linkForm.invoiceId });
    } else {
      if (!linkForm.conceptKey) return;
      const dia = linkForm.moveDate.trim();
      // Mover = cambiar el renglón y, si se eligió un día, también la columna. Va por onEditEntry para
      // que sirva igual con lo cargado a mano (financial-) que con el banco (bank-).
      if (dia && onEditEntry) {
        const fallaron = linkForm.entryIds.filter(
          (id) => !onEditEntry(id, { conceptKey: linkForm.conceptKey, date: dia })
        ).length;
        if (fallaron) {
          avisar(
            `${fallaron} de ${linkForm.entryIds.length} movimientos se editan en su solapa (compras, caja chica, comisiones o trabajos) y quedaron como estaban.`
          );
        }
      } else if (bankIds.length > 0) {
        onAssignConcept(bankIds, linkForm.conceptKey);
      } else if (onEditEntry) {
        linkForm.entryIds.forEach((id) => onEditEntry(id, { conceptKey: linkForm.conceptKey }));
      }
    }
    setLinkForm(null);
  };

  // Filas de COBRANZAS: los trabajos ACTIVOS (algo falta para cerrar) SIEMPRE se muestran —aunque no
  // tengan movimiento este mes— como alerta; más las cobranzas con movimiento en el mes visible.
  const cobranzaRows = useMemo(() => {
    const budgetOf = (key: string) => key.split("·")[0].trim();
    type Prev = { monto: number; usd: number; estado: "estimado" | "inamovible"; items: typeof cobrosPrevistos };
    const rows: Array<{ title: string; drowB: Map<string, number>; drowN: Map<string, number>; falta?: string; company?: string; prevs?: Map<string, Prev> }> = [];
    const firstIso = visibleDayCols[0]?.iso || "";
    const lastIso = visibleDayCols[visibleDayCols.length - 1]?.iso || "";
    // Previstos en vista, agrupados por trabajo y dia. Si en un mismo dia hay estimado e inamovible,
    // manda el rojo (inamovible), que es el que no se puede correr.
    const prevsByBudget = new Map<string, Map<string, Prev>>();
    cobrosPrevistos
      .filter((p) => (companyScope === "__ALL__" || p.company === companyScope) && p.date >= firstIso && p.date <= lastIso)
      .forEach((p) => {
        if (!prevsByBudget.has(p.budgetNumber)) prevsByBudget.set(p.budgetNumber, new Map());
        const m = prevsByBudget.get(p.budgetNumber)!;
        const cur = m.get(p.date) || { monto: 0, usd: 0, estado: p.estado, items: [] };
        if (p.currency === "USD") cur.usd += p.amount; else cur.monto += p.amount;
        if (p.estado === "inamovible") cur.estado = "inamovible";
        cur.items = [...cur.items, p];
        m.set(p.date, cur);
      });
    // Un trabajo TERMINADO se ve hasta el mes de su ultimo movimiento y desaparece el mes siguiente.
    const mesDe = (iso: string) => (iso || "").slice(0, 7);
    const seVe = (j: (typeof jobs)[number]) => {
      if (prevsByBudget.has(String(j.budgetNumber))) return true;
      if (j.desde && mesDe(j.desde) > mesDe(lastIso)) return false;
      if (j.active) return true;
      return !!j.cierre && mesDe(j.cierre) >= mesDe(firstIso);
    };
    const usedKeys = new Set<string>();
    const mergeByBudget = (src: Map<string, Map<string, number>>, budget: string) => {
      const merged = new Map<string, number>();
      src.forEach((drow, key) => {
        if (budgetOf(key) === String(budget)) {
          drow.forEach((v, d) => merged.set(d, (merged.get(d) || 0) + v));
          usedKeys.add(key);
        }
      });
      return merged;
    };
    jobs
      .filter((j) => (companyScope === "__ALL__" || j.company === companyScope) && seVe(j))
      .forEach((job) => {
        rows.push({
          title: `${job.budgetNumber} · ${job.client}`,
          drowB: mergeByBudget(agg.cobranzaDetailB, String(job.budgetNumber)),
          drowN: mergeByBudget(agg.cobranzaDetailN, String(job.budgetNumber)),
          falta: job.active ? job.falta || "" : "",
          company: job.company,
          prevs: prevsByBudget.get(String(job.budgetNumber)),
        });
      });
    const hasMove = (m?: Map<string, number>) => !!m && visibleDayCols.some((c) => (m.get(c.iso) || 0) !== 0);
    Array.from(agg.cobranzaDetail.keys())
      .filter((key) => !usedKeys.has(key) && (hasMove(agg.cobranzaDetailB.get(key)) || hasMove(agg.cobranzaDetailN.get(key))))
      .forEach((key) => rows.push({
        title: key,
        drowB: agg.cobranzaDetailB.get(key) || new Map(),
        drowN: agg.cobranzaDetailN.get(key) || new Map(),
      }));
    return rows.sort((a, b) => a.title.localeCompare(b.title));
  }, [jobs, cobrosPrevistos, companyScope, agg, visibleDayCols]);

  const openAdd = (sectionKey: string, itemKey: string, iso: string, presetLabel = "", presetCompany = "") =>
    soloLectura ? undefined : setAddForm({
      date: iso,
      company: presetCompany || (companyScope !== "__ALL__" ? companyScope : companyOptions[0]?.value || ""),
      sectionKey,
      itemKey,
      ppto: "",
      cliente: "",
      jobPpto: "",
      transactionType: "transferencia",
      // Un EGRESO cargado en la planilla va a Costos como gasto (Nicolas, 2026-10-06: "lo que se carga
      // desde el cash flow tiene que cargarse en la solapa que corresponde"). Haberes no: ese renglon
      // es del empleado y lo maneja Personal.
      destinoEgreso:
        sectionByKey.get(sectionKey)?.dir === "out" && sectionKey !== "haberes" && onAddCostEntry ? "gasto" : "",
      cuentaId: "",
      paymentMethod: "",
      grupoCosto: "",
      customLabel: presetLabel,
      amount: 0,
      administration: "blanco",
      costKind: "",
      notes: "",
    });

  // ---- Ancho de las columnas (como en una planilla) ---------------------------------------------
  // Se arrastra el borde del encabezado: "Concepto" cambia la columna de la izquierda, cualquier día
  // cambia el ancho de TODOS los días (son la misma columna repetida). Doble click vuelve al original.
  // Es preferencia de VISTA, así que se guarda en el navegador (no en el estado del sistema).
  const readW = (key: string, fallback: number) => {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };
  const [labelW, setLabelW] = useState(() => readW("calendarioAnual.labelW", LABEL_W_DEFAULT));
  const [dayW, setDayW] = useState(() => readW("calendarioAnual.dayW", DAY_W_DEFAULT));
  useEffect(() => {
    window.localStorage.setItem("calendarioAnual.labelW", String(labelW));
  }, [labelW]);
  useEffect(() => {
    window.localStorage.setItem("calendarioAnual.dayW", String(dayW));
  }, [dayW]);
  // Alto de las FILAS FIJADAS de arriba (totales, plata disponible, neto): segun la resolucion el numero
  // (y mas el "≈" de lo estimado, que va en dos lineas) no entra. Se agranda o achica; queda en el navegador.
  const [totRowH, setTotRowH] = useState(() => readW("calendarioAnual.totRowH", TOT_ROW_H));
  useEffect(() => {
    window.localStorage.setItem("calendarioAnual.totRowH", String(totRowH));
  }, [totRowH]);
  // Vista compacta: un solo botón para achicar todo de una (el arrastre sigue estando para el fino).
  const esCompacto = labelW <= LABEL_W_COMPACT && dayW <= DAY_W_COMPACT;
  // Encabezado inmovilizado: la fila de MESES queda arriba de todo y la de DÍAS pegada abajo de ella,
  // así al bajar por la planilla se sigue viendo en qué día estás. La altura de la fila de meses se mide
  // (no se hardcodea) porque cambia con el zoom del navegador y el tamaño de fuente.
  const monthRowRef = useRef<HTMLTableRowElement | null>(null);
  const [monthRowH, setMonthRowH] = useState(24);
  // Alto de la fila de dias: hace falta para calcular donde se pegan los TOTALES, que van pegados
  // justo debajo del encabezado (ver el bloque de totales dentro del thead).
  const dayRowRef = useRef<HTMLTableRowElement | null>(null);
  const [dayRowH, setDayRowH] = useState(22);
  useLayoutEffect(() => {
    const h = monthRowRef.current?.getBoundingClientRect().height;
    if (h && Math.round(h) !== monthRowH) setMonthRowH(Math.round(h));
    const d = dayRowRef.current?.getBoundingClientRect().height;
    if (d && Math.round(d) !== dayRowH) setDayRowH(Math.round(d));
  });

  // Los DIAS se ensanchan parejo hasta llenar la pantalla (pedido del usuario 2026-08-21: "que ocupe
  // toda la pantalla bien"). Aca no sirve estirar la ultima columna como en las otras planillas: un
  // dia mas ancho que los demas queda raro. Se mide el contenedor y se reparte el sobrante entre los
  // dias visibles. NUNCA achica por debajo del ancho que puso el usuario: si los dias ya no entran
  // (ano completo), manda el ancho elegido y la planilla scrollea.
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [wrapW, setWrapW] = useState(0);
  // La primera pasada dibuja solo el encabezado, que alcanza para medir; los renglones van una sola vez, ya medidos.
  const [medido, setMedido] = useState(false);
  useLayoutEffect(() => {
    setMedido(true);
    const el = wrapRef.current;
    if (!el) return;
    const medir = () => setWrapW(el.clientWidth);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dayWEfectivo = useMemo(() => {
    const n = visibleDayCols.length;
    if (!wrapW || n === 0) return dayW;
    const sobra = wrapW - labelW - 2; // 2 = los bordes del contenedor
    return Math.max(dayW, Math.floor(sobra / n));
  }, [wrapW, labelW, dayW, visibleDayCols.length]);

  // Año completo: mover el selector o las flechas lleva la planilla hasta ese mes. La columna
  // "Concepto" es sticky, asi que el scroll es solo la suma de los dias anteriores.
  // Volver a HOY es un pedido EXPLICITO (el boton "Hoy"), nunca algo que pase solo: cuando pasaba
  // solo, apretar la flecha movia la planilla al mes y el centrado la traia de vuelta, asi que no
  // se podia avanzar. Este flag distingue "me movi con las flechas" de "pedi ir a hoy".
  // AL ABRIR, LA PLANILLA SE PARA EN EL DIA DE HOY (Nicolas, 09/12/2026: "que automaticamente al abrirlo se visualice
  // el dia de la fecha, que no haya que estar yendo al dia"). Arranca pidiendo ir a hoy, y el pedido se consume
  // recien cuando el ancho de la planilla ya se midio (antes el centrado sale corrido). Despues, las flechas mandan.
  const centrarEnHoy = useRef(true);
  useEffect(() => {
    if (monthMode) return;
    const el = wrapRef.current;
    if (!el) return;
    const hoyIdx = dayCols.findIndex((c) => c.iso === todayIso());
    if (centrarEnHoy.current && hoyIdx >= 0) {
      if (wrapW > 0) centrarEnHoy.current = false;
      const anchoDias = Math.max(0, el.clientWidth - labelW);
      el.scrollTo({ left: Math.max(0, hoyIdx * dayWEfectivo - anchoDias / 2), behavior: wrapW > 0 ? "smooth" : "auto" });
      return;
    }
    centrarEnHoy.current = false;
    const diasAntes = dayCols.filter((c) => c.monthIdx < idx).length;
    el.scrollTo({ left: diasAntes * dayWEfectivo, behavior: "smooth" });
  }, [idx, monthMode, dayCols, dayWEfectivo, labelW, wrapW]);

  const irAHoy = () => {
    // El mes de hoy puede estar fuera de la ventana dibujada: se calcula contra el ejercicio, no
    // contra lo que hay en pantalla.
    const [ty, tm] = todayIso().split("-").map(Number);
    const inicio = fiscalMonths(fiscalStartMonth || 11, fiscalStartYear, 0, 0)[0];
    const mesDeHoy = (ty - inicio.year) * 12 + (tm - inicio.month);
    centrarEnHoy.current = true;
    if (mesDeHoy !== mesActual) {
      compensarScroll.current = 0;
      setMesActual(mesDeHoy);
      return;
    }
    const hoyIdx = dayCols.findIndex((c) => c.iso === todayIso());
    if (hoyIdx < 0) return;
    // Ya estamos en ese mes: el efecto no se vuelve a disparar, asi que scrolleamos derecho.
    const el = wrapRef.current;
    if (!el || monthMode) return;
    centrarEnHoy.current = false;
    const anchoDias = Math.max(0, el.clientWidth - labelW);
    el.scrollTo({ left: Math.max(0, hoyIdx * dayWEfectivo - anchoDias / 2), behavior: "smooth" });
  };

  // Al estirar hacia ATRAS entran columnas a la izquierda y todo se corre: si no se compensa el
  // scroll, la planilla salta sola. Se guarda cuanto hay que compensar y se aplica ya dibujado.
  const compensarScroll = useRef(0);
  useLayoutEffect(() => {
    if (!compensarScroll.current) return;
    const el = wrapRef.current;
    if (el) el.scrollLeft += compensarScroll.current;
    compensarScroll.current = 0;
  }, [rango]);

  const diasDeMeses = (desde: number, hasta: number) =>
    fiscalMonths(fiscalStartMonth || 11, fiscalStartYear, desde, hasta).reduce((a, m) => a + m.days, 0);

  // Correr la ventana un mes. Al moverse entra un mes de un lado y sale del otro, asi que hay que
  // compensar el scroll con los DIAS que entraron (o salieron) por la IZQUIERDA: lo que cambia a la
  // derecha no mueve nada de lo que ya se esta mirando.
  const moverMes = (delta: number) => {
    if (delta === 0) return;
    const nuevoDesde = mesActual + delta - MESES_ATRAS;
    compensarScroll.current =
      delta < 0
        ? diasDeMeses(nuevoDesde, rango.desde - 1) * dayWEfectivo
        : -diasDeMeses(rango.desde, nuevoDesde - 1) * dayWEfectivo;
    setMesActual((v) => v + delta);
  };

  // Scroll sin fin: al acercarse a una punta, la ventana se corre sola.
  const onScrollPlanilla = () => {
    const el = wrapRef.current;
    if (!el || monthMode) return;
    const margen = 300;
    if (el.scrollLeft < margen) moverMes(-1);
    else if (el.scrollWidth - el.clientWidth - el.scrollLeft < margen) moverMes(1);
  };

  const startResize = (ev: React.MouseEvent, which: "label" | "day") => {
    ev.preventDefault();
    ev.stopPropagation();
    const startX = ev.clientX;
    const startW = which === "label" ? labelW : dayW;
    const min = which === "label" ? 60 : 22;
    const max = which === "label" ? 700 : 240;
    const apply = (clientX: number) => {
      const next = Math.min(max, Math.max(min, startW + (clientX - startX)));
      if (which === "label") setLabelW(next);
      else setDayW(next);
    };
    const onMove = (m: MouseEvent) => apply(m.clientX);
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

    // ---- Click derecho sobre CUALQUIER número de la planilla -------------------------------------
  // La pill D solo MARCA que a un número le falta algo. Las acciones (editar, blanco/negro, borrar,
  // cargar) salen de acá: se abre el menú en el cursor y muestra los movimientos que hay detrás de ese
  // número. Si hay más de uno, primero se elige cuál.
  type CellMenu = {
    x: number;
    y: number;
    label: string;
    iso: string;
    sectionKey: string;
    itemKey: string;
    match: (e: Entry) => boolean;
    pickedId?: string;
  };
  // ---- Banderitas de revision -----------------------------------------------------------------
  // La clave es la COORDENADA de la celda dentro de la planilla: seccion|renglon|dia. No se marca el
  // movimiento sino la celda, que es lo que la persona ve y toca.
  const flagKey = (sectionKey: string, itemKey: string, iso: string) => `${sectionKey}|${itemKey}|${iso}`;
  const flagSet = useMemo(() => new Set((flags || []).map((f) => f.key)), [flags]);
  const [flagPanel, setFlagPanel] = useState<null | { x: number; y: number }>(null);
  // Recuadro rojo: tiene que encontrarse de lejos, por eso va inset (no corre el layout) y grueso.
  const noteMap = useMemo(() => {
    const m = new Map<string, string>();
    (notes || []).forEach((n) => m.set(n.key, n.text));
    return m;
  }, [notes]);

  const markMap = useMemo(() => {
    const m = new Map<string, string>();
    (marks || []).forEach((x) => m.set(x.key, x.color));
    return m;
  }, [marks]);

  // MOVER UN MONTO DE CASILLERO. Dos pasos: "Mover a" agarra los movimientos de la celda y la deja
  // marcada con borde punteado, y despues "Mover aqui" en la celda destino los reubica. Se ve todo
  // el tiempo que se esta moviendo, para no equivocarse de casillero.
  const [movingFrom, setMovingFrom] = useState<
    { key: string; label: string; iso: string; ids: string[] } | null
  >(null);

  // Un destino valido es un renglon de concepto de verdad. Los totales, la plata disponible y los
  // renglones de cobranza (que se arman solos desde los trabajos) no reciben movimientos.
  const puedeRecibir = (sectionKey: string, itemKey: string) =>
    !!itemKey && sectionKey !== "total" && sectionKey !== "billetera" && !itemKey.startsWith("cob:");

  // El FONDO de la celda es de la empresa (BGA azul / De Raiz mostaza), asi que ni la banderita ni
  // los marcadores lo tocan: los dos hablan con el BORDE. outline se dibuja encima y no lo come el
  // borderCollapse de la tabla, ademas de no correr el layout.
  const notaDeCelda = (sectionKey: string, itemKey: string, iso: string) =>
    noteMap.get(flagKey(sectionKey, itemKey, iso)) || "";

  const estiloCelda = (sectionKey: string, itemKey: string, iso: string): React.CSSProperties => {
    const k = flagKey(sectionKey, itemKey, iso);
    if (movingFrom && movingFrom.key === k)
      return { outline: "3px dashed #0f172a", outlineOffset: "-3px", position: "relative", zIndex: 2 };
    if (flagSet.has(k))
      return { outline: "3px solid #dc2626", outlineOffset: "-3px", position: "relative", zIndex: 1 };
    const hex = markHex(markMap.get(k) || "");
    if (hex) return { outline: `3px solid ${hex}`, outlineOffset: "-3px", position: "relative", zIndex: 1 };
    return {};
  };

  // La bandera y el punto de color. Si la celda tiene las dos cosas se ven las dos: el borde lo gana
  // la bandera (es lo urgente) pero el color sigue estando a la vista en el punto.
  const marcasDeCelda = (sectionKey: string, itemKey: string, iso: string) => {
    const k = flagKey(sectionKey, itemKey, iso);
    const color = markMap.get(k) || "";
    const hex = markHex(color);
    const marcada = flagSet.has(k);
    const nota = noteMap.get(k) || "";
    if (!marcada && !hex && !nota) return null;
    return (
      <span
        style={{
          position: "absolute", top: 1, left: 1, lineHeight: 0, pointerEvents: "none",
          display: "flex", alignItems: "center", gap: 1,
        }}
      >
        {marcada && <span title="Marcado para revisar" style={{ lineHeight: 0 }}><BanderaRoja /></span>}
        {hex && (
          <span
            title={markLabel(color)}
            style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: hex, border: "1px solid #fff" }}
          />
        )}
        {nota && (
          // Esquinita: hay algo escrito acá. El texto se lee en el tooltip y en el menú.
          <span
            title={nota}
            style={{ display: "inline-block", width: 0, height: 0, borderTop: "7px solid #7c4a21", borderRight: "7px solid transparent" }}
          />
        )}
      </span>
    );
  };

  const [cellMenu, setCellMenu] = useState<CellMenu | null>(null);
  // RESUMEN de movimientos del mes hasta el dia tocado (click derecho sobre un monto).
  const [resumen, setResumen] = useState<null | { titulo: string; subtitulo?: string; saldoInicial?: number; filas: FilaResumen[] }>(null);
  // Que es cada fila de la plata disponible (empresa, banco / efectivo): se llena al dibujarla.
  const filasBilletera = useRef(new Map<string, { company: string; campo: string; cuenta?: string; short: string; sub: string }>());
  const openCellMenu = (
    ev: React.MouseEvent,
    label: string,
    iso: string,
    sectionKey: string,
    itemKey: string,
    match: (e: Entry) => boolean
  ) => {
    ev.preventDefault();
    ev.stopPropagation();
    setCellMenu({ x: ev.clientX, y: ev.clientY, label, iso, sectionKey, itemKey, match });
  };
  // Los movimientos que hay detrás de un número (los mismos que sumó la agregación de esa celda).
  const entriesOfCell = (m: CellMenu) =>
    entries.filter(
      (e) => e.date === m.iso && (companyScope === "__ALL__" || e.company === companyScope) && m.match(e)
    );
  const sameTitle = (e: Entry, title: string) => (e.title || "—").trim() === title.trim();
  const nombreMes = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });
  // Los movimientos del renglon desde el 1 del mes hasta el dia tocado, con el acumulado.
  const abrirResumen = (m: CellMenu) => {
    const desde = `${m.iso.slice(0, 7)}-01`;
    const fila = filasBilletera.current.get(m.itemKey);
    if (m.sectionKey === "billetera" && fila) {
      // PLATA DISPONIBLE: los movimientos de la(s) cuenta(s) de esa fila y el saldo con el que arranco el mes.
      const ids = new Set(
        cuentas
          .filter((c) => c.company === fila.company && c.moneda === "ARS")
          .filter((c) =>
            fila.campo === "banco"
              ? c.tipo === "banco" && (!fila.cuenta || (c.banco || c.nombre) === fila.cuenta)
              : c.tipo !== "banco" && c.color === (fila.campo === "efectivoNegro" ? "negro" : "blanco")
          )
          .map((c) => c.id)
      );
      const aperturaDe = new Map(cuentas.map((c) => [c.id, c.fechaApertura || ""]));
      const movsTodos = movimientosCuentas.filter((x) => ids.has(x.cuentaId) && x.date >= desde && x.date <= m.iso);
      // Lo de antes de la apertura de la cuenta ya esta en el saldo de apertura: se ve, pero no suma.
      const antes = (x: { cuentaId: string; date: string; forzarSaldo?: boolean }) => !x.forzarSaldo && x.date <= (aperturaDe.get(x.cuentaId) || "");
      const movs = movsTodos.filter((x) => !antes(x));
      const emp = (billeteraDiaria || []).find((e) => e.company === fila.company);
      const dia = emp?.byDay[m.iso];
      const saldoDia = !dia ? 0 : fila.campo === "banco" ? (fila.cuenta ? dia.bancos?.find((b) => b.bank === fila.cuenta)?.saldo || 0 : dia.banco) : (dia as any)[fila.campo] || 0;
      const movido = movs.reduce((a, x) => a + x.amount, 0);
      setResumen({
        titulo: `${fila.short} · ${fila.sub}`,
        subtitulo: `Movimientos de ${nombreMes(m.iso)} hasta el ${m.iso.slice(8, 10)}/${m.iso.slice(5, 7)}`,
        saldoInicial: saldoDia - movido,
        filas: movsTodos.map((x) => ({
          fecha: x.date,
          detalle: x.detalle,
          origen: x.origen,
          monto: x.amount,
          noSuma: antes(x) ? `Anterior a la apertura de la cuenta (${(aperturaDe.get(x.cuentaId) || "").split("-").reverse().join("/")}): ya está dentro del saldo de apertura, no vuelve a restar.` : undefined,
        })),
      });
      return;
    }
    const lista = entries.filter(
      (e) => e.date >= desde && e.date <= m.iso && (companyScope === "__ALL__" || e.company === companyScope) && m.match(e)
    );
    setResumen({
      titulo: m.label,
      subtitulo: `Movimientos de ${nombreMes(m.iso)} hasta el ${m.iso.slice(8, 10)}/${m.iso.slice(5, 7)} · se corrigen en su solapa`,
      filas: lista.map((e) => ({
        fecha: e.date,
        detalle: e.title,
        origen: dondeSeEdita(e.id),
        empresa: companyMeta.get(e.company)?.short || e.company,
        monto: Number(e.amount || 0),
        abrir: onAbrirOrigen ? () => { setResumen(null); onAbrirOrigen(e.id); } : undefined,
      })),
    });
  };
  const isCobranzaEntry = (e: Entry) => e.kind === "cobranza" || e.conceptKey === "cobranzas";

  // Abre el modal con los datos del movimiento cargados (mismo formulario que para cargar).
  const openEdit = (e: Entry) => {
    if (soloLectura) return;
    const ck = e.conceptKey || "";
    let sectionKey = "";
    let itemKey = "";
    let customLabel = "";
    let ppto = "";
    let cliente = "";
    if (isCobranzaEntry(e)) {
      sectionKey = CALENDAR_SECTIONS.find((s2) => s2.dynamic === "cobranzas")?.key || "";
      // El título de una cobranza es "ppto · cliente" (o "cliente · (D) falta ppto").
      const clean = (e.title || "").replace(/·?\s*\(D\)[^·]*$/i, "").trim();
      const parts = clean.split("·").map((x) => x.trim()).filter(Boolean);
      if (parts.length > 1 && /^\d/.test(parts[0])) {
        ppto = parts[0];
        cliente = parts.slice(1).join(" · ");
      } else {
        cliente = parts.join(" · ");
      }
    } else if (ck.startsWith("custom:")) {
      const rest = ck.slice(7);
      const sep = rest.indexOf(":");
      sectionKey = sep >= 0 ? rest.slice(0, sep) : rest;
      itemKey = "__custom__";
      customLabel = (sep >= 0 ? rest.slice(sep + 1) : e.title) || "";
    } else {
      const idx = CALENDAR_ITEM_INDEX[ck];
      sectionKey = idx?.sectionKey || CALENDAR_SECTIONS[0]?.key || "";
      itemKey = idx
        ? ck
        : CALENDAR_SECTIONS.find((s2) => s2.key === sectionKey)?.items[0]?.key || "";
    }
    setAddForm({
      editId: e.id,
      // Editando NO se cambia de dueño: un movimiento ya cargado se corrige donde está. Elegir un
      // trabajo acá lo convertiría en un pago nuevo y quedaría contado dos veces.
      jobPpto: "",
      transactionType: "transferencia",
      destinoEgreso: "",
      paymentMethod: "",
      grupoCosto: "",
      date: e.date,
      company: e.company,
      sectionKey,
      itemKey,
      ppto,
      cliente,
      customLabel,
      amount: Math.abs(Number(e.amount) || 0),
      administration: e.administration === "negro" ? "negro" : "blanco",
      costKind: e.costKind === "fijo" || e.costKind === "variable" ? e.costKind : "",
      notes: "",
      firmante: e.firmante,
    });
    setCellMenu(null);
  };

  // ---- Renglones fijos: renombrados u ocultos por el usuario -----------------------------------
  const rowLabels = rowConfig.labels || {};
  const hiddenRows = useMemo(() => new Set(rowConfig.hidden || []), [rowConfig.hidden]);
  const labelOf = (itemKey: string, fallback: string) => rowLabels[itemKey] || fallback;
  const setRowLabel = (itemKey: string, label: string | null) => {
    if (!onRowConfigChange) return;
    const labels = { ...rowLabels };
    if (label) labels[itemKey] = label;
    else delete labels[itemKey];
    guardarConfig({ labels });
  };
  const setRowHidden = (itemKey: string, hidden: boolean) => {
    if (!onRowConfigChange) return;
    const next = new Set(rowConfig.hidden || []);
    if (hidden) next.add(itemKey);
    else next.delete(itemKey);
    guardarConfig({ hidden: Array.from(next) });
  };
  // ---- Renglones PROPIOS: existen aunque esten vacios ------------------------------------------
  // TODO cambio de configuracion pasa por acá. Antes cada funcion armaba el objeto a mano y se
  // olvidaba de `sections`: agregar un renglón, ocultarlo o renombrarlo BORRABA todas las secciones
  // propias del usuario. Con un solo lugar que arma la config completa, eso no puede volver a pasar.
  const guardarConfig = (cambio: Partial<CalendarRowConfig>) => {
    if (!onRowConfigChange) return;
    onRowConfigChange({
      // Lo demas (fijo/variable, estructura) se conserva.
      ...rowConfig,
      labels: { ...rowLabels },
      hidden: [...(rowConfig.hidden || [])],
      extra: [...(rowConfig.extra || [])],
      sections: [...(rowConfig.sections || [])],
      ...cambio,
    });
  };

  // Antes un renglón propio solo existía mientras tuviera plata cargada, así que "+ renglón" en
  // realidad no creaba nada: te pedía un movimiento. Ahora el renglón se declara en rowConfig.extra
  // (estado del sistema, lo ve todo el mundo) y se muestra vacío, listo para cargarle.
  const addExtraRow = (sectionKey: string) => {
    if (!onRowConfigChange || soloLectura) return;
    pedirTexto("Nombre del renglón nuevo", "", (nombre) => {
      if (!nombre) return;
      const yaEsta = (rowConfig.extra || []).some(
        (r) => r.sectionKey === sectionKey && r.label.trim().toLowerCase() === nombre.toLowerCase()
      );
      if (yaEsta) {
        avisar(`Ya hay un renglón "${nombre}" en esta sección.`);
        return;
      }
      guardarConfig({ extra: [...(rowConfig.extra || []), { sectionKey, label: nombre }] });
    });
  };
  const renameExtraRow = (sectionKey: string, anterior: string, nuevo: string) => {
    if (!onRowConfigChange) return;
    guardarConfig({
      extra: (rowConfig.extra || []).map((r) =>
        r.sectionKey === sectionKey && r.label === anterior ? { ...r, label: nuevo } : r
      ),
    });
  };
  const removeExtraRow = (sectionKey: string, label: string) => {
    if (!onRowConfigChange) return;
    guardarConfig({
      extra: (rowConfig.extra || []).filter(
        (r) => !(r.sectionKey === sectionKey && r.label === label)
      ),
    });
  };
  // ---- SECCIONES propias: los títulos grandes que no están en la estructura fija ----------------
  const addSection = () => {
    if (!onRowConfigChange || soloLectura) return;
    // La dirección define si la plata suma como ingreso o como egreso, así que se elige en el mismo
    // cuadro. Antes era un window.confirm con "Aceptar = INGRESO / Cancelar = EGRESO": confuso, y
    // encima no aparece si el navegador tiene los diálogos bloqueados.
    pedirTexto(
      "Nombre de la sección nueva",
      "",
      (nombre, dir) => {
        if (!nombre) return;
        const key = sectionKeyFromLabel(nombre);
        if (key === "propia:") {
          avisar("Ponele un nombre con letras o números.");
          return;
        }
        if (sectionByKey.has(key)) {
          avisar(`Ya hay una sección "${nombre}".`);
          return;
        }
        guardarConfig({
          sections: [
            ...(rowConfig.sections || []),
            { key, label: nombre, dir: dir === "in" ? "in" : "out" },
          ],
        });
      },
      {
        label: "La plata de esta sección…",
        actual: "out",
        valores: [
          { v: "out", label: "Sale (egreso)" },
          { v: "in", label: "Entra (ingreso)" },
        ],
      }
    );
  };
  const renameSection = (sectionKey: string, nuevo: string) => {
    if (soloLectura) return;
    guardarConfig({
      sections: (rowConfig.sections || []).map((x) =>
        x.key === sectionKey ? { ...x, label: nuevo } : x
      ),
    });
  };
  const removeSection = (sectionKey: string) => {
    if (soloLectura) return;
    guardarConfig({
      sections: (rowConfig.sections || []).filter((x) => x.key !== sectionKey),
      extra: (rowConfig.extra || []).filter((x) => x.sectionKey !== sectionKey),
    });
  };
  // Cuanta plata hay cargada adentro de una sección propia (mirando TODAS las empresas, no solo la
  // que se ve): si tiene movimientos no se puede borrar, así no se esconde plata.
  const movimientosDeSeccion = (sectionKey: string) =>
    entries.filter((e) => (e.conceptKey || "").startsWith(`custom:${sectionKey}:`)).length;

  // Los renglones propios de una sección: los declarados + los que tienen plata cargada (de antes de
  // que existieran los declarados, o cargados desde "Otro renglón" en el modal). Sin repetidos.
  const customRowsOfSection = (sectionKey: string): Array<{ label: string; declarado: boolean }> => {
    const declarados = extraRowsOf(rowConfig, sectionKey);
    const prefijo = `custom:${sectionKey}:`;
    const conPrevision = Array.from(prev.porMes.keys()).filter((k) => k.startsWith(prefijo)).map((k) => k.slice(prefijo.length));
    const conPlata = Array.from(new Set([...Array.from(agg.customRows.get(sectionKey)?.keys() || []), ...conPrevision]));
    const vistos = new Set(declarados);
    const sueltos = conPlata.filter((label) => !vistos.has(label));
    return [
      ...declarados.map((label) => ({ label, declarado: true })),
      ...sueltos.sort((a, b) => a.localeCompare(b)).map((label) => ({ label, declarado: false })),
    ];
  };

  // Todos los renglones fijos ocultos, con el nombre que corresponda (para poder devolverlos).
  const hiddenRowList = useMemo(() => {
    const out: Array<{ key: string; label: string; section: string }> = [];
    CALENDAR_SECTIONS.forEach((sec) =>
      sec.items.forEach((it) => {
        if (hiddenRows.has(it.key)) out.push({ key: it.key, label: rowLabels[it.key] || it.label, section: sec.label });
      })
    );
    return out;
  }, [hiddenRows, rowLabels]);
  const [hiddenMenu, setHiddenMenu] = useState<null | { x: number; y: number }>(null);

    // ---- Click derecho sobre el NOMBRE del renglón (columna Concepto) -----------------------------
  // Mismo criterio que con los números: acá se corrige el renglón entero (su nombre, el ppto/cliente
  // de una cobranza, el texto que trajo el banco) o se lo borra con todos sus movimientos.
  type RowMenu = {
    x: number;
    y: number;
    label: string;
    kind: "fijo" | "cobranza" | "custom" | "haberes" | "uncl" | "texto" | "seccion";
    sectionKey: string;
    itemKey: string;
    match: (e: Entry) => boolean;
  };
  const [rowMenu, setRowMenu] = useState<RowMenu | null>(null);
  const openRowMenu = (
    ev: React.MouseEvent,
    kind: RowMenu["kind"],
    label: string,
    sectionKey: string,
    itemKey: string,
    match: (e: Entry) => boolean
  ) => {
    ev.preventDefault();
    ev.stopPropagation();
    setRowMenu({ x: ev.clientX, y: ev.clientY, kind, label, sectionKey, itemKey, match });
  };
  // Todos los movimientos de un renglón (de cualquier día, no solo el que se ve).
  const entriesOfRow = (match: (e: Entry) => boolean) =>
    entries.filter((e) => (companyScope === "__ALL__" || e.company === companyScope) && match(e));
  // Aplica un cambio a TODO el renglón. Los que viven en otra solapa quedan como estaban y se avisa.
  const patchRow = (match: (e: Entry) => boolean, build: (e: Entry) => Parameters<NonNullable<typeof onEditEntry>>[1]) => {
    const list = entriesOfRow(match);
    if (!onEditEntry || list.length === 0 || soloLectura) return;
    const fail = list.filter((e) => !onEditEntry(e.id, build(e))).length;
    if (fail) {
      avisar(
        `${fail} de ${list.length} movimientos de este renglón se editan en su solapa (compras, caja chica, comisiones o trabajos) y quedaron como estaban.`
      );
    }
  };
  // ask() usaba window.prompt y dejaba de andar SIN AVISAR: si el navegador tiene los dialogos
  // bloqueados (Chrome los bloquea apenas se tilda "impedir que esta pagina cree mas dialogos")
  // prompt() devuelve null y la funcion salia sin hacer nada. Es lo mismo que rompia la banderita.
  // Ahora es un cuadro nuestro, que ademas se puede ver y usar siempre.
  const [textPrompt, setTextPrompt] = useState<null | {
    titulo: string;
    valor: string;
    opcion?: { label: string; valores: Array<{ v: string; label: string }>; actual: string };
    onOk: (valor: string, opcion: string) => void;
  }>(null);
  // Los window.confirm / window.alert tienen el MISMO problema que tenia window.prompt: si el
  // navegador bloquea los dialogos, confirm() devuelve false y la accion no pasa nunca, sin decir
  // nada. En un borrado eso se lee como "el boton no anda". Van por un cuadro nuestro.
  const [dialogo, setDialogo] = useState<null | { titulo: string; detalle?: string; onOk?: () => void }>(null);
  const avisar = (titulo: string, detalle?: string) => setDialogo({ titulo, detalle });
  const confirmar = (titulo: string, detalle: string | undefined, onOk: () => void) =>
    setDialogo({ titulo, detalle, onOk });

  const pedirTexto = (
    titulo: string,
    actual: string,
    onOk: (valor: string, opcion: string) => void,
    opcion?: { label: string; valores: Array<{ v: string; label: string }>; actual: string }
  ) => setTextPrompt({ titulo, valor: actual, onOk, opcion });
  // Día donde cae "Cargar acá…" desde el nombre del renglón: hoy si está a la vista, si no el primero.
  const defaultLoadDay = () =>
    visibleDayCols.find((c) => c.iso === todayIso())?.iso || visibleDayCols[0]?.iso || "";

  // Que se puede hacer con cada renglon, y por que no cuando no se puede. Vive en dominio: la regla
  // es "el que pide menos campos que la solapa no escribe" y no se decide a ojo en la UI.
  const editable = (e: Entry) => permisoDeRenglon(e.id).editable;
  const borrable = (e: Entry) => permisoDeRenglon(e.id).borrable;
  // De dónde sale un movimiento que NO se puede editar acá (para decirlo en el menú).
  const sourceLabel = (e: Entry) =>
    e.id.startsWith("purchase-invoice-") ? "Compras (factura)"
      : e.id.startsWith("purchase-") ? "Compras"
      : e.id.startsWith("petty-cash-") ? "Caja chica"
      : e.id.startsWith("comm-") ? "Comisiones"
      : e.id.startsWith("devcliente-") ? "Trabajos aprobados (devolución al cliente)"
      : e.id.startsWith("debt-") ? "Deudas"
      : e.id.startsWith("job-") ? "Trabajos aprobados"
      : "otra solapa";

  const toggleAdmin = (e: Entry) => {
    if (!onEditEntry || soloLectura) return;
    onEditEntry(e.id, { administration: e.administration === "negro" ? "blanco" : "negro" });
    setCellMenu(null);
  };
  const removeEntry = (e: Entry) => {
    if (!onDeleteEntry || soloLectura) return;
    // Si el renglón es el reflejo de un pago del trabajo, borrarlo acá borra EL PAGO. Hay que
    // decirlo antes: el vínculo va en los dos sentidos y eso incluye borrar.
    const ppto = (e.title || "").split("·")[0].trim();
    const esDelTrabajo = e.id.startsWith("financial-") && isCobranzaEntry(e);
    confirmar(
      "¿Borrar este movimiento?",
      `${e.title} — ${money(Math.abs(Number(e.amount) || 0))} (${e.date})` +
        (esDelTrabajo
          ? `

Si este cobro sale de un trabajo${ppto ? ` (${ppto})` : ""}, también se borra el pago en Trabajos aprobados.`
          : ""),
      () => {
        if (!onDeleteEntry(e.id)) avisar(porQueNoSePuede(e.id, "borrar"));
      }
    );
    setCellMenu(null);
  };

  // TODA plata dice de qué cuenta sale o a cuál entra (Nicolas, 2026-11-10: "obligatoria, nada por defecto"). Los
  // renglones del banco ya traen su cuenta.
  const faltaCuenta = (f: typeof addForm) =>
    !!f && cuentas.length > 0 && !(f.editId || "").startsWith("bank-") && !f.cuentaId;
  const confirmAdd = () => {
    if (!addForm || !(Number(addForm.amount) > 0) || !addForm.company) return;
    if (faltaCuenta(addForm)) return;
    const section = sectionByKey.get(addForm.sectionKey);
    if (!section) return;
    const isCob = section.dynamic === "cobranzas";
    const isCustom = addForm.itemKey === "__custom__";
    // Renglón propio ya existente, elegido en el select ("__extra__<nombre>").
    const extraLabel = addForm.itemKey.startsWith("__extra__") ? addForm.itemKey.slice(9) : "";
    const type: "cobranza" | "pago" = section.dir === "in" ? "cobranza" : "pago";
    const cliente = addForm.cliente.trim();
    const ppto = addForm.ppto.trim();
    const customLabel = (addForm.customLabel || "").trim();
    if (isCustom && !customLabel) return; // el renglón propio necesita un nombre
    const itemLabel = isCob
      ? `${ppto ? ppto + " · " : ""}${cliente || "Cliente"}`
      : isCustom
      ? customLabel
      : extraLabel || CALENDAR_ITEM_INDEX[addForm.itemKey]?.label || section.label;
    const conceptKey = isCob
      ? "cobranzas"
      : isCustom
      ? `custom:${addForm.sectionKey}:${customLabel}`
      : extraLabel
      ? `custom:${addForm.sectionKey}:${extraLabel}`
      : addForm.itemKey;
    // Editando: el mismo formulario patchea el movimiento de origen (banco o carga manual). Si el
    // movimiento vive en otra solapa, avisamos y no tocamos nada.
    if (addForm.editId) {
      const ok = onEditEntry
        ? onEditEntry(addForm.editId, {
            company: addForm.company,
            date: addForm.date,
            amount: Number(addForm.amount),
            administration: addForm.administration,
            title: itemLabel,
            client: isCob ? cliente : undefined,
            jobCode: isCob ? ppto : undefined,
            notes: addForm.notes,
            conceptKey,
            costKind: type === "pago" && addForm.costKind ? addForm.costKind : undefined,
          })
        : false;
      if (!ok) {
        avisar("Este movimiento se edita en la solapa de donde salió (compras, caja chica, comisiones o trabajos).");
        return;
      }
      setAddForm(null);
      return;
    }
    // EGRESOS que van a una solapa. Se escriben ALLA (la solapa es la dueña del dato) y vuelven a la
    // planilla por su propio camino: no se crea ademas un movimiento suelto, que seria contar dos veces.
    if (!isCob && addForm.destinoEgreso === "comision" && addForm.jobPpto && onAddCommission) {
      if (!onAddCommission(addForm.jobPpto, {
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        note: addForm.notes,
        cuentaId: addForm.cuentaId || undefined,
      })) {
        avisar("No encontré ese trabajo aprobado.");
        return;
      }
      setAddForm(null);
      return;
    }
    // PROVEEDORES: el pago se crea en Pago a proveedores (con el proveedor y el grupo del renglon) y
    // vuelve solo a la planilla.
    const pvForm = !addForm.editId ? parseRenglonProveedor(addForm.itemKey) : null;
    if (pvForm && onAddCostEntry) {
      const grupo = parseClaveGrupo(pvForm.grupo);
      const proveedor = (addForm.proveedorNombre || "").trim();
      if (!proveedor || !addForm.paymentMethod) {
        avisar("Falta el proveedor y cómo se pagó.", "Es un pago a proveedor: queda en Pago a proveedores y en la ficha del proveedor.");
        return;
      }
      if (!onAddCostEntry({
        company: addForm.company,
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        description: proveedor,
        notes: addForm.notes,
        conceptKey: "",
        group: grupo?.nombre || "",
        groupKind: grupo?.tipo,
        paymentMethod: addForm.paymentMethod as PaymentMethod,
        cuentaId: addForm.cuentaId || undefined,
        supplier: proveedor,
      })) {
        avisar("No pude cargar el pago.");
        return;
      }
      setAddForm(null);
      return;
    }
    // RETIROS SOCIETARIOS: se crea el retiro (bloque de Balance) y vuelve a la planilla solo.
    if (!isCob && !isCustom && !extraLabel && addForm.itemKey === "rs_retiros" && onAddRetiro && !addForm.editId) {
      const socio = (addForm.socioRetiro || "").trim();
      if (!socio) {
        avisar("Decí qué socio retira la plata.");
        return;
      }
      onAddRetiro({
        company: addForm.company,
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        cuentaId: addForm.cuentaId || undefined,
        notes: addForm.notes,
        socio,
      });
      setAddForm(null);
      return;
    }
    // INVERSIONES: la colocacion crea la inversion; el rescate cierra la elegida (solapa Inversiones).
    const inv = !isCob && !isCustom && !extraLabel ? destinoInversion(addForm.itemKey) : null;
    if (inv && onAddInversion && !addForm.editId) {
      if (inv === "rescate" && !addForm.inversionId) {
        avisar("Elegí qué inversión se rescata.", "El rescate cierra una inversión de la solapa Inversiones. Si no está, cargala primero (o cargá la colocación).");
        return;
      }
      if (!onAddInversion({
        tipo: inv,
        company: addForm.company,
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        cuentaId: addForm.cuentaId || undefined,
        notes: addForm.notes,
        conceptKey: addForm.itemKey,
        inversionId: addForm.inversionId,
        tipoInversion: addForm.tipoInversion,
      })) {
        avisar("No encontré esa inversión.");
        return;
      }
      setAddForm(null);
      return;
    }
    // MOVIMIENTOS INTERNOS: lo cargado aca va a la solapa (pase o aporte/prestamo) y vuelve solo.
    const movInt = !isCob && !isCustom && !extraLabel ? destinoEnSolapa(addForm.itemKey) : null;
    if (movInt && onAddMovInterno) {
      const entra = section.dir === "in";
      if (movInt.tipo === "pase" && !addForm.cuentaOtraId) {
        avisar(entra ? "Elegí de qué cuenta sale el pase." : "Elegí a qué cuenta va el pase.", "Un pase tiene dos puntas: sale de una cuenta y entra en la otra.");
        return;
      }
      const origin = (movInt.tipo === "capital" && movInt.origin) || (addForm.origenMovInt || "").trim();
      if (movInt.tipo === "capital" && !origin) {
        avisar(movInt.direction === "devuelto" ? "Decí a quién se le devuelve la plata." : "Decí quién puso la plata.");
        return;
      }
      onAddMovInterno({
        tipo: movInt.tipo,
        company: addForm.company,
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        cuentaDesdeId: entra ? addForm.cuentaOtraId || undefined : addForm.cuentaId || undefined,
        cuentaHaciaId: entra ? addForm.cuentaId || undefined : addForm.cuentaOtraId || undefined,
        notes: addForm.notes,
        ...(movInt.tipo === "capital" ? { kind: movInt.kind, direction: movInt.direction, origin } : {}),
      });
      setAddForm(null);
      return;
    }
    if (!isCob && addForm.destinoEgreso === "gasto" && onAddCostEntry) {
      if (!addForm.paymentMethod || !addForm.grupoCosto) {
        avisar("Un gasto necesita cómo se pagó y a qué grupo va.", "Son los mismos datos que pide la solapa Costos: sin ellos el gasto quedaría a medias.");
        return;
      }
      if (!onAddCostEntry({
        company: addForm.company,
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        description: itemLabel,
        notes: addForm.notes,
        conceptKey,
        group: addForm.grupoCosto,
        paymentMethod: addForm.paymentMethod,
        cuentaId: addForm.cuentaId || undefined,
      })) {
        avisar("No pude cargar el gasto.");
        return;
      }
      setAddForm(null);
      return;
    }
    if (isCob && addForm.jobPpto && onAddJobPayment) {
      const ok = onAddJobPayment(addForm.jobPpto, {
        date: addForm.date,
        amount: Number(addForm.amount),
        administration: addForm.administration,
        transactionType: addForm.transactionType,
        notes: addForm.notes,
        cuentaId: addForm.cuentaId || undefined,
        estado: addForm.estadoCobro || "realizado",
      });
      if (!ok) {
        avisar("No encontré ese trabajo aprobado. Cargala sin trabajo o revisá el presupuesto.");
        return;
      }
      setAddForm(null);
      return;
    }
    onAddMovement({
      company: addForm.company,
      date: addForm.date,
      type,
      amount: Number(addForm.amount),
      administration: addForm.administration,
      title: itemLabel,
      client: isCob ? cliente : "",
      jobCode: isCob ? ppto : "",
      notes: addForm.notes,
      conceptKey,
      incomeCategory: type === "cobranza" ? incomeCategoryOfSection(addForm.sectionKey) : undefined,
      costKind: type === "pago" && addForm.costKind ? addForm.costKind : undefined,
      cuentaId: addForm.cuentaId || undefined,
    });
    setAddForm(null);
  };

  // Hoy: sombreamos su columna con dos líneas verticales ámbar (se ven aunque la fila tenga color de
  // fondo) para ubicar rápido lo que ya pasó (izquierda) y lo que se viene (derecha).
  const today = todayIso();
  // SALTO DE AÑO (Nicolas, 2026-10-14): el primer dia del ejercicio lleva una linea violeta a lo largo
  // de toda la planilla, para que se vea bien donde termina un ejercicio y empieza el otro.
  const mesInicio = String(fiscalStartMonth || 11).padStart(2, "0");
  const esInicioEjercicio = (iso: string) => iso.slice(5) === `${mesInicio}-01`;
  const hi = (iso: string): React.CSSProperties => {
    const sombras: string[] = [];
    if (iso === today) sombras.push("inset 2px 0 0 #f59e0b", "inset -2px 0 0 #f59e0b");
    if (esInicioEjercicio(iso)) sombras.push("inset 3px 0 0 #7c3aed");
    return sombras.length ? { boxShadow: sombras.join(", ") } : {};
  };
  // Al abrir (o cambiar de vista) posicionamos el scroll horizontal en la columna de hoy.
  // El scroll horizontal lo maneja UN solo efecto (el de mas arriba, que lleva al mes elegido y
  // centra hoy si el mes es el de hoy). Antes habia ademas un scrollIntoView con monthIdx entre sus
  // dependencias, que peleaba con las flechas y devolvia la planilla a hoy.
  const todayCellRef = useRef<HTMLTableCellElement | null>(null);

  const cell = (m: Map<string, number> | undefined, iso: string) => (m ? m.get(iso) || 0 : 0);
  // Una fila dinámica (cliente/trabajo) solo se muestra si tiene MOVIMIENTO en el período visible.
  // Así un cliente que terminó su trabajo no ocupa espacio en los meses siguientes; si vuelve a comprar
  // (nueva cobranza), reaparece solo en el mes en que se mueve.
  const activeInView = (drow: Map<string, number>) => visibleDayCols.some((c) => (drow.get(c.iso) || 0) !== 0);
  // ¿La fila tiene un pago programado en lo que se ve?
  const previstoEnVista = (fila: string) => {
    const porDia = prev.porDia.get(fila);
    return !!porDia && visibleDayCols.some((c) => (porDia.get(c.iso) || 0) > 0);
  };
  // SOLO LO VINCULADO (Nicolas, 2026-10-20): un renglon fijo de la planilla vieja se ve solo si alguna
  // solapa lo alimenta en el ejercicio (plata cargada o un pago programado). Vacio = era de la planilla.
  const renglonConVinculo = (key: string) => {
    const porFecha = agg.byConcept.get(key);
    const conPlata = !!porFecha && Array.from(porFecha.values()).some((v) => v !== 0);
    return conPlata || prev.porMes.has(key);
  };

  // Contenido de una celda de TOTAL para un día: el blanco y el negro con su pill B/N.
  // Si el día tiene los dos, se ven los dos números (uno debajo del otro), cada uno con su pill.
  const bnCell = (bMap: Map<string, number> | undefined, nMap: Map<string, number> | undefined, iso: string, isOut: boolean) => {
    const b = bMap?.get(iso) || 0;
    const n = nMap?.get(iso) || 0;
    if (!b && !n) return <span style={{ color: "#cbd5e1" }}>·</span>;
    const col = isOut ? "#b91c1c" : "#065f46";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 1, alignItems: "flex-end", lineHeight: 1.15 }}>
        {b !== 0 && (
          <span style={{ color: col, whiteSpace: "nowrap" }}>
            <span style={{ ...bnPill, background: "#e2e8f0", color: "#334155" }}>B</span>{money(b)}
          </span>
        )}
        {n !== 0 && (
          <span style={{ color: col, whiteSpace: "nowrap" }}>
            <span style={{ ...bnPill, background: "#334155", color: "#fff" }}>N</span>{money(n)}
          </span>
        )}
      </div>
    );
  };

  const detailRow = (
    label: string,
    drow: Map<string, number>,
    key: string,
    isOut: boolean,
    menu?: {
      label: string;
      sectionKey: string;
      itemKey: string;
      match: (e: Entry) => boolean;
      rowKind?: "custom" | "texto";
    },
    // Fila en el carril de prevision (pagos programados), para dibujar el "≈" hasta que se pague.
    filaPrev?: string
  ) => {
    // Si el título trae el marcador "(D) falta ...", lo mostramos como pill D (falta completar).
    const dMatch = label.match(/·?\s*\(D\)\s*(.*)$/i);
    const cleanLabel = dMatch ? label.slice(0, label.indexOf("(D)")).replace(/·\s*$/, "").trim() : label;
    return (
    <tr key={key} style={{ background: "#f8fafc" }}>
      <td
        onContextMenu={
          menu
            ? (ev) => openRowMenu(ev, menu.rowKind || "texto", menu.label, menu.sectionKey, menu.itemKey, menu.match)
            : undefined
        }
        title={cleanLabel}
        style={{ ...tdStickyLabel, background: "#f8fafc", paddingLeft: 38, fontWeight: 400, color: "#475569" }}
      >
        {cleanLabel}
        {dMatch && <span style={dPill} title={`Falta completar: ${dMatch[1] || "dato"}`}>D</span>}
      </td>
      {visibleDayCols.map((c) => {
        const v = drow.get(c.iso) || 0;
        const empDet = v ? fondoEmpresa(label, c.iso) : { style: undefined, detalle: "" };
        const pv = filaPrev ? celdaPrevista(filaPrev, c.iso, v) : null;
        return (
          <td
            key={`${key}-${c.iso}`}
            onContextMenu={menu ? (ev) => openCellMenu(ev, menu.label, c.iso, menu.sectionKey, menu.itemKey, menu.match) : undefined}
            title={[pv?.titulo, empDet.detalle].filter(Boolean).join(" · ") || undefined}
            style={{ ...tdCell, color: v ? (isOut ? "#dc2626" : "#334155") : "#e2e8f0", ...fondoNoHabil(c.iso), ...(empDet.style || {}), ...hi(c.iso), ...estiloCelda(menu?.sectionKey || "", menu?.itemKey || "", c.iso), ...(pv && !v ? pv.estilo : {}) }}
          >
            {marcasDeCelda(menu?.sectionKey || "", menu?.itemKey || "", c.iso)}
            {v ? money(v) : pv?.texto || "·"}
            {v && pv?.ok ? <span style={prevOkChip} title={pv.titulo}>✓</span> : null}
          </td>
        );
      })}
    </tr>
    );
  };

  return (
    <div style={styles.column}>
      {resumen && <ResumenMovimientos {...resumen} money={(n) => money(n)} onCerrar={() => setResumen(null)} />}
      <Panel
        title="Calendario anual · la planilla de cash flow"
        abierto
        span="full"
        actions={
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px 2px 6px", borderRadius: 8, border: `2px solid ${selectedColor || "#cbd5e1"}`, background: selectedColor ? `${selectedColor}18` : "#f8fafc" }}>
              <span style={{ width: 12, height: 12, borderRadius: 3, background: selectedColor || "linear-gradient(90deg,#2563eb 50%,#059669 50%)", display: "inline-block" }} />
              <select style={{ ...styles.input, width: "auto", border: "none", background: "transparent", padding: 0, fontWeight: 700, color: selectedColor || "#334155" }} value={companyScope} onChange={(e) => setCompanyScope(e.target.value)}>
                <option value="__ALL__">Todas las empresas</option>
                {companyOptions.map((c) => (
                  <option key={c.value} value={c.value}>{c.short || c.value}</option>
                ))}
              </select>
            </div>
            <select style={{ ...styles.input, width: "auto" }} value={fiscalStartYear} onChange={(e) => setFiscalStartYear(Number(e.target.value))}>
              {fiscalYearOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                style={btnSecondary}
                title={monthMode ? "Mes anterior" : "Llevar la planilla al mes anterior"}
                onClick={() => moverMes(-1)}
              >
                ‹
              </button>
              <strong style={{ minWidth: 120, textAlign: "center", textTransform: "capitalize" }}>{months[idx]?.label}</strong>
              <button
                style={btnSecondary}
                title={monthMode ? "Mes siguiente" : "Llevar la planilla al mes siguiente"}
                onClick={() => moverMes(1)}
              >
                ›
              </button>
              <button
                style={btnSecondary}
                title="Llevar la planilla al día de hoy"
                onClick={irAHoy}
              >
                Hoy
              </button>
            </div>
            <button
              type="button"
              data-ver-programado={verProgramado ? "si" : "no"}
              title={verProgramado ? "Ocultar los cobros y pagos programados a futuro" : "Mostrar los cobros y pagos programados a futuro"}
              onClick={() => setVerProgramado((v) => !v)}
              style={{ ...btnSecondary, ...(verProgramado ? { background: "#f5f3ff", borderColor: "#a78bfa", color: "#5b21b6", fontWeight: 700 } : {}) }}
            >
              {verProgramado ? "◉ Programado: visible" : "○ Programado: oculto"}
            </button>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
              <input type="checkbox" checked={!monthMode} onChange={(e) => setMonthMode(!e.target.checked)} />
              Año completo
            </label>
            <button
              style={btnSecondary}
              onClick={() => setCollapsed(allCollapsed ? new Set() : new Set([...sections.map((s) => s.key), "uncl"]))}
            >
              {allCollapsed ? "Expandir todo" : "Minimizar todo"}
            </button>
            {onRowConfigChange && !soloLectura && (
              <button
                style={btnSecondary}
                title="Agrega un título grande nuevo a la planilla (ingreso o egreso). Después le ponés renglones con “+ renglón”."
                onClick={addSection}
              >
                + sección
              </button>
            )}
            <button
              style={btnSecondary}
              title={
                esCompacto
                  ? "Vuelve al ancho normal de las columnas"
                  : "Achica la columna Concepto y los días para que entre más planilla en la pantalla"
              }
              onClick={() => {
                setLabelW(esCompacto ? LABEL_W_DEFAULT : LABEL_W_COMPACT);
                setDayW(esCompacto ? DAY_W_DEFAULT : DAY_W_COMPACT);
              }}
            >
              {esCompacto ? "Ancho normal" : "Compacto"}
            </button>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }} title="Alto de las filas fijadas de arriba (totales, plata disponible, neto)">
              <span style={{ fontSize: 12, color: "#475569", marginRight: 2 }}>Filas fijadas</span>
              <button style={btnSecondary} disabled={totRowH <= TOT_ROW_H_MIN} onClick={() => setTotRowH((h) => Math.max(TOT_ROW_H_MIN, h - 4))} title="Achicar las filas fijadas">
                −
              </button>
              <button style={btnSecondary} disabled={totRowH >= TOT_ROW_H_MAX} onClick={() => setTotRowH((h) => Math.min(TOT_ROW_H_MAX, h + 4))} title="Agrandar las filas fijadas">
                +
              </button>
            </span>
            {(flags || []).length > 0 && (
              <button
                style={{ ...btnSecondary, borderColor: "#fca5a5", color: "#b91c1c", fontWeight: 700 }}
                title="Números marcados para revisar: tocá para verlos y saltar a cada uno"
                onClick={(ev) => {
                  ev.stopPropagation();
                  setFlagPanel({ x: ev.clientX, y: ev.clientY });
                }}
              >
                <BanderaRoja size={12} /> {(flags || []).length} para revisar
              </button>
            )}
            {hiddenRowList.length > 0 && (
              <button
                style={btnSecondary}
                title="Renglones que sacaste de la planilla: desde acá los devolvés"
                onClick={(ev) => {
                  ev.stopPropagation();
                  setHiddenMenu({ x: ev.clientX, y: ev.clientY });
                }}
              >
                Renglones ocultos ({hiddenRowList.length})
              </button>
            )}
          </div>
        }
      >
        <div style={{ ...styles.noticeBox, marginBottom: 10 }}>
          Tu planilla completa: secciones y renglones fijos, días en columnas (scroll ←→). Tocá cualquier
          celda para <strong>cargar</strong> en ese día/renglón, y <strong>botón derecho</strong> sobre un
          número (o sobre el nombre del renglón) para <strong>editar, corregir o borrar</strong>. El ancho de
          las columnas se cambia arrastrando el borde de “Concepto” o de los días (doble click vuelve al
          original), o de una con el botón <strong>“Compacto”</strong>. Si un nombre no entra se corta
          con “…” y se lee completo pasando el mouse por encima. Si un número <strong>no se entiende</strong>,
          botón derecho → <strong>Marcar para revisar</strong>: queda con bandera roja y recuadro rojo, y
          arriba aparece el contador de todo lo que está marcado. Lo que aún no está clasificado cae en <strong>“Sin clasificar”</strong>: ahí, con
          <strong> botón derecho → Vincular</strong>, la plata que entró se engancha a un <strong>trabajo</strong> y
          la que salió a un <strong>proveedor</strong> (y a la factura de compra que cancela).
          Para <strong>corregir algo mal cargado</strong>: botón derecho sobre el número →
          <strong> Mover a…</strong>, y después botón derecho en el casillero correcto →
          <strong> Mover aquí</strong>.
        </div>

        {/* LEYENDA. El fondo dice DE QUE EMPRESA es y el borde dice QUE PASA con ese monto: son dos
            informaciones distintas y por eso no pueden usar el mismo recurso visual. */}
        <div
          style={{
            display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14,
            padding: "7px 10px", marginBottom: 10, borderRadius: 8,
            border: "1px solid #e2e8f0", background: "#fff", fontSize: 11, color: "#475569",
          }}
        >
          <span style={{ fontWeight: 800, color: "#0f172a" }}>Fondo = empresa</span>
          {companyOptions.map((c) => (
            <span key={c.value} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 16, height: 12, borderRadius: 3, background: c.soft || "#f1f5f9", border: "1px solid #cbd5e1", display: "inline-block" }} />
              {c.short || c.value}
            </span>
          ))}
          <span style={{ width: 1, height: 16, background: "#e2e8f0" }} />
          <span style={{ fontWeight: 800, color: "#0f172a" }}>Borde = qué pasa con el monto</span>
          {CALENDAR_MARK_COLORS.map((c) => (
            <span key={c.id} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 16, height: 12, borderRadius: 3, border: `3px solid ${c.hex}`, display: "inline-block" }} />
              {c.label}
            </span>
          ))}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 16, height: 12, borderRadius: 3, border: "2px solid #dc2626", display: "inline-block" }} />
            <BanderaRoja /> Revisar esto
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 16, height: 12, borderRadius: 3, border: "3px dashed #0f172a", display: "inline-block" }} />
            Lo que estás moviendo
          </span>
          <span style={{ width: 1, height: 16, background: "#e2e8f0" }} />
          <span style={{ fontWeight: 800, color: "#0f172a" }}>Días</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 16, height: 12, borderRadius: 3, background: "#ef4444", display: "inline-block" }} />
            Sábado o domingo
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 16, height: 12, borderRadius: 3, background: "#b91c1c", display: "inline-block" }} />
            Feriado
          </span>
        </div>

        {movingFrom && (
          <div
            style={{
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10,
              padding: "7px 10px", marginBottom: 10, borderRadius: 8,
              border: "2px dashed #0f172a", background: "#f8fafc", fontSize: 12, color: "#0f172a",
            }}
          >
            <span>
              Estás moviendo <strong>{movingFrom.ids.length === 1 ? "1 movimiento" : `${movingFrom.ids.length} movimientos`}</strong>{" "}
              de <strong>{movingFrom.label}</strong>. Botón derecho en el casillero correcto →{" "}
              <strong>Mover aquí</strong>.
            </span>
            <button style={btnSecondary} onClick={() => setMovingFrom(null)}>Cancelar</button>
          </div>
        )}
        <div
          ref={wrapRef}
          onScroll={onScrollPlanilla}
          style={{
            // INMOVILIZAR PANELES (Nicolas, 2026-10-06): desde la fila de fechas hasta el neto negro
            // quedan FIJOS arriba al bajar por la planilla, como en Excel. Para eso el bloque tiene
            // que tener scroll propio (position:sticky se pega al contenedor que scrollea): ocupa el
            // alto de la pantalla y adentro se baja por los renglones. Reemplaza el pedido del
            // 2026-08-31 de "no bajar en el bloque", que dejaba esas filas sin fijar.
            overflow: "auto",
            maxHeight: "calc(100vh - 150px)",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            borderTop: `3px solid ${selectedColor || "#cbd5e1"}`,
            ["--cal-label-w" as any]: `${labelW}px`,
            ["--cal-day-w" as any]: `${dayWEfectivo}px`,
          } as React.CSSProperties}
        >
          {/* tableLayout "fixed" + colgroup: sin esto el ancho de la columna lo decide el texto más
              largo (con white-space: nowrap el navegador ignora width/max-width en una tabla auto) y
              un concepto largo se comía media pantalla. Acá el ancho lo mandan las dos variables CSS. */}
          <style>{ESTILO_CELDAS}</style>
          <table className="planilla-calendario" style={{ borderCollapse: "collapse", fontSize: 12, whiteSpace: "nowrap", tableLayout: "fixed" }}>
            <colgroup>
              <col style={labelColWidth} />
              {visibleDayCols.map((c) => (
                <col key={`col-${c.iso}`} style={dayColWidth} />
              ))}
            </colgroup>
            <thead>
              <tr ref={monthRowRef}>
                <th
                  style={{
                    ...thStickyCorner,
                    top: 0,
                    zIndex: 6,
                    boxShadow: selectedColor
                      ? `inset 4px 0 0 ${selectedColor}, inset 0 -1px 0 #e2e8f0`
                      : "inset 0 -1px 0 #e2e8f0",
                  }}
                >
                  Concepto
                  <span
                    onMouseDown={(ev) => startResize(ev, "label")}
                    onDoubleClick={() => setLabelW(LABEL_W_DEFAULT)}
                    title="Arrastrá para achicar o agrandar la columna · doble click vuelve al ancho original"
                    style={resizeHandle}
                  />
                </th>
                {visibleMonths.map((m) => {
                  const mi = months.indexOf(m);
                  const span = visibleDayCols.filter((c) => c.monthIdx === mi).length;
                  if (span === 0) return null;
                  return (
                    <th key={`m-${mi}`} colSpan={span} style={{ ...thMonth, top: 0 }}>
                      {m.label}
                    </th>
                  );
                })}
              </tr>
              <tr ref={dayRowRef}>
                <th style={{ ...thStickyCorner, top: monthRowH, zIndex: 6, boxShadow: "inset 0 -1px 0 #e2e8f0" }}></th>
                {visibleDayCols.map((c) => (
                  <th
                    key={`d-${c.iso}`}
                    ref={c.iso === today ? todayCellRef : undefined}
                    title={[
                      c.iso === today ? "Hoy" : "",
                      diaNoHabil(c.iso)?.texto || "",
                      esInicioEjercicio(c.iso) ? `SALTO DE AÑO: empieza el ejercicio ${c.iso.slice(0, 4)}-${Number(c.iso.slice(0, 4)) + 1}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") || undefined}
                    style={{
                      ...(c.iso === today
                        ? { ...thDay, top: monthRowH, background: "#f59e0b", color: "#fff", fontWeight: 800 }
                        : diaNoHabil(c.iso)
                        ? { ...thDay, top: monthRowH, background: diaNoHabil(c.iso)!.color, color: "#fff", fontWeight: 700 }
                        : { ...thDay, top: monthRowH }),
                      ...(esInicioEjercicio(c.iso) ? { boxShadow: "inset 3px 0 0 #7c3aed" } : {}),
                    }}
                  >
                    {esInicioEjercicio(c.iso) && <span style={{ color: "#7c3aed", fontWeight: 900, marginRight: 1 }}>◆</span>}
                    {c.day}
                    <span
                      onMouseDown={(ev) => startResize(ev, "day")}
                      onDoubleClick={() => setDayW(DAY_W_DEFAULT)}
                      title="Arrastrá para achicar o agrandar los días · doble click vuelve al ancho original"
                      style={resizeHandle}
                    />
                  </th>
                ))}
              </tr>
              {/* ===== TOTALES INMOVILIZADOS ARRIBA =====
                  Van dentro del <thead> a propósito: son lo que se mira todo el tiempo, así que
                  quedan pegados abajo del encabezado de días y no se pierden al scrollear la planilla.
                  El `top` de cada fila se calcula con un contador porque la cantidad de filas cambia
                  (el desglose por empresa solo aparece con scope = Todas). */}
              {medido && (() => {
                let idx = 0;
                const nextTop = () => monthRowH + dayRowH + idx++ * totRowH;
                const rowSticky = (top: number) => ({
                  position: "sticky" as const,
                  top,
                  height: totRowH,
                  zIndex: 5,
                });
                const labelSticky = (top: number, bg: string) => ({
                  ...tdStickyLabel,
                  ...rowSticky(top),
                  left: 0,
                  zIndex: 7,
                  background: bg,
                  borderBottom: "1px solid #e2e8f0",
                });
                // Vista de UNA sola seccion (el reflejo de cobranzas): los totales generales no
                // aplican -- serian los de toda la planilla. Va un unico total de la seccion.
                if (onlySection === "cobranzas") {
                  const top = nextTop();
                  return (
                    <tr>
                      <td style={{ ...labelSticky(top, "#ecfdf5"), fontWeight: 800, color: "#065f46" }}>
                        TOTAL COBRANZAS
                      </td>
                      {visibleDayCols.map((c) => (
                        <td key={`tcob-${c.iso}`} style={{ ...tdCell, ...rowSticky(top), fontWeight: 700, background: "#ecfdf5", ...hi(c.iso) }}>
                          {bnCell(agg.cobranzaByDateB, agg.cobranzaByDateN, c.iso, false)}
                        </td>
                      ))}
                    </tr>
                  );
                }
                return (
                  <>
                    {/* ===== PLATA DISPONIBLE por empresa (banco / efectivo blanco / negro) =====
                        Van arriba de todo y quedan fijas: es lo primero que se mira para decidir un
                        pago. Mismo dato que el tablero del encabezado, pero dia por dia. */}
                    {(billeteraDiaria || [])
                      .filter((emp) => companyScope === "__ALL__" || emp.company === companyScope)
                      .flatMap((emp) => {
                        // Los bancos de la empresa, en filas separadas. Se juntan de todos los dias
                        // porque una cuenta puede aparecer recien a mitad del ejercicio.
                        const cuentas = Array.from(
                          new Set(
                            visibleDayCols.flatMap((c) => (emp.byDay[c.iso]?.bancos || []).map((b) => b.bank))
                          )
                        ).sort((a, b) => a.localeCompare(b));
                        const filasBanco = (cuentas.length ? cuentas : ["Banco"]).map((cuenta) => ({
                          sub: cuenta,
                          campo: "banco" as const,
                          cuenta,
                          bg: emp.soft,
                          color: "#0f172a",
                        }));
                        return ([
                          ...filasBanco,
                          { sub: "Efectivo blanco", campo: "efectivoBlanco" as const, bg: emp.soft, color: "#0f172a" },
                          // El NEGRO va en oscuro a proposito, como en el tablero de arriba.
                          { sub: "Efectivo negro", campo: "efectivoNegro" as const, bg: "#1f2937", color: "#fde68a" },
                        ]).map((linea) => {
                          const top = nextTop();
                          const kp = `bil-${emp.company}-${linea.campo}-${(linea as any).cuenta || ""}`;
                          return (
                            <tr key={kp}>
                              <td
                                style={{
                                  ...labelSticky(top, linea.bg),
                                  fontWeight: 800,
                                  color: linea.color,
                                  borderLeft: `4px solid ${emp.color}`,
                                }}
                                title={`${emp.short} · ${linea.sub}`}
                              >
                                {emp.short} · {linea.sub}
                              </td>
                              {visibleDayCols.map((c) => {
                                const cuenta = (linea as any).cuenta as string | undefined;
                                const dia = emp.byDay[c.iso];
                                const v = cuenta
                                  ? dia?.bancos?.find((b) => b.bank === cuenta)?.saldo || 0
                                  : dia?.[linea.campo] || 0;
                                // Lo programado pega en la cuenta elegida (o la de por defecto). Sin bancos
                                // cargados, lo blanco de banco va a la unica fila "Banco".
                                const destinoFila = linea.campo === "banco" ? `banco:${cuentas.length ? cuenta : ""}` : linea.campo;
                                const delta =
                                  impactoAcumulado(emp.company, c.iso, destinoFila) +
                                  (linea.campo === "banco" && cuenta === filasBanco[0]?.cuenta && destinoFila !== "banco:" ? impactoAcumulado(emp.company, c.iso, "banco:") : 0);
                                filasBilletera.current.set(kp, { company: emp.company, campo: linea.campo, cuenta, short: emp.short, sub: linea.sub });
                                return (
                                  <td
                                    key={`${kp}-${c.iso}`}
                                    style={{
                                      ...tdCell,
                                      ...rowSticky(top),
                                      fontWeight: 700,
                                      background: linea.bg,
                                      color: v < 0 ? "#dc2626" : linea.color,
                                      ...hi(c.iso),
                                      ...estiloCelda("billetera", kp, c.iso),
                                    }}
                                    onContextMenu={(ev) =>
                                      openCellMenu(ev, `${emp.short} · ${linea.sub}`, c.iso, "billetera", kp, () => false)
                                    }
                                  >
                                    {marcasDeCelda("billetera", kp, c.iso)}
                                    {conEstimado(v ? money(v) : "\u00b7", v, delta, `Plata disponible si se cobra y se paga lo programado hasta este día. Es una estimación.`)}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        });
                      })}
                    {([
                      { lbl: "NETO DÍA · BLANCO", inc: agg.incB, egr: agg.egrB, bg: "#e2e8f0", kp: "ndb", pInc: estim.incB, pEgr: estim.egrB },
                      { lbl: "NETO DÍA · NEGRO", inc: agg.incN, egr: agg.egrN, bg: "#cbd5e1", kp: "ndn", pInc: estim.incN, pEgr: estim.egrN },
                    ] as const).map((row) => {
                      const top = nextTop();
                      return (
                        <tr key={row.kp}>
                          <td style={{ ...labelSticky(top, row.bg), fontWeight: 900 }}>{row.lbl}</td>
                          {visibleDayCols.map((c) => {
                            const v = (row.inc.get(c.iso) || 0) - (row.egr.get(c.iso) || 0);
                            const delta = (row.pInc.get(c.iso) || 0) - (row.pEgr.get(c.iso) || 0);
                            return <td key={`${row.kp}-${c.iso}`} style={{ ...tdCell, ...rowSticky(top), fontWeight: 900, background: row.bg, color: v > 0 ? "#0f172a" : v < 0 ? "#dc2626" : "#94a3b8", ...hi(c.iso) }}>{conEstimado(v ? money(v) : "·", v, delta)}</td>;
                          })}
                        </tr>
                      );
                    })}
                    {/* Los COSTOS FIJOS / VARIABLES estaban acá como filas fijas del encabezado y se
                        sacaron (Nicolas, 2026-08-28): "no es un monto que quiera ver constantemente".
                        Comían pantalla en todo momento. El dato no se pierde: sigue en la solapa
                        Costos y en las pills F/V que lleva cada renglón. */}
                  </>
                );
              })()}
            </thead>
            {medido && (
            <tbody>
              {/* TOTALES. Van DEBAJO de los netos y NO se inmovilizan (Nicolas, 2026-08-29): lo que
                  queda fijo arriba es la fecha, los bancos, el efectivo y los netos. Los totales se
                  miran cuando uno llega hasta ellos, no todo el tiempo. */}
              <>
                    {([
                      { lbl: "TOTAL INGRESOS", b: agg.incB, n: agg.incN, compB: agg.compIncB, compN: agg.compIncN, isOut: false, bg: "#ecfdf5", kp: "ti", pB: estim.incB, pN: estim.incN },
                      { lbl: "TOTAL EGRESOS", b: agg.egrB, n: agg.egrN, compB: agg.compEgrB, compN: agg.compEgrN, isOut: true, bg: "#fef2f2", kp: "te", pB: estim.egrB, pN: estim.egrN },
                    ] as const).map((row) => {
                      return (
                        <React.Fragment key={row.kp}>
                          <tr>
                            <td style={{ ...tdStickyLabel, background: row.bg, fontWeight: 800, color: row.isOut ? "#991b1b" : "#065f46" }}>{row.lbl}</td>
                            {visibleDayCols.map((c) => {
                              return (
                                <td
                                  key={`${row.kp}-${c.iso}`}
                                  style={{ ...tdCell, fontWeight: 700, background: row.bg, ...hi(c.iso), ...estiloCelda("total", row.kp, c.iso) }}
                                  onContextMenu={(ev) => openCellMenu(ev, row.lbl, c.iso, "total", row.kp, () => false)}
                                >
                                  {marcasDeCelda("total", row.kp, c.iso)}
                                  {conEstimado(
                                    bnCell(row.b, row.n, c.iso, row.isOut),
                                    (row.b.get(c.iso) || 0) + (row.n.get(c.iso) || 0),
                                    (row.pB.get(c.iso) || 0) + (row.pN.get(c.iso) || 0)
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                          {/* Desglose por empresa (con su color) cuando se ven todas — el "×4" a la vista */}
                          {showByCompany &&
                            Array.from(new Set(Array.from(row.compB.keys()).concat(Array.from(row.compN.keys()))))
                              .sort((a, b) => a.localeCompare(b))
                              .map((company) => {
                                const meta = companyMeta.get(company);
                                const bMap = row.compB.get(company);
                                const nMap = row.compN.get(company);
                                if (!bMap && !nMap) return null;
                                if (![...visibleDayCols].some((c) => (bMap?.get(c.iso) || 0) !== 0 || (nMap?.get(c.iso) || 0) !== 0)) return null;
                                return (
                                  <tr key={`${row.kp}-${company}`}>
                                    <td style={{ ...tdStickyLabel, background: row.bg, paddingLeft: 30, fontWeight: 700, fontSize: 11 }}>
                                      <span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 2, background: meta?.color || "#64748b", marginRight: 6 }} />
                                      {meta?.short || company}
                                    </td>
                                    {visibleDayCols.map((c) => (
                                      <td key={`${row.kp}-${company}-${c.iso}`} style={{ ...tdCell, fontSize: 11, background: row.bg, ...hi(c.iso) }}>
                                        {bnCell(bMap, nMap, c.iso, row.isOut)}
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                        </React.Fragment>
                      );
                    })}
              </>
              {sections.map((section) => {
                const isOut = section.dir === "out";
                const isCob = section.dynamic === "cobranzas";
                const isComerciales = section.key === "gastos_comerciales";
                const isHaberes = section.key === "haberes";
                const isCol = collapsed.has(section.key);
                return (
                  <React.Fragment key={section.key}>
                    <tr>
                      <td
                        onContextMenu={(ev) =>
                          openRowMenu(ev, "seccion", section.label, section.key, "__custom__", (e) =>
                            (e.conceptKey || "").startsWith(`custom:${section.key}:`)
                          )
                        }
                        title={
                          esSeccionPropia(section.key)
                            ? `${section.label} — click para minimizar; botón derecho para renombrar o borrar la sección`
                            : `${section.label} — click para minimizar / expandir`
                        }
                        style={{ ...tdStickyLabel, background: isOut ? "#fee2e2" : "#dcfce7", fontWeight: 800, color: isOut ? "#991b1b" : "#065f46", cursor: "pointer", userSelect: "none" }}
                        onClick={() => toggleCollapse(section.key)}
                      >
                        {isCol ? "▸ " : "▾ "}{section.label}
                      </td>
                      {visibleDayCols.map((c) => {
                        const realSec = (agg.secB.get(section.key)?.get(c.iso) || 0) + (agg.secN.get(section.key)?.get(c.iso) || 0);
                        const deltaSec = Math.abs(estim.porSeccion.get(section.key)?.get(c.iso) || 0);
                        const t = totalConEmpresa(agg.secCompany, section.key, c.iso, bnCell(agg.secB.get(section.key), agg.secN.get(section.key), c.iso, isOut));
                        t.contenido = conEstimado(t.contenido, realSec, deltaSec);
                        return (
                          <td key={`sh-${section.key}-${c.iso}`} title={t.titulo} style={{ ...tdCell, fontWeight: 700, background: isOut ? "#fee2e2" : "#dcfce7", ...t.style, ...hi(c.iso) }}>
                            {t.contenido}
                          </td>
                        );
                      })}
                    </tr>
                    {!isCol && (isCob
                      ? cobranzaRows.map(({ title, drowB, drowN, falta, company, prevs }) => {
                          // El trabajo es de UNA empresa, asi que se pinta la fila entera con su
                          // color. Si la fila no vino de un trabajo (cobranza suelta), se cae al
                          // tinte por dia segun quien puso la plata.
                          const tinte = company ? tinteDeEmpresa(company) : undefined;
                          const fondo = tinte || "#f8fafc";
                          // itemKey propio por trabajo: antes iba "" y TODAS las filas de la seccion
                          // compartian la misma clave de bandera (se pisaban entre si).
                          const cobKey = `cob:${title}`;
                          return (
                          <tr key={`cob-${title}`} style={{ background: fondo }}>
                            <td
                              onContextMenu={(ev) =>
                                openRowMenu(ev, "cobranza", title, section.key, cobKey, (e) => isCobranzaEntry(e) && sameTitle(e, title))
                              }
                              title={falta ? `${title} — falta ${falta}` : title}
                              style={{
                                ...tdStickyLabel, background: fondo, paddingLeft: 38, fontWeight: 400, color: "#475569",
                                // "falta cobrar" ya no se come el fondo: queda como barra a la izquierda.
                                boxShadow: falta ? "inset 3px 0 0 #f59e0b" : undefined,
                              }}
                            >
                              {title}
                              {falta ? <span style={alertPill} title={`Falta para cerrar: ${falta}`}>⚠ falta {falta}</span> : null}
                            </td>
                            {visibleDayCols.map((c) => {
                              const empCob = tinte
                                ? { style: { background: tinte } as React.CSSProperties, detalle: "" }
                                : fondoEmpresa(title, c.iso);
                              // Cobro PREVISTO del dia: violeta (estimado) o rojo (inamovible), con "≈".
                              // No suma en ningun total: es solo la fecha en que se espera cobrar.
                              const pv = prevs?.get(c.iso);
                              const hayReal = !!(drowB.get(c.iso) || drowN.get(c.iso));
                              const pvColor = pv ? ESTADO_COBRO[pv.estado] : null;
                              const pvTexto = pv
                                ? [pv.monto ? money(pv.monto) : "", pv.usd ? `U$S ${Math.round(pv.usd).toLocaleString("es-AR")}` : ""].filter(Boolean).join(" + ")
                                : "";
                              const pvTitulo = pv
                                ? `Cobro ${pv.estado === "inamovible" ? "INAMOVIBLE" : "ESTIMADO"} ${pvTexto} — todavía no entró, no suma. Click derecho: "Ya se cobró".`
                                : "";
                              return (
                              <td
                                key={`cob-${title}-${c.iso}`}
                                onContextMenu={(ev) =>
                                  openCellMenu(ev, title, c.iso, section.key, cobKey, (e) => isCobranzaEntry(e) && sameTitle(e, title))
                                }
                                title={[pvTitulo, empCob.detalle].filter(Boolean).join(" · ") || undefined}
                                style={{
                                  ...tdCell, ...fondoNoHabil(c.iso), ...(empCob.style || {}), ...hi(c.iso), ...estiloCelda(section.key, cobKey, c.iso),
                                  ...(pvColor && !hayReal ? { background: pvColor.bg, color: pvColor.fg, fontStyle: "italic", fontWeight: 600 } : {}),
                                }}
                              >
                                {marcasDeCelda(section.key, cobKey, c.iso)}
                                {pv && !hayReal ? `≈ ${pvTexto}` : bnCell(drowB, drowN, c.iso, false)}
                                {pv && hayReal ? (
                                  <span style={{ ...prevOkChip, color: pvColor!.fg }} title={pvTitulo}>≈</span>
                                ) : null}
                              </td>
                              );
                            })}
                          </tr>
                          );
                        })
                      : section.items.filter((it) => !hiddenRows.has(it.key) && (!soloLectura || renglonConVinculo(it.key))).map((it) => {
                          const itLabel = labelOf(it.key, it.label);
                          const drow = agg.byConcept.get(it.key);
                          const ck = agg.conceptCostKind.get(it.key);
                          return (
                            <tr key={it.key}>
                              <td
                                onContextMenu={(ev) =>
                                  openRowMenu(ev, "fijo", itLabel, section.key, it.key, (e) => e.conceptKey === it.key)
                                }
                                title={itLabel}
                                style={{ ...tdStickyLabel, paddingLeft: 20, fontWeight: 500 }}
                              >
                                {itLabel}
                                {ck?.fijo && <span style={{ ...costChip, background: "#e0e7ff", color: "#3730a3" }} title="Costo fijo">F</span>}
                                {ck?.variable && <span style={{ ...costChip, background: "#fef3c7", color: "#92400e" }} title="Costo variable">V</span>}
                              </td>
                              {visibleDayCols.map((c) => {
                                const v = drow?.get(c.iso) || 0;
                                const emp = v ? fondoEmpresa(it.key, c.iso) : { style: undefined, detalle: "" };
                                // PREVISION del renglon (seguros): "≈ $X" mientras el debito del mes no
                                // haya caido. Cuando cae, manda el numero real y la prevision queda
                                // conciliada (✓). Nunca se muestran los dos: seria el mismo gasto dos veces.
                                const mesDeLaCelda = c.iso.slice(0, 7);
                                const previstoMes = prev.porMes.get(it.key)?.get(mesDeLaCelda) || 0;
                                const realMes = prev.realPorMes.get(it.key)?.get(mesDeLaCelda) || 0;
                                const estadoPrev = previstoMes > 0 ? estadoDePrevision(previstoMes, realMes) : null;
                                const previstoDia =
                                  estadoPrev === "pendiente" ? prev.porDia.get(it.key)?.get(c.iso) || 0 : prev.porDiaDoc.get(it.key)?.get(c.iso) || 0;
                                const mostrarPrev = !v && previstoDia > 0;
                                const colorPrev = mostrarPrev ? COLOR_PROGRAMADO[prev.estadoDia.get(`${it.key}|${c.iso}`) || ""] : undefined;
                                const fondoPrev = mostrarPrev ? fondoProgramado(it.key, c.iso) : {};
                                const quePrev = prev.detalle.get(`${it.key}|${c.iso}`) || "";
                                const tituloPrev = mostrarPrev
                                  ? `Previsión ${money(previstoDia)}${quePrev ? " · " + quePrev : ""} — lo que se viene, todavía sin débito. No suma al neto.`
                                  : v && estadoPrev === "conciliado"
                                    ? `✓ cubre la previsión del mes (${money(previstoMes)})`
                                    : v && estadoPrev === "parcial"
                                      ? `Se preveía ${money(previstoMes)} y en el mes cayó ${money(realMes)}`
                                      : v && estadoPrev === "excedido"
                                        ? `Se preveía ${money(previstoMes)} y en el mes cayó ${money(realMes)}`
                                        : "";
                                return (
                                  <td
                                    key={`${it.key}-${c.iso}`}
                                    onClick={() => openAdd(section.key, it.key, c.iso)}
                                    onContextMenu={(ev) =>
                                      openCellMenu(ev, itLabel, c.iso, section.key, it.key, (e) => e.conceptKey === it.key)
                                    }
                                    title={
                                      [tituloPrev, emp.detalle, (soloLectura ? "Click derecho: ver de dónde sale" : "Click: cargar en este día · Click derecho: editar / borrar")]
                                        .filter(Boolean)
                                        .join(" · ")
                                    }
                                    style={{ ...tdCell, cursor: "pointer", fontWeight: 600, color: v ? (isOut ? "#dc2626" : "#0f172a") : "#cbd5e1", ...fondoNoHabil(c.iso), ...(emp.style || {}), ...hi(c.iso), ...estiloCelda(section.key, it.key, c.iso), ...(mostrarPrev ? { ...previstaCell, ...(colorPrev ? { color: colorPrev } : {}), ...fondoPrev } : null) }}
                                  >
                                    {marcasDeCelda(section.key, it.key, c.iso)}
                                    {v ? money(v) : mostrarPrev ? `≈ ${money(previstoDia)}` : "+"}
                                    {v && estadoPrev === "conciliado" ? <span style={prevOkChip} title={tituloPrev}>✓</span> : null}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                    )}
                    {!isCol && isCob && !soloLectura && (
                      <tr>
                        <td style={{ ...tdStickyLabel, paddingLeft: 20, color: "#065f46" }}>
                          <button style={miniAdd} onClick={() => openAdd(section.key, "", visibleDayCols[0]?.iso || "")}>+ cargar cobranza</button>
                        </td>
                        {visibleDayCols.map((c) => <td key={`cobadd-${c.iso}`} style={{ ...tdCell, ...hi(c.iso) }}></td>)}
                      </tr>
                    )}
                    {!isCol && section.dynamic === "proveedores" && (() => {
                      // Grupos de costos (todos los del bloque, mas los que tengan plata y no esten) y
                      // debajo cada proveedor con movimiento en lo que se ve.
                      const prefijo = `${section.key}|`;
                      const conPlata = Array.from(agg.provDetail.keys()).filter((k) => k.startsWith(prefijo)).map((k) => k.slice(prefijo.length));
                      // Tambien los grupos que solo tienen pagos PROGRAMADOS (una cuota de un credito en un grupo nuevo).
                      const prefijoRenglon = `prov:${section.key}:`;
                      const conPrevision = Array.from(prev.titulosPorRenglon.keys()).filter((k) => k.startsWith(prefijoRenglon)).map((k) => k.slice(prefijoRenglon.length));
                      const claves = Array.from(new Set([...gruposCosto.map((g) => g.clave), ...conPlata, ...conPrevision]));
                      const tipoDe = (clave: string) => parseClaveGrupo(clave)?.tipo;
                      claves.sort((a, b) => (tipoDe(a) === tipoDe(b) ? (parseClaveGrupo(a)?.nombre || a).localeCompare(parseClaveGrupo(b)?.nombre || b) : tipoDe(a) === "fijo" ? -1 : 1));
                      return claves.map((clave) => {
                        const g = parseClaveGrupo(clave);
                        const k = `${prefijo}${clave}`;
                        const renglon = renglonProveedor(section.key as any, clave);
                        const conPago = agg.provDetail.get(k) || new Map<string, Map<string, number>>();
                        const provs = Array.from(new Set([...Array.from(conPago.keys()), ...Array.from(prev.titulosPorRenglon.get(renglon) || [])]))
                          .map((titulo) => [titulo, conPago.get(titulo) || new Map<string, number>()] as [string, Map<string, number>])
                          .filter(([titulo, drow]) => activeInView(drow) || previstoEnVista(`${renglon}|${titulo}`))
                          .sort((a, b) => a[0].localeCompare(b[0]));
                        return (
                          <React.Fragment key={k}>
                            <tr>
                              <td
                                style={{ ...tdStickyLabel, paddingLeft: 20, fontWeight: 600 }}
                                title={`${g ? g.nombre : "Sin grupo"} — click derecho: renombrar el grupo (se renombra en Grupos de costos)`}
                                onContextMenu={(ev) => {
                                  if (!onRenombrarGrupo || !g || soloLectura) return;
                                  ev.preventDefault();
                                  const nuevo = window.prompt(`Nuevo nombre para el grupo "${g.nombre}" (${g.tipo}):`, g.nombre);
                                  if (nuevo && nuevo.trim() && nuevo.trim() !== g.nombre) onRenombrarGrupo(clave, nuevo.trim());
                                }}
                              >
                                {g ? g.nombre : "Sin grupo"}
                                {g && (
                                  <span style={{ ...costChip, background: g.tipo === "fijo" ? "#e0e7ff" : "#fef3c7", color: g.tipo === "fijo" ? "#3730a3" : "#92400e" }} title={g.tipo === "fijo" ? "Costo fijo" : "Costo variable"}>
                                    {g.tipo === "fijo" ? "F" : "V"}
                                  </span>
                                )}
                              </td>
                              {visibleDayCols.map((c) => {
                                const hayPlata = !!(agg.provB.get(k)?.get(c.iso) || agg.provN.get(k)?.get(c.iso));
                                const t = totalConEmpresa(agg.grupoCompany, k, c.iso, hayPlata ? bnCell(agg.provB.get(k), agg.provN.get(k), c.iso, true) : <span style={{ color: "#cbd5e1" }}>+</span>);
                                return (
                                <td
                                  key={`${k}-${c.iso}`}
                                  onClick={() => openAdd(section.key, renglon, c.iso)}
                                  onContextMenu={(ev) => openCellMenu(ev, g ? g.nombre : "Sin grupo", c.iso, section.key, renglon, (e) => e.conceptKey === renglon)}
                                  title={soloLectura ? "Click derecho: ver de dónde sale" : "Click: cargar un pago a un proveedor de este grupo · Click derecho: editar / borrar"}
                                  style={{ ...tdCell, cursor: "pointer", fontWeight: 600, ...fondoNoHabil(c.iso), ...t.style, ...hi(c.iso), ...estiloCelda(section.key, renglon, c.iso) }}
                                >
                                  {marcasDeCelda(section.key, renglon, c.iso)}
                                  {t.contenido}
                                </td>
                                );
                              })}
                            </tr>
                            {provs.map(([titulo, drow]) =>
                              detailRow(titulo, drow, `${k}|${titulo}`, true, {
                                label: titulo,
                                sectionKey: section.key,
                                itemKey: renglon,
                                match: (e) => e.conceptKey === renglon && sameTitle(e, titulo),
                              }, `${renglon}|${titulo}`)
                            )}
                          </React.Fragment>
                        );
                      });
                    })()}
                    {!isCol && isComerciales &&
                      Array.from(agg.comisionDetail.entries())
                        .filter(([, drow]) => activeInView(drow))
                        .sort((a, b) => a[0].localeCompare(b[0]))
                        .map(([title, drow]) => detailRow(`Comisión · ${title}`, drow, `com-${title}`, true))}
                    {/* HABERES: una fila por empleado (del módulo Personal). Cargás el haber tocando el día. */}
                    {!isCol && isHaberes && (employeesInScope.length === 0 ? (
                      <tr>
                        <td style={{ ...tdStickyLabel, paddingLeft: 20, color: "#94a3b8", fontWeight: 400 }}>Sin empleados cargados en Personal</td>
                        {visibleDayCols.map((c) => <td key={`hab-empty-${c.iso}`} style={{ ...tdCell, ...hi(c.iso) }}></td>)}
                      </tr>
                    ) : employeesInScope.map((emp) => {
                      const kEmp = `${emp.company}|${emp.name}`;
                      const drow = agg.haberesPorEmpresa.get(kEmp);
                      const meta = companyMeta.get(emp.company);
                      const deEsta = (e: Entry) => e.conceptKey === `custom:haberes:${emp.name}` && e.company === emp.company;
                      return (
                        <tr key={`hab-${emp.company}-${emp.name}`}>
                          <td
                            onContextMenu={(ev) => openRowMenu(ev, "haberes", emp.name, "haberes", "__custom__", deEsta)}
                            onClick={() => onFichaPagoHaberes?.(emp.name, emp.company)}
                            title={`${emp.name} · click: ficha de pago de haberes`}
                            style={{ ...tdStickyLabel, paddingLeft: 20, fontWeight: 500, cursor: onFichaPagoHaberes ? "pointer" : undefined }}
                          >
                            {showByCompany && <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: meta?.color || "#64748b", marginRight: 6 }} />}
                            {emp.name}
                          </td>
                          {visibleDayCols.map((c) => {
                            const v = drow?.get(c.iso) || 0;
                            // Lo que falta pagar de su haber (Pagos programados), como en el resto: "≈" en el dia previsto.
                            const previsto = v ? 0 : prev.porDia.get(`custom:haberes:${emp.name}`)?.get(c.iso) || 0;
                            return (
                              <td
                                key={`hab-${emp.name}-${c.iso}`}
                                onClick={() =>
                                  soloLectura
                                    ? onFichaPagoHaberes?.(emp.name, emp.company)
                                    : !v && (onPagoHaber ? onPagoHaber(emp.name, emp.company, c.iso) : openAdd("haberes", "__custom__", c.iso, emp.name, emp.company))
                                }
                                onContextMenu={(ev) => openCellMenu(ev, emp.name, c.iso, "haberes", "__custom__", deEsta)}
                                title={
                                  v
                                    ? `${emp.name}: sueldo blanco (B) y negro (N). Click derecho: editar, pasar de blanco a negro, borrar o cargar otro pago`
                                    : previsto
                                    ? `Previsto: haber de ${emp.name} por pagar ≈ ${money(previsto)} (sale de su ficha de pago de haberes)`
                                    : `Click: cargar un pago a ${emp.name} · Click derecho: más opciones`
                                }
                                style={{ ...tdCell, cursor: "pointer", fontWeight: 600, color: v ? "#dc2626" : "#cbd5e1", ...hi(c.iso) }}
                              >
                                {v
                                  ? bnCell(
                                      agg.haberesPorEmpresaB.get(kEmp),
                                      agg.haberesPorEmpresaN.get(kEmp),
                                      c.iso,
                                      true
                                    )
                                  : previsto
                                  ? <span style={{ color: "#94a3b8", fontWeight: 500 }}>≈{money(previsto)}</span>
                                  : "+"}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    }))}
                    {/* Renglones PROPIOS de esta sección: los declarados (existen aunque estén vacíos,
                        para poder cargarles) más los que ya tienen plata. Botón derecho: renombrar / borrar. */}
                    {!isCol &&
                      customRowsOfSection(section.key)
                        // HABERES: el renglón de un empleado de Personal ya se dibuja arriba (con su
                        // blanco y negro, que leen esta misma plata). Si se repitiera acá como renglón
                        // propio, el empleado aparecería dos veces (Nicolas, 2026-10-06).
                        .filter(
                          (fila) =>
                            !isHaberes ||
                            !employeesInScope.some(
                              (emp) => emp.name.trim().toLowerCase() === fila.label.trim().toLowerCase()
                            )
                        )
                        .map((fila) => {
                          const drow = agg.customRows.get(section.key)?.get(fila.label) || new Map<string, number>();
                          const filaCk = `custom:${section.key}:${fila.label}`;
                          // SOLO PARA VER: el renglon existe porque una solapa lo alimenta (plata o pago
                          // programado). Uno declarado y vacio era de la planilla vieja: no se ve.
                          if (soloLectura) {
                            if (!activeInView(drow) && !previstoEnVista(filaCk)) return null;
                            return detailRow(fila.label, drow, `cst-${section.key}-${fila.label}`, isOut, {
                              label: fila.label,
                              sectionKey: section.key,
                              itemKey: "__custom__",
                              match: (e) => e.conceptKey === filaCk,
                              rowKind: "custom",
                            }, filaCk);
                          }
                          // Un renglón declarado se muestra SIEMPRE (aunque no tenga movimientos este
                          // mes): es el lugar donde el usuario quiere cargar. Uno suelto, solo si tiene.
                          if (!fila.declarado && !activeInView(drow)) return null;
                          // Renglón PROPIO (✎) = lo creó alguien en la planilla y no sale de ninguna
                          // solapa. Lleva la D: hay que encontrarle su lugar en el sistema o quitarlo.
                          return detailRow(`✎ ${fila.label} · (D) renglón propio, sin vínculo con ninguna solapa: decidir dónde va o quitarlo`, drow, `cst-${section.key}-${fila.label}`, isOut, {
                            label: fila.label,
                            sectionKey: section.key,
                            itemKey: "__custom__",
                            match: (e) => e.conceptKey === `custom:${section.key}:${fila.label}`,
                            rowKind: "custom",
                          });
                        })
                        .filter(Boolean)}
                    {/* Agregar un renglón propio a esta sección. Solo pide el NOMBRE: el renglón queda
                        creado y vacío, y la plata se carga tocando el día que corresponda. */}
                    {!isCol && !isCob && onRowConfigChange && !soloLectura && (
                      <tr>
                        <td style={{ ...tdStickyLabel, paddingLeft: 20 }}>
                          <button style={miniAdd} title="Crea un renglón nuevo en esta sección (vacío). Después tocás el día para cargarle plata." onClick={() => addExtraRow(section.key)}>+ renglón</button>
                        </td>
                        {visibleDayCols.map((c) => <td key={`cadd-${section.key}-${c.iso}`} style={{ ...tdCell, ...hi(c.iso) }}></td>)}
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {/* PAGOS PROGRAMADOS: ya no tienen bloque propio (Nicolas, 2026-10-20). Cada uno va en el renglon de su
                  proveedor o de su seccion, con el color de su estado (carril de prevision: no suma). */}
              {/* SIN CLASIFICAR */}
              {!onlySection && agg.unclDetail.size > 0 && (
                <>
                  <tr>
                    <td style={{ ...tdStickyLabel, background: "#e2e8f0", fontWeight: 800, color: "#b91c1c", boxShadow: "inset 4px 0 0 #dc2626" }}>
                      <span style={{ cursor: "pointer" }} onClick={() => toggle("uncl")}>
                        {expanded.has("uncl") ? "▾ " : "▸ "}SIN CLASIFICAR · falta ubicar (D)
                      </span>
                      {suggestedCount > 0 && !soloLectura && (
                        <button
                          style={{ ...miniAdd, marginLeft: 8, borderColor: "#a78bfa", background: "#f5f3ff", color: "#5b21b6" }}
                          title="Clasifica automáticamente la mecánica bancaria conocida (impuestos, IVA, comisiones, sellos, intereses, tarjeta)"
                          onClick={applyBankSuggestions}
                        >
                          🧠 Clasificar {suggestedCount} sugeridos
                        </button>
                      )}
                    </td>
                    {visibleDayCols.map((c) => {
                      const v = agg.unclByDate.get(c.iso) || 0;
                      return (
                        <td key={`unclh-${c.iso}`} style={{ ...tdCell, background: "#e2e8f0", fontWeight: 700, color: v > 0 ? "#0f172a" : v < 0 ? "#dc2626" : "#e2e8f0", ...hi(c.iso) }}>
                          {v ? money(Math.abs(v)) : "·"}
                        </td>
                      );
                    })}
                  </tr>
                  {expanded.has("uncl") &&
                    Array.from(agg.unclDetail.entries()).filter(([, drow]) => activeInView(drow)).sort((a, b) => a[0].localeCompare(b[0])).map(([title, drow]) => {
                      const ids = agg.unclBankIds.get(title) || [];
                      return (
                        <tr key={`uncl-${title}`} style={{ background: "#f1f5f9" }}>
                          <td
                            onContextMenu={(ev) =>
                              openRowMenu(ev, "uncl", title, "", "", (e) => sameTitle(e, title) && !e.conceptKey && !isCobranzaEntry(e))
                            }
                            title={title}
                            style={{ ...tdStickyLabel, background: "#f1f5f9", paddingLeft: 24 }}
                          >
                            <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, overflow: "hidden" }}>
                              {(() => {
                                const tot = agg.unclTitleTotal.get(title) || 0;
                                return (
                                  <span style={{ fontWeight: 400, color: "#475569" }}>
                                    {title}{ids.length > 1 ? ` · ${ids.length} mov.` : ""}
                                    {" "}
                                    <strong style={{ color: tot > 0 ? "#0f172a" : tot < 0 ? "#dc2626" : "#94a3b8" }}>
                                      ({tot > 0 ? "ingreso" : "egreso"} {money(Math.abs(tot))})
                                    </strong>
                                  </span>
                                );
                              })()}
                              {ids.length > 0 && (() => {
                                const sug = suggestCalendarConcept(title);
                                const label = sug === "__interno__" ? "Cuenta corriente (no cuenta como ingreso/egreso)" : CALENDAR_ITEM_INDEX[sug || ""]?.label;
                                return sug && label && !soloLectura ? (
                                  <button
                                    style={{ ...miniAdd, borderColor: "#a78bfa", background: "#f5f3ff", color: "#5b21b6", textAlign: "left" }}
                                    title="Aplicar la clasificación sugerida"
                                    onClick={() => onAssignConcept(ids, sug)}
                                  >
                                    🧠 → {label}
                                  </button>
                                ) : null;
                              })()}
                              {ids.length > 0 && (
                                <span style={{ fontSize: 10, color: "#a16207" }}>
                                  botón derecho → Vincular
                                </span>
                              )}
                            </div>
                          </td>
                          {visibleDayCols.map((c) => {
                            const v = drow.get(c.iso) || 0;
                            return (
                              <td
                                key={`uncl-${title}-${c.iso}`}
                                onContextMenu={(ev) =>
                                  openCellMenu(ev, title, c.iso, "", "", (e) => sameTitle(e, title) && !e.conceptKey && !isCobranzaEntry(e))
                                }
                                style={{ ...tdCell, color: v > 0 ? "#0f172a" : v < 0 ? "#dc2626" : "#e2e8f0", ...hi(c.iso) }}
                              >
                                {v ? money(Math.abs(v)) : "·"}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                </>
              )}

              {/* ===== CUENTA CORRIENTE: los movimientos internos (entre cuentas propias, entre las dos
                   empresas, pasajes $↔U$S). NO son ingreso ni egreso: es plata que se mueve de un
                   bolsillo propio a otro. Se muestran acá con su saldo del día. ===== */}
              {/* ===== FACTURACION. Se ve, no suma. La factura es REGISTRO: la plata se mueve con el
                   cobro y con el pago. Si sumara, cada peso se contaria dos veces. ===== */}
              {/* FACTURACIÓN: fuera de la planilla (Nicolas, 2026-10-06): "la facturación no debería
                  figurar en el cash flow, solo plata". La factura es registro; la plata entra con el
                  cobro y sale con el pago. Se sigue viendo en Facturación y cobranzas y en Compras. */}
              {false && !onlySection && agg.facturaDetail.size > 0 && (
                <>
                  <tr>
                    <td style={{ ...tdStickyLabel, background: "#eef2ff", fontWeight: 800, color: "#3730a3" }}>
                      🧾 FACTURACIÓN <span style={{ fontWeight: 400 }}>· registro, no mueve plata</span>
                    </td>
                    {visibleDayCols.map((c) => {
                      const v = agg.facturaByDate.get(c.iso) || 0;
                      return (
                        <td key={`facth-${c.iso}`} style={{ ...tdCell, background: "#eef2ff", fontWeight: 700, color: v ? "#3730a3" : "#c7d2fe", ...hi(c.iso) }}>
                          {v ? money(Math.abs(v)) : "·"}
                        </td>
                      );
                    })}
                  </tr>
                  {Array.from(agg.facturaDetail.entries()).filter(([, drow]) => activeInView(drow)).sort((a, b) => a[0].localeCompare(b[0])).map(([title, drow]) => (
                    <tr key={`fact-${title}`} style={{ background: "#f8fafc" }}>
                      <td
                        onContextMenu={(ev) =>
                          openRowMenu(ev, "texto", title, "", "", (e) => e.conceptKey === "__facturacion__" && sameTitle(e, title))
                        }
                        title={title}
                        style={{ ...tdStickyLabel, background: "#f8fafc", paddingLeft: 24, fontWeight: 400, color: "#4338ca" }}
                      >
                        🧾 {title}
                      </td>
                      {visibleDayCols.map((c) => {
                        const v = drow.get(c.iso) || 0;
                        return (
                          <td
                            key={`fact-${title}-${c.iso}`}
                            onContextMenu={(ev) =>
                              openCellMenu(ev, title, c.iso, "", "", (e) => e.conceptKey === "__facturacion__" && sameTitle(e, title))
                            }
                            style={{ ...tdCell, color: v ? "#4338ca" : "#e2e8f0", ...hi(c.iso) }}
                          >
                            {v ? money(Math.abs(v)) : "·"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </>
              )}

              {!onlySection && agg.internoDetail.size > 0 && (
                <>
                  <tr>
                    <td style={{ ...tdStickyLabel, background: "#f1f5f9", fontWeight: 800, color: "#475569" }}>
                      ↔ CUENTA CORRIENTE <span style={{ fontWeight: 400 }}>· movimientos internos (no cuentan como ingreso/egreso)</span>
                    </td>
                    {visibleDayCols.map((c) => {
                      const v = agg.internoByDate.get(c.iso) || 0;
                      return (
                        <td key={`inth-${c.iso}`} style={{ ...tdCell, background: "#f1f5f9", fontWeight: 700, color: v ? "#475569" : "#cbd5e1", ...hi(c.iso) }}>
                          {v ? money(Math.abs(v)) : "·"}
                        </td>
                      );
                    })}
                  </tr>
                  {Array.from(agg.internoDetail.entries()).filter(([, drow]) => activeInView(drow)).sort((a, b) => a[0].localeCompare(b[0])).map(([title, drow]) => (
                    <tr key={`int-${title}`} style={{ background: "#f8fafc" }}>
                      <td
                        onContextMenu={(ev) =>
                          openRowMenu(ev, "texto", title, "", "", (e) => e.conceptKey === "__interno__" && sameTitle(e, title))
                        }
                        title={title}
                        style={{ ...tdStickyLabel, background: "#f8fafc", paddingLeft: 24, fontWeight: 400, color: "#64748b" }}
                      >
                        ↔ {title}
                      </td>
                      {visibleDayCols.map((c) => {
                        const v = drow.get(c.iso) || 0;
                        return (
                          <td
                            key={`int-${title}-${c.iso}`}
                            onContextMenu={(ev) =>
                              openCellMenu(ev, title, c.iso, "", "", (e) => e.conceptKey === "__interno__" && sameTitle(e, title))
                            }
                            style={{ ...tdCell, color: v ? "#64748b" : "#e2e8f0", ...hi(c.iso) }}
                          >
                            {v ? money(Math.abs(v)) : "·"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </>
              )}

              {/* ===== MOVIMIENTOS EN U$S (nunca se suman con pesos) ===== */}
              {!onlySection && agg.usdDetail.size > 0 && (
                <>
                  <tr>
                    <td style={{ ...tdStickyLabel, background: "#e0f2fe", fontWeight: 800, color: "#075985" }}>
                      <span style={usdPill}>U$S</span> MOVIMIENTOS EN DÓLARES
                      {bnaCompra ? ` · compra BNA $${bnaCompra.toLocaleString("es-AR")}` : ""}
                    </td>
                    {visibleDayCols.map((c) => {
                      const v = agg.usdByDate.get(c.iso) || 0;
                      return (
                        <td key={`usdh-${c.iso}`} style={{ ...tdCell, background: "#e0f2fe", fontWeight: 700, color: v > 0 ? "#0f172a" : v < 0 ? "#dc2626" : "#cbd5e1", ...hi(c.iso) }}>
                          {v ? money(Math.abs(v), "USD") : "·"}
                        </td>
                      );
                    })}
                  </tr>
                  {Array.from(agg.usdDetail.entries()).filter(([, drow]) => activeInView(drow)).sort((a, b) => a[0].localeCompare(b[0])).map(([title, drow]) => {
                    const tot = agg.usdTitleTotal.get(title) || 0;
                    const pesos = Math.abs(tot) * (bnaCompra || 0);
                    return (
                      <tr key={`usd-${title}`} style={{ background: "#f0f9ff" }}>
                        <td
                          onContextMenu={(ev) =>
                            openRowMenu(ev, "texto", title, "", "", (e) => e.currency === "USD" && sameTitle(e, title))
                          }
                          title={title}
                          style={{ ...tdStickyLabel, background: "#f0f9ff", paddingLeft: 24 }}
                        >
                          <span style={usdPill}>U$S</span> {title}{" "}
                          <strong style={{ color: tot > 0 ? "#0f172a" : "#dc2626" }}>
                            ({tot > 0 ? "ingreso" : "egreso"} {money(Math.abs(tot), "USD")})
                          </strong>
                          {bnaCompra ? <span style={{ color: "#64748b" }}> (≈ {money(pesos)})</span> : null}
                        </td>
                        {visibleDayCols.map((c) => {
                          const v = drow.get(c.iso) || 0;
                          return (
                            <td
                              key={`usd-${title}-${c.iso}`}
                              onContextMenu={(ev) =>
                                openCellMenu(ev, title, c.iso, "", "", (e) => e.currency === "USD" && sameTitle(e, title))
                              }
                              style={{ ...tdCell, color: v > 0 ? "#0f172a" : v < 0 ? "#dc2626" : "#e2e8f0", ...hi(c.iso) }}
                            >
                              {v ? money(Math.abs(v), "USD") : "·"}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </>
              )}

            </tbody>
            )}
          </table>
        </div>
      </Panel>

      {flagPanel && (
        <QuickMenu x={flagPanel.x} y={flagPanel.y} onClose={() => setFlagPanel(null)}>
          <QuickMenuTitle>Marcados para revisar ({(flags || []).length})</QuickMenuTitle>
          {(flags || [])
            .slice()
            .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
            .map((f) => {
              const [yy, mm, dd] = (f.date || "").split("-");
              return (
                <div key={f.id} style={{ padding: "4px 8px", borderBottom: "1px solid #f1f5f9" }}>
                  <div style={{ fontWeight: 600, fontSize: 12 }}>
                    <BanderaRoja />
                    {f.label} · {dd}/{mm}/{yy}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748b", marginBottom: 2 }}>marcó {f.createdBy}</div>
                  {onSetFlagNote && (
                    <input
                      defaultValue={f.note}
                      placeholder="¿Qué no se entiende? (opcional)"
                      style={{
                        width: "100%", fontSize: 11, padding: "2px 4px", borderRadius: 4,
                        border: "1px solid #cbd5e1", background: "#fff", color: "inherit",
                      }}
                      onBlur={(ev) => onSetFlagNote(f.id, ev.target.value.trim())}
                      onKeyDown={(ev) => {
                        if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
                      }}
                    />
                  )}
                  {onToggleFlag && (
                    <button
                      style={{ ...quickMenuItem, padding: "2px 0", fontSize: 11, color: "#475569" }}
                      onClick={() => onToggleFlag(f.key, f.date, f.label, "")}
                    >
                      Resuelto: quitar la marca
                    </button>
                  )}
                </div>
              );
            })}
        </QuickMenu>
      )}
      {hiddenMenu && (
        <QuickMenu x={hiddenMenu.x} y={hiddenMenu.y} onClose={() => setHiddenMenu(null)}>
          <QuickMenuTitle>Renglones ocultos — tocá uno para devolverlo</QuickMenuTitle>
          {hiddenRowList.map((r) => (
            <button
              key={r.key}
              style={quickMenuItem}
              onClick={() => {
                setRowHidden(r.key, false);
                setHiddenMenu(null);
              }}
            >
              <span style={{ fontWeight: 600 }}>{r.label}</span>
              <span style={{ color: "#94a3b8", fontSize: 11 }}>{r.section}</span>
            </button>
          ))}
          <QuickMenuSep />
          <button
            style={quickMenuItem}
            onClick={() => {
              guardarConfig({ hidden: [] });
              setHiddenMenu(null);
            }}
          >
            Devolver todos
          </button>
        </QuickMenu>
      )}

      {rowMenu && (() => {
        const close = () => setRowMenu(null);
        const list = entriesOfRow(rowMenu.match);
        // Para decidir si un renglón se puede quitar miramos TODAS las empresas, no solo la que se ve:
        // si tiene plata cargada en la otra, esconderlo la haría desaparecer de la vista.
        const listAll = entries.filter(rowMenu.match);
        return (
          <QuickMenu x={rowMenu.x} y={rowMenu.y} onClose={close}>
            <QuickMenuTitle>
              {rowMenu.label} · {list.length} mov.
            </QuickMenuTitle>
            {onFVRenglon && rowMenu.itemKey && sectionByKey.get(rowMenu.sectionKey)?.dir === "out" && (() => {
              // TIPO DE GASTO: fijo o variable. Con candado, todos los pagos del renglon quedan asi.
              const actual = fvPorRenglon[rowMenu.itemKey];
              const fijar = (kind: "fijo" | "variable" | null, locked: boolean) => {
                onFVRenglon(rowMenu.itemKey, kind, locked);
                close();
              };
              return (
                <>
                  <div style={{ fontSize: 11, color: "#64748b", padding: "4px 8px" }}>
                    Tipo de gasto: {actual ? `${actual.kind === "fijo" ? "FIJO" : "VARIABLE"}${actual.locked ? " 🔒" : ""}` : "sin definir"}
                  </div>
                  <button style={quickMenuItem} onClick={() => fijar("fijo", actual?.locked || false)}>Fijo</button>
                  <button style={quickMenuItem} onClick={() => fijar("variable", actual?.locked || false)}>Variable</button>
                  {actual && (
                    <button style={quickMenuItem} onClick={() => fijar(actual.kind, !actual.locked)}>
                      {actual.locked ? "🔓 Quitar candado (cada pago puede ser distinto)" : "🔒 Candado: todos los pagos de este renglón"}
                    </button>
                  )}
                  {actual && (
                    <button style={{ ...quickMenuItem, color: "#94a3b8" }} onClick={() => fijar(null, false)}>Sacar fijo/variable</button>
                  )}
                  <QuickMenuSep />
                </>
              );
            })()}
            {rowMenu.kind === "uncl" && bankIdsOf(list).length > 0 && !soloLectura && (
              <>
                <button style={{ ...quickMenuItem, fontWeight: 700 }} onClick={() => openLink(list, rowMenu.label)}>
                  Vincular… <span style={{ color: "#94a3b8", fontSize: 11 }}>(trabajo / proveedor / renglon)</span>
                </button>
                <QuickMenuSep />
              </>
            )}
            {rowMenu.kind === "seccion" && !soloLectura && (
              esSeccionPropia(rowMenu.sectionKey) ? (
                <>
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      const sk = rowMenu.sectionKey;
                      pedirTexto("Nombre de la sección", rowMenu.label, (nuevo) => {
                        if (nuevo) renameSection(sk, nuevo);
                      });
                      close();
                    }}
                  >
                    Renombrar sección…
                  </button>
                  <QuickMenuSep />
                  <button
                    style={{ ...quickMenuItem, color: "#b91c1c" }}
                    onClick={() => {
                      const conPlata = movimientosDeSeccion(rowMenu.sectionKey);
                      if (conPlata > 0) {
                        avisar(
                          `Esta sección tiene ${conPlata} movimiento(s) cargados. Movelos o borralos antes de sacarla, así no se esconde plata.`
                        );
                      } else {
                        const sk = rowMenu.sectionKey;
                        confirmar(`¿Borrar la sección "${rowMenu.label}"?`, "Está vacía: no se pierde plata.", () =>
                          removeSection(sk)
                        );
                      }
                      close();
                    }}
                  >
                    Borrar sección
                  </button>
                </>
              ) : (
                <div style={{ fontSize: 12, color: "#64748b", padding: "4px 8px" }}>
                  Sección de la planilla fija. Podés renombrar o quitar sus renglones, y agregar los tuyos
                  con “+ renglón”.
                </div>
              )
            )}
            {rowMenu.kind === "custom" && !soloLectura && (
              <>
                <button
                  style={quickMenuItem}
                  onClick={() => {
                    const sk = rowMenu.sectionKey;
                    const anterior = rowMenu.label;
                    const matchRow = rowMenu.match;
                    const hayPlata = list.length > 0;
                    pedirTexto("Nombre del renglón", anterior, (nuevo) => {
                    if (nuevo && nuevo !== anterior) {
                      // El nombre ES la identidad del renglón: hay que renombrarlo en la configuración
                      // Y mover los movimientos que ya tenía al conceptKey nuevo.
                      renameExtraRow(sk, anterior, nuevo);
                      if (hayPlata) {
                        patchRow(matchRow, () => ({
                          conceptKey: `custom:${sk}:${nuevo}`,
                          title: nuevo,
                        }));
                      }
                    }
                    });
                    close();
                  }}
                >
                  Renombrar renglón…
                </button>
                <QuickMenuSep />
                <button
                  style={{ ...quickMenuItem, color: "#b91c1c" }}
                  onClick={() => {
                    const sk = rowMenu.sectionKey;
                    const etiqueta = rowMenu.label;
                    const movs = [...list];
                    confirmar(
                      `¿Borrar el renglón "${etiqueta}"?`,
                      movs.length > 0 ? `Se borran también sus ${movs.length} movimiento(s).` : "Está vacío.",
                      () => {
                        const fail = onDeleteEntry ? movs.filter((e) => !onDeleteEntry(e.id)).length : movs.length;
                        if (fail) avisar(`${fail} movimientos se borran desde su solapa y quedaron como estaban.`);
                        removeExtraRow(sk, etiqueta);
                      }
                    );
                    close();
                  }}
                >
                  {list.length > 0 ? "Borrar renglón (y sus movimientos)" : "Borrar renglón"}
                </button>
              </>
            )}
            {rowMenu.kind === "cobranza" && (() => {
              // RESUMEN DEL CLIENTE: que falta para cerrar este trabajo, sin salir del calendario.
              const ppto = rowMenu.label.split("·")[0].trim();
              const job = jobs.find((j) => String(j.budgetNumber) === ppto);
              if (!job) return null;
              const linea = (t: string, v: number, tono?: string) =>
                v > 1 ? (
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 14, fontSize: 12, padding: "1px 8px" }}>
                    <span style={{ color: "#64748b" }}>{t}</span>
                    <strong style={{ color: tono || "#0f172a" }}>{money(v)}</strong>
                  </div>
                ) : null;
              const cerrado =
                Number(job.faltaFacturar || 0) <= 1 &&
                Number(job.faltaCobrar || 0) <= 1 &&
                Number(job.faltaCobrarUsd || 0) <= 1 &&
                Number(job.faltaComision || 0) <= 1;
              return (
                <>
                  <div style={{ padding: "2px 8px 4px", fontSize: 11, color: "#64748b" }}>
                    {job.client} · {job.estado || "sin estado"}
                  </div>
                  {linea("Vendido (neto)", Number(job.vendido || 0))}
                  {linea("Falta facturar", Number(job.faltaFacturar || 0), "#b45309")}
                  {linea("Falta cobrar", Number(job.faltaCobrar || 0), "#b45309")}
                  {Number(job.faltaCobrarUsd || 0) > 1 && (
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 14, fontSize: 12, padding: "1px 8px" }}>
                      <span style={{ color: "#64748b" }}>Falta cobrar en dólares</span>
                      <strong style={{ color: "#b45309" }}>{money(Number(job.faltaCobrarUsd), "USD")}</strong>
                    </div>
                  )}
                  {linea("Comisión pendiente", Number(job.faltaComision || 0), "#b45309")}
                  {cerrado && (
                    <div style={{ fontSize: 12, color: "#166534", padding: "2px 8px" }}>
                      ✓ No queda nada pendiente
                    </div>
                  )}
                  {onOpenJob && job.id != null && (
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        onOpenJob(job.id!);
                        close();
                      }}
                    >
                      Abrir la ficha del trabajo
                    </button>
                  )}
                  <QuickMenuSep />
                </>
              );
            })()}
            {rowMenu.kind === "cobranza" && !soloLectura && (
              <button
                style={quickMenuItem}
                onClick={() => {
                  // "3199 · Cliente" o "Cliente · (D) falta ppto"
                  const clean = rowMenu.label.replace(/·?\s*\(D\)[^·]*$/i, "").trim();
                  const parts = clean.split("·").map((x) => x.trim()).filter(Boolean);
                  const pptoActual = parts.length > 1 && /^\d/.test(parts[0]) ? parts[0] : "";
                  const clienteActual = pptoActual ? parts.slice(1).join(" · ") : parts.join(" · ");
                  const ppto = window.prompt("Presupuesto (ppto):", pptoActual);
                  if (ppto === null) return close();
                  const cliente = window.prompt("Cliente:", clienteActual);
                  if (cliente === null) return close();
                  const p = ppto.trim();
                  const c = cliente.trim();
                  patchRow(rowMenu.match, () => ({
                    conceptKey: "cobranzas",
                    jobCode: p,
                    client: c,
                    title: `${p ? p + " · " : ""}${c || "Cliente"}`,
                  }));
                  close();
                }}
              >
                Corregir presupuesto / cliente…
              </button>
            )}
            {!soloLectura && (rowMenu.kind === "texto" || rowMenu.kind === "uncl") ? (
              <button
                style={quickMenuItem}
                onClick={() => {
                  const matchTexto = rowMenu.match;
                  pedirTexto("Texto del renglón", rowMenu.label, (nuevo) => {
                    if (nuevo) patchRow(matchTexto, () => ({ concept: nuevo }));
                  });
                  close();
                }}
              >
                Corregir el texto…
              </button>
            ) : null}
            {rowMenu.kind === "fijo" && (
              <>
                <button
                  style={quickMenuItem}
                  onClick={() => {
                    const ik = rowMenu.itemKey;
                    pedirTexto("Nombre del renglón", rowMenu.label, (nuevo) => {
                      if (nuevo) setRowLabel(ik, nuevo);
                    });
                    close();
                  }}
                >
                  Renombrar renglón…
                </button>
                {rowLabels[rowMenu.itemKey] && (
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      setRowLabel(rowMenu.itemKey, null);
                      close();
                    }}
                  >
                    Volver al nombre original
                  </button>
                )}
                <QuickMenuSep />
                <button
                  style={{ ...quickMenuItem, color: listAll.length ? "#94a3b8" : "#b91c1c" }}
                  title={
                    listAll.length
                      ? "Tiene movimientos cargados: si se pudiera esconder, esa plata dejaría de verse."
                      : "Saca el renglón de la planilla (se puede devolver desde “Renglones ocultos”)."
                  }
                  onClick={() => {
                    if (listAll.length) {
                      avisar(
                        `Este renglón tiene ${listAll.length} movimientos cargados. Movelos o borralos antes de quitarlo, así no se esconde plata.`
                      );
                    } else {
                      setRowHidden(rowMenu.itemKey, true);
                    }
                    close();
                  }}
                >
                  Quitar renglón de la planilla
                </button>
              </>
            )}
            {rowMenu.kind === "haberes" && (
              <div style={{ fontSize: 12, color: "#64748b", padding: "4px 8px" }}>
                El nombre del empleado sale de la solapa Personal.
              </div>
            )}
            {soloLectura && rowMenu.kind === "haberes" && onFichaPagoHaberes && (() => {
              const emp = employeesInScope.find((x) => x.name === rowMenu.label);
              if (!emp) return null;
              return (
                <button
                  style={quickMenuItem}
                  onClick={() => {
                    onFichaPagoHaberes(emp.name, emp.company);
                    close();
                  }}
                >
                  Abrir la ficha de pago de haberes
                </button>
              );
            })()}
            {soloLectura && <SoloParaVer />}
            {rowMenu.sectionKey && !soloLectura && (
              <>
                <QuickMenuSep />
                <button
                  style={quickMenuItem}
                  onClick={() => {
                    // En HABERES el renglon es el empleado: el formulario ya viene con su nombre.
                    const emp = rowMenu.kind === "haberes" ? employeesInScope.find((x) => x.name === rowMenu.label) : undefined;
                    openAdd(rowMenu.sectionKey, rowMenu.itemKey, defaultLoadDay(), emp?.name || "", emp?.company || "");
                    close();
                  }}
                >
                  Cargar acá…
                </button>
              </>
            )}
          </QuickMenu>
        );
      })()}

      {dialogo && (
        <div style={overlayStyle} onClick={() => setDialogo(null)}>
          <div style={{ ...modalStyle, maxWidth: 430 }} onClick={(ev) => ev.stopPropagation()}>
            <div style={{ fontWeight: 800, marginBottom: dialogo.detalle ? 8 : 14 }}>{dialogo.titulo}</div>
            {dialogo.detalle && (
              <div style={{ fontSize: 13, color: "#475569", whiteSpace: "pre-line", marginBottom: 14 }}>
                {dialogo.detalle}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              {dialogo.onOk ? (
                <>
                  <button style={btnSecondary} onClick={() => setDialogo(null)}>Cancelar</button>
                  <button
                    style={{ ...btnPrimary, background: "#b91c1c", borderColor: "#b91c1c" }}
                    onClick={() => {
                      const fn = dialogo.onOk!;
                      setDialogo(null);
                      fn();
                    }}
                  >
                    Sí, borrar
                  </button>
                </>
              ) : (
                <button style={btnPrimary} onClick={() => setDialogo(null)}>Entendido</button>
              )}
            </div>
          </div>
        </div>
      )}

      {textPrompt && (
        <div style={overlayStyle} onClick={() => setTextPrompt(null)}>
          <div
            style={{ ...modalStyle, maxWidth: 420 }}
            onClick={(ev) => ev.stopPropagation()}
          >
            <div style={{ fontWeight: 800, marginBottom: 10 }}>{textPrompt.titulo}</div>
            <input
              autoFocus
              style={styles.input}
              value={textPrompt.valor}
              onChange={(ev) => setTextPrompt({ ...textPrompt, valor: ev.target.value })}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") {
                  textPrompt.onOk(textPrompt.valor.trim(), textPrompt.opcion?.actual || "");
                  setTextPrompt(null);
                }
                if (ev.key === "Escape") setTextPrompt(null);
              }}
            />
            {textPrompt.opcion && (
              <label style={{ display: "block", marginTop: 10, fontSize: 12, fontWeight: 700, color: "#475569" }}>
                {textPrompt.opcion.label}
                <select
                  style={styles.input}
                  value={textPrompt.opcion.actual}
                  onChange={(ev) =>
                    setTextPrompt({
                      ...textPrompt,
                      opcion: { ...textPrompt.opcion!, actual: ev.target.value },
                    })
                  }
                >
                  {textPrompt.opcion.valores.map((o) => (
                    <option key={o.v} value={o.v}>{o.label}</option>
                  ))}
                </select>
              </label>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button style={btnSecondary} onClick={() => setTextPrompt(null)}>Cancelar</button>
              <button
                style={btnPrimary}
                disabled={!textPrompt.valor.trim()}
                onClick={() => {
                  textPrompt.onOk(textPrompt.valor.trim(), textPrompt.opcion?.actual || "");
                  setTextPrompt(null);
                }}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {cellMenu && (() => {
        const list = entriesOfCell(cellMenu);
        const picked = cellMenu.pickedId ? list.find((e) => e.id === cellMenu.pickedId) : list.length === 1 ? list[0] : undefined;
        const close = () => setCellMenu(null);
        const [yy, mm, dd] = cellMenu.iso.split("-");
        const dayLabel = `${dd}/${mm}/${yy}`;
        return (
          <QuickMenu x={cellMenu.x} y={cellMenu.y} onClose={close}>
            <QuickMenuTitle>
              {cellMenu.label} · {dayLabel}
            </QuickMenuTitle>
            {list.some((e) => e.firmante) && (
              <div style={{ fontSize: 11, color: "#475569", padding: "2px 8px" }} title="Responsable / firmante del movimiento">
                ✍ Firmante: {Array.from(new Set(list.map((e) => e.firmante || "sin firmante"))).join(", ")}
              </div>
            )}
            {onSetCobroEstado && !soloLectura && (() => {
              // Cobros PREVISTOS de esta celda (renglon del trabajo, este dia).
              const budget = cellMenu.label.split("·")[0].trim();
              const pvs = cobrosPrevistos.filter(
                (p) => p.date === cellMenu.iso && p.budgetNumber === budget && (companyScope === "__ALL__" || p.company === companyScope)
              );
              if (pvs.length === 0) return null;
              return (
                <>
                  <QuickMenuSep />
                  {pvs.map((p) => (
                    <React.Fragment key={`${p.jobId}-${p.paymentId}`}>
                      <div style={{ fontSize: 11, color: ESTADO_COBRO[p.estado].fg, padding: "4px 8px", fontWeight: 700 }}>
                        {p.cuota ? `Cuota ${p.cuota} de la financiación` : `Cobro ${p.estado}`} · {p.currency === "USD" ? `U$S ${p.amount}` : money(p.amount)}
                      </div>
                      {!p.cuota && <button
                        style={{ ...quickMenuItem, fontWeight: 700 }}
                        onClick={() => { onSetCobroEstado(p.jobId, p.paymentId, "realizado"); close(); }}
                      >
                        ✓ Ya se cobró este día (pasa a realizado y suma)
                      </button>}
                      {!p.cuota && <button
                        style={quickMenuItem}
                        onClick={() => {
                          onSetCobroEstado(p.jobId, p.paymentId, p.estado === "estimado" ? "inamovible" : "estimado");
                          close();
                        }}
                      >
                        Pasar a {p.estado === "estimado" ? "inamovible (rojo)" : "estimado (violeta)"}
                      </button>}
                      {onOpenJob && (
                        <button style={quickMenuItem} onClick={() => { onOpenJob(p.jobId); close(); }}>
                          Abrir la ficha para cambiar fecha o monto
                        </button>
                      )}
                    </React.Fragment>
                  ))}
                </>
              );
            })()}
            {onEditEntry && !soloLectura && (() => {
              const k = flagKey(cellMenu.sectionKey, cellMenu.itemKey, cellMenu.iso);
              // Paso 2: ya hay algo agarrado y esta celda puede recibirlo.
              if (movingFrom && movingFrom.key !== k) {
                if (!puedeRecibir(cellMenu.sectionKey, cellMenu.itemKey)) {
                  return (
                    <>
                      <QuickMenuSep />
                      <div style={{ fontSize: 11, color: "#94a3b8", padding: "4px 8px" }}>
                        Este renglón no recibe movimientos (es un total, la plata disponible o una
                        cobranza, que se arma sola desde el trabajo).
                      </div>
                      <button style={quickMenuItem} onClick={() => { setMovingFrom(null); close(); }}>
                        Cancelar el movimiento
                      </button>
                    </>
                  );
                }
                return (
                  <>
                    <QuickMenuSep />
                    <button
                      style={{ ...quickMenuItem, fontWeight: 700, color: "#0f172a" }}
                      onClick={() => {
                        const fail = movingFrom.ids.filter(
                          (id) => !onEditEntry(id, { conceptKey: cellMenu.itemKey, date: cellMenu.iso })
                        ).length;
                        if (fail) {
                          avisar(
                            `${fail} de ${movingFrom.ids.length} movimientos se editan desde su solapa (compras, caja chica, comisiones o trabajos) y quedaron donde estaban.`
                          );
                        }
                        setMovingFrom(null);
                        close();
                      }}
                    >
                      Mover aquí ({movingFrom.ids.length} de “{movingFrom.label}”)
                    </button>
                    <button style={quickMenuItem} onClick={() => { setMovingFrom(null); close(); }}>
                      Cancelar el movimiento
                    </button>
                  </>
                );
              }
              if (movingFrom && movingFrom.key === k) {
                return (
                  <>
                    <QuickMenuSep />
                    <button style={quickMenuItem} onClick={() => { setMovingFrom(null); close(); }}>
                      Cancelar el movimiento
                    </button>
                  </>
                );
              }
              // Paso 1: agarrar lo que hay en esta celda. Si no se puede, hay que DECIRLO: un menu
              // que no muestra nada se lee como que la funcion no anda.
              if (list.length === 0) {
                return (
                  <>
                    <QuickMenuSep />
                    <div style={{ fontSize: 11, color: "#94a3b8", padding: "4px 8px" }}>
                      Para mover algo, botón derecho sobre un <strong>casillero con plata</strong> de un
                      renglón (este día está vacío, o es un total, que se calcula solo).
                    </div>
                  </>
                );
              }
              return (
                <>
                  <QuickMenuSep />
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      setMovingFrom({ key: k, label: cellMenu.label, iso: cellMenu.iso, ids: list.map((e) => e.id) });
                      close();
                    }}
                  >
                    Mover a… ({list.length === 1 ? "este movimiento" : `${list.length} movimientos`})
                  </button>
                </>
              );
            })()}
            {onToggleFlag && (() => {
              const k = flagKey(cellMenu.sectionKey, cellMenu.itemKey, cellMenu.iso);
              const marcada = flagSet.has(k);
              const flag = (flags || []).find((f) => f.key === k);
              return (
                <>
                  {marcada && flag && (
                    <div style={{ fontSize: 11, color: "#b91c1c", padding: "2px 8px" }}>
                      Marcado por {flag.createdBy}
                      {flag.note ? `: ${flag.note}` : ""}
                    </div>
                  )}
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      onToggleFlag(k, cellMenu.iso, cellMenu.label, "");
                      close();
                    }}
                  >
                    {marcada ? "Quitar la marca de revisar" : "Marcar para revisar"}
                  </button>
                </>
              );
            })()}
            {onSetNote && (() => {
              const k = flagKey(cellMenu.sectionKey, cellMenu.itemKey, cellMenu.iso);
              const actual = noteMap.get(k) || "";
              return (
                <>
                  <QuickMenuSep />
                  <div style={{ fontSize: 11, color: "#64748b", padding: "2px 8px" }}>
                    Nota de este casillero <em>(no cambia ningún número)</em>
                  </div>
                  <div style={{ padding: "2px 8px 6px" }}>
                    <textarea
                      defaultValue={actual}
                      placeholder="Escribí acá lo que haga falta aclarar…"
                      rows={2}
                      style={{
                        width: "100%", fontSize: 11, padding: "3px 5px", borderRadius: 4,
                        border: "1px solid #cbd5e1", background: "#fff", color: "inherit",
                        fontFamily: "inherit", resize: "vertical", boxSizing: "border-box",
                      }}
                      onBlur={(ev) => onSetNote(k, cellMenu.iso, cellMenu.label, ev.target.value)}
                      onKeyDown={(ev) => {
                        // Enter guarda; Shift+Enter hace un renglón nuevo.
                        if (ev.key === "Enter" && !ev.shiftKey) {
                          ev.preventDefault();
                          (ev.target as HTMLTextAreaElement).blur();
                          close();
                        }
                      }}
                    />
                  </div>
                </>
              );
            })()}
            <button
              style={{ ...quickMenuItem, fontWeight: 700 }}
              onClick={() => {
                abrirResumen(cellMenu);
                close();
              }}
            >
              📋 Movimientos del mes hasta este día
            </button>
            {onSetMark && (() => {
              const k = flagKey(cellMenu.sectionKey, cellMenu.itemKey, cellMenu.iso);
              const actual = markMap.get(k) || "";
              return (
                <>
                  <QuickMenuSep />
                  <div style={{ fontSize: 11, color: "#64748b", padding: "2px 8px" }}>Marcar con un color</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: "2px 8px 6px" }}>
                    {CALENDAR_MARK_COLORS.map((c) => (
                      <button
                        key={c.id}
                        title={c.label}
                        onClick={() => { onSetMark(k, cellMenu.iso, cellMenu.label, c.id); close(); }}
                        style={{
                          display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer",
                          fontSize: 11, fontWeight: 700, padding: "3px 7px", borderRadius: 6,
                          background: "#fff", color: c.hex,
                          // El elegido se distingue por el borde grueso, igual que en la planilla.
                          border: actual === c.id ? `3px solid ${c.hex}` : `1px solid ${c.hex}`,
                        }}
                      >
                        <span style={{ width: 9, height: 9, borderRadius: 2, background: c.hex, display: "inline-block" }} />
                        {c.label}
                      </button>
                    ))}
                    {actual && (
                      <button
                        style={{ ...quickMenuItem, width: "auto", padding: "3px 7px", fontSize: 11 }}
                        onClick={() => { onSetMark(k, cellMenu.iso, cellMenu.label, ""); close(); }}
                      >
                        Sacar el color
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
            {!picked && list.length === 0 && (() => {
              // Un PAGO PROGRAMADO (≈) no es un movimiento: se dice que es y se abre su ficha (ahi se paga o se borra).
              const fila = [`${cellMenu.itemKey}|${cellMenu.label}`, cellMenu.itemKey, `custom:${cellMenu.sectionKey}:${cellMenu.label}`].find(
                (k) => (prev.porDia.get(k)?.get(cellMenu.iso) || 0) > 0
              );
              if (!fila) return <div style={{ fontSize: 12, color: "#94a3b8", padding: "4px 8px" }}>Sin movimientos este día</div>;
              const monto = prev.porDia.get(fila)?.get(cellMenu.iso) || 0;
              const que = prev.detalle.get(`${fila}|${cellMenu.iso}`) || "";
              return (
                <>
                  <div style={{ fontSize: 11.5, color: "#5b21b6", padding: "4px 8px", lineHeight: 1.4 }}>
                    Pago programado ≈ {money(monto)}{que ? ` · ${que}` : ""}. Todavía no se pagó: no suma.
                  </div>
                  {onAbrirProgramado && (
                    <button
                      style={{ ...quickMenuItem, fontWeight: 700 }}
                      onClick={() => {
                        onAbrirProgramado(fila, cellMenu.label);
                        close();
                      }}
                    >
                      Abrir la ficha <span style={{ color: "#94a3b8", fontSize: 11 }}>(para pagarlo o borrarlo)</span>
                    </button>
                  )}
                </>
              );
            })()}
            {/* Más de un movimiento en el mismo número: primero se elige cuál. */}
            {!picked &&
              list.map((e) => (
                <button
                  key={e.id}
                  style={quickMenuItem}
                  onClick={() => setCellMenu({ ...cellMenu, pickedId: e.id })}
                >
                  <span style={{ fontWeight: 700 }}>{money(Math.abs(Number(e.amount) || 0))}</span>
                  <span style={{ color: "#64748b", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {e.title}
                  </span>
                </button>
              ))}
            {picked && (
              <>
                {list.length > 1 && (
                  <div style={{ fontSize: 11, color: "#64748b", padding: "0 8px 4px" }}>
                    {money(Math.abs(Number(picked.amount) || 0))} · {picked.title}
                  </div>
                )}
                {(() => {
                  // Si este débito cancela una factura de compra, se dice acá (y se puede soltar).
                  const bankId = picked.id.startsWith("bank-") ? Number(picked.id.slice(5)) : 0;
                  const inv = bankId ? purchaseInvoices.find((i) => i.paidByBankEntryId === bankId) : undefined;
                  if (!inv) return null;
                  return (
                    <>
                      <div style={{ fontSize: 11, color: "#166534", padding: "2px 8px" }}>
                        Paga la factura {inv.invoiceNumber || "de compra"} de {inv.supplier} ({money(inv.total)})
                      </div>
                      {onUnlinkInvoice && !soloLectura && (
                        <button
                          style={quickMenuItem}
                          onClick={() => {
                            onUnlinkInvoice([bankId]);
                            close();
                          }}
                        >
                          Soltar la factura <span style={{ color: "#94a3b8", fontSize: 11 }}>(vuelve a ser deuda)</span>
                        </button>
                      )}
                      <QuickMenuSep />
                    </>
                  );
                })()}
                {picked.id.startsWith("bank-") && !picked.conceptKey && !isCobranzaEntry(picked) && !soloLectura && (
                  <>
                    <button style={{ ...quickMenuItem, fontWeight: 700 }} onClick={() => openLink([picked], cellMenu.label)}>
                      Vincular… <span style={{ color: "#94a3b8", fontSize: 11 }}>(trabajo / proveedor / renglon)</span>
                    </button>
                    <QuickMenuSep />
                  </>
                )}
                {soloLectura && onAbrirOrigen && (
                  <button
                    style={{ ...quickMenuItem, fontWeight: 700 }}
                    onClick={() => {
                      onAbrirOrigen(picked.id);
                      close();
                    }}
                  >
                    Abrir la ficha <span style={{ color: "#94a3b8", fontSize: 11 }}>({dondeSeEdita(picked.id)})</span>
                  </button>
                )}
                {soloLectura && (
                  <div style={{ fontSize: 11.5, color: "#475569", padding: "4px 8px", lineHeight: 1.4 }}>
                    Se carga y se corrige en <strong>{dondeSeEdita(picked.id)}</strong>.
                  </div>
                )}
                {!soloLectura && editable(picked) && (
                  <>
                    <button style={quickMenuItem} onClick={() => openEdit(picked)}>
                      Editar… <span style={{ color: "#94a3b8", fontSize: 11 }}>(monto, día, renglón)</span>
                    </button>
                    <button style={quickMenuItem} onClick={() => toggleAdmin(picked)}>
                      Cambiar a {picked.administration === "negro" ? "BLANCO (B)" : "NEGRO (N)"}
                    </button>
                  </>
                )}
                {!soloLectura && borrable(picked) && (
                  <>
                    <QuickMenuSep />
                    <button style={{ ...quickMenuItem, color: "#b91c1c" }} onClick={() => removeEntry(picked)}>
                      Borrar movimiento
                    </button>
                  </>
                )}
                {/* Cuando algo NO se puede, se dice POR QUE y donde se hace. Un menu que simplemente
                    no muestra la opcion se lee como que el sistema esta roto. */}
                {!soloLectura && (!editable(picked) || !borrable(picked)) && (
                  <div style={{ fontSize: 11, color: "#b45309", padding: "4px 8px", lineHeight: 1.4 }}>
                    {!editable(picked) && porQueNoSePuede(picked.id, "editar")}
                    {!editable(picked) && !borrable(picked) ? " " : ""}
                    {editable(picked) && !borrable(picked) && porQueNoSePuede(picked.id, "borrar")}
                    {" ("}
                    {sourceLabel(picked)}
                    {")"}
                  </div>
                )}
              </>
            )}
            {soloLectura && <SoloParaVer />}
            {cellMenu.sectionKey && !soloLectura && (
              <>
                <QuickMenuSep />
                <button
                  style={quickMenuItem}
                  onClick={() => {
                    const emp = cellMenu.sectionKey === "haberes" ? employeesInScope.find((x) => x.name === cellMenu.label) : undefined;
                    openAdd(cellMenu.sectionKey, cellMenu.itemKey, cellMenu.iso, emp?.name || "", emp?.company || "");
                    close();
                  }}
                >
                  Cargar acá…
                </button>
              </>
            )}
          </QuickMenu>
        );
      })()}

      {linkForm && (() => {
        const esEgreso = linkForm.total < 0;
        const monto = Math.abs(linkForm.total);
        const varios = linkForm.bankIds.length > 1;
        const section = sectionByKey.get(linkForm.sectionKey);
        const tab = (mode: LinkForm["mode"], label: string) => (
          <button
            key={mode}
            style={{
              ...btnSecondary,
              fontWeight: linkForm.mode === mode ? 800 : 500,
              borderColor: linkForm.mode === mode ? "#0f172a" : "#cbd5e1",
              background: linkForm.mode === mode ? "#0f172a" : "#fff",
              color: linkForm.mode === mode ? "#fff" : "#334155",
            }}
            onClick={() => setLinkForm({ ...linkForm, mode })}
          >
            {label}
          </button>
        );
        const puedeGuardar =
          linkForm.mode === "trabajo"
            ? !!linkForm.job.trim()
            : linkForm.mode === "proveedor"
            ? !!linkForm.supplier.trim()
            : !!linkForm.conceptKey;
        return (
          <div style={overlayStyle} onClick={() => setLinkForm(null)}>
            <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginTop: 0, marginBottom: 4 }}>Vincular movimiento{varios ? "s" : ""} del banco</h3>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                {linkForm.title}
                {varios ? ` · ${linkForm.bankIds.length} mov.` : linkForm.date ? ` · ${linkForm.date}` : ""}
                {" · "}
                <strong style={{ color: esEgreso ? "#dc2626" : "#0f172a" }}>
                  {esEgreso ? "salió" : "entró"} {money(monto)}
                </strong>
              </div>
              <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
                {tab("trabajo", "Cobro de un trabajo")}
                {tab("proveedor", "Pago a proveedor")}
                {tab("renglon", "Mover a un renglón")}
              </div>

              {linkForm.mode === "trabajo" && (
                <div style={{ display: "grid", gap: 10 }}>
                  <label style={lblStyle}>
                    Trabajo (presupuesto · cliente)
                    <input
                      style={styles.input}
                      list="link-jobs"
                      value={linkForm.job}
                      autoFocus
                      placeholder="Ej: 3199 · Pérez"
                      onChange={(e) => setLinkForm({ ...linkForm, job: e.target.value })}
                    />
                    <datalist id="link-jobs">
                      {jobsInScope.map((j) => (
                        <option key={`${j.company}-${j.budgetNumber}`} value={`${j.budgetNumber} · ${j.client}`}>
                          {j.falta ? `falta: ${j.falta}` : ""}
                        </option>
                      ))}
                    </datalist>
                  </label>
                  <div style={{ fontSize: 11, color: "#64748b" }}>
                    Queda como cobranza de ese trabajo: sale de Sin clasificar y aparece en COBRANZAS, agrupado por
                    presupuesto · cliente.
                  </div>
                </div>
              )}

              {linkForm.mode === "proveedor" && (
                <div style={{ display: "grid", gap: 10 }}>
                  <label style={lblStyle}>
                    Proveedor
                    <input
                      style={styles.input}
                      list="link-suppliers"
                      value={linkForm.supplier}
                      autoFocus
                      placeholder="Nombre del proveedor (o escribí uno nuevo)"
                      onChange={(e) => setLinkForm({ ...linkForm, supplier: e.target.value, invoiceId: null })}
                    />
                    <datalist id="link-suppliers">
                      {suppliers.filter((x) => x.active !== false).map((x) => (
                        <option key={x.name} value={x.name}>{x.taxId}</option>
                      ))}
                    </datalist>
                  </label>
                  {!varios && (
                    <label style={lblStyle}>
                      ¿Qué factura de compra cancela? <span style={{ color: "#94a3b8", fontSize: 11 }}>(opcional)</span>
                      <select
                        style={styles.input}
                        value={linkForm.invoiceId ?? ""}
                        onChange={(e) =>
                          setLinkForm({ ...linkForm, invoiceId: e.target.value ? Number(e.target.value) : null })
                        }
                      >
                        <option value="">— Ninguna (solo dejar el proveedor) —</option>
                        {linkInvoiceOptions.map((c) => (
                          <option key={c.invoice.id} value={c.invoice.id}>
                            {c.invoice.invoiceDate} · {c.invoice.invoiceNumber || "factura"} · {money(c.invoice.total)}
                            {c.sameAmount ? "  ✓ mismo importe" : ""}
                            {linkForm.supplier.trim() ? "" : ` · ${c.invoice.supplier}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {!varios && linkForm.supplier.trim() && linkInvoiceOptions.length === 0 && (
                    <div style={{ fontSize: 11, color: "#b45309" }}>
                      Ese proveedor no tiene facturas de compra impagas cargadas. Se vincula igual: queda el pago con su
                      nombre.
                    </div>
                  )}
                  {varios && (
                    <div style={{ fontSize: 11, color: "#b45309" }}>
                      Son {linkForm.bankIds.length} movimientos juntos. Para cancelar una factura puntual, entrá con el
                      botón derecho sobre el número del día (un movimiento paga una factura).
                    </div>
                  )}
                  <label style={lblStyle}>
                    Sección de la planilla
                    <select
                      style={styles.input}
                      value={linkForm.sectionKey}
                      onChange={(e) => setLinkForm({ ...linkForm, sectionKey: e.target.value, itemKey: "__own__" })}
                    >
                      {sections.filter((x) => x.dir === "out").map((x) => (
                        <option key={x.key} value={x.key}>{x.label}</option>
                      ))}
                    </select>
                  </label>
                  <label style={lblStyle}>
                    Renglón
                    <select
                      style={styles.input}
                      value={linkForm.itemKey}
                      onChange={(e) => setLinkForm({ ...linkForm, itemKey: e.target.value })}
                    >
                      <option value="__own__">
                        ➕ Renglón propio: {linkForm.supplier.trim() || "(escribí el proveedor)"}
                      </option>
                      {(section?.items || []).filter((it) => !hiddenRows.has(it.key)).map((it) => (
                        <option key={it.key} value={it.key}>{labelOf(it.key, it.label)}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {linkForm.mode === "renglon" && (
                <div style={{ display: "grid", gap: 10 }}>
                <label style={lblStyle}>
                  Renglón de la planilla
                  <select
                    style={styles.input}
                    value={linkForm.conceptKey}
                    autoFocus
                    onChange={(e) => setLinkForm({ ...linkForm, conceptKey: e.target.value })}
                  >
                    <option value="">— Elegí dónde va —</option>
                    <option value="__interno__">↔ CUENTA CORRIENTE · movimiento interno (no cuenta)</option>
                    {sections.filter((x) => x.items.length > 0 || extraRowsOf(rowConfig, x.key).length > 0).map((x) => (
                      <optgroup key={x.key} label={x.label}>
                        {x.items.filter((it) => !hiddenRows.has(it.key)).map((it) => (
                          <option key={it.key} value={it.key}>{labelOf(it.key, it.label)}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label style={lblStyle}>
                  Día <span style={{ color: "#94a3b8", fontSize: 11, fontWeight: 400 }}>(opcional: mover el importe a otra columna)</span>
                  <input
                    style={styles.input}
                    type="date" min="2015-01-01" max="2100-12-31"
                    value={linkForm.moveDate}
                    onChange={(e) => setLinkForm({ ...linkForm, moveDate: e.target.value })}
                  />
                  <span style={{ fontSize: 11, color: "#64748b", fontWeight: 400 }}>
                    Vacío = cada movimiento se queda en su día. Si ponés una fecha, {linkForm.entryIds.length === 1 ? "el movimiento se mueve" : `los ${linkForm.entryIds.length} movimientos se mueven`} a esa columna.
                  </span>
                </label>
                </div>
              )}

              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
                <button style={btnSecondary} onClick={() => setLinkForm(null)}>Cancelar</button>
                <button style={btnPrimary} onClick={confirmLink} disabled={!puedeGuardar}>
                  Vincular
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {addForm && (() => {
        const section = sectionByKey.get(addForm.sectionKey);
        const isCob = section?.dynamic === "cobranzas";
        return (
          <div style={overlayStyle} onClick={() => setAddForm(null)}>
            <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginTop: 0, marginBottom: 12 }}>
                {addForm.editId ? "Editar movimiento" : "Cargar movimiento"} — {addForm.date}
              </h3>
              <div style={{ display: "grid", gap: 10 }}>
                <label style={lblStyle}>
                  Día <span style={{ color: "#94a3b8", fontSize: 11, fontWeight: 400 }}>(cambialo para mover el importe a otra columna)</span>
                  <input
                    style={styles.input}
                    type="date" min="2015-01-01" max="2100-12-31"
                    value={addForm.date}
                    onChange={(e) => setAddForm({ ...addForm, date: e.target.value })}
                  />
                </label>
                <label style={lblStyle}>
                  Empresa
                  <select
                    style={styles.input}
                    value={addForm.company}
                    // La cuenta elegida era de la otra empresa: al cambiar de empresa se vuelve a elegir.
                    onChange={(e) =>
                      setAddForm(
                        e.target.value === addForm.company
                          ? addForm
                          : { ...addForm, company: e.target.value, cuentaId: "", cuentaOtraId: "" }
                      )
                    }
                  >
                    {companyOptions.map((c) => <option key={c.value} value={c.value}>{c.short || c.value}</option>)}
                  </select>
                </label>
                {!(addForm.editId || "").startsWith("bank-") && <FirmanteFijo previo={addForm.firmante} labelStyle={lblStyle} />}
                <label style={lblStyle}>
                  Sección
                  <select style={styles.input} value={addForm.sectionKey} onChange={(e) => {
                    const s = sectionByKey.get(e.target.value);
                    setAddForm({ ...addForm, sectionKey: e.target.value, itemKey: s?.items[0]?.key || "" });
                  }}>
                    {sections.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                </label>
                {isCob ? (
                  <>
                    <label style={lblStyle}>Trabajo
                      <select
                        style={styles.input}
                        value={addForm.jobPpto}
                        onChange={(e) => setAddForm({ ...addForm, jobPpto: e.target.value })}
                      >
                        <option value="">— Sin trabajo (cobranza suelta) —</option>
                        {jobs
                          .filter((j) => j.active !== false && (addForm.company ? j.company === addForm.company : true))
                          .map((j) => (
                            <option key={`${j.budgetNumber}-${j.client}`} value={String(j.budgetNumber)}>
                              {j.budgetNumber} · {j.client}
                            </option>
                          ))}
                      </select>
                    </label>
                    {addForm.jobPpto ? (
                      <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                        Se carga como <strong>pago del trabajo {addForm.jobPpto}</strong>: aparece en Trabajos
                        aprobados y vuelve sola a esta planilla. Es el mismo cobro, no dos.
                        <label style={{ ...lblStyle, marginTop: 8 }}>Estado del cobro
                          <select
                            style={{
                              ...styles.input,
                              ...(addForm.estadoCobro && addForm.estadoCobro !== "realizado"
                                ? { background: ESTADO_COBRO[addForm.estadoCobro].bg, color: ESTADO_COBRO[addForm.estadoCobro].fg, fontWeight: 700 }
                                : {}),
                            }}
                            value={addForm.estadoCobro || "realizado"}
                            onChange={(e) => setAddForm({ ...addForm, estadoCobro: e.target.value as any })}
                          >
                            <option value="realizado">Cobro realizado (la plata entró, suma)</option>
                            <option value="estimado">Cobro estimado (violeta, no suma)</option>
                            <option value="inamovible">Cobro inamovible (rojo, no suma)</option>
                          </select>
                        </label>
                      </div>
                    ) : (
                      <>
                        <label style={lblStyle}>N° presupuesto (suelto)
                          <input style={styles.input} value={addForm.ppto} placeholder="Ej: 3199" onChange={(e) => setAddForm({ ...addForm, ppto: e.target.value })} />
                        </label>
                        <label style={lblStyle}>Cliente
                          <input style={styles.input} value={addForm.cliente} onChange={(e) => setAddForm({ ...addForm, cliente: e.target.value })} />
                        </label>
                      </>
                    )}
                    <label style={lblStyle}>Cómo entró
                      <select
                        style={styles.input}
                        value={addForm.transactionType}
                        onChange={(e) => setAddForm({ ...addForm, transactionType: e.target.value as any })}
                      >
                        <option value="transferencia">Transferencia</option>
                        <option value="efectivo">Efectivo</option>
                        <option value="cheque">Cheque</option>
                        <option value="otros">Otros</option>
                      </select>
                    </label>
                  </>
                ) : (
                  <>
                    {addForm.sectionKey === "haberes" ? (
                      <>
                        <label style={lblStyle}>Empleado
                          <select
                            style={styles.input}
                            value={addForm.customLabel ? `${addForm.company}|${addForm.customLabel}` : ""}
                            onChange={(e) => {
                              const [company, ...resto] = e.target.value.split("|");
                              const nueva = company || addForm.company;
                              setAddForm({
                                ...addForm,
                                itemKey: "__custom__",
                                customLabel: resto.join("|"),
                                company: nueva,
                                ...(nueva !== addForm.company ? { cuentaId: "", cuentaOtraId: "" } : {}),
                              });
                            }}
                          >
                            <option value="">— Elegí el empleado —</option>
                            {employees
                              .slice()
                              .sort((a, b) => a.name.localeCompare(b.name))
                              .map((emp) => (
                                <option key={`${emp.company}|${emp.name}`} value={`${emp.company}|${emp.name}`}>
                                  {emp.name}
                                  {companyOptions.length > 1 ? ` · ${companyMeta.get(emp.company)?.short || emp.company}` : ""}
                                </option>
                              ))}
                          </select>
                        </label>
                        <div style={{ fontSize: 12, color: "#64748b", gridColumn: "1 / -1" }}>
                          El sueldo del mes (blanco y negro) entra solo desde Personal el 4.º día hábil. Cargá acá solo
                          un pago aparte (anticipo, aguinaldo, extra). Para corregir el sueldo: click derecho sobre el
                          número → Editar.
                        </div>
                      </>
                    ) : (
                    <>
                    <label style={lblStyle}>Renglón
                      <select style={styles.input} value={addForm.itemKey} onChange={(e) => setAddForm({ ...addForm, itemKey: e.target.value })}>
                        {(section?.items || []).filter((it) => !hiddenRows.has(it.key)).map((it) => (
                          <option key={it.key} value={it.key}>{labelOf(it.key, it.label)}</option>
                        ))}
                        {extraRowsOf(rowConfig, addForm.sectionKey).map((label) => (
                          <option key={`x-${label}`} value={`__extra__${label}`}>✎ {label}</option>
                        ))}
                        <option value="__custom__">➕ Otro renglón (escribir)…</option>
                      </select>
                    </label>
                    {addForm.itemKey === "__custom__" && (
                      <label style={lblStyle}>Nombre del renglón nuevo
                        <input style={styles.input} value={addForm.customLabel} placeholder="Ej: Fletes especiales" autoFocus
                          onChange={(e) => setAddForm({ ...addForm, customLabel: e.target.value })} />
                      </label>
                    )}
                    </>
                    )}
                  </>
                )}
                <label style={lblStyle}>Monto ($)
                  <NumInput style={styles.input} value={addForm.amount || ""} onChange={(e) => setAddForm({ ...addForm, amount: Number(e.target.value) })} />
                </label>
                <label style={lblStyle}>Circuito
                  <select style={styles.input} value={addForm.administration} onChange={(e) => setAddForm({ ...addForm, administration: e.target.value as "blanco" | "negro" })}>
                    <option value="blanco">Blanco</option>
                    <option value="negro">Negro</option>
                  </select>
                </label>
                {cuentas.length > 0 && (
                  <SelectorCuenta
                    cuentas={cuentas}
                    company={addForm.company}
                    label={section?.dir === "in" ? "A qué cuenta entra" : "De qué cuenta sale"}
                    value={addForm.cuentaId}
                    onChange={(id) => setAddForm({ ...addForm, cuentaId: id })}
                  />
                )}
                {!addForm.editId && parseRenglonProveedor(addForm.itemKey) && onAddCostEntry && (
                  <>
                    <datalist id="cal-proveedores">
                      {proveedoresSugeridos.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                    <label style={lblStyle}>Proveedor
                      <input
                        style={styles.input}
                        list="cal-proveedores"
                        value={addForm.proveedorNombre || ""}
                        placeholder="Nombre del proveedor"
                        onChange={(e) => setAddForm({ ...addForm, proveedorNombre: e.target.value })}
                      />
                    </label>
                    <label style={lblStyle}>Cómo se pagó
                      <select style={styles.input} value={addForm.paymentMethod} onChange={(e) => setAddForm({ ...addForm, paymentMethod: e.target.value as any })}>
                        <option value="">Elegí…</option>
                        <option value="transferencia">Transferencia</option>
                        <option value="efectivo">Efectivo</option>
                        <option value="cheque">Cheque</option>
                        <option value="debito">Débito</option>
                      </select>
                    </label>
                    <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                      Se carga como <strong>pago a proveedor</strong> en el grupo{" "}
                      <strong>{(() => { const g = parseClaveGrupo(parseRenglonProveedor(addForm.itemKey)!.grupo); return g ? `${g.tipo} · ${g.nombre}` : "sin grupo"; })()}</strong>: queda en Pago a proveedores y en la ficha del proveedor.
                    </div>
                  </>
                )}
                {!addForm.editId && addForm.itemKey === "rs_retiros" && onAddRetiro && (
                  <>
                    <label style={lblStyle}>Socio que retira
                      <input
                        style={styles.input}
                        value={addForm.socioRetiro || ""}
                        placeholder="Nombre del socio"
                        onChange={(e) => setAddForm({ ...addForm, socioRetiro: e.target.value })}
                      />
                    </label>
                    <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                      Se carga en <strong>Balance y estado de resultados · Retiros societarios</strong> y vuelve solo a esta planilla.
                    </div>
                  </>
                )}
                {(() => {
                  // Renglon de INVERSIONES: la colocacion pide el tipo; el rescate, cual inversion se cierra.
                  const di = !addForm.editId ? destinoInversion(addForm.itemKey) : null;
                  if (!di || !onAddInversion) return null;
                  const delaEmpresa = inversionesActivas.filter((i) => i.company === addForm.company);
                  return (
                    <>
                      {di === "colocacion" ? (
                        <label style={lblStyle}>Tipo de inversión
                          <input
                            style={styles.input}
                            value={addForm.tipoInversion || ""}
                            placeholder="Plazo fijo, FCI, Caución…"
                            onChange={(e) => setAddForm({ ...addForm, tipoInversion: e.target.value })}
                          />
                        </label>
                      ) : (
                        <label style={lblStyle}>¿Qué inversión se rescata?
                          <select
                            style={styles.input}
                            value={addForm.inversionId || ""}
                            onChange={(e) => setAddForm({ ...addForm, inversionId: Number(e.target.value) || undefined })}
                          >
                            <option value="">{delaEmpresa.length ? "Elegí una" : "No hay inversiones activas de esta empresa"}</option>
                            {delaEmpresa.map((i) => (
                              <option key={i.id} value={i.id}>{i.label}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                        Se carga en la solapa <strong>Inversiones</strong>
                        {di === "colocacion" ? " como inversión nueva (la plata sale de la cuenta elegida)." : ": la inversión queda cerrada con este monto y esta fecha (la plata vuelve a la cuenta)."}
                      </div>
                    </>
                  );
                })()}
                {(() => {
                  // Renglon de MOVIMIENTOS INTERNOS: un pase pide la otra cuenta; un prestamo o aporte
                  // sin dueño fijo pide quien puso la plata. Va a la solapa Movimientos internos.
                  const mi = !addForm.editId ? destinoEnSolapa(addForm.itemKey) : null;
                  if (!mi || !onAddMovInterno) return null;
                  return (
                    <>
                      {mi.tipo === "pase" && cuentas.length > 0 && (
                        <SelectorCuenta
                          cuentas={cuentas}
                          company={addForm.company}
                          label={section?.dir === "in" ? "De qué cuenta sale" : "A qué cuenta va"}
                          value={addForm.cuentaOtraId}
                          onChange={(id) => setAddForm({ ...addForm, cuentaOtraId: id })}
                        />
                      )}
                      {mi.tipo === "capital" && !mi.origin && (
                        <label style={lblStyle}>{mi.direction === "devuelto" ? "A quién se le devuelve" : "Quién puso la plata"}
                          <input
                            style={styles.input}
                            value={addForm.origenMovInt || ""}
                            placeholder={addForm.itemKey.includes("empresa") || addForm.itemKey.includes("bga") ? "BGA / De Raíz" : "Nombre"}
                            onChange={(e) => setAddForm({ ...addForm, origenMovInt: e.target.value })}
                          />
                        </label>
                      )}
                      <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                        Se carga en la solapa <strong>Movimientos internos</strong>
                        {mi.tipo === "pase" ? " como pase entre cuentas: sale de una y entra en la otra (las dos patas aparecen solas)." : " como aporte / préstamo, y vuelve solo a esta planilla."}
                      </div>
                    </>
                  );
                })()}
                {section?.dir === "out" && (onAddCostEntry || onAddCommission) && !(!addForm.editId && onAddMovInterno && destinoEnSolapa(addForm.itemKey)) && !(!addForm.editId && onAddInversion && destinoInversion(addForm.itemKey)) && !(!addForm.editId && onAddRetiro && addForm.itemKey === "rs_retiros") && !(!addForm.editId && parseRenglonProveedor(addForm.itemKey)) && (
                  <label style={lblStyle}>Qué estás cargando
                    <select
                      style={styles.input}
                      value={addForm.destinoEgreso}
                      onChange={(e) => setAddForm({ ...addForm, destinoEgreso: e.target.value as any })}
                    >
                      <option value="">Movimiento del calendario</option>
                      {onAddCostEntry && <option value="gasto">Gasto (se carga en Costos)</option>}
                      {onAddCommission && <option value="comision">Comisión de un trabajo</option>}
                    </select>
                  </label>
                )}
                {section?.dir === "out" && addForm.destinoEgreso === "comision" && (
                  <label style={lblStyle}>Trabajo
                    <select
                      style={styles.input}
                      value={addForm.jobPpto}
                      onChange={(e) => setAddForm({ ...addForm, jobPpto: e.target.value })}
                    >
                      <option value="">— Elegí el trabajo —</option>
                      {jobs
                        .filter((j) => j.active !== false && (addForm.company ? j.company === addForm.company : true))
                        .map((j) => (
                          <option key={`c-${j.budgetNumber}-${j.client}`} value={String(j.budgetNumber)}>
                            {j.budgetNumber} · {j.client}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {section?.dir === "out" && addForm.destinoEgreso === "gasto" && (
                  <>
                    <label style={lblStyle}>Cómo se pagó
                      <select
                        style={styles.input}
                        value={addForm.paymentMethod}
                        onChange={(e) => setAddForm({ ...addForm, paymentMethod: e.target.value as any })}
                      >
                        <option value="">— Elegí —</option>
                        {PAYMENT_METHOD_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </label>
                    <label style={lblStyle}>Grupo de costo
                      <select
                        style={styles.input}
                        value={addForm.grupoCosto}
                        onChange={(e) => setAddForm({ ...addForm, grupoCosto: e.target.value })}
                      >
                        <option value="">— Elegí —</option>
                        {costGroupNames.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </label>
                    <div style={{ ...styles.noticeBox, gridColumn: "1 / -1", margin: 0, fontSize: 12 }}>
                      Se carga como <strong>gasto en Costos</strong> y vuelve solo a esta planilla. Es el
                      mismo gasto, no dos.
                    </div>
                  </>
                )}
                {section?.dir === "out" && !addForm.destinoEgreso && (
                  <label style={lblStyle}>Categoría (para marcadores)
                    <select style={styles.input} value={addForm.costKind} onChange={(e) => setAddForm({ ...addForm, costKind: e.target.value as "" | "fijo" | "variable" })}>
                      <option value="">— Sin categoría —</option>
                      <option value="fijo">Costo fijo</option>
                      <option value="variable">Costo variable</option>
                    </select>
                  </label>
                )}
                <label style={lblStyle}>Notas (opcional)
                  <input style={styles.input} value={addForm.notes} onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })} />
                </label>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 14 }}>
                <button style={btnSecondary} onClick={() => setAddForm(null)}>Cancelar</button>
                {faltaCuenta(addForm) && (
                  <div style={{ fontSize: 12.5, color: "#b91c1c" }}>
                    Falta elegir {section?.dir === "in" ? "a qué cuenta entra" : "de qué cuenta sale"} la plata.
                  </div>
                )}
                <button style={btnPrimary} onClick={confirmAdd} disabled={faltaCuenta(addForm) || !(Number(addForm.amount) > 0) || !addForm.company || (isCob ? false : !addForm.itemKey) || (addForm.itemKey === "__custom__" && !addForm.customLabel.trim())}>
                  Guardar en el sistema
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// Ancho de las columnas: sale de dos variables CSS que pone el contenedor (--cal-label-w para la
// columna Concepto y --cal-day-w para los días). Así se cambia el ancho de TODA la planilla de una,
// arrastrando el borde del encabezado, sin tocar celda por celda.
const LABEL_W_DEFAULT = 230;
const DAY_W_DEFAULT = 56;
// Vista compacta (botón "Compacto"): entra mucha más planilla en la misma pantalla.
const LABEL_W_COMPACT = 130;
const DAY_W_COMPACT = 40;
// Las columnas de la tabla (<col>): con tableLayout "fixed" son las que fijan el ancho real.
const labelColWidth = { width: `var(--cal-label-w, ${LABEL_W_DEFAULT}px)` } as const;
const dayColWidth = { width: `var(--cal-day-w, ${DAY_W_DEFAULT}px)` } as const;
const labelWidth = {
  width: `var(--cal-label-w, ${LABEL_W_DEFAULT}px)`,
  minWidth: `var(--cal-label-w, ${LABEL_W_DEFAULT}px)`,
  maxWidth: `var(--cal-label-w, ${LABEL_W_DEFAULT}px)`,
  overflow: "hidden",
  textOverflow: "ellipsis",
} as const;
const dayWidth = {
  width: `var(--cal-day-w, ${DAY_W_DEFAULT}px)`,
  minWidth: `var(--cal-day-w, ${DAY_W_DEFAULT}px)`,
  maxWidth: `var(--cal-day-w, ${DAY_W_DEFAULT}px)`,
  overflow: "hidden",
} as const;
const thStickyCorner: React.CSSProperties = {
  position: "sticky", left: 0, zIndex: 3, background: "#f1f5f9", textAlign: "left",
  padding: "6px 10px", borderBottom: "1px solid #e2e8f0", ...labelWidth,
};
const thMonth: React.CSSProperties = {
  padding: "4px 8px", background: "#e2e8f0", borderLeft: "2px solid #cbd5e1", fontWeight: 800, textAlign: "center",
  position: "sticky", zIndex: 4,
};
const thDay: React.CSSProperties = {
  padding: "4px 6px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#64748b",
  textAlign: "right", position: "sticky", zIndex: 4, boxShadow: "inset 0 -1px 0 #e2e8f0", ...dayWidth,
};
const tdStickyLabel: React.CSSProperties = {
  position: "sticky", left: 0, zIndex: 2, background: "#ffffff", padding: "5px 10px", textAlign: "left",
  borderBottom: "1px solid #f1f5f9", fontWeight: 600, ...labelWidth,
};
// Alto fijo de cada fila de TOTALES. Es fijo a proposito: con el alto conocido se puede calcular el
// `top` de cada una sin medirlas, y quedan todas parejas una abajo de la otra pegadas al encabezado.
// Es el alto de arranque: desde la barra se agranda o achica (el top se sigue calculando con el alto elegido).
const TOT_ROW_H = 22;
const TOT_ROW_H_MIN = 18;
const TOT_ROW_H_MAX = 64;

// Lo comun a todas las celdas de dia va UNA vez, para la planilla entera, y no repetido en cada una de las miles de
// celdas (escribirlo celda por celda era buena parte de lo que tardaba en abrir). Cada celda lleva solo lo propio.
const ESTILO_CELDAS = `.planilla-calendario td { padding: 4px 6px; border-bottom: 1px solid #f1f5f9; text-align: right; overflow: hidden;
  width: ${dayWidth.width}; min-width: ${dayWidth.minWidth}; max-width: ${dayWidth.maxWidth}; }`;
const tdCell: React.CSSProperties = {};
// Manija para arrastrar el borde de una columna (como en una planilla). Doble click vuelve al original.
// Se VE (una rayita gris en el borde del encabezado): si es invisible, nadie se entera de que existe.
const resizeHandle: React.CSSProperties = {
  position: "absolute", top: 0, right: 0, width: 7, height: "100%", cursor: "col-resize",
  userSelect: "none", background: "transparent", borderRight: "2px solid #94a3b8",
};
const overlayStyle: React.CSSProperties = {
  position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 50,
  display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
};
const modalStyle: React.CSSProperties = {
  background: "#fff", borderRadius: 12, padding: 18, width: "min(460px, 96vw)", maxHeight: "90vh",
  overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
};
const lblStyle: React.CSSProperties = { display: "grid", gap: 4, fontSize: 13, fontWeight: 600 };
const usdPill: React.CSSProperties = {
  display: "inline-block", background: "#0284c7", color: "#fff", fontWeight: 800, fontSize: 10,
  borderRadius: 999, padding: "1px 6px", marginRight: 4, verticalAlign: "middle",
};
const costChip: React.CSSProperties = {
  display: "inline-block", fontWeight: 800, fontSize: 9, borderRadius: 4, padding: "0px 4px", marginLeft: 5, verticalAlign: "middle",
};
// Celda con PREVISION y sin debito todavia: se ve que se viene, pero en gris y en cursiva para que
// nunca se confunda con plata que ya se movio (la prevision no suma al neto).
// Violeta de lo ESTIMADO (lo programado sumado al real).
const VIOLETA_ESTIMADO = "#7c3aed";
// Color de un pago programado segun su estado (los mismos que tenia el bloque Pagos programados).
const COLOR_PROGRAMADO: Record<string, string> = {
  vencido: "#b91c1c",
  hoy: "#b91c1c",
  proximo: "#b45309",
  en_ventana: "#7c3aed",
  futuro: "#7c3aed",
};
const previstaCell: React.CSSProperties = {
  color: "#94a3b8", fontStyle: "italic", fontWeight: 500,
};
// Cobros previstos de un trabajo: los mismos colores que en la ficha (violeta / rojo).
const ESTADO_COBRO = {
  estimado: { fg: "#7c3aed", bg: "#ede9fe" },
  inamovible: { fg: "#dc2626", bg: "#fee2e2" },
} as const;
// El debito del mes ya cubrio lo previsto.
const prevOkChip: React.CSSProperties = {
  color: "#16a34a", fontWeight: 800, fontSize: 9, marginLeft: 3, verticalAlign: "middle",
};
const bnPill: React.CSSProperties = {
  display: "inline-block", fontWeight: 800, fontSize: 8, borderRadius: 3, padding: "0px 3px", marginRight: 3, verticalAlign: "middle",
};
// Bandera roja dibujada, NO un caracter: el emoji depende de la fuente del sistema y el glifo
// U+2691 que habia antes era fino y monocromo, no se veia en una celda de dia.
// Pie de los menus cuando la planilla es solo para ver: dice donde se carga, para que no parezca roto.
function SoloParaVer() {
  return (
    <div style={{ fontSize: 11, color: "#94a3b8", padding: "6px 8px 2px", lineHeight: 1.4, borderTop: "1px solid #f1f5f9", marginTop: 4 }}>
      La planilla es solo para ver: lo que muestra se carga y se edita en su solapa.
    </div>
  );
}

function BanderaRoja({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size + 2}
      viewBox="0 0 11 13"
      aria-hidden="true"
      style={{ verticalAlign: "-1px", marginRight: 2, flexShrink: 0 }}
    >
      <rect x="0" y="0" width="1.6" height="13" fill="#7f1d1d" />
      <path d="M1.6 0.8 H10.4 L7.6 4 L10.4 7.2 H1.6 Z" fill="#dc2626" />
    </svg>
  );
}
const dPill: React.CSSProperties = {
  display: "inline-block", fontWeight: 800, fontSize: 9, borderRadius: 999, padding: "0px 6px", marginLeft: 6,
  background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5", verticalAlign: "middle",
};
const alertPill: React.CSSProperties = {
  display: "inline-block", fontWeight: 700, fontSize: 10, borderRadius: 6, padding: "0px 6px", marginLeft: 8,
  background: "#ffedd5", color: "#9a3412", border: "1px solid #fdba74", verticalAlign: "middle",
};
const miniAdd: React.CSSProperties = {
  padding: "2px 8px", borderRadius: 6, border: "1px dashed #86efac", background: "#f0fdf4", cursor: "pointer", fontSize: 12,
};
const btnSecondary: React.CSSProperties = {
  padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer", fontWeight: 600,
};
const btnPrimary: React.CSSProperties = {
  padding: "8px 14px", borderRadius: 8, border: "none", background: "#14213d", color: "#fff", cursor: "pointer", fontWeight: 700,
};
