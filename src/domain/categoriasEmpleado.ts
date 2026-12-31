// PERSONAL · CATEGORIAS INTERNAS (Nicolas, 2026-10-25). "Asignar al personal una categoria de empleado
// interna. Cada categoria debe poder ser editada y tener el listado de tareas que ese empleado puede
// realizar, relacionado con las tareas de fabricacion, para armar su organizacion diaria. El empleado solo
// puede realizar las tareas dentro de su categoria. Las categorias son ACUMULATIVAS: si crece a una
// superior es capaz de hacer las tareas nuevas y las viejas, priorizando las nuevas. Asi vamos a poder
// definir que puestos se requieren a la hora de contratar."
//
// No es la categoria del convenio (Employee.category, la que liquida): es la interna, de capacidades.
// Las tareas son las del catalogo de Fabricacion (TipoTarea), asi el mismo id viaja de la ficha del
// empleado a la organizacion diaria y, despues, al cronograma. Funciones puras.

// Ajuste de Nicolas (2026-10-26): no son 22 categorias sueltas sino ESCALONES. Aprendiz → Ayudante general →
// Ayudante especializado (la misma categoria, se elige un RUMBO) → el oficio (Armador, Instalador, Laqueador,
// Enchapador, Mecanizador, Herrero: mismo escalon, distinta area) → Responsable, el ultimo. Terminaciones no
// es un escalon: son HABILIDADES EXTRA de ciertas personas. Por dentro sigue siendo una categoria por
// escalon y rumbo (cada rumbo da tareas distintas), encadenadas con "incluye".
export type CategoriaEmpleado = {
  id: number;
  nombre: string;
  // Escalon: a mas alto, mas nueva la tarea para el empleado (se prioriza al armar el cronograma).
  nivel: number;
  // Categorias inferiores que esta suma (lo acumulativo): Armador incluye a Ayudante especializado de
  // Armado, que incluye a Ayudante general, que incluye a Aprendiz.
  incluye: number[];
  // Tareas propias de la categoria (ids del catalogo de Fabricacion). Las heredadas no se repiten.
  tareaIds: number[];
  // Rumbo / area dentro del escalon (Armado, Laqueado...). Sin rumbo = vale para todos.
  area?: string;
  // Habilidad extra (Terminaciones): no es escalon, se suma a cualquiera.
  extra?: boolean;
  descripcion?: string;
  activa?: boolean;
  // Categoria del GREMIO (la del convenio, la que liquida) a la que corresponde (Nicolas, 31/10/2026: "debo vincular las
  // categorias internas con las categorias reales, para saber cuando estan listos para recibir un aumento").
  categoriaGremio?: string;
};

// Los nombres de los escalones, del 1 para arriba (posicion = nivel). Editables: se suman, se renombran y
// se reordenan ("dame la posibilidad de edicion de todas formas"). Se guardan recien al primer cambio.
export const ESCALONES_POR_DEFECTO = ["Aprendiz", "Ayudante", "Ayudante especializado", "Medio oficial", "Medio oficial especializado", "Oficial", "Oficial especializado", "Oficial múltiple", "Encargado"];
export const nombreEscalon = (nivel: number, escalones: string[] = ESCALONES_POR_DEFECTO) => escalones[nivel - 1] || `Escalón ${nivel}`;

// Cambiar el escalon `nivel` de lugar con el de al lado: los nombres y las categorias viajan juntos.
export function moverEscalon(escalones: string[], cats: CategoriaEmpleado[], nivel: number, d: -1 | 1): { escalones: string[]; categorias: CategoriaEmpleado[] } {
  const otro = nivel + d;
  if (otro < 1 || otro > escalones.length) return { escalones, categorias: cats };
  const nuevos = [...escalones];
  [nuevos[nivel - 1], nuevos[otro - 1]] = [nuevos[otro - 1], nuevos[nivel - 1]];
  return {
    escalones: nuevos,
    categorias: cats.map((c) => (c.extra ? c : c.nivel === nivel ? { ...c, nivel: otro } : c.nivel === otro ? { ...c, nivel } : c)),
  };
}

// Un escalon nuevo justo arriba de `nivel` (0 = el mas bajo): los de arriba suben uno.
export function insertarEscalon(escalones: string[], cats: CategoriaEmpleado[], despuesDe: number, nombre = "Escalón nuevo"): { escalones: string[]; categorias: CategoriaEmpleado[] } {
  const nuevos = [...escalones];
  nuevos.splice(despuesDe, 0, nombre);
  return { escalones: nuevos, categorias: cats.map((c) => (!c.extra && c.nivel > despuesDe ? { ...c, nivel: c.nivel + 1 } : c)) };
}

// Solo se quita un escalon vacio (sin categorias); los de arriba bajan uno.
export function quitarEscalon(escalones: string[], cats: CategoriaEmpleado[], nivel: number): { escalones: string[]; categorias: CategoriaEmpleado[] } | null {
  if (cats.some((c) => !c.extra && c.nivel === nivel)) return null;
  return { escalones: escalones.filter((_, i) => i !== nivel - 1), categorias: cats.map((c) => (!c.extra && c.nivel > nivel ? { ...c, nivel: c.nivel - 1 } : c)) };
}

// "Ayudante especializado · Laqueado": el rumbo se agrega cuando el nombre solo no alcanza (lo comparten
// varias categorias); "Laqueador" ya lo dice.
export function etiquetaCategoria(cat: CategoriaEmpleado, catalogo: CategoriaEmpleado[]): string {
  const repetido = !!cat.area && catalogo.some((x) => x.id !== cat.id && x.nombre === cat.nombre);
  return repetido ? `${cat.nombre} · ${cat.area}` : cat.nombre;
}

// LAS CATEGORIAS DE LA PLANILLA DE NICOLAS (31/12/2026: "las categorias internas que quedan son las del ultimo Excel, el resto ya
// no existe mas"; "fichas de fabricaicon para el sistema.xlsx", 26/12). Nueve de fabricacion y nueve de instalacion, cada una
// incluye a la de abajo de su lado. Reemplazan a las 19 de octubre (ids 1 a 19), que ya no existen: ver sinCategoriasViejas.
// Se guardan recien al primer cambio (hasta ahi se muestran estas). Todo se corrige en la solapa.
const FABRICACION: Array<[string, string]> = [
  ["Aprendiz de fabricación", "Tareas básicas iniciales de fabricación. Carga y descarga, entrega de herramientas e insumos, y limpieza general."],
  ["Ayudante de fabricación", "Tareas iniciales en el proceso de fabricación: pegado de filos, lijado de piezas, encolado, asistencia a compañeros de rangos más altos, carga y descarga, stockeado de piezas y herrajes."],
  ["Ayudante especializado de fabricación", "Uso de pegadora automática y clavadora, preparación de zócalos, separación de piezas. Asistencia en carga y descarga de materiales y a compañeros de mayor rango."],
  ["Medio oficial de fabricación", "Uso de máquinas manuales, entendimiento de armado de módulos, fabricación de cajones, uso inicial de máquinas pesadas."],
  ["Medio oficial especializado de fabricación", "Armador de módulos, lectura básica de planos, entendimiento básico de colocación de herrajes, capacidad de armado de módulos primarios."],
  ["Oficial de fabricación", "Fabricación de muebles estándar, colocación y regulación de puertas y cajones, más amplio entendimiento de colocación y selección de herrajes, toma de decisiones básica sobre el armado. Conocimiento estándar de todas las máquinas del proceso, capaz de operarlas de manera estándar."],
  ["Oficial especializado de fabricación", "Capaz de controlar armado y terminaciones primarias. Lectura de planos complejos, armado de muebles complejos y toma de decisiones del proceso. Capaz de enseñar a sus ayudantes. Uso complejo de máquinas pesadas, amplio conocimiento de mecanizado, uso experimentado de máquinas manuales, calibración de máquinas estándar."],
  ["Oficial múltiple de fabricación", "Amplia capacidad de realizar terminaciones, uso de máquinas pesadas o manuales, fabricación de matrices, dirección y toma de decisiones en el proceso. Capaz de capacitar al personal. Amplio conocimiento de materiales y herrajes. Puede controlar tareas previas y a sus compañeros. Calibración de toda máquina herramienta. Capaz de realizar mantenimientos y reconocer averías o desgastes."],
  ["Encargado de fabricación", "Ojo crítico, toma de decisiones en terminación, liderazgo marcado. Amplio conocimiento en la fabricación y en el uso de máquinas de todo tipo. Organiza las tareas y dirige el establecimiento. Reporta directamente al jefe de planta."],
];
// En la planilla las de instalacion todavia no tienen descripcion.
const INSTALACION = [
  "Aprendiz de instalación", "Ayudante de instalación", "Ayudante especializado de instalación", "Medio oficial de instalación", "Medio oficial especializado de instalación",
  "Oficial de instalación", "Oficial especializado de instalación", "Oficial múltiple de instalación", "Encargado de instalación",
];
// La categoria del sector (gremio) que le corresponde a cada escalon segun la numeracion de la planilla: 1, 2, 3, 4, 5 y 6.
const GREMIO_DEL_ESCALON = ["Operario act. industrial", "Ayudante", "Ayudante", "Medio oficial", "Medio oficial", "Oficial general", "Oficial especializado", "Oficial multiple", "Oficial multiple"];

const PRIMERA_FABRICACION = 101;
const PRIMERA_INSTALACION = 111;
export const OFICIAL_MULTIPLE_FABRICACION = PRIMERA_FABRICACION + 7; // el que hace mantenimientos, segun la planilla
const lado = (area: string, primera: number, filas: Array<[string, string?]>): CategoriaEmpleado[] =>
  filas.map(([nombre, descripcion], i) => ({
    id: primera + i, nombre, nivel: i + 1, incluye: i ? [primera + i - 1] : [], tareaIds: [], area, categoriaGremio: GREMIO_DEL_ESCALON[i], ...(descripcion ? { descripcion } : {}),
  }));
export const CATEGORIAS_POR_DEFECTO: CategoriaEmpleado[] = [
  ...lado("Fabricación", PRIMERA_FABRICACION, FABRICACION),
  ...lado("Instalación", PRIMERA_INSTALACION, INSTALACION.map((n): [string] => [n])),
];

// Las de octubre (ids 1 a 19) no existen mas. Lo que haya quedado asignado se limpia al cargar: Aprendiz y Ayudante general pasan a
// las de fabricacion del mismo escalon (el mismo gremio); el resto no tiene equivalente en la planilla y se saca.
const esVieja = (id: number) => id >= 1 && id <= 19;
const EQUIVALE: Record<number, number> = { 1: PRIMERA_FABRICACION, 2: PRIMERA_FABRICACION + 1 };
export function sinCategoriasViejas(ids: number[] | undefined): number[] | undefined {
  if (!ids?.some(esVieja)) return ids;
  return Array.from(new Set(ids.map((id) => (esVieja(id) ? EQUIVALE[id] : id)).filter((id): id is number => id != null)));
}
// Un listado guardado con las viejas (una sesion abierta en la version anterior): entran las nuevas y queda lo sumado a mano.
export function catalogoSinViejas(guardadas: CategoriaEmpleado[]): CategoriaEmpleado[] {
  if (!guardadas.some((x) => esVieja(x.id))) return guardadas;
  const propias = guardadas.filter((x) => !esVieja(x.id)).map((x) => ({ ...x, incluye: sinCategoriasViejas(x.incluye) || [] }));
  return propias.length ? [...CATEGORIAS_POR_DEFECTO.filter((d) => !propias.some((x) => x.id === d.id)), ...propias] : [];
}

const activas = (catalogo: CategoriaEmpleado[]) => catalogo.filter((x) => x.activa !== false);

// Todas las categorias que alcanza un empleado: las tildadas y, en cascada, las que incluyen. A prueba de
// ciclos (si alguien carga A incluye B y B incluye A, no se cuelga).
export function categoriasEfectivas(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[]): Set<number> {
  const porId = new Map(activas(catalogo).map((x) => [x.id, x]));
  const out = new Set<number>();
  const pila = [...(tildadas || [])];
  while (pila.length) {
    const id = pila.pop() as number;
    if (out.has(id) || !porId.has(id)) continue;
    out.add(id);
    (porId.get(id)?.incluye || []).forEach((x) => pila.push(x));
  }
  return out;
}

export type Capacidad = {
  tareaId: number;
  // Nivel de la categoria mas alta que da la tarea: a mayor nivel, mas prioridad (la tarea "nueva").
  prioridad: number;
  categoriaId: number;
  // true si la da una categoria heredada (no una tildada directamente).
  heredada: boolean;
};

// Las tareas que puede hacer un empleado, de la mas nueva (prioritaria) a la mas vieja.
// TAREAS QUE DOMINA (Nicolas, 31/10/2026): "hay que seleccionar las tareas que domina. Hoy en dia no todos dominan todo y tienen
// la misma categoria." Con tareas dominadas marcadas, SOLO esas valen (aunque sean de una categoria que no tiene); la
// categoria dice donde esta, no lo que sabe. Sin ninguna marcada, como antes: las de sus categorias.
export function capacidadesDelEmpleado(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[], dominadas?: number[]): Capacidad[] {
  if (dominadas && dominadas.length) return capacidadesDominadas(tildadas, catalogo, dominadas);
  const efectivas = categoriasEfectivas(tildadas, catalogo);
  const directas = new Set(tildadas || []);
  const porTarea = new Map<number, Capacidad>();
  const alcanzadas = activas(catalogo).filter((cat) => efectivas.has(cat.id));
  // Las habilidades extra no son escalon: valen lo mismo que su escalon mas alto (son lo que lo distingue).
  const tope = Math.max(1, ...alcanzadas.filter((x) => !x.extra).map((x) => x.nivel));
  alcanzadas.forEach((cat) => {
    const prioridad = cat.extra ? tope : cat.nivel;
    cat.tareaIds.forEach((tareaId) => {
      const prev = porTarea.get(tareaId);
      if (!prev || prioridad > prev.prioridad) porTarea.set(tareaId, { tareaId, prioridad, categoriaId: cat.id, heredada: !directas.has(cat.id) });
    });
  });
  return Array.from(porTarea.values()).sort((a, b) => b.prioridad - a.prioridad || a.tareaId - b.tareaId);
}

// TAREA ENTERA (Nicolas, 28/10/2026: "convertilo a capacidades por tareas"): quien domina un paso de una Tarea domina la
// Tarea entera, con todo su paso a paso (los que se sumen despues tambien). Asi lo que estaba tildado por paso vale solo.
export function capacidadesPorTareaEntera(caps: Capacidad[], tipos: Array<{ id: number; grupoId?: number | null }>): Capacidad[] {
  const out = new Map(caps.map((c) => [c.tareaId, c]));
  caps.forEach((c) => {
    const g = tipos.find((t) => t.id === c.tareaId)?.grupoId;
    if (g == null) return;
    tipos
      .filter((t) => t.grupoId === g)
      .forEach((t) => {
        const prev = out.get(t.id);
        if (!prev || c.prioridad > prev.prioridad) out.set(t.id, { ...c, tareaId: t.id });
      });
  });
  return Array.from(out.values()).sort((a, b) => b.prioridad - a.prioridad || a.tareaId - b.tareaId);
}

// Un empleado sin categorias ni tareas dominadas cargadas todavia NO se restringe (si no, la organizacion diaria quedaria
// trabada hasta cargar a todos). Con algo cargado, solo lo que sabe.
export function puedeHacer(tildadas: number[] | undefined, tareaId: number, catalogo: CategoriaEmpleado[], dominadas?: number[]): boolean {
  if (!tieneCapacidades(tildadas, dominadas)) return true;
  return capacidadesDelEmpleado(tildadas, catalogo, dominadas).some((x) => x.tareaId === tareaId);
}

export const tieneCategorias = (tildadas: number[] | undefined) => !!tildadas && tildadas.length > 0;
export const tieneCapacidades = (tildadas: number[] | undefined, dominadas?: number[]) => tieneCategorias(tildadas) || !!dominadas?.length;

// Lo dominado como capacidades: la prioridad es la del escalon mas alto de SUS categorias que da la tarea; si ninguna de las
// suyas la da (domina algo de mas arriba), la del escalon mas bajo que la da en el catalogo.
function capacidadesDominadas(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[], dominadas: number[]): Capacidad[] {
  const propias = capacidadesDelEmpleado(tildadas, catalogo);
  const lasDan = (id: number) => activas(catalogo).filter((c) => !c.extra && c.tareaIds.includes(id)).sort((a, b) => a.nivel - b.nivel);
  return Array.from(new Set(dominadas))
    .map((tareaId) => {
      const p = propias.find((x) => x.tareaId === tareaId);
      if (p) return p;
      const c = lasDan(tareaId)[0];
      return { tareaId, prioridad: c?.nivel || 1, categoriaId: c?.id ?? 0, heredada: false };
    })
    .sort((a, b) => b.prioridad - a.prioridad || a.tareaId - b.tareaId);
}

// ---- DOMINIO DE TAREAS Y AUMENTOS (Nicolas, 31/10/2026) ---------------------------------------------------------
// "Se domina la Tarea" (entera): los pasos se guardan, pero dominar uno de una Tarea es dominar la Tarea (como en
// capacidadesPorTareaEntera). Una TAREA = el grupo del paso; un paso suelto vale solo.
type PasoConGrupo = { id: number; grupoId?: number | null };
const unidadDeTarea = (id: number, tipos: PasoConGrupo[]) => {
  const g = tipos.find((t) => t.id === id)?.grupoId;
  return g != null ? `g${g}` : `p${id}`;
};
export const dominaPaso = (dominadas: number[] | undefined, pasoId: number, tipos: PasoConGrupo[]) => {
  const u = unidadDeTarea(pasoId, tipos);
  return (dominadas || []).some((d) => unidadDeTarea(d, tipos) === u);
};
// Marcar o desmarcar una Tarea entera (todos sus pasos).
export function marcarTarea(dominadas: number[] | undefined, pasoIds: number[], on: boolean): number[] {
  const sin = (dominadas || []).filter((d) => !pasoIds.includes(d));
  return on ? [...sin, ...pasoIds] : sin;
}

// Avance de una categoria: de sus Tareas (propias y heredadas de las que incluye), cuantas domina. 100% = completa.
export type AvanceCategoria = { total: number; dominadas: number; completa: boolean; faltan: number[] };
export function avanceDeCategoria(cat: CategoriaEmpleado, catalogo: CategoriaEmpleado[], dominadas: number[] | undefined, tipos: PasoConGrupo[]): AvanceCategoria {
  const pasos = [...cat.tareaIds, ...tareasHeredadas(cat, catalogo)];
  const porUnidad = new Map<string, number>();
  pasos.forEach((p) => {
    const u = unidadDeTarea(p, tipos);
    if (!porUnidad.has(u)) porUnidad.set(u, p);
  });
  const faltan = Array.from(porUnidad.values()).filter((p) => !dominaPaso(dominadas, p, tipos));
  const total = porUnidad.size;
  return { total, dominadas: total - faltan.length, completa: total > 0 && faltan.length === 0, faltan };
}

// LISTO PARA AUMENTO: domina el 100% de una categoria interna vinculada a una categoria del gremio que paga MAS que la que
// cobra (por el valor de la escala del mes). Puede pasar con varias (alguien de categoria baja que domina todo): va la mas alta.
export type ListoParaAumento = { categoria: CategoriaEmpleado; gremio: string; valor: number; actual: string; valorActual: number };
export function listoParaAumento(
  dominadas: number[] | undefined,
  categoriaActual: string,
  catalogo: CategoriaEmpleado[],
  tipos: PasoConGrupo[],
  valorGremio: (categoria: string) => number
): ListoParaAumento | null {
  if (!dominadas?.length) return null;
  const valorActual = valorGremio(categoriaActual);
  const candidatas = activas(catalogo)
    .filter((c) => c.categoriaGremio && avanceDeCategoria(c, catalogo, dominadas, tipos).completa)
    .map((c) => ({ categoria: c, gremio: c.categoriaGremio as string, valor: valorGremio(c.categoriaGremio as string) }))
    .filter((x) => x.valor > valorActual)
    .sort((a, b) => b.valor - a.valor || b.categoria.nivel - a.categoria.nivel);
  return candidatas[0] ? { ...candidatas[0], actual: categoriaActual, valorActual } : null;
}

// La categoria "de cartel" del empleado: la tildada de mayor escalon (las habilidades extra no cuentan).
export function categoriaPrincipal(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[]): CategoriaEmpleado | undefined {
  const porId = new Map(activas(catalogo).map((x) => [x.id, x]));
  return (tildadas || [])
    .map((id) => porId.get(id))
    .filter((x): x is CategoriaEmpleado => !!x && !x.extra)
    .sort((a, b) => b.nivel - a.nivel || a.nombre.localeCompare(b.nombre))[0];
}

// Rumbos del empleado (las areas de lo que alcanza) y sus habilidades extra.
export function rumbosDelEmpleado(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[]): string[] {
  const ef = categoriasEfectivas(tildadas, catalogo);
  return Array.from(new Set(activas(catalogo).filter((x) => ef.has(x.id) && !x.extra && x.area).map((x) => x.area as string)));
}
export function extrasDelEmpleado(tildadas: number[] | undefined, catalogo: CategoriaEmpleado[]): CategoriaEmpleado[] {
  const ef = categoriasEfectivas(tildadas, catalogo);
  return activas(catalogo).filter((x) => ef.has(x.id) && !!x.extra);
}

// Tareas heredadas de una categoria (las de las inferiores que incluye), sin las propias.
export function tareasHeredadas(cat: CategoriaEmpleado, catalogo: CategoriaEmpleado[]): number[] {
  const efectivas = categoriasEfectivas(cat.incluye, catalogo);
  const propias = new Set(cat.tareaIds);
  const out = new Set<number>();
  activas(catalogo).forEach((x) => efectivas.has(x.id) && x.id !== cat.id && x.tareaIds.forEach((t) => !propias.has(t) && out.add(t)));
  return Array.from(out);
}

// Si "incluye" arma un ciclo (A incluye B que incluye A), para avisar al editar.
export function hayCiclo(catId: number, incluye: number[], catalogo: CategoriaEmpleado[]): boolean {
  const otro = catalogo.map((x) => (x.id === catId ? { ...x, incluye, activa: true } : { ...x, activa: true }));
  return incluye.some((id) => categoriasEfectivas([id], otro).has(catId));
}

// PARA CONTRATAR: por tarea, quienes la pueden hacer. Las que no tienen a nadie (o a uno solo) son el
// puesto que falta cubrir. Solo cuenta a los empleados con categorias cargadas.
export type Cobertura = { tareaId: number; empleadoIds: number[] };
export function coberturaDeTareas(
  tareaIds: number[],
  empleados: Array<{ id: number; categoriasInternas?: number[]; tareasDominadas?: number[] }>,
  catalogo: CategoriaEmpleado[]
): Cobertura[] {
  const caps = empleados
    .filter((e) => tieneCapacidades(e.categoriasInternas, e.tareasDominadas))
    .map((e) => ({ id: e.id, tareas: new Set(capacidadesDelEmpleado(e.categoriasInternas, catalogo, e.tareasDominadas).map((x) => x.tareaId)) }));
  return tareaIds.map((tareaId) => ({ tareaId, empleadoIds: caps.filter((x) => x.tareas.has(tareaId)).map((x) => x.id) }));
}

// ---- QUE TAREAS DA CADA UNA (31/12/2026) --------------------------------------------------------------------------------
// Las 39 Tareas (por nombre) repartidas entre las categorias de la planilla, guiandose por la descripcion de cada una. Es una
// PROPUESTA: se ve mientras nadie las edite; al primer cambio quedan guardadas y se editan en Personal → Categorias internas.
export const PROPUESTA_TAREAS: Record<number, string[]> = {
  101: ["Limpieza total de módulos", "Limpieza final, desarmado y embalaje de módulos + marcado de bultos", "Organizar carros de carga y control de bultos"],
  102: ["Control de stock", "Control y separación de piezas", "Control de piezas y separación", "Pegado de cantos (manual)", "Encolado de piezas", "Preparación de piezas para laquear", "Limpieza primaria y control de armado y detalles constructivos"],
  103: ["Pegado de cantos (pegadora)", "Preparación de chapas"],
  104: ["Armado de cajones", "Armado de bandejas", "Mecanizados de piezas secundarios", "Corte de piezas"],
  105: ["Armado de módulos", "Instalación de accesorios internos", "Instalación de herrajes externos"],
  106: ["Enchapado de cantos (bimodal)", "Colocación de frentes o puertas", "Montaje de módulos", "Regulación de puertas, cajones y terminaciones", "Instalación de iluminación y accesorios finales"],
  107: ["Revisión de planos", "Routeo de piezas"],
  109: ["Control de calidad y marcación de módulos"],
  111: ["Descarga en obra y separar bultos", "Limpieza del conjunto terminado"],
  112: ["Armado de equipos de instalación", "Cargar flete + control de bultos + herramientas + certificado de cobertura", "Desembalar en orden y empezar la presentación"],
  113: ["Marcar líneas, trazar niveles con láser y chocla", "Mecanizar calados"],
  115: ["Comenzar a presentar y vincular el 1er grupo"],
  116: ["Marcar calados y tomar decisiones de inicio de instalación", "Regulación del conjunto de módulos vinculados (1er grupo, 2do grupo… hasta el último)"],
  119: ["Revisión de detalles y terminaciones", "Foto final + comentarios"],
};

const normNombre = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// Las categorias de siempre con las Tareas de la propuesta: cada Tarea (grupo) se busca por nombre y entran todos sus pasos.
export function categoriasPropuestas(
  tipos: Array<{ id: number; grupoId?: number | null }>,
  grupos: Array<{ id: number; nombre: string; tareaIds?: number[] }>
): CategoriaEmpleado[] {
  const pasosDe = (nombre: string): number[] => {
    const g = grupos.find((x) => normNombre(x.nombre) === normNombre(nombre));
    if (!g) return [];
    const ids = g.tareaIds ?? tipos.filter((t) => t.grupoId === g.id).map((t) => t.id);
    return ids.filter((id) => tipos.some((t) => t.id === id));
  };
  return CATEGORIAS_POR_DEFECTO.map((c) => ({
    ...c,
    tareaIds: Array.from(new Set((PROPUESTA_TAREAS[c.id] || []).flatMap(pasosDe))),
  }));
}

// NIVELACION (Nicolas, 26/12/2026: "garantizar que dos personas del mismo puesto sean capaces de hacer las mismas tareas"). Por
// categoria interna principal: quienes la tienen y que Tarea les falta a algunos para estar todos parejos. `tareas` = todo lo que
// pide la categoria (propio y heredado); con tareas marcadas una por una vale solo lo marcado.
export type Nivelacion = { categoria: CategoriaEmpleado; personas: Array<{ id: number; faltan: number[] }>; parejos: boolean };
export function nivelacionPorPuesto(
  empleados: Array<{ id: number; categoriasInternas?: number[]; tareasDominadas?: number[] }>,
  catalogo: CategoriaEmpleado[],
  tipos: PasoConGrupo[]
): Nivelacion[] {
  const m = new Map<number, Nivelacion>();
  empleados.forEach((e) => {
    const categoria = categoriaPrincipal(e.categoriasInternas, catalogo);
    if (!categoria) return;
    // Sin tareas marcadas, el sistema le da por sabidas todas las de su categoria.
    const faltan = e.tareasDominadas?.length ? avanceDeCategoria(categoria, catalogo, e.tareasDominadas, tipos).faltan : [];
    const n = m.get(categoria.id) || { categoria, personas: [], parejos: true };
    m.set(categoria.id, { ...n, personas: [...n.personas, { id: e.id, faltan }], parejos: n.parejos && faltan.length === 0 });
  });
  return Array.from(m.values()).sort((a, b) => b.categoria.nivel - a.categoria.nivel || a.categoria.nombre.localeCompare(b.categoria.nombre));
}
