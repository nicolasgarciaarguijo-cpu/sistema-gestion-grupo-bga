import { fichaDeHaberes, haberesPorPagar, type CorrespondeHaber } from "./fichaHaberes";

// Nicolas, 03/12/2026: las deudas con el personal del ejercicio anterior (cerrado el 31/10/2026) eran de prueba.
const per = (periodo: string, blanco: number): CorrespondeHaber => ({
  periodo,
  blanco,
  negro: 0,
  viaticoBlanco: 0,
  viaticoNegro: 0,
  conRecibo: false,
  fechaPrevista: `${periodo}-28`,
});

describe("ficha de haberes: lo de antes del cierre no cuenta", () => {
  const corresponde = [per("2026-09", 1000), per("2026-10", 1000), per("2026-11", 500)];
  const pagos = [
    { id: 1, periodo: "2026-10", date: "2026-11-06", amount: 200, administration: "blanco" as const },
    { id: 2, periodo: "2026-11", date: "2026-12-04", amount: 500, administration: "blanco" as const },
  ];

  it("sin corte suma todo (el ejercicio viejo elegido en la barra)", () => {
    const f = fichaDeHaberes(corresponde, pagos);
    expect(f.periodos.map((p) => p.periodo)).toEqual(["2026-11", "2026-10", "2026-09"]);
    expect(f.saldo).toBe(1800);
  });

  it("con corte en noviembre, septiembre y octubre no se ven ni suman ni van a Pagos programados", () => {
    const f = fichaDeHaberes(corresponde, pagos, "2026-11");
    expect(f.periodos.map((p) => p.periodo)).toEqual(["2026-11"]);
    expect(f.totalCorresponde).toBe(500);
    expect(f.totalPagado).toBe(500);
    expect(f.saldo).toBe(0);
    expect(haberesPorPagar({ id: 1, company: "De raiz", name: "X" }, f.periodos, "2026-01")).toEqual([]);
  });
});
