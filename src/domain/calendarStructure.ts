// Estructura FIJA del Calendario anual (la planilla de cash flow del usuario, capturada 2026-08-15).
// Secciones → ítems (renglones donde se carga la plata). Cada sección tiene su total.
// "dynamic: cobranzas" = los renglones salen de las cobranzas por trabajo (ppto · cliente), no son fijos.
// La plata se carga clasificándola a un `itemKey`; el calendario suma por (itemKey, día) y por sección.

export type CalItem = { key: string; label: string };
export type CalSection = {
  key: string;
  label: string;
  group: "ingreso" | "egreso";
  dir: "in" | "out";
  totalLabel: string;
  items: CalItem[];
  dynamic?: "cobranzas" | "proveedores"; // sección con renglones dinámicos (por trabajo / por grupo y proveedor)
  // Sección reemplazada (14/10/2026): no se dibuja; lo que tenía cargado se ve en PROVEEDORES por grupo.
  oculta?: boolean;
};

// Retoques del usuario sobre la estructura fija: renombrar un renglón (alias) o sacarlo de la vista.
// Es parte del ESTADO del sistema (se guarda y lo ven todos), no una preferencia del navegador: si
// alguien renombra "Préstamo Nicolás", tiene que verse igual desde cualquier máquina.
// Solo se puede ocultar un renglón SIN movimientos, así no se esconde plata.
// Una SECCION propia del usuario (un titulo grande nuevo en la planilla). La direccion (in/out) es
// obligatoria: define si la plata de esa seccion suma como ingreso o como egreso.
export type CalendarExtraSection = {
  key: string;   // "propia:<slug>"
  label: string; // el titulo que se ve
  dir: "in" | "out";
};

export type CalendarExtraRow = {
  sectionKey: string; // en que seccion vive
  label: string;      // como se llama (es tambien su identidad: el movimiento va con conceptKey
                      // "custom:<sectionKey>:<label>")
};

export type CalendarRowConfig = {
  labels: Record<string, string>; // itemKey -> nombre propio
  hidden: string[];               // itemKeys que no se muestran
  // Renglones propios que agrego el usuario. Existen aunque esten VACIOS: antes un renglon propio
  // solo existia mientras tuviera plata cargada, asi que "+ renglon" en realidad no creaba nada.
  extra: CalendarExtraRow[];
  // Secciones propias del usuario (titulos grandes que no estan en la estructura fija).
  sections?: CalendarExtraSection[];
  // FIJO / VARIABLE del TIPO DE GASTO (renglon). Con `locked` (candado) TODOS los pagos de ese renglon
  // quedan fijados asi; sin candado es solo la sugerencia y cada pago puede tener el suyo
  // (Nicolas, 2026-10-14).
  fv?: Record<string, { kind: "fijo" | "variable"; locked: boolean }>;
  // ESTRUCTURA EDITABLE (Nicolas, 31/10/2026: "los listados de todo el sistema los quiero poder editar"): como se llaman las
  // secciones, en que orden van (dentro de ingresos y de egresos), cuales no se muestran (solo sin movimientos) y el orden
  // de los renglones de cada seccion. La CLAVE de cada seccion y renglon no cambia: es lo que vincula las solapas.
  sectionLabels?: Record<string, string>;
  sectionOrder?: string[];
  hiddenSections?: string[];
  rowOrder?: Record<string, string[]>;
};

export const DEFAULT_CALENDAR_ROW_CONFIG: CalendarRowConfig = { labels: {}, hidden: [], extra: [], sections: [] };

// Nombre -> clave estable de una seccion propia.
export const sectionKeyFromLabel = (label: string): string =>
  "propia:" +
  (label || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// La planilla completa: las secciones FIJAS mas las propias del usuario. Las propias se intercalan al
// final de su grupo (las de ingreso despues de los ingresos fijos; las de egreso al final de todo),
// asi los ingresos siguen arriba y los egresos abajo.
export function allSectionsWith(config: CalendarRowConfig | undefined): CalSection[] {
  const ocultas = new Set(config?.hiddenSections || []);
  const orden = config?.sectionOrder || [];
  const pos = (key: string) => {
    const i = orden.indexOf(key);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const ordenar = (lista: CalSection[]) => lista.map((s, i) => ({ s, i })).sort((a, b) => pos(a.s.key) - pos(b.s.key) || a.i - b.i).map((x) => x.s);
  const conRetoques = (s: CalSection): CalSection => {
    const nombre = config?.sectionLabels?.[s.key]?.trim();
    const filas = config?.rowOrder?.[s.key];
    const items = filas?.length
      ? s.items.map((it, i) => ({ it, i, p: filas.indexOf(it.key) })).sort((a, b) => (a.p < 0 ? 1e9 : a.p) - (b.p < 0 ? 1e9 : b.p) || a.i - b.i).map((x) => x.it)
      : s.items;
    return nombre ? { ...s, label: nombre, totalLabel: `Total ${nombre}`, items } : items === s.items ? s : { ...s, items };
  };
  const base = seccionesBase(config).filter((s) => !ocultas.has(s.key)).map(conRetoques);
  return [...ordenar(base.filter((s) => s.dir === "in")), ...ordenar(base.filter((s) => s.dir === "out"))];
}

// Las secciones fijas (sin las reemplazadas) y las propias, en su orden de siempre y con sus nombres de siempre.
export function seccionesBase(config: CalendarRowConfig | undefined): CalSection[] {
  const propias = (config?.sections || [])
    .filter((s) => s && s.key && s.label)
    .map((s): CalSection => ({
      key: s.key,
      label: s.label,
      group: s.dir === "in" ? "ingreso" : "egreso",
      dir: s.dir === "in" ? "in" : "out",
      totalLabel: `Total ${s.label}`,
      items: [],
    }));
  const fijasIn = CALENDAR_SECTIONS.filter((s) => s.dir === "in" && !s.oculta);
  const fijasOut = CALENDAR_SECTIONS.filter((s) => s.dir === "out" && !s.oculta);
  return [
    ...fijasIn,
    ...propias.filter((s) => s.dir === "in"),
    ...fijasOut,
    ...propias.filter((s) => s.dir === "out"),
  ];
}

// Una seccion es propia del usuario (se puede renombrar y borrar) si no esta en la estructura fija.
export const esSeccionPropia = (sectionKey: string): boolean => sectionKey.startsWith("propia:");

// Los renglones propios de una seccion, sin repetidos y ordenados por nombre.
export const extraRowsOf = (config: CalendarRowConfig | undefined, sectionKey: string): string[] => {
  const vistos = new Set<string>();
  return (config?.extra || [])
    .filter((r) => r.sectionKey === sectionKey)
    .map((r) => (r.label || "").trim())
    .filter((label) => {
      if (!label || vistos.has(label)) return false;
      vistos.add(label);
      return true;
    })
    .sort((a, b) => a.localeCompare(b));
};

export const CALENDAR_SECTIONS: CalSection[] = [
  // ===================== INGRESOS =====================
  {
    key: "cobranzas", label: "TRABAJOS APROBADOS · COBRANZAS", group: "ingreso", dir: "in",
    totalLabel: "Total Trabajos aprobados · Cobranzas", dynamic: "cobranzas", items: [],
  },
  {
    // MOVIMIENTOS INTERNOS (Nicolas, 2026-10-13): antes "Préstamos" + parte de "Ingresos varios".
    // Vinculada con la solapa Movimientos internos: préstamos entre empresas, préstamos de personas y
    // pases entre cuentas. Los keys viejos se mantienen (hay datos cargados con ellos).
    key: "prestamos", label: "MOVIMIENTOS INTERNOS · INGRESO", group: "ingreso", dir: "in",
    totalLabel: "Total Movimientos internos (ingreso)",
    items: [
      { key: "mi_in_prestamo_empresa", label: "Préstamo de la otra empresa del grupo" },
      { key: "prestamo_bga_patagonia", label: "Préstamo de BGA Patagonia" },
      { key: "prestamo_nicolas", label: "Préstamo de Nicolás" },
      { key: "prestamo_gustavo", label: "Préstamo de Gustavo" },
      { key: "mi_in_aporte", label: "Aporte de socios" },
      { key: "prestamo_bancario", label: "Préstamo bancario" },
      { key: "iv_pasaje_bga", label: "Pase entre cuentas (entra)" },
      { key: "iv_venta_dolares", label: "Venta de dólares a pesos" },
      // Lo que sobra de una caja chica y se devuelve. La asignacion ya salio como egreso (ver la
      // seccion CAJA CHICA), asi que el vuelto tiene que volver a entrar o la plata queda gastada.
      { key: "iv_devolucion_caja_chica", label: "Devolución de caja chica" },
    ],
  },
  {
    key: "inversiones", label: "INVERSIONES", group: "ingreso", dir: "in",
    totalLabel: "Total Inversiones",
    items: [
      { key: "rescate_fci_mix", label: "Rescate de FCI Mix VI" },
      { key: "rescate_fci_plus", label: "Rescate de FCI Plus $" },
      { key: "rescate_cauciones", label: "Rescate de Cauciones" },
      { key: "rescate_plazo_fijo", label: "Rescate de Plazo Fijo" },
      { key: "rescate_otra", label: "Rescate de otra inversión" },
    ],
  },
  {
    // Lo que no es de ninguna solapa todavia (por ahora, el reintegro de ART).
    key: "ingresos_varios", label: "OTROS INGRESOS", group: "ingreso", dir: "in", totalLabel: "Total Otros ingresos",
    items: [
      { key: "iv_reintegro_art", label: "Reintegro de ART" },
      // Lo que devuelve el banco o la tarjeta (domain/reintegros.ts).
      { key: "iv_reintegro_banco", label: "Reintegros de bancos y tarjetas" },
    ],
  },
  // ===================== EGRESOS =====================
  {
    key: "ctacte_out", label: "EGRESOS · CUENTAS CORRIENTES · PROVEEDORES HABITUALES", group: "egreso", dir: "out",
    totalLabel: "Total Cuentas corrientes", dynamic: "proveedores", items: [],
  },
  {
    // PAGOS A PROVEEDORES (Nicolas, 2026-10-14): los renglones son los GRUPOS DE COSTOS (tipo + nombre) y
    // debajo va cada proveedor. Se cargan con los pagos de Compras y de Pago a proveedores. Bancos,
    // tarjetas y seguros tambien son proveedores. Ver domain/gruposProveedores.ts.
    key: "proveedores_out", label: "EGRESOS · PROVEEDORES", group: "egreso", dir: "out",
    totalLabel: "Total Proveedores", dynamic: "proveedores", items: [],
  },
  {
    oculta: true,
    key: "bancos", label: "EGRESOS · BANCOS", group: "egreso", dir: "out", totalLabel: "Total de Bancos",
    items: [
      { key: "b_tarjeta_credito", label: "Tarjeta de crédito" },
      { key: "b_credito_1", label: "Crédito" },
      { key: "b_credito_2", label: "Crédito (2)" },
      { key: "b_imp_credito", label: "Impuesto al crédito" },
      { key: "b_imp_debito", label: "Impuesto al débito" },
      { key: "b_imp_credito_usd", label: "Impuesto al crédito cuenta US$" },
      { key: "b_iva_21", label: "IVA 21 %" },
      { key: "b_iva_105", label: "IVA 10,5 %" },
      { key: "b_iva_percepcion", label: "IVA percepción" },
      { key: "b_percepcion_30", label: "Percepción 30 % compra en exterior" },
      { key: "b_imp_ex_ef", label: "Impuesto EX EF AL GEN REG" },
      { key: "b_sellados", label: "Sellados" },
      { key: "b_credito_inv_prov", label: "Crédito inversión provisorio" },
      { key: "b_debito_inv_prov", label: "Débito inversión provisorio" },
      { key: "b_com_cheque_efectivo", label: "Comisión pago cheque y/o retiro de efectivo" },
      { key: "b_com_paquete", label: "Comisión x serv. de cuenta - paquete de productos" },
      { key: "b_com_cuenta_usd", label: "Comisión x serv. de cuenta USD" },
      { key: "b_com_extraccion", label: "Com. x extracción" },
      { key: "b_com_transf_otros", label: "Com. transf. a otros bancos" },
      { key: "b_com_emision_cheques", label: "Comisión emisión de cheques" },
      { key: "b_int_descubierto", label: "Int. x descubierto" },
      { key: "b_cesion_cheques", label: "Cesión de cheques" },
      { key: "b_int_dentro_acuerdo", label: "Interés dentro del acuerdo" },
      { key: "b_int_fuera_acuerdo", label: "Interés fuera del acuerdo" },
      { key: "b_imp_ley_25413", label: "Imp. Ley 25413 0,6 % Ex Ef AI Gen Reg" },
      { key: "b_garantias_bind", label: "Garantías BIND SGR" },
    ],
  },
  {
    key: "haberes", label: "EGRESOS · HABERES", group: "egreso", dir: "out", totalLabel: "Total Haberes",
    items: [
      { key: "cs_art_vida", label: "CCSS ART - Vida" },
      { key: "cs_seg_soc", label: "CCSS Aportes y Contrib. Seg. Soc." },
      { key: "cs_obra_soc", label: "CCSS Aportes y Contrib. Obra Soc." },
      { key: "cs_intereses", label: "Intereses" },
      { key: "rh_viaticos", label: "Viáticos" },
    ],
  },
  {
    // CAJA CHICA. Regla del usuario (2026-08-26): la plata se considera GASTADA cuando se le asigna el
    // fondo a alguien, no cuando esa persona rinde los tickets. Por eso el calendario muestra la
    // ASIGNACION del fondo (egreso) y la DEVOLUCION de lo que sobro (ingreso, en Ingresos varios), y
    // NUNCA los gastos sueltos: esos son el rinde y viven en la solapa Caja chica. Si se mostraran los
    // dos, la misma plata se gastaria dos veces.
    oculta: true,
    key: "caja_chica", label: "EGRESOS · CAJA CHICA", group: "egreso", dir: "out",
    totalLabel: "Total Caja Chica",
    items: [
      { key: "cc_caja_chica", label: "Caja chica" },
    ],
  },
  {
    oculta: true,
    key: "cargas_sociales", label: "EGRESOS · CARGAS SOCIALES", group: "egreso", dir: "out",
    totalLabel: "Total Cargas Sociales",
    items: [
    ],
  },
  {
    key: "impuestos", label: "EGRESOS · IMPUESTOS", group: "egreso", dir: "out", totalLabel: "Total Impuestos",
    items: [
      { key: "imp_iva_mensual", label: "IVA mensual" },
      { key: "imp_iva_intereses", label: "IVA intereses" },
      { key: "imp_abl_fabrica", label: "Deuda ABL Fábrica anterior" },
      { key: "imp_gcba", label: "GCBA" },
      { key: "imp_plan_iva_1", label: "Plan IVA (1)" },
      { key: "imp_plan_iva_2", label: "Plan IVA (2)" },
      { key: "imp_plan_iva_3", label: "Plan IVA (3)" },
      { key: "imp_plan_ccss_1", label: "Plan CCSS (1)" },
      { key: "imp_plan_ccss_2", label: "Plan CCSS (2)" },
      { key: "imp_plan_ccss_3", label: "Plan CCSS (3)" },
      { key: "imp_ganancias", label: "Ganancias" },
      { key: "imp_ganancias_int", label: "Ganancias intereses" },
      { key: "imp_anticipo_ganancias", label: "Anticipo de Ganancias" },
      { key: "imp_anticipo_ganancias_int", label: "Anticipo de Ganancias intereses" },
    ],
  },
  {
    oculta: true,
    key: "seguros", label: "EGRESOS · SEGUROS", group: "egreso", dir: "out", totalLabel: "Total Seguros",
    items: [
      { key: "seg_caucion_1", label: "Seguro póliza de caución (1)" },
      { key: "seg_caucion_2", label: "Seguro póliza de caución (2)" },
      { key: "seg_caucion_3", label: "Seguro póliza de caución (3)" },
      { key: "seg_inmueble", label: "Seguro inmueble" },
      { key: "seg_resp_civil", label: "Seguro de responsabilidad civil" },
      { key: "seg_integral_comercio", label: "Seguro integral de comercio" },
      { key: "seg_maquinarias", label: "Seguro de maquinarias" },
      { key: "seg_vehiculo", label: "Seguro de vehículo" },
      { key: "seg_berkley", label: "Berkley Internacional" },
      { key: "seg_afianzadora", label: "Afianzadora Latinoamericana" },
      { key: "seg_amazon_prime", label: "Amazon Prime Subs (Imp. 30 % impor.)" },
    ],
  },
  {
    oculta: true,
    key: "logistica", label: "EGRESOS · LOGÍSTICA", group: "egreso", dir: "out", totalLabel: "Total Logística",
    items: [
      { key: "log_internet", label: "Internet" },
      { key: "log_telefonia", label: "Telefonía" },
      { key: "log_uber", label: "Uber / Motoquero" },
      { key: "log_comb_edenred", label: "Combustible Edenred" },
      { key: "log_combustible", label: "Combustible" },
      { key: "log_patente", label: "Patente vehículo" },
      { key: "log_peajes", label: "Peajes" },
      { key: "log_mant_prev", label: "Mant. preventivo vehículo" },
      { key: "log_mant_corr", label: "Mant. correctivo vehículo" },
      { key: "log_tramites_veh", label: "Trámites vehículos" },
      { key: "log_osde", label: "OSDE" },
      { key: "log_edenor", label: "Edenor" },
      { key: "log_cajas_navidad", label: "Cajas navideñas" },
    ],
  },
  {
    oculta: true,
    key: "gastos_comerciales", label: "EGRESOS · GASTOS COMERCIALES", group: "egreso", dir: "out",
    totalLabel: "Total Gastos Comerciales",
    items: [
      { key: "gc_dominio", label: "Dominio de página" },
      { key: "gc_marketing", label: "Marketing digital - Catalina Milagros Márquez (días 20)" },
    ],
  },
  {
    oculta: true,
    key: "gastos_admin", label: "EGRESOS · GASTOS ADMINISTRACIÓN", group: "egreso", dir: "out",
    totalLabel: "Total Administración",
    items: [
      { key: "ga_contable_cusmano", label: "Estudio contable - Cusmano (días 26)" },
      { key: "ga_contable_franco", label: "Estudio contable - Franco (días 26)" },
      { key: "ga_sistemas_robert", label: "Sistemas Robert (días 20)" },
      { key: "ga_escribania", label: "Escribanía" },
      { key: "ga_arquitecto", label: "Arquitecto" },
      { key: "ga_ingeniero", label: "Ingeniero - Diseño / Proyecto" },
      { key: "ga_agrimensor", label: "Agrimensor" },
      { key: "ga_inmobiliaria", label: "Inmobiliaria" },
      { key: "ga_abogados", label: "Abogados / Juicios" },
      { key: "ga_maria_luz", label: "María Luz escribanía" },
    ],
  },
  {
    oculta: true,
    key: "gastos_rrhh", label: "EGRESOS · GASTOS RRHH", group: "egreso", dir: "out",
    totalLabel: "Total de Gastos de RRHH",
    items: [
      { key: "rh_ler_medicina", label: "LER Medicina laboral" },
      { key: "rh_capacitaciones", label: "Capacitaciones" },
      { key: "rh_cartas_documento", label: "Cartas documento" },
      // Viaticos eventuales y fijos (solapa Caja chica y viaticos / acuerdo en Personal).
    ],
  },
  {
    oculta: true,
    key: "compras_insumos", label: "EGRESOS · COMPRAS DE INSUMOS", group: "egreso", dir: "out",
    totalLabel: "Total Otros Gastos",
    items: [
      { key: "ci_insumos", label: "Compras de insumos" },
    ],
  },
  {
    oculta: true,
    key: "compra_materiales", label: "EGRESOS · COMPRA DE MATERIALES E INSUMOS", group: "egreso", dir: "out",
    totalLabel: "Total Materiales e Insumos",
    items: [
      { key: "cm_materiales", label: "Compra de materiales e insumos" },
    ],
  },
  {
    // La otra punta de los movimientos internos: la plata que SALE de una cuenta (un pase sale de un
    // banco y entra en el otro) o que se le devuelve a quien la presto. Vinculada con la solapa.
    key: "mov_internos_out", label: "EGRESOS · MOVIMIENTOS INTERNOS", group: "egreso", dir: "out",
    totalLabel: "Total Movimientos internos (egreso)",
    items: [
      { key: "mi_out_pase", label: "Pase entre cuentas (sale)" },
      { key: "mi_out_prestamo_empresa", label: "Préstamo / devolución a la otra empresa del grupo" },
      { key: "mi_out_devolucion_prestamo", label: "Devolución de préstamos y aportes" },
      { key: "inv_colocacion", label: "Colocación en inversiones" },
      { key: "rs_retiros", label: "Retiros de socios" },
      // La plata que se le devuelve a un cliente que compro menos (30/12/2026, domain/devoluciones.ts). No es un gasto.
      { key: "dev_clientes", label: "Devoluciones a clientes" },
    ],
  },
  {
    // La otra punta de INVERSIONES: la plata que se pone a trabajar (sale de la cuenta al colocarla).
    // No es un gasto: el rescate vuelve por INGRESOS · INVERSIONES. Vinculada con la solapa Inversiones.
    oculta: true,
    key: "inversiones_out", label: "EGRESOS · INVERSIONES", group: "egreso", dir: "out",
    totalLabel: "Total Inversiones (colocado)",
    items: [],
  },
  {
    // Lo que retiran los socios (bloque en Balance y estado de resultados). No es gasto: sale del resultado.
    oculta: true,
    key: "retiros_out", label: "EGRESOS · RETIROS SOCIETARIOS", group: "egreso", dir: "out",
    totalLabel: "Total Retiros societarios",
    items: [],
  },
];

// Índice itemKey → { section, label } para clasificar y mostrar.
export const CALENDAR_ITEM_INDEX: Record<string, { sectionKey: string; label: string; dir: "in" | "out" }> = (() => {
  const idx: Record<string, { sectionKey: string; label: string; dir: "in" | "out" }> = {};
  CALENDAR_SECTIONS.forEach((s) => s.items.forEach((it) => {
    idx[it.key] = { sectionKey: s.key, label: it.label, dir: s.dir };
  }));
  return idx;
})();

// COBRANZA de verdad = plata de un TRABAJO. Un ingreso clasificado en otro renglon de la planilla
// (prestamo, rescate de una inversion, ingreso vario) se carga igual como "cobranza" -es plata que
// entra- pero pertenece a SU seccion: si se lo cuenta como cobranza, todo impacta en Cobranzas y el
// numero deja de ser real (pedido del usuario 2026-08-20).
export const esCobranzaReal = (tipo: string | undefined, conceptKey?: string | null): boolean => {
  if (conceptKey === "cobranzas") return true;
  return tipo === "cobranza" && !conceptKey;
};
