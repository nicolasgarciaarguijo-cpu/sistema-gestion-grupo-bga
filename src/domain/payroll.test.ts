import { computePayrollSummary, isPartnerCategory, PayrollConfig } from "./payroll";
import type { EmployeePayroll } from "./types";

const config: PayrollConfig = {
  seniorityPctPerYear: 1,
  unionPct: 3,
  insurancePct: 0,
  employerInsurancePct: 0,
  aguinaldoAnnualMonths: 1,
  normalHoursDefault: 200,
};

const basePayroll: EmployeePayroll = {
  month: "2026-06",
  normalHours: 200,
  holidayHours: 0,
  extra50Hours: 0,
  extra100Hours: 0,
  night50Hours: 0,
  nightHours: 0,
  unjustifiedAbsenceHours: 0,
  justifiedAbsenceHours: 0,
  vacationsDays: 0,
  anticipos: 0,
  cashBonus: 0,
  presentismoPctOverride: 0,
  employerExtraPct: 0,
  manualOverride: false,
  savedAt: "",
  notes: "",
};

const run = (over: Partial<EmployeePayroll> = {}, extra: Partial<Parameters<typeof computePayrollSummary>[0]> = {}) =>
  computePayrollSummary({
    seniorityYears: 0,
    hourlyNetManual: 0,
    hourlyGrossManual: 0,
    payroll: { ...basePayroll, ...over },
    scale: { baseHourly: 1000, vht: 1000, nonRemHourly: 0 },
    config,
    monthlyProvisionCost: 0,
    ...extra,
  });

describe("lo acordado en negro es neto", () => {
  it("presentismo y anticipos no cambian el negro", () => {
    const base = run({ cashBonus: 10000, blackPrize: 5000 });
    const conTodo = run({ cashBonus: 10000, blackPrize: 5000, presentismoPctOverride: 10, presentismoAsistenciaPct: 0, anticipos: 3000 });
    expect(conTodo.blackMonthly).toBe(15000);
    expect(conTodo.blackMonthly).toBe(base.blackMonthly);
  });

  it("el negro no entra a la base de los descuentos de ley", () => {
    expect(run({ cashBonus: 50000, blackPrize: 5000 }).descuentos).toBeCloseTo(run().descuentos);
  });
});

describe("computePayrollSummary", () => {
  it("bruto normal = valor hora x horas", () => {
    expect(run().grossNormal).toBe(200000);
    expect(run().totalGross).toBe(200000);
  });

  it("descuentos de ley (jubilacion 11 + ley19032 3 + obra social 3 + sindicato 3 = 20%)", () => {
    const r = run();
    expect(r.descuentos).toBeCloseTo(40000); // 20% de 200000
    expect(r.net).toBeCloseTo(160000);
  });

  // Criterio de Nicolas (2026-10-02): el feriado trabajado va al 100% en su propio concepto y la
  // noche de un tramo al 100% es nocturna al 100% (doble + recargo nocturno del 13,33%).
  it("feriado trabajado se paga al doble, en su propio concepto", () => {
    const r = run({ holidayWorkedHours: 8 });
    expect(r.holidayWorked).toBeCloseTo(16000);
    expect(r.grossRem).toBeCloseTo(200000 + 16000);
    expect(r.extra100).toBe(0);
  });

  it("nocturna al 100% = doble + 13,33% de recargo nocturno", () => {
    const r = run({ night100Hours: 3 });
    expect(r.night100).toBeCloseTo(1000 * 2 * 1.133333333 * 3);
    expect(r.grossRem).toBeCloseTo(200000 + 1000 * 2 * 1.133333333 * 3);
  });

  it("sin las horas nuevas (datos viejos) el sueldo no cambia", () => {
    expect(run().grossRem).toBe(200000);
  });

  // Septiembre 2026 (Nicolas): basico 8.261,50 + 1,90% no remunerativo (agosto) + 1,90% (septiembre).
  it("varios conceptos no remunerativos: se suman y cada uno sale aparte para el recibo", () => {
    const r = run(
      {},
      {
        scale: {
          baseHourly: 8261.5,
          vht: 8575.44,
          nonRemHourly: 313.94,
          nonRemItems: [
            { label: "1,90% ago", hourly: 156.97 },
            { label: "1,90% sep", hourly: 156.97 },
          ],
        },
      }
    );
    expect(r.grossNormal).toBeCloseTo(8261.5 * 200);
    expect(r.nonRem).toBeCloseTo(313.94 * 200);
    expect(r.nonRemItems.map((i: any) => i.label)).toEqual(["1,90% ago", "1,90% sep"]);
    expect(r.nonRemItems[0].amount).toBeCloseTo(156.97 * 200);
  });

  it("un solo no remunerativo sigue saliendo como un concepto", () => {
    const r = run({}, { scale: { baseHourly: 1000, vht: 1100, nonRemHourly: 100 } });
    expect(r.nonRemItems).toHaveLength(1);
    expect(r.nonRem).toBeCloseTo(100 * 200);
  });

  // Recibo oficial de Soria (sept 2026): el aporte sindical NO va sobre las horas extras.
  it("aporte sindical desde sept 2026: 3% del remunerativo SIN las horas extras; el resto sobre todo", () => {
    const r = run({ month: "2026-09", extra50Hours: 10, extra100Hours: 5 }); // extras: 15.000 + 10.000
    const remunerativo = 200000 + 15000 + 10000;
    expect(r.grossRem).toBeCloseTo(remunerativo);
    expect(r.sindicato).toBeCloseTo((remunerativo - 25000) * 0.03);
    expect(r.jubilacion).toBeCloseTo(remunerativo * 0.11);
    expect(r.obraSocial).toBeCloseTo(remunerativo * 0.03);
  });

  it("hasta agosto 2026 el aporte sindical iba sobre TODO el remunerativo (recibo de Carmona, julio)", () => {
    const r = run({ month: "2026-08", extra50Hours: 10, extra100Hours: 5 });
    expect(r.sindicato).toBeCloseTo((200000 + 15000 + 10000) * 0.03);
  });

  it("hora extra al 50% multiplica x1.5", () => {
    expect(run({ extra50Hours: 10 }).grossRem).toBeCloseTo(200000 + 15000);
  });

  it("antiguedad suma % por año sobre el bruto remunerativo base", () => {
    expect(run({}, { seniorityYears: 5 }).seniorityBonus).toBeCloseTo(10000); // 5% de 200000
  });

  // PRESENTISMO (criterio de Nicolas, 2026-08-31): son DOS cosas. Cuanto REPRESENTA (10%) y cuanto
  // COBRA este mes segun su asistencia. Reemplaza a la regla vieja de "cualquier hora de ausencia
  // injustificada lo borra", que castigaba igual una llegada tarde que una falta.
  it("presentismo entero cuando la asistencia esta limpia", () => {
    expect(run({ presentismoPctOverride: 10 }).presentismo).toBeCloseTo(20000);
    expect(run({ presentismoPctOverride: 10, presentismoAsistenciaPct: 100 }).presentismo).toBeCloseTo(20000);
  });

  it("la asistencia lo recorta por partes, no de golpe", () => {
    // 1 tarde -> 75%, 2 tardes o 1 ausente -> 50%, 3 tardes o 2 ausentes -> 0.
    expect(run({ presentismoPctOverride: 10, presentismoAsistenciaPct: 75 }).presentismo).toBeCloseTo(15000);
    expect(run({ presentismoPctOverride: 10, presentismoAsistenciaPct: 50 }).presentismo).toBeCloseTo(10000);
    expect(run({ presentismoPctOverride: 10, presentismoAsistenciaPct: 0 }).presentismo).toBe(0);
  });

  it("las horas de ausencia injustificada ya no borran el presentismo por si solas", () => {
    // Ahora lo decide el porcentaje de asistencia, que es lo que se ve y se puede corregir a mano.
    expect(
      run({ presentismoPctOverride: 10, unjustifiedAbsenceHours: 1, presentismoAsistenciaPct: 50 }).presentismo
    ).toBeCloseTo(10000);
  });

  it("anticipos se restan del neto", () => {
    expect(run({ anticipos: 50000 }).net).toBeCloseTo(110000);
  });

  it("premio NEGRO se suma al neto sin cargas", () => {
    const r = run({ cashBonus: 10000 });
    expect(r.descuentos).toBeCloseTo(40000); // bruto sin cambios
    expect(r.netWithCashBonus).toBeCloseTo(160000 + 10000); // entero al neto
  });

  it("acuerdo y premio NEGRO van por separado y los dos se suman al neto y al costo negro, sin cargas", () => {
    const r = run({ cashBonus: 10000, blackPrize: 5000 });
    expect(r.descuentos).toBeCloseTo(40000); // bruto sin cambios
    expect(r.blackPrize).toBeCloseTo(5000);
    expect(r.blackMonthly).toBeCloseTo(15000);
    expect(r.netWithCashBonus).toBeCloseTo(160000 + 15000);
  });

  it("premio BLANCO entra al bruto y paga cargas (neto sube menos que el premio)", () => {
    const r = run({ whiteBonus: 10000 });
    expect(r.grossRem).toBeCloseTo(210000);
    expect(r.descuentos).toBeCloseTo(42000); // 20% de 210000
    expect(r.net).toBeCloseTo(168000); // 160000 + 8000 (neto del premio tras cargas)
    expect(r.whiteBonus).toBe(10000);
  });

  it("hora neta = neto / horas pagables", () => {
    expect(run().netHourly).toBeCloseTo(800); // 160000 / 200
  });

  it("valor hora manual pisa el calculo de hora neta", () => {
    expect(run({}, { hourlyNetManual: 1234 }).netHourly).toBe(1234);
  });

  it("costo hora cargado considera SAC y costo anual", () => {
    // annualSAC=200000, annualCost=12*200000+200000=2600000, baseHours=2400 -> 1083.33
    expect(run().hourlyCost).toBeCloseTo(2600000 / 2400);
  });

  it("sin feriados/vacaciones, las horas productivas = nominales (sin regresion)", () => {
    expect(run().productiveAnnualHours).toBe(2400);
    expect(run().hourlyCost).toBeCloseTo(2600000 / 2400);
  });

  it("costo-hora sobre horas PRODUCTIVAS: descuenta feriados + vacaciones", () => {
    const r = run({}, { config: { ...config, annualHolidayDays: 10, annualVacationDays: 14 } });
    const daily = 200 / 22;
    const productive = 2400 - 24 * daily;
    expect(r.productiveAnnualHours).toBeCloseTo(productive);
    expect(r.hourlyCost).toBeCloseTo(2600000 / productive);
    expect(r.hourlyCost).toBeGreaterThan(2600000 / 2400); // mas caro por hora
  });

  it("premio/acuerdo NEGRO (cashBonus) sube el costo hora (dinero de la empresa para cotizar)", () => {
    const r = run({ cashBonus: 50000 });
    expect(r.blackMonthly).toBe(50000);
    // aguinaldo negro = 50000 x 1 mes; annualCost sube 12*50000 + 50000 = 650000 -> 3250000/2400
    expect(r.annualBlackSAC).toBe(50000);
    expect(r.hourlyCost).toBeCloseTo(3250000 / 2400);
    // el impacto blanco NO incluye el negro (vista separada)
    expect(r.employerImpact).toBeCloseTo(run().employerImpact);
    // impacto negro = premio + prorrateo del aguinaldo negro (50000/12)
    expect(r.blackImpact).toBeCloseTo(50000 + 50000 / 12);
    expect(r.totalMonthlyImpact).toBeCloseTo(r.employerImpact + r.blackImpact);
  });

  it("el negro genera aguinaldo NEGRO (solo aguinaldo, sin otras cargas)", () => {
    const sinAguinaldo = run({ cashBonus: 50000 }, { config: { ...config, aguinaldoAnnualMonths: 0 } });
    expect(sinAguinaldo.annualBlackSAC).toBe(0);
    const conAguinaldo = run({ cashBonus: 50000 }); // aguinaldoAnnualMonths: 1
    expect(conAguinaldo.annualBlackSAC).toBe(50000);
  });

  it("temporal: el sueldo acordado entra como negro puro al costo hora + aguinaldo negro", () => {
    const r = run({}, { isTemporal: true, agreedSalary: 300000 });
    expect(r.blackMonthly).toBe(300000);
    expect(r.annualBlackSAC).toBe(300000); // 300000 x 1 mes de aguinaldo
    expect(r.hourlyCost).toBeCloseTo((2600000 + 12 * 300000 + 300000) / 2400);
  });

  it("agreedSalary sin isTemporal no impacta (solo aplica al temporal)", () => {
    expect(run({}, { agreedSalary: 300000 }).blackMonthly).toBe(0);
  });
});

describe("contribuciones patronales desglosadas", () => {
  it("con desglose: employerContrib = (jub+OS+ART)% y seguro fijo", () => {
    const r = run(
      {},
      {
        config: {
          ...config,
          employerJubilacionPct: 18,
          employerObraSocialPct: 6,
          employerArtPct: 11.38,
          employerLifeInsuranceFixed: 424.62,
        },
      }
    );
    // grossRem = 200000 (bruto normal), 35.38% => 70760
    expect(r.employerContribPct).toBeCloseTo(35.38);
    expect(r.employerContrib).toBeCloseTo(200000 * 0.3538);
    expect(r.employerJubilacion).toBeCloseTo(36000);
    expect(r.employerObraSocial).toBeCloseTo(12000);
    expect(r.employerArt).toBeCloseTo(22760);
    expect(r.employerInsurance).toBeCloseTo(424.62); // seguro fijo, no %
  });
});

describe("fuera de convenio", () => {
  it("flat (sin cargas): el blanco entra tal cual y el negro flat", () => {
    const r = run(
      { normalHours: 0 },
      { isFueraConvenio: true, agreedWhite: 800000, agreedBlack: 400000, computeWhiteCharges: false }
    );
    expect(r.totalGross).toBe(0);
    expect(r.descuentos).toBe(0);
    expect(r.net).toBe(800000); // recibe el blanco entero
    expect(r.employerImpact).toBeCloseTo(800000); // cuesta el blanco entero, sin cargas
    expect(r.blackMonthly).toBe(400000);
    expect(r.blackImpact).toBeCloseTo(400000 + 400000 / 12); // + prorrateo aguinaldo negro
  });

  it("expone el acordado y los anticipos para que el recibo cierre con el neto", () => {
    const sin = run({ normalHours: 0, anticipos: 50000 }, { isFueraConvenio: true, agreedWhite: 800000, computeWhiteCharges: false });
    expect(sin).toMatchObject({ agreedWhiteCharged: 0, agreedWhiteFlat: 800000, anticipos: 50000, net: 750000 });
    const con = run({ normalHours: 0 }, { isFueraConvenio: true, agreedWhite: 800000, computeWhiteCharges: true });
    expect(con).toMatchObject({ agreedWhiteCharged: 800000, agreedWhiteFlat: 0 });
  });

  it("con cargas: el blanco paga descuentos de ley y prorratea SAC", () => {
    const r = run(
      { normalHours: 0 },
      { isFueraConvenio: true, agreedWhite: 800000, computeWhiteCharges: true }
    );
    expect(r.totalGross).toBe(800000);
    expect(r.descuentos).toBeCloseTo(160000); // 20%
    expect(r.net).toBeCloseTo(640000);
    expect(r.employerImpact).toBeCloseTo(800000 + 800000 / 12); // bruto + prorrateo SAC (cargas 0 en este config)
  });
});

// El resumen por empresa de la solapa Personal abre el impacto blanco en salarios + cargas sociales +
// provisiones (EPP/examenes/capacitaciones). El desglose tiene que sumar EXACTO el impacto: si no,
// los tres numeros que ve el usuario no cierran contra el total.
describe("desglose del impacto blanco", () => {
  it("salarios + cargas sociales + provisiones === impacto blanco", () => {
    const r = run(
      { employerExtraPct: 25 },
      {
        monthlyProvisionCost: 15000,
        config: { ...config, employerInsurancePct: 2 },
      } as any
    );
    expect(r.salaryImpactWhite + r.employerChargesMonthly + r.monthlyProvisionCost).toBeCloseTo(
      r.employerImpact
    );
  });

  it("los salarios llevan la base del aguinaldo y las cargas su parte de cargas", () => {
    const r = run({ employerExtraPct: 25 });
    expect(r.salaryImpactWhite).toBeCloseTo(r.totalGross + r.annualSACBase / 12);
    expect(r.employerChargesMonthly).toBeCloseTo(
      r.employerContrib + r.employerInsurance + r.annualSACCharges / 12
    );
  });

  it("sin cargas ni provisiones, el impacto es todo salario", () => {
    const r = run();
    expect(r.employerChargesMonthly).toBeCloseTo(0);
    expect(r.salaryImpactWhite).toBeCloseTo(r.employerImpact);
  });
});

// Un socio no ficha: cobra su acuerdo completo. Si se liquidara por horas, un mes con pocas horas
// cargadas (o sin cargar) le bajaria el sueldo solo, que es justo lo que no tiene que pasar.
describe("socio / socio gerente", () => {
  it("reconoce la categoria escrita de cualquier forma", () => {
    ["Socio", "socio", "SOCIO GERENTE", "Socio gerente", "socios", "Socio Gerentes"].forEach((c) =>
      expect(isPartnerCategory(c)).toBe(true)
    );
    ["", "Oficial general", "Administracion", "Gerente", "Asociado", "Socio fundador"].forEach((c) =>
      expect(isPartnerCategory(c)).toBe(false)
    );
  });

  it("cobra el acordado completo aunque no tenga horas cargadas", () => {
    const r = run(
      { normalHours: 0 },
      { isFueraConvenio: true, agreedWhite: 900000, agreedBlack: 600000, computeWhiteCharges: false }
    );
    expect(r.net).toBe(900000);
    expect(r.blackMonthly).toBe(600000);
  });

  it("las horas no le cambian el sueldo: 0 hs y 200 hs liquidan igual", () => {
    const opts = { isFueraConvenio: true, agreedWhite: 900000, agreedBlack: 600000, computeWhiteCharges: false };
    const sinHoras = run({ normalHours: 0 }, opts);
    const conHoras = run({ normalHours: 200, extra50Hours: 20 }, opts);
    expect(conHoras.net).toBeCloseTo(sinHoras.net);
    expect(conHoras.employerImpact).toBeCloseTo(sinHoras.employerImpact);
    expect(conHoras.blackImpact).toBeCloseTo(sinHoras.blackImpact);
  });

  it("una ausencia injustificada no le descuenta nada", () => {
    const opts = { isFueraConvenio: true, agreedWhite: 900000, computeWhiteCharges: false };
    const presente = run({ normalHours: 200 }, opts);
    const ausente = run({ normalHours: 200, unjustifiedAbsenceHours: 40 }, opts);
    expect(ausente.net).toBeCloseTo(presente.net);
  });

  it("aunque su categoria matchee una fila de escala, la escala no se le aplica", () => {
    const r = run(
      { normalHours: 200 },
      { isFueraConvenio: true, agreedWhite: 900000, computeWhiteCharges: false }
    );
    expect(r.grossNormal).toBe(0); // la escala del run() es 1000/hora: sin la regla seria 200.000
    expect(r.acuerdoEnValor).toBe(true);
  });

  it("sin ser fuera de convenio se sigue liquidando por horas", () => {
    expect(run({ normalHours: 200 }).grossNormal).toBe(200000);
    expect(run({ normalHours: 200 }).acuerdoEnValor).toBe(false);
  });
});

describe("acuerdo en valor en blanco", () => {
  const acuerdo = { isFueraConvenio: true, agreedWhite: 1000000, computeWhiteCharges: true };

  it("los descuentos de ley se hacen sobre ese valor", () => {
    const r = run({ normalHours: 200, presentismoPctOverride: 10 }, acuerdo);
    expect(r.grossRem).toBe(1000000);
    expect(r.jubilacion).toBeCloseTo(110000);
  });

  it("el presentismo aplica solo si se elige, sobre el blanco y segun la asistencia", () => {
    const mes = { presentismoPctOverride: 10, presentismoAsistenciaPct: 50 };
    expect(run(mes, acuerdo).presentismo).toBe(0);
    expect(run(mes, { ...acuerdo, aplicaPresentismo: true }).presentismo).toBeCloseTo(50000);
  });

  it("sin descuentos sobre el blanco no hay presentismo", () => {
    const r = run({ presentismoPctOverride: 10 }, { ...acuerdo, computeWhiteCharges: false, aplicaPresentismo: true });
    expect(r.presentismo).toBe(0);
    expect(r.net).toBe(1000000);
  });

  it("el negro nunca lleva presentismo", () => {
    const r = run({ presentismoPctOverride: 10 }, { isFueraConvenio: true, agreedBlack: 800000, aplicaPresentismo: true });
    expect(r.presentismo).toBe(0);
    expect(r.blackMonthly).toBe(800000);
  });
});

// ---------------------------------------------------------------------------------------------
// EL RECIBO DE VERDAD. Reproduce entero el recibo de De Raiz (CARMONA BUSTAMANTE, 07/2026) que paso
// Nicolas. Es el test mas valioso de la liquidacion: si algun concepto se desvia, este se cae.
describe("recibo real De Raíz · Carmona 07/2026", () => {
  const cfg: PayrollConfig = {
    seniorityPctPerYear: 1,
    unionPct: 3,
    insurancePct: 1.5,
    employerInsurancePct: 0,
    aguinaldoAnnualMonths: 1,
    normalHoursDefault: 198,
    employerJubilacionPct: 18,
    employerObraSocialPct: 6,
    employerArtPct: 11.38,
    employerArtFondoFiduciario: 1765,
    employerLifeInsuranceFixed: 424.62,
    detraccionLey27430: 7003.68,
  };
  const r = computePayrollSummary({
    seniorityYears: 8,
    hourlyNetManual: 0,
    hourlyGrossManual: 7959.06,
    payroll: {
      ...basePayroll,
      month: "2026-07",
      normalHours: 198,
      holidayHours: 9,
      extra50Hours: 4,
      extra100Hours: 2,
      presentismoPctOverride: 10,
      presentismoAsistenciaPct: 100,
    },
    // ASIG. SNR del recibo: 207 unidades (198 normales + 9 de feriado) x 302,44.
    scale: { baseHourly: 7959.06, vht: 7959.06, nonRemHourly: 302.44 },
    config: cfg,
  } as any);

  it("las horas dan los importes del recibo", () => {
    expect(r.grossNormal).toBeCloseTo(1575893.88, 2);   // 0017 · 198 h
    expect(r.extra50).toBeCloseTo(47754.36, 2);         // 0018 · 4 h al 50%
    expect(r.extra100).toBeCloseTo(31836.24, 2);        // 0021 · 2 h al 100%
    expect(r.grossHoliday).toBeCloseTo(71631.54, 2);    // 0043 · 9 h feriado a valor simple
  });

  it("antigüedad: 1% por año sobre horas trabajadas + extras + feriado", () => {
    expect(r.seniorityBonus).toBeCloseTo(138169.28, 2); // 0180 · 8 años
  });

  it("presentismo: 10% de las HORAS TRABAJADAS, sin extras ni feriado ni antigüedad", () => {
    expect(r.presentismo).toBeCloseTo(157589.39, 2);    // 0190
  });

  it("remunerativo y descuentos dan los del recibo", () => {
    expect(r.grossRem).toBeCloseTo(2022874.69, 2);
    expect(r.jubilacion).toBeCloseTo(222516.22, 2);
    expect(r.ley19032).toBeCloseTo(60686.24, 2);
    expect(r.obraSocial).toBeCloseTo(60686.24, 2);
    expect(r.sindicato).toBeCloseTo(60686.24, 2);
    expect(r.seguro).toBeCloseTo(30343.12, 2);
    expect(r.descuentos).toBeCloseTo(434918.06, 2);
  });

  it("contribución jubilatoria: 18% sobre el remunerativo MENOS la detracción de la ley 27.430", () => {
    expect(r.employerJubilacion).toBeCloseTo(362856.79, 1);
  });

  it("obra social patronal: 6% sobre el remunerativo, sin detracción", () => {
    expect(r.employerObraSocial).toBeCloseTo(121372.48, 2);
  });

  it("el no remunerativo y el bruto dan los del recibo", () => {
    expect(r.nonRem).toBeCloseTo(62605.08, 2);       // 0250 · ASIG. SNR
    expect(r.totalGross).toBeCloseTo(2085479.77, 2); // SUELDO BRUTO
  });

  it("ART: % sobre el BRUTO más la cuota fija del fondo fiduciario", () => {
    // Sin la cuota fija ($1.765 del fondo fiduciario) falta justo eso; sobre el remunerativo en vez
    // del bruto, falta mucho mas. Las dos cosas juntas dan el numero del recibo.
    expect(r.employerArt).toBeCloseTo(239092.6, 1);
  });

  it("el neto y el costo total empleador dan los del recibo", () => {
    expect(r.net).toBeCloseTo(1650561.71, 0); // recibo: 1.650.562,00 (diferencia de redondeo 0,29)
    const contribuciones =
      r.employerJubilacion + r.employerObraSocial + r.employerArt + r.employerLifeInsurance;
    expect(contribuciones).toBeCloseTo(723746.49, 0);          // SUB TOTAL CONTRIBUCIONES
    expect(r.totalGross + contribuciones).toBeCloseTo(2809226.26, 0); // COSTO TOTAL EMPLEADOR
  });

  it("en el mes del SAC no se detrae la ley 27.430", () => {
    const conSac = computePayrollSummary({
      seniorityYears: 8, hourlyNetManual: 0, hourlyGrossManual: 7959.06,
      payroll: {
        ...basePayroll, month: "2026-07", normalHours: 198, holidayHours: 9,
        extra50Hours: 4, extra100Hours: 2, presentismoPctOverride: 10,
        presentismoAsistenciaPct: 100, liquidaSAC: true,
      },
      scale: { baseHourly: 7959.06, vht: 7959.06, nonRemHourly: 0 },
      config: cfg,
    } as any);
    // 18% del remunerativo entero, sin restarle nada.
    expect(conSac.employerJubilacion).toBeCloseTo(2022874.69 * 0.18, 1);
    expect(conSac.employerJubilacion).toBeGreaterThan(r.employerJubilacion);
  });
});

// RECIBO OFICIAL de Soria (De Raiz, legajo 6, OFI MULTIPLE, septiembre 2026), el del estudio contable.
// Tiene que dar igual concepto por concepto (salvo la "diferencia redondeo" de $0,96 que el estudio
// suma para que el neto quede en pesos enteros).
describe("recibo oficial De Raíz · Soria 09/2026", () => {
  const r = computePayrollSummary({
    seniorityYears: 9,
    hourlyNetManual: 0,
    hourlyGrossManual: 0,
    payroll: {
      ...basePayroll,
      month: "2026-09",
      normalHours: 197.97,
      extra50Hours: 4,
      extra100Hours: 2.5,
      presentismoPctOverride: 10,
    },
    scale: {
      baseHourly: 8261.5,
      vht: 8575.44,
      nonRemHourly: 313.94,
      nonRemItems: [
        { label: "1,90% ago", hourly: 156.97 },
        { label: "1,90% sep", hourly: 156.97 },
      ],
    },
    config: { ...config, unionPct: 3, insurancePct: 1.5 },
    monthlyProvisionCost: 0,
  });
  it("haberes", () => {
    expect(r.grossNormal).toBeCloseTo(1635529.16, 1);
    expect(r.extra50).toBeCloseTo(49569, 2);
    expect(r.extra100).toBeCloseTo(41307.5, 2);
    expect(r.seniorityBonus).toBeCloseTo(155376.51, 1);
    expect(r.presentismo).toBeCloseTo(163552.92, 1);
    expect(r.nonRem).toBeCloseTo(62150.7, 1);
    expect(r.grossRem).toBeCloseTo(2045335.09, 1);
  });
  it("descuentos, con el aporte sindical sin horas extras", () => {
    expect(r.jubilacion).toBeCloseTo(224986.86, 1);
    expect(r.ley19032).toBeCloseTo(61360.05, 1);
    expect(r.obraSocial).toBeCloseTo(61360.05, 1);
    expect(r.sindicato).toBeCloseTo(58633.76, 1);
    expect(r.seguro).toBeCloseTo(30680.03, 1);
    expect(r.descuentos).toBeCloseTo(437020.75, 1);
  });
  it("neto: el del recibo menos la diferencia de redondeo", () => {
    expect(r.net).toBeCloseTo(1670466 - 0.96, 1);
  });
});

describe("costo hora: fuera de convenio con blanco sin cargas", () => {
  it("el blanco acordado tal cual entra al costo hora", () => {
    const sin = run({}, { isFueraConvenio: true, agreedWhite: 0, computeWhiteCharges: false });
    const con = run({}, { isFueraConvenio: true, agreedWhite: 240000, computeWhiteCharges: false });
    expect(con.hourlyCost - sin.hourlyCost).toBeCloseTo((12 * 240000) / con.productiveAnnualHours);
  });
});

describe("valor hora que se imputa (17/12/2026)", () => {
  const { valorHoraImputado } = require("./payroll");
  const escala = { baseHourly: 7403.78, vht: 7751.76, month: "2026-12", category: "Oficial multiple" };
  it("convenio: el básico de la escala de su categoría", () => {
    expect(valorHoraImputado({ employmentType: "convenio", category: "Oficial multiple" }, escala)).toEqual({
      valor: 7403.78, origen: "Escala: Oficial multiple · 2026-12", falta: false,
    });
  });
  it("el cargado a mano le gana a la escala", () => {
    expect(valorHoraImputado({ employmentType: "convenio", hourlyGrossManual: 9000 }, escala).valor).toBe(9000);
  });
  it("sin escala avisa que las horas se pagan en $0", () => {
    const r = valorHoraImputado({ employmentType: "convenio", category: "Inventada" }, undefined);
    expect(r.valor).toBe(0);
    expect(r.falta).toBe(true);
  });
  it("temporal por hora usa su acuerdo; fuera de convenio, por día y mensual no van por hora", () => {
    expect(valorHoraImputado({ employmentType: "temporal", temporalAgreementMode: "hora", agreedHourlyRate: 6000 }).valor).toBe(6000);
    expect(valorHoraImputado({ employmentType: "temporal", temporalAgreementMode: "diario" }).valor).toBeNull();
    expect(valorHoraImputado({ employmentType: "temporal", temporalAgreementMode: "mensual" }).valor).toBeNull();
    expect(valorHoraImputado({ employmentType: "fuera_convenio" }, escala).valor).toBeNull();
  });
});
