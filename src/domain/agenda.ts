// AGENDA (Nicolas, 26/12/2026): anotaciones y recordatorios con fecha ("tal fecha llamar al abogado por tal motivo"), en un
// calendario propio. "No tienen que afectar al sistema en si": viven en su tabla (agenda_anotaciones), no suman, no restan y no
// entran al cash flow. Las ven solo quienes tienen el permiso `agenda` (lo controla la base, supabase/agenda.sql).
export type Anotacion = {
  id: string;
  company: string; // "BGA", "De Raíz" o "General" (las dos)
  fecha: string; // yyyy-mm-dd
  titulo: string;
  detalle: string;
  hecha: boolean;
  autor: string;
  created_at?: string;
};
export type AnotacionForm = Pick<Anotacion, "company" | "fecha" | "titulo" | "detalle"> & { id?: string };

export const faltaEnAnotacion = (a: AnotacionForm): string =>
  !a.titulo.trim() ? "Escribí qué hay que recordar." : !/^20\d{2}-\d{2}-\d{2}$/.test(a.fecha) ? "Elegí la fecha." : !a.company ? "Elegí de qué empresa es." : "";

/** Con una empresa elegida arriba se ven las suyas y las de las dos. */
export const deLaEmpresa = (xs: Anotacion[], empresa: string): Anotacion[] =>
  empresa === "General" ? xs : xs.filter((a) => a.company === empresa || a.company === "General");

const orden = (a: Anotacion, b: Anotacion) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo);
export const pendientesHasta = (xs: Anotacion[], hoy: string): Anotacion[] => xs.filter((a) => !a.hecha && a.fecha <= hoy).sort(orden);
export const pendientesDesde = (xs: Anotacion[], hoy: string): Anotacion[] => xs.filter((a) => !a.hecha && a.fecha > hoy).sort(orden);
export const hechas = (xs: Anotacion[]): Anotacion[] => xs.filter((a) => a.hecha).sort((a, b) => orden(b, a));

/** Las semanas del mes (lunes a domingo); los dias de otro mes van en "". */
export const semanasDelMes = (mes: string): string[][] => {
  const [y, m] = mes.split("-").map(Number);
  const antes = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const dias = new Date(y, m, 0).getDate();
  const celdas = [...Array(antes).fill(""), ...Array.from({ length: dias }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)];
  while (celdas.length % 7) celdas.push("");
  return Array.from({ length: celdas.length / 7 }, (_, i) => celdas.slice(i * 7, i * 7 + 7));
};

/** Se borra dentro de la hora de cargada (o el superadmin); despues se marca hecha. Igual que en la base. */
export const sePuedeBorrar = (a: Anotacion, esSuperadmin: boolean, ahora: number): boolean =>
  esSuperadmin || (!!a.created_at && ahora - new Date(a.created_at).getTime() < 3600 * 1000);
