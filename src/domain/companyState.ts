// Logica pura de particionado del estado por empresa (Fase 4 del aislamiento).
// Extraida para poder testearla sin Supabase ni UI.
//
// El estado en memoria es plano: cada campo de un modulo es o bien un ARRAY de items
// (cada item lleva su propio `company`) o un valor GLOBAL (catalogos, configuracion).
// En `app_state_modules_v2` se guarda una fila por (module_key, company); esta logica
// convierte entre ambas representaciones:
//   - splitModuleDataByCompany: estado plano  -> { empresa: data } para escribir.
//   - mergeModuleDataByCompany: filas por empresa -> estado plano para cargar.
//   - applyCompanyModuleSlice: reemplaza la porcion de UNA empresa (realtime).
//
// IMPORTANTE: PER_COMPANY_MODULE_FIELDS debe coincidir con `per_company_keys` del
// splitter SQL (supabase/fase2-3-aislamiento-por-empresa.sql, app_split_module_into_v2).

export const GENERAL_COMPANY = "General";

// module_key -> campos que son arrays de items a separar por item.company.
// Cualquier otro campo del modulo es global y vive en la fila 'General'.
// La lista cubre TODOS los campos cuyos items llevan `company` (verificado contra los
// datos reales), incluso los que hoy estan vacios (bankStatementEntries, remitoDrafts,
// costAnalysisEntries) para que no filtren cuando se empiecen a usar.
// DEBE coincidir con `per_company_keys` del splitter SQL.
export const PER_COMPANY_MODULE_FIELDS: Record<string, readonly string[]> = {
  archivos: ["companyAssets"],
  "caja-chica": ["pettyCashExpenses", "pettyCashFunds", "viaticos", "pettyCashTypes"],
  // `fiscalClosings`: cada cierre es de una empresa, asi que se parte como el resto.
  // capitalEntries y cashHoldings (2026-10-26): tenian empresa pero se guardaban enteros en General; un usuario de
  // una sola empresa los cargaba podados y al guardar borraba los de la otra. Ahora se parten como el resto.
  "cash-flow": ["debtPlans", "financialItems", "bankStatementEntries", "ivaVepPayments", "fiscalClosings", "retirosSocietarios", "reintegros", "regularizacionesBlanqueo", "capitalEntries", "cashHoldings"],
  compras: ["purchaseInvoices", "remitoDrafts", "remitos", "creditNotes"],
  // Costos: los gastos van por empresa; los grupos tambien (cada empresa arma los suyos).
  // Modulo nuevo (2026-07-14): no necesita entrada en el splitter SQL porque no hay datos
  // legacy en app_state_modules que partir; el frontend escribe v2 directo.
  // Proveedores (2026-10-26): por empresa; los compartidos llevan company "General" y quedan en esa fila.
  costos: ["costEntries", "costGroups", "suppliers"],
  // Movimientos internos (2026-10-26): cada movimiento y cada renglon de la cuenta con la gente es de una empresa.
  "movimientos-internos": ["internalTransfers", "personLedgerEntries"],
  // Seguros: cada seguro lleva su empresa; se aísla por empresa como los demás. Módulo nuevo
  // (2026-09-01): no necesita entrada en el splitter SQL (no hay datos legacy que partir).
  seguros: ["seguros"],
  inversiones: ["inversiones"],
  // Vencimientos (pagos inamovibles cargados a mano): cada uno es de una empresa. Modulo nuevo
  // (2026-10-05) sin datos legacy: no necesita entrada en el splitter SQL.
  vencimientos: ["vencimientos", "vencimientoMarcas"],
  // Cuentas (bancos / efectivo / cajas por persona): cada una es de una empresa (2026-10-07).
  cuentas: ["cuentas"],
  // Fabricacion · organizacion diaria (2026-10-22): cada dia de cada empleado es de su empresa; el catalogo
  // de tipos de tarea y grupos es global. Modulo nuevo sin datos legacy: no necesita splitter SQL.
  "organizacion-diaria": ["asignacionesDiarias", "planesFabricacion", "retrabajos"],
  // Cada factura emitida es de la empresa que la emitio.
  "facturas-emitidas": ["issuedInvoices"],
  // Cierres mensuales (31/10/2026): cada foto es de UNA empresa y lleva solo lo suyo (ver podarPorEmpresa). Antes vivian
  // todas en la fila General y la foto de "las dos" llevaba los datos de ambas. Las viejas siguen en General.
  mensuales: ["monthlyHistorySnapshots"],
  "historial-crm": ["savedBudgets", "crmClients"],
  // Marcadores aislados por empresa (decision 2026-06-17; reversible si F3 los comparte).
  marcadores: [
    "fixedMarkers",
    "supplyMarkers",
    "laborMarkers",
    "personalProvisionMarkers",
  ],
  personal: ["employees"],
  "stock-costos": ["costAnalysisGroups", "stockItems", "costAnalysisEntries"],
  // Tarjetas por empresa (cada tarjeta/resumen/consumo pertenece a una empresa). Modulo nuevo sin
  // datos legacy: no necesita entrada en el splitter SQL (el frontend escribe v2 directo).
  tarjetas: ["creditCards", "creditCardStatements", "creditCardConsumptions"],
  "trabajos-aprobados": ["approvedJobs"],
};

type ModuleData = Record<string, unknown>;
type Item = Record<string, unknown>;

const perCompanyFieldsFor = (moduleKey: string): readonly string[] =>
  PER_COMPANY_MODULE_FIELDS[moduleKey] ?? [];

// Empresa "propia" de un item tal cual viene (sin colapsar contra una lista):
// vacio/ausente -> General; cualquier otro string -> ese mismo valor.
const itemOwnCompany = (item: Item): string => {
  const company = (item as Item)?.company;
  return typeof company === "string" && company !== "" ? company : GENERAL_COMPANY;
};

// Estado plano de un modulo -> { empresa: dataParcial }, listo para escribir 1 fila
// por empresa. Cada item se agrupa por SU PROPIA empresa (itemOwnCompany). Solo se
// emiten filas para `writableCompanies` + General (siempre, con arrays vacios si hace
// falta, para que los borrados persistan al hacer upsert). Los items de empresas NO
// escribibles se descartan en vez de colapsarse a General (asi un usuario restringido
// nunca contamina datos compartidos; RLS rechazaria esas filas de todos modos).
export const splitModuleDataByCompany = (
  moduleKey: string,
  data: ModuleData,
  writableCompanies: readonly string[]
): Record<string, ModuleData> => {
  const perCompany = perCompanyFieldsFor(moduleKey);
  const emit = Array.from(new Set([...writableCompanies, GENERAL_COMPANY]));
  const emitSet = new Set(emit);
  const buckets: Record<string, ModuleData> = {};
  for (const company of emit) buckets[company] = {};

  for (const [field, value] of Object.entries(data)) {
    if (perCompany.includes(field) && Array.isArray(value)) {
      // Inicializa el campo como [] en cada bucket emitido (persistir borrados).
      for (const company of emit) (buckets[company][field] as Item[]) = [];
      for (const item of value as Item[]) {
        const own = itemOwnCompany(item);
        if (emitSet.has(own)) (buckets[own][field] as Item[]).push(item);
        // else: item de empresa no escribible -> se descarta.
      }
    } else {
      // Campo global -> siempre a General.
      buckets[GENERAL_COMPANY][field] = value;
    }
  }

  return buckets;
};

// Filas por empresa -> estado plano de un modulo.
// Campos por-empresa: concatena los items de todas las filas (BGA + De Raiz + General).
// Campos globales: gana la fila 'General' (fallback: la primera que lo traiga).
export const mergeModuleDataByCompany = (
  moduleKey: string,
  rows: ReadonlyArray<{ company: string; data: ModuleData }>
): ModuleData => {
  const perCompany = perCompanyFieldsFor(moduleKey);
  const merged: ModuleData = {};

  for (const { company, data } of rows) {
    for (const [field, value] of Object.entries(data)) {
      if (perCompany.includes(field) && Array.isArray(value)) {
        if (!Array.isArray(merged[field])) merged[field] = [];
        (merged[field] as Item[]).push(...(value as Item[]));
      } else if (company === GENERAL_COMPANY || !(field in merged)) {
        merged[field] = value;
      }
    }
  }

  return merged;
};

// Realtime: reemplaza SOLO la porcion de `company` dentro del estado ya mergeado,
// sin pisar los items de las demas empresas (corrige el merge que reemplazaba el
// modulo entero). `incoming` es el data de la fila (module_key, company) que cambio.
export const applyCompanyModuleSlice = (
  moduleKey: string,
  currentData: ModuleData,
  company: string,
  incoming: ModuleData
): ModuleData => {
  const perCompany = perCompanyFieldsFor(moduleKey);
  const next: ModuleData = { ...currentData };

  for (const field of perCompany) {
    const existing = Array.isArray(next[field]) ? (next[field] as Item[]) : [];
    const others = existing.filter((item) => itemOwnCompany(item) !== company);
    const incomingItems = Array.isArray(incoming[field]) ? (incoming[field] as Item[]) : [];
    // Solo reescribe el campo si la fila entrante lo incluye (evita borrar por omision).
    if (field in incoming) {
      next[field] = [...others, ...incomingItems];
    }
  }

  if (company === GENERAL_COMPANY) {
    for (const [field, value] of Object.entries(incoming)) {
      if (!perCompany.includes(field)) next[field] = value;
    }
  }

  return next;
};

// Lo de UNA empresa dentro de un pedazo de estado (la foto de un cierre mensual): de cada campo que es una lista de items
// con empresa quedan los de esa empresa y los compartidos (General o sin empresa). Lo demas pasa igual.
export function podarPorEmpresa(data: Record<string, unknown>, company: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(data).forEach(([k, v]) => {
    out[k] = Array.isArray(v)
      ? v.filter((it) => {
          if (!it || typeof it !== "object" || !("company" in (it as Item))) return true;
          const c = itemOwnCompany(it as Item);
          return c === company || c === GENERAL_COMPANY;
        })
      : v;
  });
  return out;
}
