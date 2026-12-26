// Carga por carpetas vinculadas (F1). Usa la File System Access API (Chrome/Edge): el usuario vincula
// UNA carpeta raiz ("Sistema de Gestion"), el navegador recuerda el permiso (handle en IndexedDB) y al
// sincronizar se recorren las subcarpetas, se clasifican por tipo/mes y se detectan archivos nuevos.
// La clasificacion (classifyPath) es pura y esta testeada; el resto son wrappers del navegador.

import type { LinkedDocumentType } from "../domain/types";

export type ScannedFile = {
  relPath: string; // ruta relativa dentro de la carpeta raiz
  name: string;
  size: number;
  lastModified: number;
  handle: any; // FileSystemFileHandle (para leer el File al subir)
};

export type PathClassification = {
  docType: LinkedDocumentType | null;
  month: string; // "YYYY-MM" o ""
  company?: string; // "BGA" | "DE RAIZ" | "GENERAL" si la ruta trae el nivel de empresa
  employee?: string;
  subArea?: string;
};

// Normaliza un nombre de carpeta: minusculas, sin acentos, sin espacios de mas.
const norm = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

// Mapea la carpeta de primer nivel al tipo de documento. Acepta variantes comunes.
const TOP_FOLDER_TO_TYPE: Record<string, LinkedDocumentType> = {
  compras: "compras",
  compra: "compras",
  "facturas de compra": "compras",
  "factura de compra": "compras",
  "facturas compra": "compras",
  facturas: "facturas-emitidas",
  factura: "facturas-emitidas",
  "facturas emitidas": "facturas-emitidas",
  "factura emitida": "facturas-emitidas",
  "facturas realizadas": "facturas-emitidas",
  "factura realizada": "facturas-emitidas",
  "facturacion y cobranzas": "cobranzas",
  "facturacion y cobranza": "cobranzas",
  facturacion: "cobranzas",
  remitos: "remitos",
  remito: "remitos",
  presupuestos: "presupuestos",
  presupuesto: "presupuestos",
  recibos: "recibos",
  recibo: "recibos",
  "recibos de pago": "recibos",
  banco: "banco",
  bancos: "banco",
  cobranzas: "cobranzas",
  cobranza: "cobranzas",
  "caja chica": "caja-chica",
  escalas: "escalas",
  escala: "escalas",
  "escala salarial": "escalas",
  "escalas salarial": "escalas",
  "escala salariales": "escalas",
  "escalas salariales": "escalas",
  documentacion: "documentacion",
  documentos: "documentacion",
  personal: "personal",
};

// Carpetas sumadas desde Acceso → Listados del sistema (tipos de documento): nombre normalizado → tipo. Las vuelca
// domain/listasSistema.ts; las de arriba (las de siempre) mandan.
export const CARPETAS_EXTRA: Record<string, string> = {};
export const normCarpeta = norm;

// Mes: acepta "2026-03" (estructura vieja) y "2026-03 Marzo" (nueva, ordena cronologicamente).
const MONTH_RE = /^(\d{4}-\d{2})(\s+.+)?$/;
// Nivel de EMPRESA (va siempre primero en la estructura nueva). "General" es la conjunta (reportes).
const COMPANY_FOLDERS: Record<string, string> = {
  bga: "BGA",
  "de raiz": "DE RAIZ",
  deraiz: "DE RAIZ",
  general: "GENERAL",
};
const PERSONAL_SUBAREAS = [
  "documentacion",
  "epp",
  "recibos",
  "seguridad",
  "insumos",
  "examenes",
  "capacitaciones",
  "presentismo",
];
// Subcarpetas dentro de la carpeta de un trabajo (Trabajos aprobados/<cliente>/<trabajo>/<sub>/) y el
// tipo de documento con el que se ingresa lo que el usuario deje ahi. "planos" se maneja aparte (se
// adjunta como plano del trabajo, no como documento suelto).
const JOB_SUBFOLDER_TO_TYPE: Record<string, LinkedDocumentType> = {
  facturas: "facturas-emitidas",
  "pagos y tickets": "recibos",
  pagos: "recibos",
  remitos: "remitos",
};
// Palabras que identifican una carpeta de escalas salariales, en cualquier nivel de la ruta.
const ESCALA_KEYWORDS = [
  "escalas",
  "escala",
  "escala salarial",
  "escalas salariales",
  "escala salariales",
  "escalas salarial",
  "escalas salariales",
];

// Clasifica una ruta relativa (segmentos separados por "/") en tipo/mes/empleado/subArea.
export function classifyPath(relPath: string): PathClassification {
  const segments = relPath.split("/").filter(Boolean);
  if (segments.length === 0) return { docType: null, month: "" };
  const normSegs = segments.map(norm);
  // Mes: primer segmento con forma "yyyy-mm" (con o sin el nombre del mes al lado).
  let month = "";
  for (const seg of normSegs) {
    const m = seg.match(MONTH_RE);
    if (m) { month = m[1]; break; }
  }
  // Empresa: si algun segmento es BGA / DE RAIZ / GENERAL (estructura nueva).
  const companyIdx = normSegs.findIndex((seg) => COMPANY_FOLDERS[seg]);
  const company = companyIdx >= 0 ? COMPANY_FOLDERS[normSegs[companyIdx]] : undefined;

  // La escala salarial tiene prioridad: si aparece en CUALQUIER segmento (incluso Personal/Escalas...),
  // se clasifica como "escalas" para que el sistema la lea e importe los valores. La escala es POR
  // EMPRESA (De Raíz se rige por convenio; BGA por acuerdo entre partes, pero puede cargar una).
  if (normSegs.some((seg) => ESCALA_KEYWORDS.includes(seg))) {
    return { docType: "escalas", month, company };
  }

  const top = normSegs[0];

  // Trabajos aprobados/<cliente>/<trabajo>/<sub>/archivo: lo que el usuario deja en Facturas / Pagos y
  // tickets / Remitos se ingresa como documento de ese tipo (doble via). Los .html que genera el propio
  // export se ignoran (no se re-suben). "planos" queda en null: lo adjunta el flujo de planos aparte.
  if (top === "trabajos aprobados") {
    const isHtml = /\.html$/.test(normSegs[normSegs.length - 1] || "");
    const sub = normSegs.find((seg) => JOB_SUBFOLDER_TO_TYPE[seg]);
    return { docType: sub && !isHtml ? JOB_SUBFOLDER_TO_TYPE[sub] : null, month };
  }

  // Remitos en cualquier nivel: ademas del top-folder "Remitos/", ahora viven en Stocks/<EMPRESA>/
  // Remitos/ (los remitos son movimientos de stock). Si aparece un segmento "remitos", es un remito.
  if (normSegs.includes("remitos")) {
    return { docType: "remitos", month, company };
  }

  const docType = TOP_FOLDER_TO_TYPE[top] ?? ((CARPETAS_EXTRA[top] as LinkedDocumentType | undefined) || null);

  if (docType === "personal" && segments.length >= 2) {
    // Nueva: Personal/<EMPRESA>/<empleado>/<subarea>/...  |  Vieja: Personal/<empleado>/<subarea>/...
    const empIdx = companyIdx === 1 ? 2 : 1;
    const employee = segments[empIdx];
    const subAreaSeg = segments.slice(empIdx + 1).find((seg) => PERSONAL_SUBAREAS.includes(norm(seg)));
    return { docType, month, company, employee, subArea: subAreaSeg };
  }
  return { docType, month, company };
}

// ---- Wrappers del navegador (no testeados en Jest; requieren Chrome/Edge) ----

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== "undefined" && typeof (window as any).showDirectoryPicker === "function";
}

const IDB_NAME = "sistema-gestion-fs";
const IDB_STORE = "handles";
const HANDLE_KEY = "documentos-root";

function openIdb(): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = (window as any).indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDirHandle(handle: any): Promise<void> {
  const db = await openIdb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(handle, HANDLE_KEY);
    tx.oncomplete = () => resolve(null);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadDirHandle(): Promise<any | null> {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(HANDLE_KEY);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function clearDirHandle(): Promise<void> {
  const db = await openIdb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(HANDLE_KEY);
    tx.oncomplete = () => resolve(null);
    tx.onerror = () => reject(tx.error);
  });
}

export async function pickDirectory(): Promise<any> {
  return (window as any).showDirectoryPicker({ id: "sistema-gestion", mode: "read" });
}

// Verifica (o pide) permiso de lectura sobre el handle. Devuelve true si quedo concedido.
export async function ensureReadPermission(handle: any): Promise<boolean> {
  if (!handle || typeof handle.queryPermission !== "function") return false;
  const opts = { mode: "read" };
  if ((await handle.queryPermission(opts)) === "granted") return true;
  return (await handle.requestPermission(opts)) === "granted";
}

// Verifica (o pide) permiso de ESCRITURA sobre el handle (para exportar archivos a la carpeta).
export async function ensureWritePermission(handle: any): Promise<boolean> {
  if (!handle || typeof handle.queryPermission !== "function") return false;
  const opts = { mode: "readwrite" };
  if ((await handle.queryPermission(opts)) === "granted") return true;
  return (await handle.requestPermission(opts)) === "granted";
}

// Sin preguntar nada (sirve sin un clic): "granted" si ya se puede escribir, "prompt" si hay que pedirlo.
export async function writePermissionState(handle: any): Promise<string> {
  if (!handle || typeof handle.queryPermission !== "function") return "denied";
  return handle.queryPermission({ mode: "readwrite" });
}

// Windows no distingue mayusculas: "Carlos y Teresa" y "CARLOS Y TERESA" son la misma carpeta. Comparando exacto, la
// limpieza borraba lo que se acababa de escribir.
const claveRuta = (ruta: string) => ruta.normalize("NFC").toLowerCase();

// Borra los archivos .html HUERFANOS (que ya no estan en `keep`) dentro de las carpetas indicadas.
// SOLO toca archivos .html (los que genera el export); nunca los archivos cargados por el usuario
// (fotos/PDF/tickets). Devuelve cuantos borro. Pensado para que el export refleje el sistema.
export async function cleanOrphanHtmlFiles(
  rootHandle: any,
  topFolders: string[],
  keep: Set<string>,
  conservar: (path: string) => boolean = () => false
): Promise<number> {
  let removed = 0;
  const escritos = new Set(Array.from(keep).map(claveRuta));
  const walk = async (dirHandle: any, prefix: string): Promise<void> => {
    const iterator = dirHandle.values();
    const toDelete: string[] = [];
    while (true) {
      const next = await iterator.next();
      if (next.done) break;
      const entry = next.value;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === "directory") {
        await walk(entry, path);
      } else if (entry.kind === "file" && /\.html$/i.test(entry.name) && !escritos.has(claveRuta(path)) && !conservar(path)) {
        toDelete.push(entry.name);
      }
    }
    for (const name of toDelete) {
      try {
        await dirHandle.removeEntry(name);
        removed += 1;
      } catch {
        // si no se puede borrar, se ignora
      }
    }
  };
  for (const top of topFolders) {
    try {
      const dir = await rootHandle.getDirectoryHandle(top, { create: false });
      await walk(dir, top);
    } catch {
      // la carpeta no existe: nada que limpiar
    }
  }
  return removed;
}

// Crea (si falta) la carpeta en la ruta relativa dada. Ej: ensureFolder(h, "Presupuestos/Juan Perez").
export async function ensureFolder(rootHandle: any, relPath: string): Promise<void> {
  const parts = relPath.split("/").filter(Boolean);
  let dir = rootHandle;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
}

// Escribe un archivo de texto (o Blob) en rootHandle, en la ruta relativa dada, creando las
// subcarpetas que falten. Ej: writeFileToFolder(h, "Manuales/Juan/Manual.html", html).
export async function writeFileToFolder(
  rootHandle: any,
  relPath: string,
  content: string | Blob
): Promise<void> {
  const parts = relPath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) throw new Error("Ruta de archivo invalida.");
  let dir = rootHandle;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  // Si ya dice exactamente lo mismo no se reescribe: OneDrive no vuelve a subir cientos de archivos iguales.
  if (typeof content === "string") {
    const actual = await fileHandle.getFile();
    if (actual.size > 0 && actual.size === new Blob([content]).size && (await actual.text()) === content) return;
  }
  const writable = await fileHandle.createWritable();
  await writable.write(content as any);
  await writable.close();
}

// Lee un archivo de texto de la carpeta (sin crear nada). null si no existe.
export async function readTextFromFolder(rootHandle: any, relPath: string): Promise<string | null> {
  try {
    const parts = relPath.split("/").filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) return null;
    let dir = rootHandle;
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    const fh = await dir.getFileHandle(fileName);
    return await (await fh.getFile()).text();
  } catch {
    return null;
  }
}

// Recorre recursivamente el directorio y devuelve todos los archivos con su ruta relativa.
export async function scanDirectory(rootHandle: any): Promise<ScannedFile[]> {
  const out: ScannedFile[] = [];
  const walk = async (dirHandle: any, prefix: string): Promise<void> => {
    // Iteracion manual del async iterator para no depender de for-await-of (target ES5).
    const iterator = dirHandle.values();
    while (true) {
      const next = await iterator.next();
      if (next.done) break;
      const entry = next.value;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.kind === "directory") {
        await walk(entry, path);
      } else if (entry.kind === "file") {
        const file = await entry.getFile();
        out.push({
          relPath: path,
          name: entry.name,
          size: file.size,
          lastModified: file.lastModified,
          handle: entry,
        });
      }
    }
  };
  await walk(rootHandle, "");
  return out;
}
