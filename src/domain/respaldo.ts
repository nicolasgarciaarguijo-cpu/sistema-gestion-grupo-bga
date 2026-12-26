// RESPALDO COMPLETO (Nicolas, 22/12/2026: el backup del 21/12 salio con 0 trabajos, 0 presupuestos y 0 empleados y el
// sistema dijo "descargado correctamente"). Se habia tocado el boton antes de que llegaran los permisos: hasta ese momento
// los datos de cada empresa estan sacados de la memoria. Ahora, antes de guardar un respaldo o de escribir en las
// carpetas, lo que hay en pantalla se compara con lo que hay en la base.
//
// Puro: solo cuenta y compara.

type Datos = Record<string, unknown> | null | undefined;

export const PARTES_DEL_RESPALDO: ReadonlyArray<{ campo: string; nombre: string }> = [
  { campo: "approvedJobs", nombre: "trabajos aprobados" },
  { campo: "savedBudgets", nombre: "presupuestos" },
  { campo: "purchaseInvoices", nombre: "facturas de compra" },
  { campo: "costEntries", nombre: "pagos y gastos" },
  { campo: "bankStatementEntries", nombre: "movimientos de banco" },
  { campo: "financialItems", nombre: "renglones del calendario" },
  { campo: "employees", nombre: "empleados" },
  { campo: "debtPlans", nombre: "deudas" },
  { campo: "creditCardConsumptions", nombre: "consumos de tarjeta" },
  { campo: "pettyCashExpenses", nombre: "gastos de caja chica" },
  { campo: "suppliers", nombre: "proveedores" },
  { campo: "stockItems", nombre: "artículos de stock" },
];

const largo = (datos: Datos, campo: string): number => {
  const valor = datos?.[campo];
  return Array.isArray(valor) ? valor.length : 0;
};

export type FaltaEnRespaldo = { campo: string; nombre: string; hay: number; deberia: number };

/**
 * Lo que falta en `propio` comparado con `referencia` (la base). Una diferencia chica es normal (algo recien borrado o que
 * cargo otro hace un segundo): se avisa cuando una parte esta vacia o le falta mas del 10 % (y mas de 5).
 */
export const faltantesDelRespaldo = (propio: Datos, referencia: Datos): FaltaEnRespaldo[] =>
  PARTES_DEL_RESPALDO.map(({ campo, nombre }) => ({
    campo,
    nombre,
    hay: largo(propio, campo),
    deberia: largo(referencia, campo),
  })).filter(({ hay, deberia }) => deberia > 0 && (hay === 0 || deberia - hay > Math.max(5, deberia * 0.1)));

export const describirFaltantes = (faltan: readonly FaltaEnRespaldo[]): string =>
  faltan.map((f) => `${f.nombre}: ${f.hay} de ${f.deberia}`).join(" · ");

/** "41 trabajos aprobados · 130 presupuestos · ...": lo que quedo guardado. */
export const describirContenido = (datos: Datos): string =>
  PARTES_DEL_RESPALDO.map(({ campo, nombre }) => ({ nombre, n: largo(datos, campo) }))
    .filter((x) => x.n > 0)
    .map((x) => `${x.n} ${x.nombre}`)
    .join(" · ");

export const pesoLegible = (bytes: number): string =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;

const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

/**
 * Donde va el respaldo dentro de la carpeta: uno por dia de la semana (se pisa a la semana siguiente) y uno por mes (queda
 * el ultimo de cada mes). Asi hay siempre 7 dias para atras y todos los meses, sin que la carpeta crezca sin limite.
 */
export const rutasDelRespaldo = (iso: string): string[] => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dia = DIAS[new Date(y, m - 1, d).getDay()];
  return [`Respaldos/Por dia/Respaldo ${dia}.json`, `Respaldos/Por mes/Respaldo ${iso.slice(0, 7)}.json`];
};

/** Cada cuanto se guardan solas las carpetas mientras el sistema esta abierto. */
export const HORAS_ENTRE_GUARDADOS = 3;

export const tocaGuardarCarpetas = (ultimo: string | null | undefined, ahora: Date): boolean => {
  const t = ultimo ? new Date(ultimo).getTime() : NaN;
  if (!Number.isFinite(t) || t > ahora.getTime()) return true;
  return ahora.getTime() - t >= HORAS_ENTRE_GUARDADOS * 3600 * 1000;
};

/** El mes en curso y el anterior (yyyy-mm): el anterior se rehace para que no quede sin su planilla ni a medias. */
export const mesActualYAnterior = (iso: string): string[] => {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const previo = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  return [iso.slice(0, 7), previo];
};
