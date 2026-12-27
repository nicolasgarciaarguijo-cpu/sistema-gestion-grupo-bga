// MATERIALES DE LA FICHA DEL MUEBLE (Nicolas, 27/12/2026): "para lo que son placas y cantos un 20%, para lo que son herrajes, nada", y ese
// porcentaje se tiene que poder editar desde la ficha. Las cantidades salen de lo que ya se carga en la ficha (placas, cantos, puertas,
// cajones); en el mueble se guarda SOLO lo que se cambia a mano. El articulo y su precio salen de Stock.
import type { MuebleDelPresupuesto } from "./presupuestoMuebles";
import { ENCHAPADO, LAQUEADO, MELAMINA, cantidadesQuePide, procesosDelMueble, type FichaMueble } from "./fichaMueble";
import { totalesDeModulos, type ClaveCantidad, type FichaFabrica } from "./procesosFabrica";
import { claveGenerico, type GenericoDelPresupuesto } from "./tiposMueble";

export const DESPERDICIO_PLACAS_Y_CANTOS = 20;
const GRUPOS_CON_DESPERDICIO = ["melaminas", "mdf", "tapacantos", "enchapado", "multilaminados", "alistonados"];
export const desperdicioDelGrupo = (grupo?: string) => (GRUPOS_CON_DESPERDICIO.includes((grupo || "").trim().toLowerCase()) ? DESPERDICIO_PLACAS_Y_CANTOS : 0);

// Lo cambiado a mano en un material que trae la ficha. Ausente = lo que sale solo.
export type AjusteMaterial = { cantidad?: number; desperdicioPct?: number; stockItemId?: number; quitado?: boolean };
export type MaterialAgregado = { id: number; nombre: string; unidad: string; grupo: string; stockItemId?: number; cantidad?: number; desperdicioPct?: number };

export type LineaMaterial = {
  clave: string;
  nombre: string;
  unidad: string;
  grupo: string;
  busca?: string; // palabra para acotar los articulos del grupo (bisagra, corredera)
  de: string; // de donde sale la cantidad
  automatica?: number;
  cantidad?: number; // de UN mueble, sin desperdicio. Ausente = falta
  desperdicioPct: number;
  stockItemId?: number;
  agregadoId?: number;
  // Nadie mas la pide en la ficha: hay que cargarla aca.
  cargarAca?: boolean;
};

type Arranque = Pick<LineaMaterial, "clave" | "nombre" | "unidad" | "grupo" | "de" | "busca" | "automatica" | "cargarAca">;
const r2 = (x: number) => Math.round(x * 100) / 100;

function queTrae(f: FichaMueble, fichas: FichaFabrica[]): Arranque[] {
  const c = f.cantidades;
  const pide = cantidadesQuePide(procesosDelMueble(f, fichas), f.bases);
  const lleva = (id: number) => f.bases.includes(id);
  const de = (k: ClaveCantidad) => (pide.claves.includes(k) ? c?.[k] : undefined);
  const out: Arranque[] = [];
  const conMdf = lleva(LAQUEADO) || lleva(ENCHAPADO);
  const placas = de("placas");
  const sinPlacas = !pide.claves.includes("placas");
  if (lleva(MELAMINA) && conMdf) {
    // Las placas se reparten segun los m2 de cada base; si se corrigen las de MDF, el resto es melamina. Lo enchapado tambien se laquea:
    // por eso no se suman los dos.
    const mel = c?.m2Melamina;
    const otros = [lleva(LAQUEADO) || de("m2Enchapado") == null ? de("m2Laqueado") : undefined, de("m2Enchapado")].filter((x): x is number => x != null);
    const mdfM2 = otros.length ? Math.max(...otros) : undefined;
    const parte = mel != null && mdfM2 != null && mel + mdfM2 > 0 ? mdfM2 / (mel + mdfM2) : undefined;
    const mdf = placas != null && parte != null ? r2(placas * parte) : undefined;
    const usadas = f.materiales?.mdf?.quitado ? 0 : f.materiales?.mdf?.cantidad ?? mdf;
    out.push({ clave: "melamina", nombre: "Placa de melamina", unidad: "u", grupo: "Melaminas", de: "Placas por CNC, según los m² de cada base", automatica: placas == null || usadas == null ? undefined : r2(Math.max(0, placas - usadas)), cargarAca: sinPlacas });
    out.push({ clave: "mdf", nombre: "Placa de MDF", unidad: "u", grupo: "MDF", de: "Placas por CNC, según los m² de cada base", automatica: mdf, cargarAca: sinPlacas });
  } else if (lleva(MELAMINA) || conMdf) {
    const [clave, nombre, grupo] = conMdf ? ["mdf", "Placa de MDF", "MDF"] : ["melamina", "Placa de melamina", "Melaminas"];
    out.push({ clave, nombre, unidad: "u", grupo, de: "Placas por CNC", automatica: placas, cargarAca: sinPlacas });
  }
  if (lleva(ENCHAPADO)) out.push({ clave: "chapa", nombre: "Chapa de madera", unidad: "m2", grupo: "Chapas", de: "m² enchapados", automatica: de("m2Enchapado") });
  const cantos = (["cantoMaquina", "cantoManual"] as const).filter((k) => pide.claves.includes(k));
  if (cantos.length) out.push({ clave: "canto", nombre: "Tapacanto", unidad: "ml", grupo: "Tapacantos", de: "Metros de canto a máquina y manual", automatica: cantos.some((k) => c?.[k] == null) ? undefined : cantos.reduce((s, k) => s + Number(c![k]), 0) });
  if (conMdf) (["Fondo", "Laca"] as const).forEach((nombre) => out.push({ clave: nombre.toLowerCase(), nombre, unidad: "m2", grupo: "Pinturas", de: "m² laqueados", busca: nombre.toLowerCase(), automatica: de("m2Laqueado") }));
  if (pide.modulos) {
    const t = totalesDeModulos(c?.modulos);
    const hay = !!c?.modulos?.length;
    out.push({ clave: "bisagra", nombre: "Bisagra", unidad: "u", grupo: "Herrajes", busca: "bisagra", de: "Bisagras de las puertas", automatica: hay ? t.bisagras : undefined });
    out.push({ clave: "corredera", nombre: "Corredera (juego)", unidad: "u", grupo: "Herrajes", busca: "corredera", de: "Un juego por cajón", automatica: hay ? t.cajones : undefined });
  }
  return out;
}

export function materialesDeLaFicha(f: FichaMueble, fichas: FichaFabrica[]): LineaMaterial[] {
  const propios = queTrae(f, fichas)
    .filter((x) => !f.materiales?.[x.clave]?.quitado)
    .map((x): LineaMaterial => {
      const a = f.materiales?.[x.clave];
      return { ...x, cantidad: a?.cantidad ?? x.automatica, desperdicioPct: a?.desperdicioPct ?? desperdicioDelGrupo(x.grupo), stockItemId: a?.stockItemId };
    })
    // Lo que da cero (un mueble sin cajones no lleva correderas) no se muestra, salvo que se haya tocado.
    .filter((x) => x.cantidad !== 0 || f.materiales?.[x.clave]?.cantidad != null);
  const deMas = (f.materialesDeMas || []).map((x): LineaMaterial => ({
    clave: `mas-${x.id}`, nombre: x.nombre, unidad: x.unidad, grupo: x.grupo, de: "agregado", cantidad: x.cantidad, desperdicioPct: x.desperdicioPct ?? desperdicioDelGrupo(x.grupo), stockItemId: x.stockItemId, agregadoId: x.id, cargarAca: true,
  }));
  return [...propios, ...deMas];
}
export const materialesQuitados = (f: FichaMueble, fichas: FichaFabrica[]) => queTrae(f, fichas).filter((x) => f.materiales?.[x.clave]?.quitado);

export const conDesperdicio = (l: Pick<LineaMaterial, "cantidad" | "desperdicioPct">) => (Number(l.cantidad) || 0) * (1 + (Number(l.desperdicioPct) || 0) / 100);
// El articulo elegido es parte de la clave: un mueble en blanco y otro en roble no se suman en la misma placa.
export const claveDeLinea = (l: LineaMaterial) => `${claveGenerico(l)}${l.stockItemId != null ? `|${l.stockItemId}` : ""}`;

export function genericosDeLasFichas(muebles: MuebleDelPresupuesto[], fichas: FichaFabrica[]): GenericoDelPresupuesto[] {
  const out = new Map<string, GenericoDelPresupuesto>();
  muebles.forEach((m) => {
    if (!m.ficha) return;
    materialesDeLaFicha(m.ficha, fichas).forEach((l) => {
      const qty = conDesperdicio(l) * Math.max(0, Number(m.cantidad) || 0);
      if (!qty) return;
      const clave = claveDeLinea(l);
      out.set(clave, { nombre: l.nombre, unidad: l.unidad, grupo: l.grupo, sugeridoId: l.stockItemId, clave, qty: qty + (out.get(clave)?.qty || 0) });
    });
  });
  return Array.from(out.values()).map((g) => ({ ...g, qty: Math.round(g.qty * 1000) / 1000 }));
}

export const faltaDeMateriales = (f: FichaMueble, fichas: FichaFabrica[]) => {
  const sin = materialesDeLaFicha(f, fichas).filter((l) => l.cantidad == null && l.cargarAca).map((l) => l.nombre);
  return sin.length ? [`Materiales sin cantidad: ${sin.join(", ")}`] : [];
};
