import {
  describirContenido,
  describirFaltantes,
  faltantesDelRespaldo,
  mesActualYAnterior,
  pesoLegible,
  rutasDelRespaldo,
  tocaGuardarCarpetas,
} from "./respaldo";

const n = (cantidad: number) => Array.from({ length: cantidad }, (_, id) => ({ id }));
const base = { approvedJobs: n(41), savedBudgets: n(130), employees: n(20), costEntries: n(540), suppliers: n(145) };

describe("faltantesDelRespaldo", () => {
  it("frena el caso del 21/12: sin trabajos, presupuestos ni empleados", () => {
    const malo = { approvedJobs: [], savedBudgets: [], employees: [], costEntries: n(538), suppliers: n(145) };
    const faltan = faltantesDelRespaldo(malo, base);
    expect(faltan.map((f) => f.campo)).toEqual(["approvedJobs", "savedBudgets", "employees"]);
    expect(describirFaltantes(faltan)).toContain("trabajos aprobados: 0 de 41");
  });
  it("deja pasar lo completo y las diferencias chicas", () => {
    expect(faltantesDelRespaldo(base, base)).toEqual([]);
    expect(faltantesDelRespaldo({ ...base, approvedJobs: n(40), costEntries: n(530) }, base)).toEqual([]);
  });
  it("frena si falta una empresa entera", () => {
    expect(faltantesDelRespaldo({ ...base, savedBudgets: n(105) }, base).map((f) => f.campo)).toEqual(["savedBudgets"]);
  });
  it("sin datos en pantalla falta todo; con la base vacia no falta nada", () => {
    expect(faltantesDelRespaldo(null, base)).toHaveLength(5);
    expect(faltantesDelRespaldo(base, {})).toEqual([]);
  });
});

it("cuenta lo que quedo guardado", () => {
  expect(describirContenido({ approvedJobs: n(41), employees: [] })).toBe("41 trabajos aprobados");
  expect(pesoLegible(10.8 * 1024 * 1024)).toBe("10,8 MB");
  expect(pesoLegible(2048)).toBe("2 KB");
});

it("un respaldo por dia de la semana y uno por mes", () => {
  expect(rutasDelRespaldo("2026-12-22")).toEqual([
    "Respaldos/Por dia/Respaldo martes.json",
    "Respaldos/Por mes/Respaldo 2026-12.json",
  ]);
});

it("guarda cada 3 horas, y si nunca se guardo o la fecha es rara", () => {
  const ahora = new Date("2026-12-22T12:00:00");
  expect(tocaGuardarCarpetas(null, ahora)).toBe(true);
  expect(tocaGuardarCarpetas("cualquier cosa", ahora)).toBe(true);
  expect(tocaGuardarCarpetas("2026-12-22T10:00:00", ahora)).toBe(false);
  expect(tocaGuardarCarpetas("2026-12-22T09:00:00", ahora)).toBe(true);
  expect(tocaGuardarCarpetas("2027-01-01T09:00:00", ahora)).toBe(true);
});

it("mes actual y anterior, tambien en enero", () => {
  expect(mesActualYAnterior("2026-12-22")).toEqual(["2026-12", "2026-11"]);
  expect(mesActualYAnterior("2027-01-05")).toEqual(["2027-01", "2026-12"]);
});
