import type { MuebleDelPresupuesto } from "./presupuestoMuebles";
// Dominio: tipos y constantes base del Sistema de Gestion Grupo BGA.
// Extraido de App.tsx para reducir el monolito. Sin logica de UI ni estado.

export type CompanyName = string;
export type CompanyScope = CompanyName | "General";

export const WORK_TYPE_OPTIONS = [
  "General",
  "Mobiliario",
  "Cocina",
  "Vestidor",
  "Oficina",
  "Local comercial",
  "Obra especial",
] as const;

// Editable en Acceso → Listados del sistema: WORK_TYPE_OPTIONS son solo los de siempre.
export type WorkTypeName = string;

export type TabKey =
  | "acceso"
  | "cashflow"
  | "calendarioAnual"
  | "fabricacion"
  | "compras"
  | "cajaChica"
  | "presupuesto"
  | "marcadores"
  | "historial"
  | "aprobados"
  | "facturacion"
  | "emitirFacturas"
  | "stock"
  | "personal"
  | "asistencia"
  | "costos"
  | "bancos"
  | "tarjetas"
  | "movimientosInternos"
  | "seguros"
  | "desendeudamiento"
  | "inversiones"
  | "documentos"
  | "agenda"
  | "manual";

export type PrintMode =
  | ""
  | "client-budget"
  | "payment-receipt"
  | "recibo-blanco"
  | "recibo-negro"
  | "recibo-dia"
  | "report-cashflow"
  | "report-fabricacion"
  | "report-compras"
  | "report-caja-chica"
  | "report-marcadores"
  | "report-historial"
  | "report-crm"
  | "report-aprobados"
  | "report-stock"
  | "report-personal"
  | "report-facturacion";

export type Material = {
  id: number;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  stockCode?: string;
  stockGroup?: string;
  stockLocation?: string;
  sortOrder?: number;
  sourceMarkerId?: number;
  sourceCompany?: CompanyName;
  // Vino de los materiales de los tipos de mueble (27/10/2026): al volver a pasarlos se reemplazan, no se duplican.
  desdeMuebles?: boolean;
  // Lo que puso la ficha: lo que sea distinto se corrigio a mano y no se pisa (domain/cargaDesdeFicha).
  sello?: Record<string, string | number>;
  // El material generico del tipo de mueble del que vino (30/10/2026): al volver a pasarlos se respeta el articulo elegido.
  generico?: string;
  articuloId?: number;
  // La cantidad se corrigio a mano al pasarla (se respeta al volver a pasar) y el articulo no tiene precio (se marca en rojo).
  cantidadManual?: boolean;
  sinPrecio?: boolean;
};

export type LaborRow = {
  id: number;
  category: string;
  employees: number;
  monthlyHoursPerEmployee: number;
  hourlyRate: number;
  jobHours: number;
  sourceMarkerId?: number;
  sourceCompany?: CompanyName;
  desdeMuebles?: boolean;
  sello?: Record<string, string | number>;
  // Fila de una persona puntual (sale de los muebles del presupuesto: quien hace cada tarea).
  employeeId?: number;
};

export type FixedCost = {
  id: number;
  description: string;
  amount: number;
  sourceMarkerId?: number;
  sourceCompany?: CompanyName;
};

export type MarkerFixedGroup = string;

export type FixedMarker = {
  id: number;
  company: CompanyName;
  workType: WorkTypeName;
  group: MarkerFixedGroup;
  description: string;
  amount: number;
  active: boolean;
  notes: string;
  // Costos empresariales: en que presupuestos entra (los de su empresa, los de las dos o ninguno).
  impactaEn?: "empresa" | "ambas" | "ninguna";
  // true = el monto no manda: el grupo usa el promedio de los ultimos 3 meses.
  sigueSugerido?: boolean;
};

export type SupplyMarkerSubtype =
  | "Insumos basicos"
  | "Flete"
  | "Entrega"
  | "Embalaje"
  | "Viaticos";

// La lista para elegir en la ficha del marcador (16/11/2026: estaba escrita a mano en la fila).
export const SUPPLY_MARKER_SUBTYPES: SupplyMarkerSubtype[] = [
  "Insumos basicos",
  "Flete",
  "Entrega",
  "Embalaje",
  "Viaticos",
];

export type SupplyMarker = {
  id: number;
  company: CompanyName;
  workType: WorkTypeName;
  subtype: SupplyMarkerSubtype;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  active: boolean;
  notes: string;
};

export type LaborMarker = {
  id: number;
  company: CompanyName;
  workType: WorkTypeName;
  category: string;
  employees: number;
  monthlyHoursPerEmployee: number;
  hourlyRate: number;
  hoursBase: number;
  active: boolean;
  notes: string;
};

export type PersonalProvisionKind = "EPP" | "Insumos" | "Examenes" | "Capacitaciones";
export const PERSONAL_PROVISION_KINDS: PersonalProvisionKind[] = [
  "EPP",
  "Insumos",
  "Examenes",
  "Capacitaciones",
];

// Costo mensual de provisiones POR EMPLEADO abierto por tipo. `total` es la suma de los cuatro tipos:
// se guarda calculado para que el impacto de la empresa no dependa de volver a sumar en cada vista.
export type ProvisionBreakdown = Record<PersonalProvisionKind, number> & { total: number };

export type PersonalProvisionMarker = {
  id: number;
  company: CompanyName;
  shared: boolean;
  kind: PersonalProvisionKind;
  sourceStockCode?: string;
  description: string;
  amountPerDelivery: number;
  periodicityMonths: number;
  active: boolean;
  notes: string;
};

export type BudgetImage = {
  name: string;
  preview: string;
};

export type BudgetDiscount = {
  id: number;
  description: string;
  amount: number;
  // Modo de descuento (F: descuentos en %). "monto" usa amount; "porcentaje" usa pct sobre el
  // precio antes de descuentos. Si esta undefined, se asume "monto" (compatibilidad con lo viejo).
  mode?: "monto" | "porcentaje";
  pct?: number;
};

export type BudgetIncrease = {
  id: number;
  description: string;
  pct: number;
};

export type BudgetSectionTotals = {
  totalMaterials: number;
  totalBasicSupplies: number;
  totalLabor: number;
  laborDeviationAmount: number;
  fixedCostsApplied: number;
  deviationAmount: number;
  totalCost: number;
  totalIncreaseAmount: number;
  preDiscountNetPrice: number;
  totalDiscountAmount: number;
  netPrice: number;
  finalPrice: number;
  totalJobHours: number;
  totalAvailableHours: number;
  occupancyPct: number;
};

export type BudgetSection = {
  // Muebles del bloque (tipo, cantidad, medidas): de su receta salen las horas. Ver domain/presupuestoMuebles.
  muebles?: MuebleDelPresupuesto[];
  id: number;
  title: string;
  notes: string;
  // Cantidad cotizada del bloque. El bloque se cotiza como 1 unidad y se escala x N (N unidades
  // identicas) sin rehacer el presupuesto. Ausente = 1 (presupuestos viejos). Escala precio, costo,
  // horas de trabajo y ocupacion; los totales por unidad quedan guardados en `totals`.
  quantity?: number;
  // Moneda del bloque. Ausente = ARS (pesos). Un presupuesto puede tener bloques en pesos y bloques
  // en USD; sus totales NUNCA se suman entre si (se consolidan por moneda por separado).
  currency?: "ARS" | "USD";
  materials: Material[];
  basicSupplies: Material[];
  labor: LaborRow[];
  fixedCosts: FixedCost[];
  increases: BudgetIncrease[];
  discounts: BudgetDiscount[];
  totals: BudgetSectionTotals;
  savedAt: string;
};

export type BudgetData = {
  company: CompanyName;
  workType: WorkTypeName;
  number: string;
  date: string;
  client: string;
  clientId?: number;
  clientTaxId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  clientNotes: string;
  cuit: string;
  project: string;
  paymentTerms: string;
  deliveryTerm: string;
  validity: string;
  notes: string;
  scope: string;
  deliveryDestination: string;
  projectManager: string;
  maxRequirementDate: string;
  billedPct: number;
  // % de anticipo como dato numerico explicito. Si es undefined (presupuestos viejos), el calculo
  // cae al parseo del texto "forma de pago" (paymentTerms). Una vez seteado, manda el numero.
  advancePct?: number;
  isUpdate: boolean;
  updateLabel: string;
  logos: BudgetImage[];
  referenceImages: BudgetImage[];
};

export type BudgetSnapshot = {
  budget: BudgetData;
  muebles?: MuebleDelPresupuesto[];
  subBudgets: BudgetSection[];
  materials: Material[];
  basicSupplies: Material[];
  labor: LaborRow[];
  fixedCosts: FixedCost[];
  increases: BudgetIncrease[];
  discounts: BudgetDiscount[];
  params: {
    deviationPct: number;
    markupPct: number;
    vatPct: number;
    allocationMode: "auto" | "manual";
    manualAllocationPct: number;
    laborDeviationPct: number;
    commissionPct: number;
  };
  totals: {
    totalMaterials: number;
    totalBasicSupplies: number;
    totalLabor: number;
    laborDeviationPct: number;
    laborDeviationAmount: number;
    fixedCostsApplied: number;
    deviationAmount: number;
    totalCost: number;
    totalIncreaseAmount: number;
    preDiscountNetPrice: number;
    totalDiscountAmount: number;
    netPrice: number;
    finalPrice: number;
    commissionAmount: number;
    totalJobHours: number;
    totalAvailableHours: number;
    occupancyPct: number;
  };
};

// Cliente del CRM como ENTIDAD (fuente de verdad). id estable; el vinculo primario con
// presupuestos/trabajos es clientId, con fallback por nombre normalizado para datos viejos.
export type CrmClient = {
  id: number;
  name: string;
  taxId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  notes: string;
  company: CompanyName;
  createdAt: string;
  // Direccion del cliente / de la obra (opcional: datos viejos no la tienen). Se completa en la ficha.
  direccion?: string;
};

export type SavedBudget = {
  id: number;
  rootBudgetId: number;
  revisionNumber: number;
  isUpdate: boolean;
  status: "borrador" | "aprobado" | "no_aprobado";
  exportedAs: "presupuesto";
  number: string;
  company: CompanyName;
  client: string;
  clientId?: number;
  project: string;
  date: string;
  deliveryTerm: string;
  deliveryDestination: string;
  projectManager: string;
  maxRequirementDate: string;
  commissionPct: number;
  commissionAmount: number;
  totalDiscountAmount: number;
  netPrice: number;
  finalPrice: number;
  netPriceUsd?: number; // neto de los bloques dolarizados (0 si no hay). No se suma con netPrice.
  laborOccupancyPct: number;
  exportedAt?: string;
  snapshot: BudgetSnapshot;
};

export type Invoice = {
  id: number;
  businessName: string;
  taxId: string;
  invoiceType: string;
  // Lo que trae el listado de ARCA y faltaba en la ficha del trabajo (Nicolas, 14/11/2026): sin el punto de
  // venta y la moneda no se puede cruzar el comprobante contra ARCA. Ver domain/facturaEmitida.ts.
  pointOfSale?: string;
  currency?: string;
  // Una misma factura que cubre VARIOS trabajos (Nicolas, 14/11/2026: "son 2 trabajos que se facturaron
  // juntos"): en cada trabajo va su parte y esto dice que no es un duplicado. Ver domain/facturaEmitida.ts.
  repartida?: boolean;
  notes?: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotal: number;
  vatRate?: number; // alicuota %; si esta seteada, IVA y total se calculan desde subtotal + alicuota
  vat: number;
  total: number;
  attachmentName?: string;
  // Datos de la emision en AFIP (WSFE). Vacios = no emitida por el sistema.
  afipCae?: string;
  afipCaeVto?: string;
  afipCbteNro?: number;
  afipPtoVta?: number;
  afipCbteTipo?: number;
  afipResultado?: string; // "A" aprobada / "R" rechazada
  afipError?: string;
  afipEnv?: string; // "homo" | "prod"
};

export type Payment = {
  // Fecha ANTERIOR a la apertura de su cuenta: "suma" = cuenta igual en el saldo; "no" (o ausente) = ya estaba
  // dentro del saldo de apertura. Se pregunta al guardar (2026-10-21). Ver domain/cuentas.ts.
  antesDeApertura?: "suma" | "no";
  id: number;
  paymentNumber: string;
  paymentDate: string;
  transactionType: "efectivo" | "transferencia" | "cheque" | "otros";
  administration?: "blanco" | "negro"; // circuito del pago; default blanco si no se elige
  currency?: "ARS" | "USD"; // moneda del pago; ausente = ARS (pesos). USD y ARS nunca se suman.
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  // Cotización U$S→$ a la que se tomó el billete (solo aplica a pagos en USD). Es "a cuánto se
  // tomó el dólar" en ese cobro puntual.
  exchangeRate?: number;
  // Si es true (y hay exchangeRate>0), el pago en USD se PESIFICA: su equivalente en pesos
  // (amount × exchangeRate) descuenta del saldo en PESOS del trabajo y sale del circuito U$S
  // (no cuenta como dólar cobrado ni entra a la billetera USD de la reserva). Ausente/false =
  // dólar puro (descuenta del saldo U$S, como siempre).
  arsApplied?: boolean;
  // Cuota del plan de financiacion del trabajo que paga este cobro (29/12/2026, domain/financiacion.ts). Ausente = cobro comun.
  cuotaFinanciacion?: number;
  financiacionId?: number; // de cual financiacion (un trabajo puede tener varias). Ausente = la primera.
  attachmentName?: string;
  // ESTADO DEL COBRO (Nicolas, 2026-10-13). Ausente/"realizado" = plata que entro. "estimado" (violeta)
  // e "inamovible" (rojo) son cobros PREVISTOS: viven en ApprovedJob.cobrosPrevistos, no en payments,
  // y no suman en el cobrado, ni en la planilla, ni en la plata disponible hasta pasar a realizado.
  estado?: "realizado" | "estimado" | "inamovible";
  // El credito del extracto con el que quedo linkeado este cobro (25/11/2026). Solo control: no mueve plata.
  bankEntryId?: number;
  notes?: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

export type Retention = {
  id: number;
  notes?: string;
  retentionNumber: string;
  retentionDate: string;
  retentionType: string;
  amount: number;
  attachmentName?: string;
};

export type LegacyApprovedInvoice = {
  invoiceDate: string;
  subtotal: number;
  vat: number;
  total: number;
};

export type LegacyApprovedPayment = {
  paymentDate: string;
  amount: number;
};

export type LegacyApprovedRetention = {
  retentionType: string;
  amount: number;
};

export type LegacyApprovedAdditional = {
  description: string;
  amount: number;
  date: string;
};

export type LegacyApprovedImportRow = {
  budgetNumber: string;
  client: string;
  project: string;
  approvalDate: string;
  deliveryTerm: string;
  paymentTerms: string;
  commissionAmount: number;
  observations: string;
  notes: string;
  executionStatus: ApprovedJob["executionStatus"];
  soldNetPrice: number;
  businessName: string;
  taxId: string;
  invoiceNumber: string;
  invoices: LegacyApprovedInvoice[];
  payments: LegacyApprovedPayment[];
  retentions: LegacyApprovedRetention[];
  additionals: LegacyApprovedAdditional[];
};

export type AdditionalItem = {
  id: number;
  date: string;
  description: string;
  amount: number; // neto del adicional (sin IVA)
  // Circuito del adicional. Ausente = blanco (compat con datos viejos). Blanco discrimina IVA y suma
  // al circuito blanco; negro va por fuera (sin IVA), al circuito negro.
  administration?: "blanco" | "negro";
  // % del neto que se FACTURA (18/12/2026): esa parte es blanco con IVA y el resto negro. Ausente = 100% si es blanco,
  // 0% si es negro. Ver domain/adicionales.ts.
  billedPct?: number;
  // Alicuota de IVA del adicional blanco (%). Ausente = usa el vatPct del presupuesto (o 21%). En los
  // adicionales negros no aplica.
  vatRate?: number;
  // Moneda del adicional. Ausente = pesos (compat). Un adicional en U$S NUNCA se suma a los totales en
  // pesos: va al track en dolares del trabajo (vendido/saldo U$S), separado por blanco/negro.
  currency?: "ARS" | "USD";
  notes: string;
};

export type CommissionPayment = {
  id: number;
  paymentDate: string;
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  note: string;
  // Circuito del pago de comisión (definición administrativa). Ausente = blanco.
  administration?: "blanco" | "negro";
  attachmentName?: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

export type ApprovedJob = {
  id: number;
  budgetId: number;
  rootBudgetId: number;
  revisionNumber: number;
  isUpdate: boolean;
  sourceType: "from_budget" | "direct" | "imported";
  legacyImported?: boolean;
  budgetNumber: string;
  company: CompanyName;
  client: string;
  clientId?: number;
  project: string;
  date: string;
  approvalDate: string;
  startDate: string;
  deliveryDate: string;
  deliveryTerm: string;
  deliveryDestination: string;
  projectManager: string;
  maxRequirementDate: string;
  soldNetPrice: number;
  soldGrossPrice: number;
  // Neto vendido en USD (suma de los bloques dolarizados del presupuesto). Ausente/0 = todo pesos.
  // NUNCA se suma con soldNetPrice (pesos): el saldo en dolares se sigue por separado.
  soldNetPriceUsd?: number;
  billedPct: number;
  // % de anticipo numerico (sincronizado desde el presupuesto). Si es undefined, el calculo
  // cae al parseo de la forma de pago del snapshot.
  advancePct?: number;
  commissionPct: number;
  commissionAmount: number;
  totalDiscountAmount: number;
  estimatedJobHours: number;
  estimatedOccupancyPct: number;
  estimatedMaterialCost: number;
  executionStatus: "pendiente" | "en_curso" | "entregado" | "finalizado";
  // AJUSTE DE CIERRE (27/10/2026): la diferencia chica con la que se dio por terminado el trabajo. Positivo = lo que no
  // se cobro; negativo = lo cobrado de mas. Deja el saldo en cero y va a Costos, grupo "Arqueo de caja".
  ajusteCierre?: { monto: number; fecha: string; firmante?: string };
  notes: string;
  workFiles: {
    id: number;
    kind: "plano" | "referencia";
    name: string;
  }[];
  // Fecha (ISO) en que se confirmo que los planos de fabricacion estan terminados. Vacio/undefined =
  // sin confirmar. Con archivos plano pero sin confirmar => "en proceso" (lo sabe el usuario, no el
  // sistema: puede haber 20 planos y faltar 5 en un mismo archivo). Ver domain/planos.ts.
  planosConfirmedAt?: string;
  additionals: AdditionalItem[];
  // Descuentos aplicados DESPUES de aprobado el trabajo (el cliente da de baja algo). Misma forma que
  // un adicional (fecha, descripcion, monto) pero RESTAN del valor a cobrar. Opcional: datos viejos no lo tienen.
  discounts?: AdditionalItem[];
  commissionPayments: CommissionPayment[];
  invoices: Invoice[];
  payments: Payment[];
  // Cobros PREVISTOS (estimado / inamovible). Van APARTE de payments a proposito: todo lo que suma
  // cobranzas lee payments, asi que lo previsto no puede colarse en ningun total. Al pasarlo a
  // "realizado" se mueve a payments y recien ahi suma.
  cobrosPrevistos?: Payment[];
  // Plan de financiacion del saldo (29/12/2026). Los pagos de sus cuotas son cobros comunes con cuotaFinanciacion.
  // Puede haber varias (29/12/2026: una parte en blanco y otra en negro). Leer SIEMPRE con planesDelTrabajo().
  financiaciones?: import("./financiacion").Financiacion[];
  financiacion?: import("./financiacion").Financiacion; // como se guardaba cuando era una sola
  // Devoluciones al cliente (30/12/2026): compra menos y se le devuelve plata. Ver domain/devoluciones.ts.
  devoluciones?: import("./devoluciones").Devolucion[];
  retentions: Retention[];
  snapshot: BudgetSnapshot;
  // Fabricacion (fase 4, 2026-10-26): los muebles del trabajo (del presupuesto, o cargados en Fabricacion para los
  // presupuestos viejos), desde cuando arranca en fabrica y la holgura pedida (dias habiles). Ver domain/cronograma.ts.
  // checklist: el ok antes de lanzar a produccion (materiales, insumos, herrajes) dado A MANO, con firma (30/10/2026).
  fabricacion?: { muebles?: MuebleDelPresupuesto[]; inicio?: string; holguraDias?: number; checklist?: import("./checklistProduccion").ChecklistProduccion };
};

export type FinancialItemType = "facturacion" | "cobranza" | "pago";
export type FinancialItemStatus = "pendiente" | "realizado";

export type FinancialCalendarItem = {
  id: number;
  company: CompanyName;
  date: string;
  type: FinancialItemType;
  status: FinancialItemStatus;
  title: string;
  jobCode: string;
  client: string;
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  notes: string;
  autoGenerated?: boolean;
  sourceJobId?: number;
  sourceRefId?: number; // id de la factura/pago real que origina este item (para matchear en la regen)
  preset?: "factura" | "anticipo" | "saldo" | "cobranza";
  // Circuito del movimiento (blanco/negro). Permite separar administraciones y ver cruces.
  administration?: "blanco" | "negro";
  // Subcategoría de ingreso (solo cobranzas), para el Calendario anual: cobranza de trabajo (ppto +
  // cliente), préstamo recibido, ingreso financiero o ingreso vario. Ausente = trabajo.
  incomeCategory?: "trabajo" | "prestamo" | "financiero" | "varios";
  // Renglón del Calendario anual (chart of accounts, ver domain/calendarStructure.ts) al que se clasifica
  // este movimiento. Permite ubicarlo en la sección/ítem exacto de la planilla.
  conceptKey?: string;
  // Categoría del gasto para identificar costos fijos/variables (después se llevan a marcadores).
  costKind?: "fijo" | "variable";
  // Si el usuario editó a mano un item autogenerado (p.ej. partió el saldo en cuotas),
  // la regeneración NO lo recalcula: respeta lo cargado a mano ("sin pisarse").
  userEdited?: boolean;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
  // Solapa que lo cargo. "facturacion" = solapa Facturacion y cobranzas. Ausente (y sin trabajo) = cargado
  // en la planilla o importado de la planilla vieja: ya no se ve en el cash flow (domain/calendarFeeds.ts).
  origen?: "facturacion";
};

export type PurchaseInvoice = {
  id: number;
  company: CompanyName;
  administration: "blanco" | "negro";
  source: "compras" | "caja_chica";
  pettyCashExpenseId?: number;
  supplier: string;
  taxId: string;
  receiptKind: string;
  receiptLetter: string;
  invoiceNumber: string;
  invoiceDate: string;
  currency: string;
  exemptAmount: number;
  net21: number;
  subtotal: number;
  vat: number;
  total: number;
  notes: string;
  attachmentName?: string;
  extractedAutomatically: boolean;
  // Esta factura (cargada a mano o en caja chica) se ENCONTRO en el listado de ARCA al importarlo: esta
  // declarada por el proveedor y no se volvio a cargar. Ver domain/arcaCruce.ts.
  arcaCruzada?: boolean;
  // Pago (CostEntry) vinculado a esta factura de compra. Ausente/null = sin pago -> deuda con el
  // proveedor (cuenta corriente). Ver domain/supplierAccounts.ts.
  paidByCostEntryId?: number | null;
  // DERIVADO (no se guarda): id del movimiento del banco que paga esta factura. Sale de
  // BankStatementEntry.assignedPurchaseInvoiceId, que es la unica fuente de verdad del vinculo.
  paidByBankEntryId?: number | null;
  // QUIEN PUSO LA PLATA. Vacio = la empresa (lo normal). Con un nombre = esa persona (empleado, socio
  // o un tercero) la pago de su bolsillo, asi que la empresa le queda debiendo hasta `reimbursedAt`.
  // Es UN solo campo aunque se pueda editar desde dos lados (la ficha de la factura y el vinculo del
  // pago): asi las dos vistas no pueden contradecirse. Ver domain/purchaseLedger.ts.
  paidByPerson?: string;
  // Fecha en que se le reintegro a esa persona. Con fecha, sale de la deuda.
  reimbursedAt?: string;
  // Tipo de gasto propio de esta factura (si no, el del proveedor con candado).
  conceptKey?: string;
  // Fecha de pago elegida para esta factura (si no, la de la condicion del proveedor).
  fechaPagoPrevista?: string;
  // FALTA INFORMACION (Nicolas, 23/11/2026): el gasto existe y tiene factura, pero la factura todavia no esta en
  // mano (se extravio, llega por mail). Se carga igual con lo que se sabe y queda avisando hasta completarla.
  faltaInfo?: boolean;
  faltaInfoNota?: string;
  // Grupo de costo de ESTA factura ("tipo|nombre"); si no, el del proveedor.
  grupoCosto?: string;
  // TODOS los pagos de la factura (varios pagos parciales, 2026-10-20). Ver domain/pagosDeFactura.ts.
  pagosIds?: number[];
  // Datos para el estudio contable (2026-10-20): alicuota de IVA (21 por defecto), otros impuestos y la
  // percepcion de IIBB. Total = neto + exento + IVA + otros impuestos + IIBB.
  vatRate?: number;
  otrosImpuestos?: number;
  iibb?: number;
  // De que cuenta se va a pagar lo que falta (banco o efectivo): para la suma estimada del cash flow.
  cuentaPrevista?: string;
  // Que se compro (la ficha unica de gasto, 12/11/2026: lo traia la rendicion de caja chica).
  descripcion?: string;
  // PAGO DEL IVA POR COMPRAS (Nicolas, 17/11/2026: "seguir por Compras"). Esta factura de ARCA es el pago
  // de la posicion de IVA de ESTE periodo ("2026-08"): con eso el tablero de la Posicion de IVA la cuenta
  // como su VEP y deja de decir "sin VEP". Ver domain/pagoDeIva.ts.
  ivaPeriodoMes?: string;
  // QUE OBLIGACION PAGA (Nicolas, 25/11/2026): ARCA cobra el IVA y tambien las cargas sociales, y el sindicato se paga
  // con un VEP y con una transferencia. Esto dice en que bloque de Pago a proveedores figura. Vacio = por el proveedor.
  obligacion?: "iva" | "cargas_sociales" | "sindicato";
};

// VIATICO EVENTUAL: anticipo a una persona por un viaje o un trabajo (solapa Caja chica y viaticos).
// Sale de una cuenta el dia del anticipo y despues se rinde. Ver domain/viaticos.ts.
// RETIRO SOCIETARIO: plata que retira un socio (Balance y estado de resultados / Calendario EGRESOS ·
// RETIROS SOCIETARIOS). Tambien se crea desde el arqueo del cierre de ejercicio.
export type RetiroSocietario = {
  id: number;
  company: CompanyName;
  fecha: string;
  socio: string;
  monto: number;
  moneda?: "ARS" | "USD";
  administration: "blanco" | "negro";
  cuentaId?: string;
  motivo: string;
  notas?: string;
  origen?: "manual" | "arqueo";
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// REINTEGRO DEL BANCO O DE LA TARJETA (29/12/2026). Ver domain/reintegros.ts.
export type Reintegro = {
  id: number;
  company: CompanyName;
  fecha: string; // el dia que se acredito (cuenta) o que figura en el resumen (tarjeta)
  monto: number;
  moneda?: "ARS" | "USD";
  donde: "cuenta" | "tarjeta";
  cuentaId?: string;
  tarjetaId?: number;
  motivo: string;
  notas?: string;
  bankEntryId?: number | null; // el credito del extracto con el que se linkeo
  antesDeApertura?: "suma" | "no";
  firmante?: string;
  firmadoEn?: string;
  creadoEn?: string;
};

export type Viatico = {
  id: number;
  company: CompanyName;
  persona: string;
  fecha: string; // yyyy-mm-dd
  monto: number;
  administration: "blanco" | "negro";
  motivo: string;
  cuentaId?: string;
  rendido?: boolean;
  notas: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// TIPOS DE CAJA CHICA (2026-10-14): ordenan las cajas y sus gastos (General, Viaticos, Obra...). Al
// asignar una caja se elige su tipo. Los viaticos son un tipo de caja chica, no una seccion aparte.
export type PettyCashType = {
  id: number;
  company: CompanyName;
  nombre: string;
};

export type PettyCashFund = {
  // Al asignar esta caja, si el responsable tenia deuda de cajas anteriores: true (o ausente) = esta caja la
  // cancela (se descuenta de lo que le queda); false = la deuda sigue y se paga aparte (2026-10-21).
  cancelaDeuda?: boolean;
  // Fecha ANTERIOR a la apertura de su cuenta: "suma" = cuenta igual en el saldo; "no" (o ausente) = ya estaba
  // dentro del saldo de apertura. Se pregunta al guardar (2026-10-21). Ver domain/cuentas.ts.
  antesDeApertura?: "suma" | "no";
  id: number;
  company: CompanyName;
  description: string;
  responsible: string;
  tipo?: string; // nombre del tipo de caja chica (ausente = "General")
  // `company` es la empresa de la que SALE la plata. Esta es la empresa a la que CORRESPONDEN los gastos
  // (ausente = la misma). Si son distintas, una le puso la plata a la otra.
  empresaImputada?: CompanyName;
  // Plata que se le entrega al responsable. Regla del usuario (2026-08-26): con la ASIGNACION la
  // plata ya se considera gastada, asi que este es el EGRESO que ve el Calendario anual. Los gastos
  // sueltos del fondo son el rinde y NO van al calendario (si fueran, se gastaria dos veces).
  assignedAmount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string; // de que cuenta sale el fondo
  // A que cuenta vuelve lo que sobra al cerrarlo. Ausente = a la misma de donde salio. Si es otra, es un
  // pase entre cuentas y se ve en Movimientos internos.
  cuentaDevolucionId?: string;
  // Origen de la plata del fondo (cuanto entro por cada circuito). Opcionales para datos viejos.
  assignedWhite?: number;
  assignedBlack?: number;
  deliveredDate: string;
  rechargeDate: string;
  notes: string;
  active: boolean;
  closed: boolean;
  closedDate: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

export type PettyCashExpense = {
  id: number;
  company: CompanyName;
  fundId: number | null;
  date: string;
  category: string;
  description: string;
  amount: number;
  administration: "negro" | "blanco";
  supplier: string;
  invoiceNumber: string;
  notes: string;
  attachmentName?: string;
  linkedPurchaseInvoiceId?: number | null;
  // Grupo de costo al que se imputa este gasto (fijo/variable) para la solapa Costos. Ausente/"" = cae
  // en el grupo auto "Caja chica". NO genera doble conteo: es el MISMO gasto, solo cambia a qué grupo va.
  costGroup?: string;
  // Tipo del grupo (fijo/variable): puede haber dos grupos con el mismo nombre y distinto tipo.
  costGroupKind?: "fijo" | "variable";
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

export type DebtPlan = {
  id: number;
  company: CompanyName;
  concept: string;
  dueDay: number;
  nextInstallmentAmount: number;
  remainingInstallments: number;
  nextDueDate: string;
  // Valor congelado en USD por cuota (referencia; equipos importados como la enchapadora). Es solo un
  // valor de referencia: NUNCA se suma con los pesos, igual que en deudas y aportes.
  usdValuePerInstallment?: number;
  notes: string;
  active: boolean;
  // --- Solapa DESENDEUDAMIENTO (2026-10-14): la deuda se trata como un proveedor. ---
  // MONEDA de la deuda (2026-11-14, pedido de Nicolas: "en desendeudamientos debemos tener una
  // administracion en USD preparada"). Ausente = pesos. Capital, cuotas y pendiente estan en esta
  // moneda y NUNCA se suman con los de la otra. Distinto de `usdValuePerInstallment`, que es solo
  // un valor de referencia de una deuda en pesos.
  currency?: "ARS" | "USD";
  tipo?: "plan_pago" | "prestamo" | "financiacion" | "otra";
  acreedor?: string; // a quien se le debe (AFIP, el banco, el tercero)
  grupoCosto?: string; // "tipo|nombre": donde van sus pagos en el cash flow
  administration?: "blanco" | "negro";
  capital?: number; // monto original de la deuda (referencia)
  fechaInicio?: string;
  // Cuotas estipuladas, cada una con el pago que la salda. Sin esto, se generan de los campos de arriba.
  cuotas?: import("./desendeudamiento").CuotaDeuda[];
  // DOS BLOQUES (2026-10-23, ver domain/desendeudamiento): prestamo o cuenta corriente con convenio. Ausente =
  // los prestamos se reconocen por el tipo o el nombre; el resto es cuenta corriente.
  bloque?: "prestamo" | "cuenta_corriente";
  // Cuenta corriente: las facturas del proveedor que entran en el convenio (se pagan con las cuotas).
  facturaIds?: number[];
  // Prestamo: el asiento del prestamo recibido (la plata que entro a la cuenta), en Deudas y aportes.
  ingresoCapitalId?: number;
};

// Efectivo fuera del banco Y fuera de caja chica (caja de seguridad, plata en mano). Se asienta a
// mano como movimientos para que la reserva lo muestre en la billetera de efectivo. El color
// (blanco/negro) depende del origen de esa plata: NO se asume blanco. Pesos y dolares nunca se suman.
export type CashHolding = {
  id: number;
  company: CompanyName;
  date: string; // "yyyy-mm-dd"
  description: string;
  currency: "ARS" | "USD";
  color: "blanco" | "negro";
  kind: "ingreso" | "egreso";
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  notes: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// BANDERITA DE REVISION en el Calendario anual.
//
// El sistema lo carga mas de una persona: si un numero no se entiende, en vez de mandar un mensaje
// suelto se planta una banderita sobre esa celda. La celda queda recuadrada en rojo para encontrarla
// de lejos, y el contador del encabezado dice cuantas hay abiertas.
//
// Marca una CELDA (renglon + dia), no un movimiento: es lo que la persona ve y toca, y sobrevive
// aunque atras haya varios movimientos o se corrija alguno.
export type CalendarFlag = {
  id: number;
  // sectionKey|itemKey|fecha — la coordenada de la celda dentro de la planilla.
  key: string;
  date: string;
  // Nombre del renglon, para poder listar las banderitas sin tener que ir a buscarlas.
  label: string;
  // Que no se entiende. Es el mensaje para quien la cargo.
  note: string;
  createdBy: string;
  createdAt: string;
};

// MOVIMIENTO INTERNO: la plata cambia de bolsillo dentro de la misma empresa. Deposito la caja en el
// banco, o saco del cajero para pagar en efectivo. NO es ingreso ni egreso: el total de la empresa no
// cambia, cambia donde esta. Existe para que el deposito no se cuente dos veces: el extracto ya trae
// el credito en el banco, y sin este movimiento el efectivo nunca bajaria.
// Ver domain/reservaSources.ts (internalTransfersToMovements) para como pega en la billetera.
export type InternalTransfer = {
  id: number;
  company: CompanyName;
  date: string; // "yyyy-mm-dd"
  // banco_a_banco / efectivo_a_efectivo: pase entre dos cuentas del mismo tipo (Nicolas, 2026-10-13).
  direction: "efectivo_a_banco" | "banco_a_efectivo" | "banco_a_banco" | "efectivo_a_efectivo";
  currency: "ARS" | "USD";
  // Color de la plata que se mueve. Un deposito de efectivo NEGRO baja la caja negra; en el banco la
  // plata es blanca, pero esa pata no se emite (la trae el extracto), asi que el color de aca es
  // siempre el del EFECTIVO.
  color: "blanco" | "negro";
  amount: number;
  // Cuentas de cada punta (ver domain/cuentas.ts). Ausentes = efectivo de su color / banco principal.
  cuentaId?: string; // de donde sale
  cuentaDestinoId?: string; // a donde entra
  // Traspaso entre monedas (2026-11-14): la moneda de la cuenta de destino y la cotizacion usada
  // (pesos por dolar). Ausentes = entra en la misma moneda que sale. Ver domain/pases.ts.
  currencyDestino?: "ARS" | "USD";
  cotizacion?: number;
  // Empresa a donde entra, si es otra que `company` (la de donde sale): genera un debe y haber entre las dos.
  companyDestino?: CompanyName;
  bank: string; // que cuenta (texto libre): de donde salio o a donde entro
  description: string;
  notes: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// MOVIMIENTO DE LA CUENTA CORRIENTE CON LA GENTE, cargado a mano.
//
// La deuda con una persona nace sola desde dos lados (una factura de compra que puso de su bolsillo,
// o una caja chica que se excedio), pero eso no alcanza: tambien hay que poder asentar el imprevisto
// o el gasto que no se tuvo en cuenta, que no cuelga de ninguna factura. Y sobre todo hay que poder
// DEVOLVERLE la plata, entera o en partes. Eso es lo que se carga aca.
//
//   kind "debe"  = la persona puso plata -> la empresa le debe.
//   kind "haber" = se le devolvio.
//
// Ver domain/personLedger.ts para como se arma la cuenta, y domain/reservaSources.ts para cuando el
// reintegro baja la caja de efectivo (solo si se le pago en efectivo).
export type PersonLedgerEntry = {
  id: number;
  // Devolucion de la deuda de CAJA CHICA (2026-10-21): la plata va de la cuenta elegida a la caja de la persona.
  cajaChica?: boolean;
  company: CompanyName;
  person: string;
  date: string; // "yyyy-mm-dd"
  kind: "debe" | "haber";
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  color: "blanco" | "negro";
  // Solo tiene sentido en los "haber": como se le devolvio. Decide si sale de la caja o del banco.
  paymentMethod?: PaymentMethod;
  description: string;
  notes: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// VEP de pago de IVA (trimestral). Al cargarlo, la posicion de IVA de esa empresa se reinicia: el
// contador de debito/credito cuenta solo lo POSTERIOR a `date`. Ver domain/vatBalance.ts.
export type IvaVepPayment = {
  id: number;
  company: CompanyName;
  date: string; // "yyyy-mm-dd" — fecha del VEP; reinicia el contador de esa empresa
  period: string; // etiqueta del periodo pagado, ej. "3T 2026"
  // Mes de IVA que paga (yyyy-mm). Ausente = el mes anterior a la fecha del VEP. El VEP CONTROLA ese mes (03/11/2026).
  periodoMes?: string;
  amount: number; // monto pagado (informativo)
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  notes: string;
  attachmentName?: string;
  // Responsable / firmante del movimiento (persona de la nomina). Obligatorio al cargar o editar (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

export type BankStatementEntry = {
  // Fijo / variable de este movimiento (si el tipo de gasto no tiene candado).
  costKind?: "fijo" | "variable";
  id: number;
  company: CompanyName;
  date: string;
  bank: string;
  movementType: "credito" | "debito";
  concept: string;
  amount: number;
  balance: number;
  // Moneda de la cuenta. Ausente = ARS (pesos), así que todo lo ya cargado se lee como pesos sin
  // migración. Una cuenta en USD es OTRA cuenta: su saldo alimenta la billetera USD-banco de la
  // reserva y NUNCA se suma con los pesos.
  currency?: "ARS" | "USD";
  notes: string;
  // Asignación / conciliación (Fase 1): "darle un lugar" a la plata que entró o salió.
  // assignedKind vacío = SIN ASIGNAR (muestra la pill D). cobro/pago pueden apuntar a un trabajo
  // (assignedJobBudget) y/o a un tercero (assignedParty, texto libre o tomado del sistema).
  assignedKind?: "cobro" | "pago" | "interno" | "aporte" | "impuesto" | "otro";
  assignedJobBudget?: string;
  assignedParty?: string;
  // Factura de COMPRA que cancela este debito. Es el vinculo "de donde sale la plata": la factura
  // deja de ser deuda con el proveedor (cuenta corriente) sin cargar un pago aparte, porque el
  // movimiento del banco YA es la plata que salio. Ausente = el debito no paga ninguna factura.
  assignedPurchaseInvoiceId?: number | null;
  administration?: "blanco" | "negro";
  assignmentNote?: string;
  // Renglón del Calendario anual (chart of accounts) al que se asigna este movimiento del extracto.
  // Con esto el banco ALIMENTA el calendario; sin asignar, cae en "Sin clasificar".
  conceptKey?: string;
  attachmentName?: string;
  extractedAutomatically: boolean;
  // FICHA DEL EXTRACTO (Nicolas, 2026-10-31): el debito que paga el resumen de una tarjeta, y el gasto que
  // no se reconoce (queda marcado para reclamarlo al banco). Ver domain/fichaExtracto.ts.
  assignedCardStatementId?: number | null;
  desconocido?: { firmante: string; fecha: string; nota: string } | null;
  // LA OPERACION EXACTA de Movimientos internos con la que se linkeo este movimiento (25/11/2026). Solo control.
  assignedTransferId?: number | null;
  // CERRADO SIN LINK (Nicolas, 25/11/2026): el administrador lo da por cerrado con motivo y firma; deja de reclamar.
  cerradoSinLink?: { firmante: string; fecha: string; motivo: string } | null;
};

export type StockMovement = {
  id: number;
  date: string;
  type: "entrada" | "salida";
  quantity: number;
  note: string;
  remitoId?: number; // el remito que lo genero (recepcion o salida por trabajo)
  jobId?: number; // trabajo al que se imputa una salida
};

export type StockItem = {
  id: number;
  company: CompanyName | "General";
  kind: "general" | PersonalProvisionKind;
  movements?: StockMovement[];
  shared: boolean;
  group: string;
  location: string;
  sortOrder: number;
  code: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  // 23/11/2026: referencia de mercado que trae la planilla de costos. Es informativa: NO se cotiza con esto.
  cheapestPrice?: number;
  cheapestSupplier?: string;
  notes?: string;
  periodicityMonths: number;
  active: boolean;
};

export type CompanyAsset = {
  id: number;
  company: CompanyName;
  category: string;
  description: string;
  value: number;
  usefulLifeMonths: number;
  active: boolean;
  notes: string;
};

// Carga por carpetas vinculadas (F1). Un documento subido desde la carpeta "Sistema de Gestion" de la
// PC a Storage (bucket privado "documentos"), clasificado por tipo/mes (y empleado, para personal).
export type LinkedDocumentType =
  | "compras"
  | "facturas-emitidas"
  | "remitos"
  | "presupuestos"
  | "recibos"
  | "banco"
  | "cobranzas"
  | "caja-chica"
  | "escalas"
  | "documentacion"
  | "personal";

export type LinkedDocument = {
  id: number;
  docType: LinkedDocumentType;
  month: string; // "YYYY-MM" o "" si la carpeta no tiene mes
  employee?: string; // solo para personal
  subArea?: string; // Documentacion / EPP / Recibos (personal)
  fileName: string;
  relPath: string; // ruta relativa dentro de la carpeta raiz (clave de dedup)
  size: number;
  lastModified: number;
  storagePath: string; // path dentro del bucket documentos
  uploadedAt: string;
  assignedRefId?: number; // F2: id del registro (factura/pago/empleado) al que se asigno
};

export type CostAnalysisGroup = {
  id: number;
  name: string;
  company: CompanyScope;
  active: boolean;
  notes: string;
};

export type CostAnalysisEntry = {
  id: number;
  groupId: number;
  company: CompanyScope;
  description: string;
  unit: string;
  quantity: number;
  unitCost: number;
  active: boolean;
  notes: string;
};

// --- Inversiones (solapa Inversiones) ---
// Donde ponemos plata a trabajar: plazo fijo, FCI, acciones, cripto, bonos, inmuebles, maquinaria, etc.
// Cada inversion lleva el capital invertido y su valuacion actual; el crecimiento sale de la diferencia.
// La moneda importa (no se suman pesos con dolares): cada inversion es ARS o USD.
export type Inversion = {
  id: number;
  company: CompanyName;
  tipo: string; // Plazo fijo, FCI, Acciones, Cripto, Bonos, Inmueble, Maquinaria, Dolares, ...
  descripcion: string; // detalle (ej. "Plazo fijo Patagonia 30 dias")
  moneda: "ARS" | "USD";
  montoInvertido: number; // capital puesto
  valorActual: number; // valuacion actual (se actualiza a mano)
  fechaInicio: string; // ISO yyyy-mm-dd
  fechaFin: string; // ISO ("" si sigue abierta)
  estado: "activa" | "cerrada";
  notas: string;
  // Vinculo con el Calendario (Nicolas, 2026-10-14): de que cuenta sale / a cual vuelve, el circuito,
  // lo que volvio al rescatarla (si no, la ultima valuacion) y el renglon del rescate (si no, por tipo).
  administration?: "blanco" | "negro";
  cuentaId?: string;
  montoRescatado?: number;
  renglonRescate?: string;
  // Responsable / firmante: el usuario que la cargo o la edito por ultima vez (Nicolas, 2026-10-16).
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
};

// --- Seguros (solapa Seguros) ---
// Todo lo asegurado de las empresas: ART, seguros de caucion, polizas de vehiculo, etc. Cada seguro
// se solicita, tiene un costo mensual y una vigencia (desde/hasta), y puede guardar su poliza (archivo).
export type Seguro = {
  id: number;
  company: CompanyName;
  tipo: string; // ART, Caucion, Vehiculo, Vida, Integral de comercio, ... (texto con sugerencias)
  descripcion: string; // detalle / bien asegurado (ej. "Fiat Fiorino AB123CD")
  aseguradora: string;
  numeroPoliza: string;
  costoMensual: number;
  vigenciaDesde: string; // ISO yyyy-mm-dd ("" si no aplica)
  vigenciaHasta: string; // ISO yyyy-mm-dd ("" si no aplica)
  estado: "activo" | "baja"; // dado de alta / dado de baja
  polizaUrl: string; // link a la poliza guardada en Storage ("" si no hay)
  polizaName: string; // nombre del archivo de la poliza
  notas: string;
  // --- Vinculacion con el Calendario anual (planilla) ---
  // Dia del mes (1-31) en que se debita el seguro: la prevision mensual aparece ese dia en la planilla.
  diaDebito?: number;
  // Administracion del pago (blanco/negro) para separar en la planilla.
  administration?: "blanco" | "negro";
  // Rendicion del monto: "numerica" = costoMensual fijo; "porcentual" = porcentaje % sobre montoBase.
  rendicion?: "numerica" | "porcentual";
  porcentaje?: number; // solo si rendicion === "porcentual"
  montoBase?: number; // base sobre la que se aplica el %
  // Si la prevision de este seguro alimenta la planilla. La ART va en false: su costo YA esta en la
  // nomina (cargas sociales); si tambien lo cargamos aca, se cuenta dos veces.
  alimentaPlanilla?: boolean;
  // Renglon del Calendario anual (chart of accounts) al que se imputa. Si falta, se mapea por tipo.
  conceptKey?: string;
};

// --- Costos fijos y variables (solapa Costos) ---
// La clasificacion fijo/variable vive en el GRUPO, no en el item: cada gasto hereda el tipo
// de su grupo. Los grupos fijos son los mismos "grandes grupos" que Marcadores ya usa.
export type CostKind = "fijo" | "variable";

export type CostGroup = {
  id: number;
  name: string;
  kind: CostKind;
  company: CompanyScope;
  active: boolean;
  // Los grupos automaticos (compras, caja chica, personal) se alimentan solos desde otras
  // solapas y no se pueden cargar a mano: evita contar el mismo gasto dos veces.
  auto: boolean;
  notes: string;
};

// Gasto cargado en la solapa Costos: lo que NO vive ya en otra solapa
// (alquiler, servicios, impuestos...). Compras/caja chica/personal no se cargan aca.
export type CostEntry = {
  // Fecha ANTERIOR a la apertura de su cuenta: "suma" = cuenta igual en el saldo; "no" (o ausente) = ya estaba
  // dentro del saldo de apertura. Se pregunta al guardar (2026-10-21). Ver domain/cuentas.ts.
  antesDeApertura?: "suma" | "no";
  id: number;
  company: CompanyName;
  date: string; // ISO yyyy-mm-dd
  group: string; // nombre de CostGroup
  description: string;
  amount: number;
  // Cuenta de donde sale / a donde entra la plata (ver domain/cuentas.ts). Ausente = la por defecto.
  cuentaId?: string;
  // DEUDA EN U$S (2026-11-14): si el pago salda una cuota en dolares, se asientan los dolares pagados y
  // la cotizacion usada (pesos por dolar). `amount` sigue SIEMPRE en pesos: es lo que salio de la cuenta
  // y lo que ve el cash flow, que es todo en pesos.
  usdPagado?: number;
  cotizacion?: number;
  administration: "blanco" | "negro";
  source: "manual" | "extracto";
  supplier: string;
  notes: string;
  // --- El gasto es el PAGO (regla del 2026-07-19). La factura es solo registro. ---
  // COMO se pago. Ojo: "blanco" y "sale del banco" son cosas DISTINTAS (hay pagos blancos hechos en
  // efectivo), por eso el medio va aparte de `administration`. De aca sale si el pago tiene que
  // figurar en el extracto, que es lo que impide contar la misma plata dos veces.
  // El CHEQUE se debita cuando lo cobran (30/60/90 dias), no el dia que se entrega.
  paymentMethod?: PaymentMethod;
  supplierId?: number; // proveedor del listado (el nombre libre queda en `supplier`)
  bankEntryId?: number; // debito del extracto con el que quedo conciliado
  // PAGO EN CONJUNTO (30/11/2026): este pago se cargo contra varias facturas juntas. `pagoConjuntoId` junta toda la carga y
  // `pagoConjuntoParte` las partes de un mismo pago real (un cheque que cancelo una factura y empezo la siguiente).
  pagoConjuntoId?: number;
  pagoConjuntoParte?: string;
  invoiceRef?: string; // factura que respalda el pago (numero); la factura NO suma, solo respalda
  // QUIEN PAGO (persona de la nomina) cuando el pago es en EFECTIVO NEGRO y no salio de una caja chica.
  // Informativo: se cuenta por persona en Movimientos internos (domain/pagosPorPersona), no suma ni resta.
  pagadoPor?: string;
  // PAGO CRUZADO entre empresas: `company` es la empresa que PAGA (de su cuenta sale la plata) y esta es
  // la empresa de la FACTURA, cuando es otra. No deberia pasar; si pasa, queda a la vista en Movimientos
  // internos (domain/pagosCruzados). Ausente = la misma.
  empresaFactura?: string;
  // PAGO A CUENTA SIN FACTURA (domain/pagosACuenta): se pago y la factura todavia no llego. Mientras ninguna
  // factura lo tenga vinculado, el proveedor queda a favor y se avisa.
  aCuenta?: boolean;
  // PAGO DE HABERES (ficha de pago de la persona, domain/fichaHaberes): a quien de la nomina y de que
  // periodo, y el comprobante del pago.
  employeeId?: number;
  periodoHaber?: string; // yyyy-mm
  // DIAS TRABAJADOS PAGADOS EN MANO (01/12/2026): el pago de haberes es de ESOS dias (yyyy-mm-dd; uno o varios
  // pagados juntos). Sus horas salen de la liquidacion del mes (ver domain/pagoDeDia.ts).
  diasPagados?: string[];
  // Que es este pago de haberes (01/12/2026): sueldo, anticipo, horas extra, aguinaldo, premio... Ver domain/fichaHaberes.ts.
  tipoHaber?: "sueldo" | "anticipo" | "horas_extra" | "dia" | "aguinaldo" | "vacaciones" | "premio" | "otro";
  comprobante?: { fileName: string; storagePath?: string } | null;
  // RECIBO FIRMADO del dia trabajado pagado en mano (09/12/2026): el recibo exportado, firmado por el empleado y subido.
  reciboFirmado?: { fileName: string; storagePath?: string } | null;
  // RESPONSABLE / FIRMANTE del pago (Nicolas, 2026-10-16): "cada movimiento de dinero o pago debe exigir un
  // responsable o firmante". Persona de la nomina que responde por ese pago.
  firmante?: string;
  firmadoEn?: string; // cuando firmo (ISO): ultimo responsable del movimiento
  // Pago sin factura RESUELTO sin factura: es un gasto en negro con su comprobante, o un responsable asume la
  // falta de la factura y queda como firmante de esa aprobacion. Con esto deja de estar pendiente.
  resolucionSinFactura?: { tipo: "comprobante" | "responsable"; firmante: string; detalle: string; fecha: string };
  // Renglon del Calendario anual al que se imputa este pago. Con esto el gasto ALIMENTA el calendario
  // (regla del usuario 2026-08-26). Ausente = cae en "Sin clasificar" con la pill D hasta asignarlo.
  // OJO: solo llegan al calendario los pagos que NO pasan por el banco (efectivo / negro); los que
  // salen del banco ya entran por el debito del extracto y contarlos aca los duplicaria.
  conceptKey?: string;
  // Fijo / variable de ESTE pago (si el tipo de gasto no tiene candado). Ausente = el del grupo.
  costKind?: "fijo" | "variable";
  // Tipo del grupo (puede haber dos grupos con el mismo nombre: uno fijo y uno variable).
  groupKind?: "fijo" | "variable";
  // TARJETA DE CREDITO (2026-10-23): con que tarjeta y en cuantas cuotas. Cada cuota descuenta del banco el
  // dia del vencimiento del resumen donde aparece (domain/controlTarjetas), no el dia de la compra.
  tarjetaId?: number;
  cuotasTarjeta?: number;
  // Pago de una deuda de IMPUESTOS del extracto o del resumen (domain/impuestosBancarios): su clave.
  impuestosClave?: string;
  // IMPUESTOS, TASAS E INTERESES CARGADOS A MANO (Nicolas, 23/11/2026): para tener el banco al dia sin esperar el
  // extracto. Va a la deuda del banco como cualquier otro cargo y despues se linkea con el extracto (bankEntryId) o
  // con el renglon del resumen de la tarjeta. Ver domain/impuestoManual.
  impuestoBanco?: boolean;
  impuestoTipo?: string;
  // CONCILIACION A FIN DE MES (Nicolas, 23/11/2026): un pago que no lleva factura y se corrobora con el extracto o
  // el resumen (debito automatico, pago de la tarjeta, impuestos del banco). No avisa "falta la factura"; mientras no
  // este linkeado avisa que falta el extracto o el resumen. Ver domain/impuestoManual.
  conciliaFinDeMes?: boolean;
  // CONSTATACION CONTRA VEP (Nicolas, 23/11/2026): un pago a ARCA del que todavia no se cargo el VEP. Es un pago a
  // cuenta (aCuenta) que en vez de "falta la factura" avisa "falta cargar el VEP" hasta que se le vincule.
  esperaVep?: boolean;
};

// "debito" = debito automatico de la cuenta (lo viejo). Tarjeta de debito y de credito se suman el 2026-10-20.
export type PaymentMethod = "transferencia" | "cheque" | "efectivo" | "debito" | "tarjeta_debito" | "tarjeta_credito";

// TARJETAS DE CRÉDITO. El itemizado de consumos sirve para IDENTIFICAR costos fijos/variables para
// COTIZAR y preparar los marcadores. NO suma al estado de resultados (el resultado sale de los pagos
// reales; la tarjeta es insumo de cotización, igual que los marcadores). Por eso no hay doble conteo:
// el pago del resumen en el banco es un movimiento aparte y no se cruza con estos consumos.
export type CreditCard = {
  id: number;
  company: CompanyName;
  name: string; // "Visa Santander", "Visa Business", "Visa Corporate"
  bank: string; // Santander / Patagonia
  lastDigits: string;
  active: boolean;
  notes: string;
  // FICHA DE TARJETA (Nicolas, 2026-10-31): el resumen es por banco (una CUENTA de tarjeta) y adentro trae
  // varias tarjetas fisicas, cada una con su responsable. Un plastico apunta a la cuenta que lo resume;
  // ausente = es la cuenta (la que tiene los resumenes). Ver domain/fichaTarjeta.ts.
  cuentaTarjetaId?: number | null;
  // Numero de cuenta del resumen (ej. 1108711683): con esto el lector del PDF sabe a que tarjeta va.
  numeroCuenta?: string;
  // Responsable de la tarjeta fisica. Si el banco cambia el plastico, todo sigue sobre el responsable y
  // quedan los dos numeros: el nuevo en lastDigits y los viejos aca (separados por coma).
  responsable?: string;
  numerosAnteriores?: string;
};

// Resumen/cierre de la tarjeta: para ver vencimientos y saldos (previsión de pago). Pesos y dólares
// nunca se suman.
export type CreditCardStatement = {
  id: number;
  company: CompanyName;
  cardId: number;
  closingDate: string; // cierre
  dueDate: string; // vencimiento
  totalArs: number; // saldo actual $
  totalUsd: number; // saldo actual U$S
  minPaymentArs: number;
  paid: boolean;
  // MONTO REALMENTE PAGADO (Nicolas, 25/11/2026): si se pago menos que el total del resumen, lo que sale de la cuenta
  // es esto. Vacio o 0 = se pago el total. El resto queda financiado y viene en el resumen siguiente.
  paidAmountArs?: number;
  notes: string;
  // Saldo anterior y archivo leido (lector de resumenes, 2026-10-31): para verificar que el resumen cierre.
  saldoAnteriorArs?: number;
  archivo?: string;
};

// Consumo itemizado de la tarjeta, clasificado a un grupo de costo (fijo/variable lo define el grupo,
// igual que en la solapa Costos). SOLO para cotización/marcadores; NO impacta resultados.
export type CreditCardConsumption = {
  id: number;
  company: CompanyName;
  cardId: number;
  // Resumen (cierre) al que pertenece el consumo. Es el agrupador de la planilla: los consumos de un
  // mismo cierre van juntos y su total se coteja contra el saldo del resumen. No se puede deducir por
  // fecha: una cuota aparece en 3 cierres distintos con la fecha de la compra original.
  statementId?: number;
  date: string;
  description: string;
  amount: number;
  currency: "ARS" | "USD";
  group: string; // nombre de CostGroup (fijo/variable)
  installments: string; // "3/12" cuotas (texto libre)
  recurring: boolean; // consumo mensual que se repite (útil para el marcador)
  notes: string;
  // Tarjeta fisica y responsable tal como vienen en el resumen ("Tarjeta 5279 Total Consumos de ...").
  cardDigits?: string;
  holder?: string;
  // LINK OBLIGATORIO (Nicolas, 2026-10-31): el renglon del resumen es CONTROL, no gasto. Se linkea con el
  // pago con tarjeta (CostEntry) que lo cargo, y con que cuota; o se manda a la deuda "Comisiones, tasas e
  // intereses (tarjeta)" con el banco. Ver domain/fichaTarjeta.ts.
  pagoId?: number | null;
  cuotaNro?: number;
  aComisiones?: boolean;
  // Renglon en negativo: el reintegro cargado con el que se linkeo (domain/reintegros.ts).
  reintegroId?: number | null;
  // 25/11/2026, solo el administrador: no reconocido (sigue reclamando) o cerrado sin link (deja de reclamar).
  desconocido?: { firmante: string; fecha: string; nota: string } | null;
  cerradoSinLink?: { firmante: string; fecha: string; motivo: string } | null;
};

// REGLA DE CLASIFICACION con memoria: cuando el usuario clasifica un gasto a un grupo, se aprende una
// regla para que el próximo gasto "del mismo tipo" SUGIERA ese grupo (nunca lo aplica solo: el usuario
// confirma). Match por proveedor (más confiable), por palabra clave del concepto, o por monto fijo.
// Si un mismo criterio se clasificó a MÁS DE UN grupo, la regla queda `ambiguous` y deja de sugerir
// (pide clasificación manual): un proveedor puede dar 2 tipos de gasto distintos.
export type CostRuleMatchType = "supplier" | "keyword" | "amount";
export type CostRule = {
  id: number;
  company: CompanyScope;
  matchType: CostRuleMatchType;
  matchValue: string; // supplierId (texto), palabra clave normalizada, o monto (texto)
  group: string; // nombre de CostGroup sugerido
  ambiguous: boolean; // true = el mismo criterio apunta a >1 grupo → no sugiere, pide manual
  hits: number; // cuántas veces se confirmó (para orden/confianza)
  active: boolean;
  notes: string;
};

export const PAYMENT_METHOD_OPTIONS: { value: PaymentMethod; label: string }[] = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "cheque", label: "Cheque / echeq" },
  { value: "tarjeta_debito", label: "Tarjeta de débito" },
  { value: "tarjeta_credito", label: "Tarjeta de crédito" },
  { value: "debito", label: "Débito automático" },
];

// Las opciones de MEDIO DE PAGO de todas las ventanas de pago (Nicolas, 2026-10-20): efectivo, transferencia,
// cheque, tarjeta de debito y de credito. El debito automatico queda para lo que ya estaba cargado asi.
export const OPCIONES_MEDIO_PAGO = PAYMENT_METHOD_OPTIONS;

// Lo unico que se paga fuera del banco es el efectivo. Todo lo demas tiene que aparecer en el
// extracto: por eso se puede cotejar.
export const saleDelBanco = (method?: PaymentMethod): boolean =>
  !!method && method !== "efectivo";

// Factura EMITIDA, tal como viene del export de ARCA ("Mis Comprobantes Emitidos").
// NO suma al resultado: es registro. Sirve para el listado del contable, para cruzar las facturas
// entre las empresas del grupo contra los giros, y para saber lo que falta cobrar de cada cliente.
export type IssuedInvoice = {
  id: number;
  company: CompanyName; // el EMISOR (se deduce del CUIT del titulo del archivo)
  date: string; // yyyy-mm-dd
  kind: string; // "1 - Factura A"
  pointOfSale: string;
  number: string;
  counterpartyTaxId: string; // solo digitos (el receptor)
  counterpartyName: string;
  currency: string;
  net: number;
  repartida?: boolean; // el mismo comprobante repartido entre varios trabajos (14/11/2026)
  vatRate?: number; // alicuota %: si esta, el IVA y el total se calculan desde el neto (14/11/2026)
  vat: number;
  total: number;
  source: "arca" | "manual";
  // Trabajo aprobado al que corresponde esta factura (por número de presupuesto). Ausente = sin
  // vincular. Se puede setear desde Costos o desde Trabajos Aprobados: es el MISMO array, queda sincronizado.
  jobBudgetNumber?: string;
  // Factura emitida para REGULARIZAR plata blanqueada (Nicolas, 2026-10-17): baja el conteo de blanqueo por
  // su total. Su IVA ya esta en el debito de siempre, asi no se cuenta dos veces. Firma quien la marco.
  regularizaBlanqueo?: { firmante: string; firmadoEn: string } | null;
};

// REGULARIZACION MANUAL del conteo de blanqueo (sin factura: se arreglo de otra forma). Baja el conteo.
export type RegularizacionBlanqueo = {
  id: number;
  company: CompanyName;
  date: string;
  amount: number; // monto con IVA que se da por regularizado
  motivo: string;
  firmante?: string;
  firmadoEn?: string;
};

// Proveedor: listado propio para vincular los pagos y poder cotejarlos contra el extracto.
// El CUIT es la llave dura (el banco lo suele poner en el concepto); los alias cubren como aparece
// escrito en el resumen, que casi nunca coincide con el nombre de fantasia.
export type Supplier = {
  id: number;
  company: CompanyScope;
  name: string;
  taxId: string;
  aliases: string; // como figura en el extracto, separado por comas
  active: boolean;
  notes: string;
  // CUENTA CORRIENTE: hay convenio de comprar e ir pagando diferido. Los proveedores marcados suben
  // al bloque de cuentas corrientes de Compras, con su libro mayor (cada compra suma, cada pago
  // descuenta). Ausente/false = proveedor suelto, se paga contra entrega.
  currentAccount?: boolean;
  // TIPO DE GASTO (renglon del Calendario) del proveedor. Con candado, cada factura y cada pago suyo
  // queda clasificado ahi solo (Nicolas, 2026-10-14). Sin candado es una sugerencia.
  tipoGasto?: string;
  tipoGastoLocked?: boolean;
  // Condicion de pago habitual: de aca sale la fecha de pago de cada factura sin pagar.
  condicionPago?: { tipo: "contado" } | { tipo: "dias"; dias: number } | { tipo: "diaDelMes"; dia: number };
  // DEBITO AUTOMATICO (27/10/2026): el proveedor cobra solo. Con tarjeta, sus facturas se pagan en el
  // resumen de ESA tarjeta (Bancos y tarjetas): no se programan aparte, si no se pagarian dos veces.
  debitoAutomatico?: boolean;
  tarjetaDebitoId?: number | null;
  // GRUPO DE COSTO del proveedor ("tipo|nombre", ej. "fijo|Administrativos"): a ese grupo van sus pagos
  // en el cash flow (EGRESOS · PROVEEDORES / CUENTAS CORRIENTES) si la factura no dice otro.
  grupoCosto?: string;
  // Datos de contacto (ventana de proveedor, 14/10/2026).
  direccion?: string;
  contacto?: string;
  // Condicion frente al IVA (2026-10-20): sugiere la letra de sus facturas (RI -> A, monotributo -> C).
  condicionIva?: CondicionIva;
};

export type CondicionIva = "responsable_inscripto" | "monotributo" | "exento" | "consumidor_final";
export const CONDICION_IVA_LABEL: Record<CondicionIva, string> = {
  responsable_inscripto: "Responsable inscripto",
  monotributo: "Monotributista",
  exento: "Exento",
  consumidor_final: "Consumidor final",
};

export type RemitoDraftRow = {
  id: number;
  company: CompanyScope;
  description: string;
  group: string;
  location: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  matchedStockId: number | null;
};

export type RemitoDraft = {
  id: number;
  fileName: string;
  sourceType: "pdf" | "excel" | "otro";
  company: CompanyScope;
  notes: string;
  rows: RemitoDraftRow[];
};

export type SupabaseActiveSession = {
  session_id: string;
  user_id: string;
  email: string;
  full_name: string;
  active_tab: string;
  current_company: string;
  last_seen_at: string;
};

// Fila de la bitácora de cambios (tabla system_change_log): quién guardó qué módulo/empresa y cuándo.
export type SystemChangeRow = {
  id: number;
  module_key: string;
  module_label: string | null;
  company: string | null;
  user_id: string;
  created_at: string;
};

export type SupabaseInternalChatMessage = {
  id: number;
  user_id: string;
  email: string;
  full_name: string;
  message: string;
  recipient_user_id?: string | null;
  recipient_email?: string | null;
  recipient_full_name?: string | null;
  read_by?: string[] | null;
  created_at: string;
};

export type SupabaseDirectoryUser = {
  id: string;
  full_name: string;
  is_superadmin?: boolean | null;
  active?: boolean | null;
};

export type SupabaseSnapshotRecord = {
  payload: unknown;
  saved_at: string;
  updated_by: string | null;
  module_keys?: string[];
};

export type InternalAssistantMessage = {
  id: number;
  role: "user" | "assistant";
  text: string;
  created_at: string;
};

export type WorkspaceNotification = {
  id: number;
  text: string;
  created_at: string;
  read: boolean;
};

export type AppUser = {
  id: number;
  name: string;
  password: string;
  isAdmin: boolean;
  active: boolean;
  allowedTabs: TabKey[];
  allowedCompanies: CompanyName[];
};

export type EmployeeDocument = {
  id: number;
  name: string;
  dueDate: string;
  attachmentName: string;
};

export type EmployeeProvisionKind = PersonalProvisionKind;

export type EmployeeProvisionItem = {
  id: number;
  stockCode: string;
  kind: EmployeeProvisionKind;
  quantity: number;
  dueDate: string;
  attachmentName: string;
  notes: string;
};

export type AttendanceStatus =
  | "sin_cargar"
  | "presente"
  | "ausente_injustificado"
  | "ausente_justificado"
  | "vacaciones"
  // Dias que NO son laborables: no se espera que nadie fiche, asi que no son ausencia ni cuentan
  // para el presentismo. Se cargan solos desde el calendario argentino (ver domain/feriadosArgentina)
  // y se pueden corregir a mano: un sabado que SI se trabaja se pone "presente" y liquida como extra.
  | "feriado"
  | "fin_de_semana";

export type AttendanceRecord = {
  date: string;
  status: AttendanceStatus;
  normalHours: number;
  extra50Hours: number;
  extra100Hours: number;
  // Horas nocturnas al 50% (franja 21:00-06:00 del tiempo extra). Opcional: registros viejos no la
  // tienen (se lee como 0). Se precarga desde checkIn/checkOut y alimenta night50Hours de la liquidacion.
  night50Hours?: number;
  // Horas trabajadas en un FERIADO (al 100%, en su propio renglon) y horas nocturnas al 100% (noche de
  // un tramo al 100%: sabado desde las 13, domingo, feriado). Opcionales: registros viejos = 0.
  holidayHours?: number;
  night100Hours?: number;
  // Horario exacto del dia (HH:MM). Fuente: fichaje del reloj Dahua o carga manual. Opcionales: los
  // registros viejos no los tienen. Alimentan el semaforo de asistencia (en horario / tarde) y la
  // precarga de horas del convenio (ver deriveConvenioHours).
  checkIn?: string;
  checkOut?: string;
  // TODAS las pasadas del dia por el reloj (HH:MM, en orden), como las lee el reloj. La entrada es la
  // primera y la salida la ultima; las del medio quedan para abrir el dia y ver que paso (pedido de
  // Nicolas, 2026-10-07). Lecturas a menos de 2 minutos son la misma pasada. Opcional: dato crudo.
  fichadas?: string[];
  // Candado: la precarga automatica de horas desde el reloj NO toca un dia bloqueado. Se pone solo
  // al editar el dia a mano (la carga manual le gana a la automatica) y se puede fijar/soltar con el
  // candado del calendario. Opcional: los registros viejos no lo tienen (se lee como false).
  locked?: boolean;
  // Dia PAGADO APARTE, en mano (01/12/2026): el id del pago de haberes que lo pago. Sus horas se ven en el calendario
  // pero NO se suman a la liquidacion del mes. El dueño del dato es el pago (CostEntry.diasPagados).
  pagoAparteId?: number;
  attachmentName: string;
  notes: string;
};

export type EmployeePayroll = {
  month: string;
  normalHours: number;
  holidayHours: number;
  extra50Hours: number;
  extra100Hours: number;
  night50Hours: number;
  nightHours: number;
  // Feriado TRABAJADO (al 100%) y nocturnas al 100%, sumados desde el calendario. Distinto de
  // holidayHours, que es el feriado pago NO trabajado (al 1x). Opcionales: datos viejos = 0.
  holidayWorkedHours?: number;
  night100Hours?: number;
  unjustifiedAbsenceHours: number;
  justifiedAbsenceHours: number;
  vacationsDays: number;
  anticipos: number;
  // ACUERDO en NEGRO (mensual): se paga al neto, sin cargas. En el recibo negro se PRORRATEA por los
  // dias trabajados (total / dias laborables x dias trabajados).
  cashBonus: number;
  // PREMIO en NEGRO: monto FIJO, no remunerativo, sin cargas. NO depende de los dias trabajados: sale
  // entero en el recibo negro, en su propio renglon. Opcional: datos viejos = 0 (el campo unico
  // "premio / acuerdo" de antes queda como acuerdo, que es como se liquidaba).
  blackPrize?: number;
  // premio BLANCO: entra al bruto remunerativo (paga jubilacion/obra social/sindicato + cargas
  // patronales). Opcional: si falta (datos viejos) = 0, sin cambios.
  whiteBonus?: number;
  // Cuanto REPRESENTA el presentismo (10% por defecto). Es la definicion del concepto.
  presentismoPctOverride: number | null;
  // Cuanto de ese presentismo COBRA este mes, 0..100. Sale de la asistencia (tardes y ausencias,
  // ver domain/presentismo.ts) salvo que se ponga a mano. null/ausente = lo decide la asistencia.
  presentismoAsistenciaPct?: number | null;
  // Mes en que se liquida el SAC (aguinaldo). En ese mes NO se aplica la detraccion de la ley 27.430
  // sobre la base de la contribucion jubilatoria.
  liquidaSAC?: boolean;
  employerExtraPct: number;
  manualOverride: boolean;
  savedAt: string;
  notes: string;
  // HABERES EN EL CASH FLOW (ver domain/haberes.ts). Lo corregido a mano (desde la planilla o la ficha)
  // le gana al recibo oficial y a la liquidacion. null/ausente = automatico.
  haberesBlanco?: number | null;
  haberesNegro?: number | null;
  haberesFecha?: string; // ausente = 4to dia habil del mes siguiente
  // Recibo oficial del estudio contable, leido del PDF (ver domain/reciboOficial.ts). Su NETO es el
  // gasto real en blanco del mes.
  reciboOficial?: {
    fileName: string;
    storagePath?: string;
    neto?: number | null;
    remunerativo?: number | null;
    periodo?: string;
    fechaPago?: string;
    leidoEl: string;
    coincide?: boolean; // el PDF traia a este empleado (por CUIL o nombre)
  } | null;
};

export type Employee = {
  // VIATICO FIJO del acuerdo: monto mensual en blanco y en negro, desde un mes ("yyyy-mm"). Sale solo
  // cada mes el dia de pago del sueldo (ver domain/viaticos.ts).
  viaticoFijo?: { blanco: number; negro: number; desde: string };
  id: number;
  company: CompanyName;
  legajo: string;
  name: string;
  // CUIL del trabajador (lo exige el recibo, LCT art. 140). Opcional para datos viejos.
  cuil?: string;
  // Fecha de ingreso (alta laboral). Para el recibo y para calcular antigüedad. yyyy-mm-dd.
  hireDate?: string;
  category: string;
  // Tipo de vinculo: "convenio" (por escala, default), "temporal" (negro, por acuerdo, se paga por
  // caja chica hasta efectivizar) o "fuera_convenio" (socio/gerente/administrativo con sueldo acordado
  // repartido en blanco y negro). Opcional para datos viejos.
  employmentType?: "convenio" | "temporal" | "fuera_convenio";
  // Sueldo acordado (mensual) del empleado temporal, por acuerdo entre partes.
  agreedSalary?: number;
  // Temporal: forma del acuerdo. "mensual" (default) = agreedSalary fijo por mes; "diario" = se paga
  // agreedDailyRate x dias trabajados del mes (a veces el acuerdo es por dia). Opcional/compat.
  // "hora" (2026-10-21) = agreedHourlyRate x horas trabajadas del mes (las de la asistencia).
  temporalAgreementMode?: "mensual" | "diario" | "hora";
  // Tarifa acordada POR DIA (temporal en modo "diario"). El mensual sale de multiplicar por los dias
  // efectivamente trabajados (asistencia: dias con status "presente" o con fichada de entrada).
  agreedDailyRate?: number;
  // Valor HORA acordado (temporal en modo "hora").
  agreedHourlyRate?: number;
  // Fuera de convenio: sueldo bruto acordado repartido por administracion. Cada uno funciona en su
  // circuito (blanco/negro). Fijo por defecto; el mes puede variar con los adicionales blanco/negro.
  agreedWhite?: number;
  agreedBlack?: number;
  // ACUERDO EN NEGRO ENTERO FIJO (Nicolas, 14/12/2026): "que siempre este la opcion de cobrar dias trabajados, y si no
  // es asi que haya una cajita para tildar: cobra acuerdo entero fijo. Si la tiene tildada no importa su presencialidad;
  // si no la tiene tildada se descuentan los dias trabajados". Sin definir: fuera de convenio = tildada (como venia),
  // el resto = por dias. Ver domain/recibo cobraNegroFijo.
  negroAcuerdoFijo?: boolean;
  // Si es true, al sueldo blanco acordado se le calculan descuentos de ley + cargas patronales (sueldo
  // registrado). Si es false/ausente, el blanco entra tal cual (acordado, sin cargas).
  computeWhiteCharges?: boolean;
  // Fuera de convenio: si cobra presentismo sobre el blanco acordado con descuentos. Se elige por persona.
  aplicaPresentismo?: boolean;
  nominalHours: number;
  seniorityYears: number;
  hourlyNetManual: number;
  hourlyGrossManual: number;
  attendance: AttendanceRecord[];
  documents: EmployeeDocument[];
  provisionItems: EmployeeProvisionItem[];
  eppDueDate: string;
  eppAttachmentName: string;
  suppliesDueDate: string;
  suppliesAttachmentName: string;
  skills: string;
  // Categorias INTERNAS tildadas (capacidades, no las del convenio). Ver domain/categoriasEmpleado.
  categoriasInternas?: number[];
  // ORIGEN DEL PAGO DE HABERES (Nicolas, 03/11/2026: "necesito poder seleccionar desde donde sale el dinero, mas alla de que
  // naturalmente sea de los bancos"): la cuenta de donde sale lo blanco y lo negro (ids de domain/cuentas.ts). Lo usan la
  // prevision del Calendario y el pago (se propone, se puede cambiar).
  origenHaberBlanco?: string;
  origenHaberNegro?: string;
  // PREMIOS Y ACUERDOS CARGADOS DESDE LA FICHA DE PAGO (Nicolas, 01/12/2026): suman a lo que corresponde pagar de ese
  // periodo, en su circuito. Son registro (como la liquidacion): no mueven plata hasta que se pagan.
  haberesExtras?: Array<{ id: number; periodo: string; concepto: "premio" | "acuerdo" | "otro"; detalle?: string; monto: number; administration: "blanco" | "negro"; firmante?: string; firmadoEn?: string }>;
  // Pasos del catalogo de Fabricacion que DOMINA (se marcan por Tarea entera). Con alguno marcado, son lo unico que puede
  // hacer; sirven tambien para saber cuando esta listo para un aumento. Ver domain/categoriasEmpleado.ts.
  tareasDominadas?: number[];
  // ORGANIGRAMA (26/12/2026): puesto, a quien reporta (id de otro empleado) y equipo de trabajo. Ver domain/organigrama.ts.
  puesto?: string;
  reportaA?: number;
  equipo?: string;
  notes: string;
  payrolls: EmployeePayroll[];
  // Baja del empleado. Si `terminationDate` tiene fecha (yyyy-mm-dd), sale de la nomina y pasa a la
  // seccion "Bajas": el registro no se borra (queda su ficha, asistencia, recibos y liquidaciones).
  // `terminationReason` es uno de los motivos de `src/domain/employeeStatus.ts`.
  terminationDate?: string;
  // RELOJ DE ASISTENCIA: si la persona esta dada de alta en el reloj (lo escribe el sync de Dahua cada
  // corrida). Con baja y todavia en el reloj => el SISTEMA avisa que hay que retirarla del equipo.
  reloj?: { userId: string; nombre: string; desde?: string };
  terminationReason?: string;
  terminationNotes?: string;
  // Quien y cuando cargo la baja (auditoria del legajo historico).
  terminatedAt?: string;
  terminatedBy?: string;
  // Marcas de tiempo para el semaforo ("desde cuando"): fecha de carga (alta del registro) y
  // fecha de ultima modificacion. Opcionales: los registros viejos las reciben al guardar.
  createdAt?: string;
  updatedAt?: string;
};

export type EmployeeBaseDocument = {
  id: number;
  name: string;
};

export type EmployeeBaseProvisionTemplate = {
  id: number;
  stockCode: string;
  kind: EmployeeProvisionKind;
  quantity: number;
  validityMonths: number;
};

export type EmployeeBaseConfig = {
  // SINDICATO (Nicolas, 21/11/2026): porcentaje sobre el neto en blanco de los trabajadores con el que el
  // sistema calcula el aporte de cada mes (seccion Sindicato de Pago a proveedores). Editable ahi.
  sindicatoPct?: number;
  // PRECARGA DE HORAS (Nicolas, 2026-10-08): encendida = las horas se calculan solas desde la entrada y
  // la salida (al llegar del reloj y al editarlas); apagada = se cargan a mano, y el boton "Precargar
  // horas del mes" las calcula solo cuando se lo aprieta. Ausente = encendida (como venia funcionando).
  precargaHorasAuto?: boolean;
  category: string;
  seniorityYears: number;
  hourlyNetManual: number;
  hourlyGrossManual: number;
  normalHoursDefault: number;
  presentismoPct: number;
  seniorityPctPerYear: number;
  employerContributionPct: number;
  employerInsurancePct: number;
  // Desglose REAL de contribuciones patronales (para el recibo y el costo). Si están cargados, mandan
  // sobre el % lumpeado employerContributionPct. La ART es por actividad/empresa (carpintería paga alto).
  employerJubilacionPct?: number; // jubilación patronal (bundle SIPA), ej. 18
  employerObraSocialPct?: number; // obra social patronal, ej. 6
  employerArtPct?: number; // ART, por actividad, ej. 11.38
  // FONDO FIDUCIARIO de la ART: suma FIJA por empleado que se paga ademas del porcentaje (ej. 1765).
  // Sin esto el ART del recibo no cierra: el % solo deja afuera esta cuota.
  employerArtFondoFiduciario?: number;
  employerLifeInsuranceFixed?: number; // seguro de vida obligatorio, monto fijo mensual (ej. 424.62)
  // DETRACCION ley 27.430: importe fijo POR EMPLEADO que se resta de la base antes de calcular la
  // contribucion jubilatoria (ej. 7003.68). No se aplica en la liquidacion del SAC.
  detraccionLey27430?: number;
  unionPct: number;
  insurancePct: number;
  aguinaldoAnnualMonths: number;
  // Para el costo-hora sobre horas PRODUCTIVAS: dias/año no trabajados que se descuentan
  // de las horas nominales. Si faltan (datos viejos) se toman 0 = costo-hora como antes.
  annualHolidayDays?: number;
  annualVacationDays?: number;
  eppSemiannualCost: number;
  suppliesSemiannualCost: number;
  requiredDocuments: EmployeeBaseDocument[];
  provisionTemplates: EmployeeBaseProvisionTemplate[];
};

export type ScaleRow = {
  id: number;
  month: string;
  category: string;
  baseHourly: number;
  nonRemHourly: number;
  // Cuando el no remunerativo son VARIOS conceptos (ej. septiembre 2026: 1,90% de agosto + 1,90% de
  // septiembre, que todavia no se incorporaron al basico), van uno por uno: el recibo los muestra en
  // renglones separados. nonRemHourly es la suma. Ausente = un solo concepto.
  nonRemItems?: Array<{ label: string; hourly: number }>;
  vht: number;
  sourceFileName: string;
};

