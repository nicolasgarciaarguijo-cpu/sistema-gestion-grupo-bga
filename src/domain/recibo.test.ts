import { diasHabilesDelMes, diasHabilesPresentes, reciboNegroAmount, numeroALetras, negroDelMes } from "./recibo";

describe("diasHabilesDelMes", () => {
  it("cuenta de lunes a viernes, sin sabados, domingos ni feriados", () => {
    // Noviembre 2026: 21 dias de lunes a viernes, menos un feriado.
    expect(diasHabilesDelMes("2026-11")).toBe(20);
  });
  it("mes invalido => 0", () => {
    expect(diasHabilesDelMes("")).toBe(0);
  });
});

describe("reciboNegroAmount", () => {
  it("el arreglo dividido las horas laborables por las horas trabajadas", () => {
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 180, horasTrabajadas: 180 })).toBe(900000);
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 180, horasTrabajadas: 90 })).toBe(450000);
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 180, horasTrabajadas: 171 })).toBe(855000);
  });
  it("nunca pasa del arreglo ni baja de cero", () => {
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 180, horasTrabajadas: 200 })).toBe(900000);
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 180, horasTrabajadas: -3 })).toBe(0);
  });
  it("sin monto o sin horas laborables da cero", () => {
    expect(reciboNegroAmount({ totalBlack: 0, horasLaborables: 180, horasTrabajadas: 10 })).toBe(0);
    expect(reciboNegroAmount({ totalBlack: 900000, horasLaborables: 0, horasTrabajadas: 10 })).toBe(0);
  });
});

describe("numeroALetras", () => {
  it("el neto del recibo de ejemplo", () => {
    expect(numeroALetras(1049548)).toBe(
      "UN MILLON CUARENTA Y NUEVE MIL QUINIENTOS CUARENTA Y OCHO CON 00/100"
    );
  });
  it("centavos", () => {
    expect(numeroALetras(1324892.1)).toContain("CON 10/100");
  });
  it("casos borde", () => {
    expect(numeroALetras(0)).toBe("CERO CON 00/100");
    expect(numeroALetras(100)).toBe("CIEN CON 00/100");
    expect(numeroALetras(21)).toBe("VEINTIUNO CON 00/100");
    expect(numeroALetras(1000000)).toBe("UN MILLON CON 00/100");
  });
});

// El recibo del socio no se prorratea: cobra lo acordado aunque no haya fichado ninguna hora.
describe("reciboNegroAmount · socio", () => {
  it("sin prorrateo, devuelve el total acordado sin mirar las horas", () => {
    expect(reciboNegroAmount({ totalBlack: 600000, horasLaborables: 180, horasTrabajadas: 0, sinProrrateo: true })).toBe(600000);
    expect(reciboNegroAmount({ totalBlack: 600000, horasLaborables: 0, horasTrabajadas: 0, sinProrrateo: true })).toBe(600000);
  });

  it("sin el flag sigue prorrateando igual que siempre", () => {
    expect(reciboNegroAmount({ totalBlack: 600000, horasLaborables: 180, horasTrabajadas: 0 })).toBe(0);
  });
});

describe("negroDelMes (recibo negro y ficha de pago, misma regla): por dia, base 22", () => {
  it("valor diario = acuerdo / 22, por los dias habiles presentes; el premio va entero", () => {
    const r = negroDelMes({ acordadoPorTipo: 0, acuerdoDelMes: 220000, premio: 50000, diasTrabajados: 11 });
    expect(r).toEqual({ acuerdoTotal: 220000, tarifa: 0, valorDiario: 10000, acuerdoAEntregar: 110000, premio: 50000, total: 160000 });
  });

  it("tope en el acuerdo: 23 dias habiles no pagan de mas", () => {
    const r = negroDelMes({ acordadoPorTipo: 440000, acuerdoDelMes: 0, premio: 0, diasTrabajados: 23 });
    expect(r.acuerdoAEntregar).toBe(440000);
  });

  it("socio: entero, sin importar los dias", () => {
    const r = negroDelMes({ acordadoPorTipo: 800000, acuerdoDelMes: 44000, premio: 0, diasTrabajados: 3, sinProrrateo: true });
    expect(r.total).toBe(844000);
  });

  it("temporal por dia: la tarifa por lo trabajado va entera y solo el acuerdo del mes se reparte por dias", () => {
    const r = negroDelMes({ acordadoPorTipo: 300000, acuerdoDelMes: 220000, premio: 0, diasTrabajados: 5, tarifaYaPorDia: true });
    expect(r).toMatchObject({ tarifa: 300000, valorDiario: 10000, acuerdoAEntregar: 350000 });
  });
});

describe("diasHabilesPresentes", () => {
  it("cuenta solo lunes a viernes no feriados, presentes o con fichada, y no los pagados aparte", () => {
    const a = [
      { date: "2026-12-01", status: "presente" }, // martes
      { date: "2026-12-02", status: "sin_cargar", checkIn: "07:30" }, // miercoles con fichada
      { date: "2026-12-03", status: "ausente_justificado" },
      { date: "2026-12-04", status: "vacaciones" },
      { date: "2026-12-05", status: "presente" }, // sabado
      { date: "2026-12-08", status: "presente" }, // feriado (Inmaculada Concepcion)
      { date: "2026-12-09", status: "presente", pagoAparteId: 99 },
      { date: "2026-11-30", status: "presente" }, // otro mes
    ];
    expect(diasHabilesPresentes(a, "2026-12")).toBe(2);
  });
});
