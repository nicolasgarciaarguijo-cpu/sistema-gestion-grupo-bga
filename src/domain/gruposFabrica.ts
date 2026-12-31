// GRUPOS DE DOS (Nicolas, 31/12/2026): "vamos a formar equipos de 2 personas; quien este encargado se va a llamar encargado de grupo y
// tendra a su cargo un subordinado". El objetivo es nivelar capacidades y que las tareas de los dos se complementen.
// COMODINES: "hay personas que no tendran grupo y esos seran los comodines; normalmente son los que mas tengan que aprender y esten en
// tareas primarias". Es quien no tiene grupo, salvo que se marque que no trabaja en la fabrica: no se carga aparte.
// Los grupos son fichas de fabrica (tipo "grupo"). El reparto de tareas por grupo se apoya sobre esto.
import { deTipo, idDePersona, type FichaFabrica, type FichaGrupo, type FichaPersona } from "./procesosFabrica";

export type RolEnGrupo = "encargado" | "subordinado";
export const ROL: Record<RolEnGrupo, string> = { encargado: "Encargado de grupo", subordinado: "Subordinado" };
export const gruposDeFabrica = (fichas: FichaFabrica[]) => deTipo(fichas, "grupo");

export function grupoDe(fichas: FichaFabrica[], empleadoId: number): { grupo: FichaGrupo; rol: RolEnGrupo } | undefined {
  for (const grupo of gruposDeFabrica(fichas)) {
    if (grupo.encargadoId === empleadoId) return { grupo, rol: "encargado" };
    if (grupo.subordinadoId === empleadoId) return { grupo, rol: "subordinado" };
  }
  return undefined;
}
const personaDe = (fichas: FichaFabrica[], empleadoId: number) => deTipo(fichas, "persona").find((p) => p.empleadoId === empleadoId);
export const esDeFabrica = (fichas: FichaFabrica[], empleadoId: number) => !personaDe(fichas, empleadoId)?.fueraDeFabrica;
export const esComodin = (fichas: FichaFabrica[], empleadoId: number) => esDeFabrica(fichas, empleadoId) && !grupoDe(fichas, empleadoId);
export const conFueraDeFabrica = (fichas: FichaFabrica[], empleadoId: number, fuera: boolean): FichaPersona => ({
  ...(personaDe(fichas, empleadoId) || { id: idDePersona(empleadoId), tipo: "persona", orden: 0, empleadoId, sectores: [], puestos: [] }),
  fueraDeFabrica: fuera || undefined,
});
export const textoDelGrupo = (fichas: FichaFabrica[], empleadoId: number): string => {
  const g = grupoDe(fichas, empleadoId);
  return g ? `${g.grupo.nombre || "Grupo"} · ${ROL[g.rol].toLowerCase()}` : esDeFabrica(fichas, empleadoId) ? "Comodín" : "";
};

// Nombre del proximo: el numero que sigue al mas alto usado (no repite el de uno quitado).
export function grupoNuevo(fichas: FichaFabrica[], id: number): FichaGrupo {
  const todos = deTipo(fichas, "grupo", true);
  const n = Math.max(0, ...todos.map((g) => Number(/^Grupo (\d+)$/i.exec(g.nombre.trim())?.[1]) || 0)) + 1;
  return { id, tipo: "grupo", orden: Math.max(0, ...todos.map((g) => g.orden)) + 1, nombre: `Grupo ${n}` };
}

// A quien se puede poner en un lugar: a los comodines y a quien ya lo ocupa.
export const libresPara = <T extends { id: number }>(gente: T[], fichas: FichaFabrica[], actual?: number): T[] =>
  gente.filter((e) => e.id === actual || esComodin(fichas, e.id));

// La gente de cada grupo junta (primero el encargado), despues los comodines y al final los que no son de fabrica.
export function ordenarPorGrupo<T extends { id: number }>(gente: T[], fichas: FichaFabrica[]): T[] {
  const orden = new Map<number, number>();
  gruposDeFabrica(fichas).forEach((g, i) => {
    [g.encargadoId, g.subordinadoId].forEach((id, j) => { if (id != null && !orden.has(id)) orden.set(id, i * 2 + j); });
  });
  const lugar = (id: number) => orden.get(id) ?? (esDeFabrica(fichas, id) ? 1e6 : 2e6);
  return gente.map((e, i) => ({ e, i })).sort((a, b) => lugar(a.e.id) - lugar(b.e.id) || a.i - b.i).map((x) => x.e);
}

// Para nivelar: que sabe uno que el otro no, y que saben los dos.
export function compararTareas(encargado: string[], subordinado: string[]) {
  const e = new Set(encargado);
  const s = new Set(subordinado);
  return { losDos: encargado.filter((x) => s.has(x)), aprender: encargado.filter((x) => !s.has(x)), soloSubordinado: subordinado.filter((x) => !e.has(x)) };
}
