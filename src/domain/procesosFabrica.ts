// PROCESOS DE FABRICACION (planilla de Nicolas, 26/12/2026: "crear en base a lo que te mando y a partir de ahi la plantilla para poder
// editar desde el sistema"). Lo de su planilla viene en el codigo como valor de arranque; en la base se guarda SOLO lo que se cambia,
// por id de ficha. Asi se edita todo sin cargar nada a mano. Quitar una ficha es ocultarla: siempre se puede volver a mostrar.
//
// Los minutos son POR UNIDAD (placa, metro, pieza, modulo...) y las cantidades salen del proyecto, en la ficha de cada trabajo.
// Orden: el mismo numero con distinta letra va en simultaneo si hay gente; el numero siguiente espera a que terminen todos.

export type Unidad =
  | "trabajo" | "placa" | "m2_melamina" | "primera_placa" | "placa_siguiente" | "pieza_manual" | "mecanizado" | "pieza_pegadora" | "canto_maquina" | "canto_manual"
  | "modulo" | "puerta" | "bisagra" | "cajon" | "puerta_cajon" | "frente" | "m2_laqueado" | "m2_enchapado"
  // Una cantidad propia, con el nombre que se le ponga ("etc., lo que quiera colocar ahi", 27/12/2026): "otra:Estantes".
  | `otra:${string}`;
export const UNIDADES: Array<{ value: Unidad; label: string }> = [
  { value: "trabajo", label: "por trabajo" },
  { value: "placa", label: "por cada placa" },
  { value: "primera_placa", label: "solo la primera placa" },
  { value: "placa_siguiente", label: "por cada placa siguiente" },
  { value: "pieza_manual", label: "por pieza cortada a mano" },
  { value: "mecanizado", label: "por mecanizado posterior" },
  { value: "pieza_pegadora", label: "por pieza en la pegadora" },
  { value: "canto_maquina", label: "por metro de canto a máquina" },
  { value: "canto_manual", label: "por metro de canto manual" },
  { value: "modulo", label: "por módulo" },
  { value: "puerta", label: "por puerta" },
  { value: "bisagra", label: "por bisagra" },
  { value: "cajon", label: "por cajón" },
  { value: "puerta_cajon", label: "por puerta y por cajón" },
  { value: "frente", label: "por frente" },
  { value: "m2_melamina", label: "por m² de melamina" },
  { value: "m2_laqueado", label: "por m² laqueado" },
  { value: "m2_enchapado", label: "por m² enchapado" },
];

export type PasoProceso = {
  id: number;
  orden: string; // "3", "3A"...
  tarea: string;
  minutos?: number; // por unidad; ausente = falta cargar
  por: Unidad;
  quien?: string;
  personas?: number; // gente ocupada; 0 = la maquina trabaja sola. Ausente = 1
  duda?: string;
};
export type FichaProceso = { id: number; tipo: "proceso"; oculta?: boolean; orden: number; etapaId?: number; nombre: string; notas?: string; pasos: PasoProceso[] };
export type FichaBase = { id: number; tipo: "base"; oculta?: boolean; orden: number; combinacion?: boolean; nombre: string; caracteristicas?: string; aTenerEnCuenta?: string; notas?: string;
  // Procesos que lleva un mueble de esta base (ids). Ausente = los de arranque (domain/fichaMueble).
  procesos?: number[] };
export type FichaEtapa = { id: number; tipo: "etapa"; oculta?: boolean; orden: number; ambito: string; nombre: string; encargado?: string; dias?: number; notas?: string };
type FichaNombrada<T extends string> = { id: number; tipo: T; oculta?: boolean; orden: number; nombre: string; notas?: string };
export type FichaSector = FichaNombrada<"sector"> | FichaNombrada<"puesto">;
// Que puestos ocupa y en que sectores trabaja cada uno (ids de FichaSector). El id es fijo por empleado.
export type FichaPersona = { id: number; tipo: "persona"; oculta?: boolean; orden: number; empleadoId: number; sectores: number[]; puestos: number[]; notas?: string;
  // No trabaja en la fabrica (oficina, socios): no es comodin ni se ofrece para los grupos.
  fueraDeFabrica?: boolean };
// Equipo de dos: encargado de grupo y subordinado (domain/gruposFabrica).
export type FichaGrupo = FichaNombrada<"grupo"> & { encargadoId?: number; subordinadoId?: number };
export type FichaFabrica = FichaProceso | FichaBase | FichaEtapa | FichaSector | FichaPersona | FichaGrupo;

export const AMBITOS = ["Diseño", "Fabricación", "Instalación"];
export const idDePersona = (empleadoId: number) => -1 - empleadoId;

// ---- Cantidades del proyecto -----------------------------------------------------------------------------------------
// Sin aclarar: 2 bisagras por puerta y un frente por cajon.
export const BISAGRAS_POR_PUERTA = 2;
export type ModuloProyecto = { id: number; nombre: string; cantidad: number; puertas: number; cajones: number; frentes?: number; bisagras?: number;
  // Medidas en centimetros. Por ahora son dato: de aca van a salir las placas y los cantos sugeridos.
  ancho?: number; alto?: number; profundidad?: number };
export type CantidadesProyecto = {
  modulos?: ModuloProyecto[];
  placas?: number; piezasManual?: number; mecanizados?: number; piezasPegadora?: number; cantoMaquina?: number; cantoManual?: number;
  m2Melamina?: number; m2Laqueado?: number; m2Enchapado?: number;
  otras?: Array<{ nombre: string; cantidad?: number }>;
};
export const nombreDeOtra = (por: Unidad): string | undefined => (por.startsWith("otra:") ? por.slice(5) : undefined);
const mismoNombre = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const otraCantidad = (c: CantidadesProyecto | undefined, nombre: string) => c?.otras?.find((x) => mismoNombre(x.nombre, nombre))?.cantidad;
export const conOtraCantidad = (c: CantidadesProyecto, nombre: string, cantidad?: number): CantidadesProyecto => {
  const otras = c.otras || [];
  return { ...c, otras: otras.some((x) => mismoNombre(x.nombre, nombre)) ? otras.map((x) => (mismoNombre(x.nombre, nombre) ? { ...x, cantidad } : x)) : [...otras, { nombre: nombre.trim(), cantidad }] };
};
export const sinOtraCantidad = (c: CantidadesProyecto, nombre: string): CantidadesProyecto => ({ ...c, otras: (c.otras || []).filter((x) => !mismoNombre(x.nombre, nombre)) });
export type ClaveCantidad = Exclude<keyof CantidadesProyecto, "modulos" | "otras">;
export const CANTIDADES: Array<{ clave: ClaveCantidad; label: string }> = [
  { clave: "placas", label: "Placas por CNC" },
  { clave: "piezasManual", label: "Piezas a cortar a mano" },
  { clave: "mecanizados", label: "Mecanizados posteriores" },
  { clave: "piezasPegadora", label: "Piezas por la pegadora" },
  { clave: "cantoMaquina", label: "Metros de canto a máquina" },
  { clave: "cantoManual", label: "Metros de canto manual" },
  { clave: "m2Melamina", label: "m² de melamina" },
  { clave: "m2Laqueado", label: "m² laqueados" },
  { clave: "m2Enchapado", label: "m² enchapados" },
];
const n = (v?: number) => Math.max(0, Number(v) || 0);
export function totalesDeModulos(modulos: ModuloProyecto[] = []) {
  const t = { modulos: 0, puertas: 0, bisagras: 0, cajones: 0, frentes: 0 };
  modulos.forEach((m) => {
    const c = n(m.cantidad);
    t.modulos += c;
    t.puertas += c * n(m.puertas);
    t.bisagras += c * n(m.puertas) * n(m.bisagras ?? BISAGRAS_POR_PUERTA);
    t.cajones += c * n(m.cajones);
    t.frentes += c * n(m.frentes ?? m.cajones); // sin aclarar, un frente por cajon
  });
  return t;
}
const hayCantidades = (c?: CantidadesProyecto) => !!c && (totalesDeModulos(c.modulos).modulos > 0 || CANTIDADES.some((x) => n(c[x.clave]) > 0) || (c.otras || []).some((x) => n(x.cantidad) > 0));
export function cantidadDe(por: Unidad, c: CantidadesProyecto | undefined): number {
  const m = totalesDeModulos(c?.modulos);
  switch (por) {
    case "trabajo": return hayCantidades(c) ? 1 : 0;
    case "placa": return Math.ceil(n(c?.placas));
    case "m2_melamina": return n(c?.m2Melamina);
    case "primera_placa": return n(c?.placas) > 0 ? 1 : 0;
    case "placa_siguiente": return Math.max(0, Math.ceil(n(c?.placas)) - 1);
    case "pieza_manual": return n(c?.piezasManual);
    case "mecanizado": return n(c?.mecanizados);
    case "pieza_pegadora": return n(c?.piezasPegadora);
    case "canto_maquina": return n(c?.cantoMaquina);
    case "canto_manual": return n(c?.cantoManual);
    case "modulo": return m.modulos;
    case "puerta": return m.puertas;
    case "bisagra": return m.bisagras;
    case "cajon": return m.cajones;
    case "puerta_cajon": return m.puertas + m.cajones;
    case "frente": return m.frentes;
    case "m2_laqueado": return n(c?.m2Laqueado);
    case "m2_enchapado": return n(c?.m2Enchapado);
    default: return n(otraCantidad(c, nombreDeOtra(por) || ""));
  }
}

// ---- Cuenta de tiempos -----------------------------------------------------------------------------------------------
export type TiempoProceso = {
  proceso: FichaProceso;
  minutosReloj: number; // con gente para hacer en simultaneo lo que se puede
  personasALaVez: number; // cada letra del mismo numero la hace una persona distinta
  minutosPersona: number; // lo que ocupa a la gente (la maquina sola no suma)
  faltan: string[]; // pasos que este trabajo necesita y no tienen minutos
};
const nivel = (orden: string) => parseInt(orden, 10) || 0;
const carril = (orden: string) => orden.replace(/[^a-z]/gi, "").toUpperCase();
export const pasosOrdenados = (pasos: PasoProceso[]) => [...pasos].sort((a, b) => nivel(a.orden) - nivel(b.orden) || carril(a.orden).localeCompare(carril(b.orden)) || a.id - b.id);

// ---- Editar el orden sin renumerar a mano ----
const correr = (pasos: PasoProceso[], desde: number, cuanto: number) => pasos.map((s) => (nivel(s.orden) >= desde ? { ...s, orden: `${nivel(s.orden) + cuanto}${carril(s.orden)}` } : s));
// Un paso nuevo despues de este: los siguientes se corren un numero.
export function agregarDespues(pasos: PasoProceso[], id: number, nuevo: Omit<PasoProceso, "orden">): PasoProceso[] {
  const s = pasos.find((x) => x.id === id);
  if (!s) return pasos;
  return [...correr(pasos, nivel(s.orden) + 1, 1), { ...nuevo, orden: String(nivel(s.orden) + 1) }];
}
// Un paso nuevo a la vez que este: mismo numero, letra siguiente. Si no tenia letra, pasa a ser la A.
export function agregarEnSimultaneo(pasos: PasoProceso[], id: number, nuevo: Omit<PasoProceso, "orden">): PasoProceso[] {
  const s = pasos.find((x) => x.id === id);
  if (!s) return pasos;
  const num = nivel(s.orden);
  const letras = pasos.filter((x) => nivel(x.orden) === num).map((x) => carril(x.orden));
  const conA = letras.includes("A") ? pasos : pasos.map((x) => (nivel(x.orden) === num && !carril(x.orden) ? { ...x, orden: `${num}A` } : x));
  const usadas = [...letras, "A"].filter(Boolean).sort();
  const letra = String.fromCharCode(Math.min(90, usadas[usadas.length - 1].charCodeAt(0) + 1));
  return [...conA, { ...nuevo, orden: `${num}${letra}` }];
}
// Si el numero queda vacio, los siguientes se corren para que no falte ninguno.
export function quitarPaso(pasos: PasoProceso[], id: number): PasoProceso[] {
  const s = pasos.find((x) => x.id === id);
  if (!s) return pasos;
  const quedan = pasos.filter((x) => x.id !== id);
  return quedan.some((x) => nivel(x.orden) === nivel(s.orden)) ? quedan : correr(quedan, nivel(s.orden) + 1, -1);
}

// ---- Que falta completar ----
export type FaltaDelProceso = { sinPasos: boolean; sinNombre: number; sinMinutos: number; sinQuien: number; dudas: number };
export function faltaDelProceso(p: FichaProceso): FaltaDelProceso {
  const cuantos = (f: (s: PasoProceso) => boolean) => p.pasos.filter(f).length;
  return {
    sinPasos: p.pasos.length === 0,
    sinNombre: cuantos((s) => !s.tarea.trim()),
    sinMinutos: cuantos((s) => s.minutos == null),
    sinQuien: cuantos((s) => !(s.quien || "").trim()),
    dudas: cuantos((s) => !!s.duda),
  };
}
export function textoFalta(f: FaltaDelProceso): string {
  if (f.sinPasos) return "sin pasos";
  return [f.sinNombre && `${f.sinNombre} sin nombre`, f.sinMinutos && `${f.sinMinutos} sin minutos`, f.sinQuien && `${f.sinQuien} sin quién`, f.dudas && `${f.dudas} para confirmar`].filter(Boolean).join(" · ");
}
// Como vino de la planilla (undefined = lo agregaron desde el sistema).
export const procesoDeLaPlanilla = (id: number) => PROCESOS.find((p) => p.id === id);

export function tiempoDelProceso(p: FichaProceso, c: CantidadesProyecto | undefined): TiempoProceso {
  const niveles = new Map<number, Map<string, number>>();
  const gente = new Map<number, Map<string, number>>();
  let minutosPersona = 0;
  const faltan: string[] = [];
  p.pasos.forEach((s) => {
    const cant = cantidadDe(s.por, c);
    if (!cant) return;
    if (s.minutos == null) { faltan.push(s.tarea || "paso sin nombre"); return; }
    const min = n(s.minutos) * cant;
    minutosPersona += min * n(s.personas ?? 1);
    const fila = niveles.get(nivel(s.orden)) || new Map<string, number>();
    fila.set(carril(s.orden), (fila.get(carril(s.orden)) || 0) + min);
    niveles.set(nivel(s.orden), fila);
    const g = gente.get(nivel(s.orden)) || new Map<string, number>();
    g.set(carril(s.orden), Math.max(g.get(carril(s.orden)) || 0, n(s.personas ?? 1)));
    gente.set(nivel(s.orden), g);
  });
  let minutosReloj = 0;
  niveles.forEach((fila) => { minutosReloj += Math.max(...Array.from(fila.values())); });
  let personasALaVez = 0;
  gente.forEach((g) => { personasALaVez = Math.max(personasALaVez, Array.from(g.values()).reduce((a, x) => a + x, 0)); });
  return { proceso: p, minutosReloj, personasALaVez, minutosPersona, faltan };
}

export const horasTexto = (min: number) => {
  const m = Math.round(min);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
};

// ---- Lo guardado sobre lo que trae el codigo -------------------------------------------------------------------------
export function fichasVigentes(guardadas: FichaFabrica[]): FichaFabrica[] {
  const porId = new Map<number, FichaFabrica>();
  FICHAS_DE_ARRANQUE.forEach((f) => porId.set(f.id, f));
  guardadas.forEach((f) => porId.set(f.id, f));
  return Array.from(porId.values()).sort((a, b) => a.orden - b.orden || a.id - b.id);
}
export const deTipo = <T extends FichaFabrica["tipo"]>(fichas: FichaFabrica[], tipo: T, conOcultas = false) =>
  fichas.filter((f) => f.tipo === tipo && (conOcultas || !f.oculta)) as Array<Extract<FichaFabrica, { tipo: T }>>;

// ---- La planilla del 26/12/2026 --------------------------------------------------------------------------------------
type P = [string, string, number | undefined, Unidad, string?, number?, string?];
const pasos = (base: number, filas: P[]): PasoProceso[] =>
  filas.map(([orden, tarea, minutos, por, quien, personas, duda], i) => ({ id: base * 100 + i + 1, orden, tarea, minutos, por, quien, personas, duda }));
// Ids de ETAPAS de Fabricacion
const E1 = 321;
const E2 = 322;
const E4 = 324;
const JEFE = "Encargado de grupo / 2.º al mando";
const PEG = "Operador de pegadora";

const PROCESOS: FichaProceso[] = [
  {
    id: 101, tipo: "proceso", orden: 1, etapaId: E1, nombre: "Corte y mecanizado CNC",
    notas: "Preparación de máquina: aire comprimido abierto, herramientas en su lugar, sacrificio en condiciones, archivo y planos de corte correctos.\nEl tiempo varía según el archivo: es un promedio por placa. Mientras la máquina corta, la gente puede hacer otra tarea.\nCada vez que sale una placa se marcan las piezas y se limpia la CNC para poner la siguiente.\nDesde el proyecto tiene que venir la cantidad de placas.",
    pasos: pasos(101, [
      ["1", "Cargar el material a mecanizar", 5, "primera_placa", "Operador CNC"],
      ["2", "Cargar el archivo en la CNC", 1, "primera_placa", "Máquina automática", 0],
      ["3", "Ejecución del archivo", 30, "primera_placa", "Máquina automática", 0],
      ["4", "Marcado y retiro de piezas", 3, "primera_placa", "Ayudante CNC"],
      ["5", "Limpieza de máquina", 5, "primera_placa", "Ayudante CNC"],
      ["6", "Cargar el material a mecanizar", 2, "placa_siguiente", "Operador CNC + ayudante CNC", 2],
      ["7", "Cargar el archivo en la CNC", 1, "placa_siguiente", "Operador CNC + ayudante CNC", 2],
      ["8", "La máquina corta; mientras, limpieza de puentes, sopleteado de cantos y separación en carros", 30, "placa_siguiente", "Ayudante CNC"],
      ["9", "Marcado de cada pieza con señalizadores y retiro", 3, "placa_siguiente", "Ayudante CNC"],
      ["10", "Limpieza de la CNC para la placa siguiente", 5, "placa_siguiente", "Ayudante CNC"],
    ]),
  },
  {
    id: 102, tipo: "proceso", orden: 2, etapaId: E1, nombre: "Corte y mecanizado manual",
    notas: "Se corta a mano para aprovechar stock, o cuando la pieza es muy grande, muy ancha o sale más rápido que en la CNC. También los mecanizados posteriores que el router no puede hacer.\nPreparación de máquina: protecciones, ángulos e incisor, aspiradora encendida.\nDesde el proyecto tienen que venir las piezas a cortar a mano y los mecanizados posteriores.\nA = corte manual. B = mecanizado posterior.",
    pasos: pasos(102, [
      ["1A", "Seleccionar material del stock existente", 2, "pieza_manual", "Ayudante general"],
      ["2A", "Calibrar la máquina y cortar", 4, "pieza_manual", "Encargado de grupo", 1, "¿Se calibra en cada pieza o una vez por tanda?"],
      ["3A", "Control de corte", 1, "pieza_manual", "Encargado de grupo"],
      ["4A", "Sopleteado de cantos y separación en carros", 1, "pieza_manual", "Ayudante de encargado"],
      ["1B", "Seleccionar las piezas a mecanizar", 5, "mecanizado", "Ayudante de encargado", 1, "¿Los 5 minutos son por pieza o por trabajo?"],
      ["2B", "Revisar el mecanizado posterior", 1, "mecanizado", "Encargado de grupo"],
      ["3B", "Mecanizar la pieza", 5, "mecanizado", "Encargado de grupo"],
      ["4B", "Sopleteado de cantos y separación en carros", 1, "mecanizado", "Ayudante de encargado"],
    ]),
  },
  {
    id: 103, tipo: "proceso", orden: 3, etapaId: E1, nombre: "Pegado de cantos",
    notas: "Hay pegado a máquina (13 metros por minuto) y manual (por metro lineal: es un promedio, depende de la complejidad). Desde el proyecto tienen que venir los metros de cada uno.\nA = pegadora automática. B = pegado manual.",
    pasos: pasos(103, [
      ["1A", "Calibrar la máquina y colocar el tapacanto", 3, "trabajo", PEG, 1, "¿3 minutos por cada cambio de canto?"],
      ["2A", "Revisar el plano y pegar", 0.5, "pieza_pegadora", PEG, 1, "¿El medio minuto es por pieza, aparte de los 13 metros por minuto?"],
      ["2A", "Pasada por la pegadora (13 metros por minuto)", 0.077, "canto_maquina", PEG],
      ["3A", "Separar en carros por módulo", 1, "pieza_pegadora", PEG, 1, "¿1 minuto por pieza o por módulo?"],
      ["1B", "Preparar el canto y la pieza", 1, "canto_manual", "Ayudante general / operador de pegadora"],
      ["2B", "Pegar a mano", 5, "canto_manual", "Ayudante general / operador de pegadora"],
      ["3B", "Refilar a mano y pulir", 5, "canto_manual", "Ayudante general / operador de pegadora"],
      ["4B", "Separar en carros por módulo", 1, "canto_manual", PEG, 1, "¿Por metro o por pieza?"],
    ]),
  },
  {
    id: 104, tipo: "proceso", orden: 4, etapaId: E2, nombre: "Armado de módulos, puertas y cajones",
    notas: "Desde el proyecto tienen que venir los módulos de puertas y de cajones, y cuántas puertas y cajones lleva cada uno. Armar un módulo tarda parecido; colocar puertas y cajones, no.\nLas letras son tareas simultáneas, cada una con una persona distinta. A = módulo. B = puertas. C = cajones.",
    pasos: pasos(104, [
      ["1", "Revisión de planos, marcación, accesorios y herrajes", 3, "modulo", JEFE],
      ["2", "Preparación de mecanizados o perforaciones", 5, "modulo", JEFE],
      ["3A", "Montaje del módulo", 30, "modulo", JEFE],
      ["3B", "Puertas: colocación de bisagras", 1, "bisagra", JEFE],
      ["3C", "Cajones: mecanizado", 2, "cajon", JEFE],
      ["4", "Preparación de accesorios", 5, "modulo", JEFE],
      ["4C", "Cajones: armado", 5, "cajon", JEFE],
      ["5", "Herrajes básicos (correderas, pistones, expulsores)", 2, "puerta_cajon", JEFE],
      ["5C", "Cajones: colocación del herraje", 2, "cajon", JEFE],
      ["6", "Revisión del módulo", 2, "modulo", undefined, 1, "Falta quién la hace"],
      ["7A", "Colocación de puertas", 2, "puerta", JEFE],
      ["7B", "Colocación de cajones", 2, "cajon", JEFE],
      ["8B", "Colocación de frentes", 5, "frente", JEFE],
    ]),
  },
  {
    id: 105, tipo: "proceso", orden: 5, etapaId: E1, nombre: "Enchapado de piezas",
    notas: "Primero se corta la base para la enchapadora y se preparan las chapas; se enchapa y se lija. Después el mueble se arma y se desarma para laquearlo por encima.",
    pasos: pasos(105, [
      ["1", "Cortar las piezas a la medida de la enchapadora", undefined, "m2_enchapado"],
      ["2", "Preparar las chapas de madera", undefined, "m2_enchapado"],
      ["3", "Enchapar", undefined, "m2_enchapado"],
      ["4", "Lijar lo enchapado", undefined, "m2_enchapado"],
    ]),
  },
  {
    id: 106, tipo: "proceso", orden: 6, etapaId: E4, nombre: "Laqueado",
    notas: "Se hace cuando ya se controló que las piezas son las correctas: después de laquear no hay vuelta atrás. Si hay que modificar algo, la pieza se laquea de nuevo.",
    pasos: pasos(106, [
      ["1", "Lijado", undefined, "m2_laqueado"],
      ["2", "Sellado (fondo)", undefined, "m2_laqueado"],
      ["3", "Lijado del fondo", undefined, "m2_laqueado"],
      ["4", "Laqueado", undefined, "m2_laqueado"],
    ]),
  },
];

const b = (id: number, nombre: string, caracteristicas: string, aTenerEnCuenta: string, combinacion = false): FichaBase => ({ id, tipo: "base", orden: id, combinacion, nombre, caracteristicas, aTenerEnCuenta });
const VINCULA = (q: string) => `Vincula las situaciones de ${q}. Tiene que quedar asentado cuántos metros cuadrados representa cada base.`;
const BASES: FichaBase[] = [
  b(201, "Melamina", "Material terminado: solo requiere el pegado de cantos y la pieza está lista para usar.", "Se comercializa en placas de 1830 x 2600 o 1830 x 2750."),
  b(202, "Laqueado", "Base de MDF sellada (fondeada), lijada y preparada para recibir la laca poliuretánica o la pintura requerida.", "MDF con las mismas medidas que la melamina. Consume lijas, fondo poliuretánico y laca poliuretánica."),
  b(203, "Enchapado", "Base de MDF cortada, más la preparación y el armado de la chapa, el enchapado de la pieza y una terminación laqueada, incolora o con color.", "MDF enchapado con láminas de madera natural para simular madera maciza. Siempre lleva un tratamiento posterior para que dure."),
  b(204, "Madera maciza", "Se fabrica a partir de tirantes de madera natural: se establece la medida del tirante y de ahí salen las piezas.", "Artesanal."),
  b(211, "Mueble de melamina", "Íntegramente en melamina, de uno o varios colores, con cantos de diferentes espesores. Cada canto requiere una calibración de la máquina.", "Lo importante es cuánta melamina consume: se cuenta en placas enteras (5 m² son 2 placas). Hacen falta dos datos: m² de material y metros lineales de canto.", true),
  b(212, "Melamina + laqueado", "Combina piezas que solo llevan el trabajo de melamina con otras laqueadas.", VINCULA("melamina y laqueado"), true),
  b(213, "Melamina + enchapado", "Combina piezas que solo llevan el trabajo de melamina con otras enchapadas.", VINCULA("melamina y enchapado"), true),
  b(214, "Melamina + laqueado + enchapado", "Combina las tres bases.", VINCULA("melamina, laqueado y enchapado"), true),
  b(215, "Mueble laqueado", "Íntegramente laqueado.", "Lleva un proceso más: lijado, sellado, lijado de nuevo y laqueado. Se hace recién cuando se garantiza que las piezas son las correctas. El armado es igual al de melamina.", true),
  b(216, "Laqueado + enchapado", "Combina laqueado y enchapado.", VINCULA("laqueado y enchapado"), true),
  b(217, "Mueble enchapado", "Íntegramente enchapado.", "Lleva el enchapado de piezas: corte para la enchapadora, preparado de chapas, enchapado y lijado. Después se arma y se desarma para laquearlo por encima.", true),
];

const e = (base: number, ambito: string, filas: Array<[string, string]>): FichaEtapa[] => filas.map(([nombre, encargado], i) => ({ id: base + i, tipo: "etapa", orden: i + 1, ambito, nombre, encargado }));
const EG = "Encargado de grupo";
const ETAPAS: FichaEtapa[] = [
  ...e(301, "Diseño", [["Medición", "Líder de proyecto"], ["Planos y diseño de mobiliario", "Líder de proyecto / proyectista"], ["Preparación de archivos de corte y mecanizado", "Líder de proyecto / proyectista"], ["Control del producto una vez fabricado", "Líder de proyecto / proyectista"]]),
  ...e(321, "Fabricación", [["Preparación de piezas", "Operador CNC + operador de pegadora"], ["Armado de módulos, frentes y puertas", EG], ["Montaje e instalación en fábrica", EG], ["Control de producto / laqueado", "Jefe de taller"], ["Embalaje / control de laqueado", "Jefe de taller"]]),
  ...e(341, "Instalación", [["Control de bultos y herramientas", EG], ["Nivelación de bases", EG], ["Armado de módulos", EG], ["Preparación de cableados, rebajes y todo lo que evite sacar los módulos después", EG], ["Instalación de estructuras", EG], ["Colocación de frentes, puertas y terminaciones", EG], ["Regulación de puertas y frentes", EG], ["Instalación de luminarias y cableados", EG], ["Revisión de detalles y terminaciones", "Líder de proyecto / encargado de grupo"], ["Entrega de mobiliario", "Líder de proyecto"]]),
];
const lista = (tipo: "sector" | "puesto", base: number, filas: Array<[string, string?]>): FichaSector[] => filas.map(([nombre, notas], i) => ({ id: base + i, tipo, orden: i + 1, nombre, notas }));
const SECTORES = lista("sector", 401, [["Carpintería", "Tareas del rubro de la carpintería"], ["Herrería", "Tareas del rubro de la herrería"], ["Pintura", "Pinturas, lacas y terminaciones"], ["Instalación", "Tareas de instalación"], ["Logística", "Tareas logísticas"], ["Diseño", "Proyecto y decisiones de armado de muebles"], ["Administración", "Tareas administrativas"], ["Dirección", "Dirección de áreas o sectores"]]);
const PUESTOS = lista("puesto", 451, [["Operador CNC"], ["Ayudante CNC"], ["Operador de pegadora"], ["Encargado de grupo"], ["2.º al mando"], ["Ayudante de encargado"], ["Ayudante general"], ["Jefe de taller"], ["Líder de proyecto"], ["Proyectista"]]);

export const FICHAS_DE_ARRANQUE: FichaFabrica[] = [...PROCESOS, ...BASES, ...ETAPAS, ...SECTORES, ...PUESTOS];
