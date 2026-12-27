import { fichasVigentes, type FichaFabrica } from "./procesosFabrica";
import { faltaDelMueble, nombreDelMueble, procesosDelMueble, puestosDeQuien, puestosDelEmpleado, tareasDeLaFicha } from "./fichaMueble";
import { calcularMueblesDelPresupuesto, planificarMuebles, type MuebleDelPresupuesto, type PersonaParaCotizar } from "./presupuestoMuebles";
import { cronogramaDeTrabajos, tareasPorPersonaYDia, volcarEnOrganizacion } from "./cronograma";
import { filasDelGantt } from "./ganttGeneral";

const fichas = fichasVigentes([]);
const [MEL, LAQ, ENC, MACIZA] = [201, 202, 203, 204];
const mueble = (ficha: any, cantidad = 1): MuebleDelPresupuesto => ({ id: 1, tipoMuebleId: 0, cantidad, ficha });
const ids = (bases: number[], extra: any = {}, fs: FichaFabrica[] = fichas) => procesosDelMueble({ bases, ...extra }, fs).map((x) => x.proceso.id);
const LLENAS = { placas: 2, piezasManual: 0, mecanizados: 0, piezasPegadora: 0, cantoMaquina: 0, cantoManual: 0, modulos: [{ id: 1, nombre: "", cantidad: 1, puertas: 2, cajones: 0 }] };

describe("la base trae los procesos", () => {
  it("la melamina es el mueble base; laqueado y enchapado suman los suyos en orden de fabricación, sin repetir", () => {
    expect(ids([])).toEqual([]);
    expect(ids([MEL])).toEqual([101, 102, 103, 104]);
    expect(ids([MEL, LAQ])).toEqual([101, 102, 103, 104, 106]);
    expect(ids([ENC])).toEqual([101, 102, 103, 105, 104, 106]); // enchapar es de la etapa 1, antes de armar
    expect(ids([MACIZA])).toEqual([]);
    expect(nombreDelMueble(mueble({ bases: [LAQ, MEL] }), [], fichas)).toBe("Melamina + Laqueado");
  });

  it("los procesos de una base se cambian en su ficha y un proceso quitado de la lista no aparece, pero se avisa", () => {
    const melamina = fichas.find((f) => f.id === MEL)!;
    const laqueado = fichas.find((f) => f.id === 106)!;
    const fs = fichasVigentes([{ ...melamina, procesos: [101, 104] } as FichaFabrica, { ...laqueado, oculta: true } as FichaFabrica]);
    expect(ids([MEL], {}, fs)).toEqual([101, 104]);
    expect(ids([LAQ], {}, fs)).not.toContain(106);
    expect(faltaDelMueble(mueble({ bases: [LAQ] }), fs)).toContain('Base Laqueado: el proceso "Laqueado" está quitado');
  });

  it("en el mueble se agregan, se quitan y se cambian procesos sin tocar el compartido", () => {
    expect(ids([MEL], { procesosDeMas: [106], procesosQuitados: [102] })).toEqual([101, 103, 104, 106]);
    const propio = [{ id: 9, orden: "1", tarea: "Especial", minutos: 60, por: "trabajo" as const, quien: "Operador CNC" }];
    const p = procesosDelMueble({ bases: [MEL], pasosPropios: { 101: propio } }, fichas)[0];
    expect(p.ajustado).toBe(true);
    expect(p.proceso.pasos).toBe(propio);
    expect((fichas.find((f) => f.id === 101) as any).pasos.length).toBe(10);
  });
});

describe("qué falta", () => {
  it("vacío es falta y 0 es no lleva", () => {
    expect(faltaDelMueble(mueble({ bases: [] }), fichas)).toEqual(["Elegir la base del mueble"]);
    const nada = faltaDelMueble(mueble({ bases: [MEL] }), fichas).join("|");
    expect(nada).toContain("Placas por CNC");
    expect(nada).toContain("Cargar los módulos");
    // Lo unico que falta en la planilla para melamina: quien revisa el modulo.
    expect(faltaDelMueble(mueble({ bases: [MEL], cantidades: LLENAS }), fichas)).toEqual(["Armado de módulos, puertas y cajones: 1 paso sin quién"]);
    expect(faltaDelMueble(mueble({ bases: [LAQ], cantidades: { ...LLENAS, m2Laqueado: 3 } }), fichas).join()).toContain("Laqueado: 4 pasos sin minutos");
    expect(faltaDelMueble(mueble({ bases: [LAQ], cantidades: { ...LLENAS, m2Laqueado: 0 } }), fichas).join()).not.toContain("sin minutos");
  });
});

describe("horas, gente y Gantt", () => {
  const cnc = { bases: [MEL], procesosQuitados: [102, 103, 104], cantidades: { placas: 2 } };
  const persona = (id: number, puestos: string[], costoHora = 100): PersonaParaCotizar => ({ id, nombre: `P${id}`, costoHora, tareas: [], puestos });

  it("multiplica por la cantidad de muebles; la máquina sola no suma gente", () => {
    const horas = (m: MuebleDelPresupuesto) => calcularMueblesDelPresupuesto([m], [], [], [], [], fichas).muebles[0];
    // 1.a placa: 5+3+5 de gente y 31 de máquina. Siguiente: 2x2 + 1x2 + 30 + 3 + 5.
    expect(horas(mueble(cnc)).horasHombre).toBeCloseTo((13 + 44) / 60, 1);
    expect(horas(mueble(cnc)).horasReloj).toBeCloseTo((44 + 41) / 60, 1);
    expect(horas(mueble(cnc, 2)).horasHombre).toBeCloseTo((13 + 44 * 3) / 60, 1);
    expect(tareasDeLaFicha(mueble(cnc), fichas).filter((t) => t.sola)).toHaveLength(2);
  });

  it("cada paso va a quien ocupa ese puesto; sin nadie, se cotiza al costo más alto y se avisa", () => {
    const { muebles } = calcularMueblesDelPresupuesto([mueble(cnc)], [], [], [], [], fichas);
    const plan = planificarMuebles(muebles, [persona(1, ["operador cnc"]), persona(2, ["ayudante cnc"], 50)]);
    expect(plan.sinPersona).toEqual([]);
    expect(plan.asignaciones.find((a) => a.nombre === "Limpieza de máquina")!.personaId).toBe(2);
    const dos = plan.asignaciones.find((a) => a.nombre === "Cargar el material a mecanizar" && a.ayudantes.length)!;
    expect([dos.personaId, dos.ayudantes[0].personaId].sort()).toEqual([1, 2]);
    const sin = planificarMuebles(muebles, [], {}, { costoSinPersona: 60 });
    expect(sin.porPersona).toEqual([expect.objectContaining({ personaId: null, nombre: "Sin persona asignada", costoHora: 60 })]);
    expect(sin.costo).toBeCloseTo(13 + 44, 0);
  });

  it("los puestos salen de la ficha de la persona y de cómo está escrito el paso", () => {
    expect(puestosDeQuien("Encargado de grupo / 2.º al mando")).toEqual(["encargado de grupo", "2 o al mando"].map((x) => (x.startsWith("2") ? puestosDeQuien("2.º al mando")[0] : x)));
    const fs = fichasVigentes([{ id: -4, tipo: "persona", orden: 0, empleadoId: 3, sectores: [], puestos: [451, 455] }]);
    expect(puestosDelEmpleado(fs, 3)).toEqual([puestosDeQuien("Operador CNC")[0], puestosDeQuien("2.º al mando")[0]]);
    expect(puestosDelEmpleado(fs, 8)).toEqual([]);
  });

  it("aprobado, entra al Gantt por procesos y pasa a la organización diaria", () => {
    const m = { ...mueble({ ...cnc, procesosQuitados: [102, 103], cantidades: LLENAS }), nombre: "Bajo mesada" };
    const gente = [persona(1, ["operador cnc", "ayudante cnc"]), persona(2, ["encargado de grupo"])];
    const crono = cronogramaDeTrabajos([{ jobId: 7, nombre: "T", inicio: "2027-03-01", muebles: [m], materiales: [], fichas }], [], [], [], gente, "2027-03-01");
    const base = { trabajos: [{ jobId: 7, nombre: "T", company: "DR", inicio: "2027-03-01" }], crono, planes: [], rubros: [], nombreMueble: () => "Bajo mesada", hoy: "2027-03-01" };
    const fila = filasDelGantt({ ...base, dias: [] })[0];
    expect(fila.origen).toBe("muebles");
    expect(fila.renglones[0].etapas.map((e) => e.nombre)).toEqual(["Corte y mecanizado CNC", "Armado de módulos, puertas y cajones"]);
    const filas = tareasPorPersonaYDia(crono.base, crono.trabajos[0].asignaciones, () => "Bajo mesada");
    let n = 0;
    const dias = volcarEnOrganizacion([], filas, [{ id: 1, name: "P1", company: "DR" }, { id: 2, name: "P2", company: "DR" }], 7, () => ++n);
    expect(dias.flatMap((d) => d.tareas).every((t) => t.tipoTareaId == null && t.descripcion.endsWith(" · Bajo mesada"))).toBe(true);
    const repartida = filasDelGantt({ ...base, crono: { ...crono, trabajos: [] }, dias })[0];
    expect(repartida.origen).toBe("organizado");
    expect(repartida.renglones[0].etapas.map((e) => e.nombre).sort()).toEqual(["Armado de módulos, puertas y cajones", "Corte y mecanizado CNC"]);
  });
});
