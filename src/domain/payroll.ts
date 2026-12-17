import type { EmployeePayroll } from "./types";

// Calculo puro de la liquidacion de un empleado para un mes dado. A partir de la escala
// (valores hora), la configuracion de la empresa y las horas/novedades del mes, deriva: bruto
// remunerativo y no remunerativo, antiguedad, presentismo, descuentos de ley, contribuciones
// patronales, costo hora cargado y neto. Sin estado: la escala, la config y el costo de
// provisiones se resuelven afuera y se pasan como input.

// SOCIO / SOCIO GERENTE. Un socio fuera de convenio no se liquida por horas: cobra su sueldo
// acordado completo, venga o no a fichar. Se reconoce por la categoria, que en fuera de convenio es
// texto libre, asi que el match es tolerante (sin acentos, sin mayusculas, singular o plural).
const normalizeCategory = (value: string): string =>
  String(value || "")
    .toLowerCase()
    .replace(/[áàä]/g, "a")
    .replace(/[éèë]/g, "e")
    .replace(/[íìï]/g, "i")
    .replace(/[óòö]/g, "o")
    .replace(/[úùü]/g, "u")
    .replace(/[^a-z]+/g, " ")
    .trim();

export function isPartnerCategory(category: string): boolean {
  const c = normalizeCategory(category);
  if (!c) return false;
  return /^socios?( gerentes?)?$/.test(c) || /^gerente socios?$/.test(c);
}

// Plata en NEGRO que cobra el empleado en el mes: el acuerdo en efectivo (cashBonus), el premio fijo
// en negro (blackPrize), el
// sueldo del temporal y la parte negra del fuera de convenio. Sale como funcion aparte para que el
// Calendario anual pueda mostrar los haberes en negro sin recalcular toda la liquidacion (y para que
// la regla viva en un solo lugar: computePayrollSummary usa esta misma).
export function monthlyBlackPay({
  cashBonus,
  blackPrize,
  isTemporal,
  agreedSalary,
  isFueraConvenio,
  agreedBlack,
}: {
  cashBonus?: number;
  blackPrize?: number;
  isTemporal?: boolean;
  agreedSalary?: number;
  isFueraConvenio?: boolean;
  agreedBlack?: number;
}): number {
  return (
    Number(cashBonus || 0) +
    Number(blackPrize || 0) +
    (isTemporal ? Number(agreedSalary || 0) : 0) +
    (isFueraConvenio ? Number(agreedBlack || 0) : 0)
  );
}

export type PayrollScale = {
  baseHourly?: number;
  vht?: number;
  nonRemHourly?: number;
  // Varios conceptos no remunerativos (cada uno su renglon en el recibo). Si estan, mandan sobre
  // nonRemHourly (que es su suma).
  nonRemItems?: Array<{ label: string; hourly: number }>;
} | null | undefined;

export type PayrollConfig = {
  seniorityPctPerYear: number;
  unionPct: number;
  insurancePct: number;
  employerInsurancePct: number;
  // Desglose real de contribuciones patronales. Si están, mandan sobre el % lumpeado (employerExtraPct).
  employerJubilacionPct?: number;
  employerObraSocialPct?: number;
  employerArtPct?: number;
  // Cuota FIJA por empleado del fondo fiduciario de la ART, ademas del porcentaje.
  employerArtFondoFiduciario?: number;
  // Importe fijo por empleado que se detrae de la base de la contribucion jubilatoria (ley 27.430).
  detraccionLey27430?: number;
  employerLifeInsuranceFixed?: number;
  aguinaldoAnnualMonths: number;
  normalHoursDefault: number;
  // Dias/año no trabajados (feriados + vacaciones) para el costo-hora productivo. Opcionales:
  // si faltan, se toman 0 y el costo-hora se calcula sobre las horas nominales (como antes).
  annualHolidayDays?: number;
  annualVacationDays?: number;
};

// Dias laborables promedio por mes, para convertir dias no trabajados a horas.
export const WORK_DAYS_PER_MONTH = 22;

export type PayrollSummaryInput = {
  seniorityYears: number;
  hourlyNetManual: number;
  hourlyGrossManual: number;
  payroll: EmployeePayroll;
  scale: PayrollScale;
  config: PayrollConfig;
  monthlyProvisionCost: number;
  // Empleado temporal: 100% negro, se paga por acuerdo (bruto negro puro, sin cargas ni descuentos).
  // Su sueldo acordado mensual entra al costo hora hombre (dinero de la empresa) como negro.
  isTemporal?: boolean;
  agreedSalary?: number;
  // Empleado FUERA DE CONVENIO: sueldo acordado repartido en blanco y negro. El blanco puede calcular
  // cargas (registrado) o entrar tal cual (acordado); el negro entra flat, como el temporal.
  isFueraConvenio?: boolean;
  agreedWhite?: number;
  agreedBlack?: number;
  computeWhiteCharges?: boolean;
  // Se elige por persona: el presentismo se calcula sobre el blanco acordado con descuentos.
  aplicaPresentismo?: boolean;
};

// Multiplicadores de la hora (los usa el calculo Y el bloque "Reglas de liquidacion" de Personal,
// asi el texto que se lee nunca dice otra cosa que lo que se liquida).
export const MULT_EXTRA_50 = 1.5;
export const MULT_EXTRA_100 = 2;
export const RECARGO_NOCTURNO = 1.133333333; // +13,33% de la hora nocturna

// Mes desde el que el aporte sindical no se cobra sobre las horas extras (criterio del estudio contable).
export const SINDICATO_SIN_EXTRAS_DESDE = "2026-09";

export function computePayrollSummary({
  seniorityYears,
  hourlyNetManual,
  hourlyGrossManual,
  payroll,
  scale,
  config,
  monthlyProvisionCost,
  isTemporal,
  agreedSalary,
  isFueraConvenio,
  agreedWhite,
  agreedBlack,
  computeWhiteCharges,
  aplicaPresentismo,
}: PayrollSummaryInput) {
  const baseHourly = hourlyGrossManual || scale?.baseHourly || scale?.vht || 0;
  const nonRemConceptos = (scale?.nonRemItems || []).filter((i) => Number(i.hourly) > 0);
  const nonRemHourly = Math.max(
    0,
    nonRemConceptos.length ? nonRemConceptos.reduce((a, i) => a + Number(i.hourly), 0) : scale?.nonRemHourly || 0
  );
  const grossReference = hourlyGrossManual || scale?.vht || baseHourly;
  const payableHours =
    payroll.normalHours +
    payroll.holidayHours +
    payroll.justifiedAbsenceHours -
    payroll.unjustifiedAbsenceHours;

  // ACUERDO EN VALOR (Nicolas, 05/11/2026): administrativos y socios, todo el fuera de convenio, NO se
  // liquidan por horas. Se apagan los conceptos que salen de la escala y del reloj (bruto por hora,
  // extras, nocturnidad, antiguedad, no remunerativo). Cobra lo acordado, aunque su categoria coincida
  // con una fila de escala.
  const acuerdoEnValor = !!isFueraConvenio;
  const hourWeight = acuerdoEnValor ? 0 : 1;
  // Blanco acordado. Con descuentos => entra al bruto remunerativo (descuentos de ley y cargas sobre ese
  // valor); sin descuentos => se suma "tal cual" al neto e impacto blanco (mas abajo, como flatAgreedWhite).
  const chargedAgreedWhite = isFueraConvenio && computeWhiteCharges ? Number(agreedWhite || 0) : 0;
  const flatAgreedWhite = isFueraConvenio && !computeWhiteCharges ? Number(agreedWhite || 0) : 0;
  const grossNormal = baseHourly * payroll.normalHours * hourWeight;
  const grossHoliday = baseHourly * payroll.holidayHours * hourWeight;
  const extra50 = baseHourly * MULT_EXTRA_50 * payroll.extra50Hours * hourWeight;
  const extra100 = baseHourly * MULT_EXTRA_100 * payroll.extra100Hours * hourWeight;
  const night50 = baseHourly * MULT_EXTRA_50 * RECARGO_NOCTURNO * payroll.night50Hours * hourWeight;
  const night = baseHourly * RECARGO_NOCTURNO * payroll.nightHours * hourWeight;
  // Feriado trabajado: al 100% (doble), en su propio concepto. Nocturna al 100%: doble + recargo
  // nocturno (la noche de un tramo al 100%). Criterio de Nicolas, 2026-10-02.
  const holidayWorked = baseHourly * MULT_EXTRA_100 * Number(payroll.holidayWorkedHours || 0) * hourWeight;
  const night100 = baseHourly * MULT_EXTRA_100 * RECARGO_NOCTURNO * Number(payroll.night100Hours || 0) * hourWeight;
  const seniorityBonus =
    (grossNormal + grossHoliday + extra50 + extra100 + night50 + night + holidayWorked + night100) *
    ((config.seniorityPctPerYear * seniorityYears) / 100);
  // PRESENTISMO. Dos cosas distintas: cuanto REPRESENTA (10%) y cuanto COBRA este mes segun su
  // asistencia. La segunda sale de las tardes y ausencias (criterio de Nicolas, 2026-08-31:
  // 1 tarde 75%, 2 tardes 50%, 3 lo pierde; 1 ausente 50%, 2 lo pierde) o se pone a mano.
  //
  // Reemplaza a la regla vieja de "cualquier hora de ausencia injustificada -> 0": esa castigaba de
  // golpe y no distinguia una llegada tarde de una falta.
  const presentismoPct =
    payroll.presentismoPctOverride === null ? 0 : payroll.presentismoPctOverride;
  const asistenciaPct =
    payroll.presentismoAsistenciaPct === null || payroll.presentismoAsistenciaPct === undefined
      ? 100
      : Math.min(100, Math.max(0, Number(payroll.presentismoAsistenciaPct)));
  // Acuerdo en valor: solo si se eligio para esa persona, y sobre su blanco acordado con descuentos. El negro nunca.
  const presentismoBase = acuerdoEnValor ? (aplicaPresentismo ? chargedAgreedWhite : 0) : grossNormal;
  const presentismo = presentismoBase * (presentismoPct / 100) * (asistenciaPct / 100);
  const nonRem = nonRemHourly * Math.max(payableHours, 0) * hourWeight;
  // El no remunerativo concepto por concepto (para el recibo). Un solo concepto si la escala no los separa.
  const nonRemItems = (nonRemConceptos.length ? nonRemConceptos : [{ label: "", hourly: nonRemHourly }]).map((i) => ({
    label: i.label,
    hourly: Number(i.hourly),
    amount: Number(i.hourly) * Math.max(payableHours, 0) * hourWeight,
  }));
  // Premio BLANCO: remunerativo. Entra al bruto despues de antiguedad/presentismo (no los multiplica),
  // y por estar en grossRem paga descuentos de ley y genera cargas patronales y SAC.
  const whiteBonus = Number(payroll.whiteBonus || 0);
  const grossRem =
    grossNormal + grossHoliday + extra50 + extra100 + night50 + night + holidayWorked + night100 + seniorityBonus + presentismo + whiteBonus + chargedAgreedWhite;
  const totalGross = grossRem + nonRem;
  const jubilacion = grossRem * 0.11;
  const ley19032 = grossRem * 0.03;
  const obraSocial = grossRem * 0.03;
  // APORTE SINDICAL. Desde la liquidacion de SEPTIEMBRE 2026 el estudio lo calcula sobre el remunerativo
  // SIN las horas extras (recibo oficial de Soria, sept 2026: 3% de 2.045.335,09 - 49.569 - 41.307,50 =
  // 58.633,76 exacto). Hasta agosto lo cobraba sobre TODO el remunerativo (recibo de Carmona, jul 2026:
  // 3% de 2.022.874,69 = 60.686,24 exacto). Las nocturnas extra tambien son horas extra. Jubilacion, ley
  // 19032, obra social y el seguro de vida y sepelio van siempre sobre todo el remunerativo.
  const sindicatoSinExtras = String(payroll.month || "") >= SINDICATO_SIN_EXTRAS_DESDE;
  const baseSindical = sindicatoSinExtras
    ? Math.max(0, grossRem - extra50 - extra100 - night50 - night100)
    : grossRem;
  const sindicato = baseSindical * (config.unionPct / 100);
  const seguro = grossRem * (config.insurancePct / 100);
  const descuentos = jubilacion + ley19032 + obraSocial + sindicato + seguro;
  const cashBonus = Number(payroll.cashBonus || 0);
  const blackPrize = Number(payroll.blackPrize || 0);
  // Costo NEGRO mensual = acuerdo en negro (cashBonus, mensual) + premio fijo en negro (blackPrize) + para el temporal su sueldo
  // acordado + para el fuera de convenio su parte en negro (bruto negro puro, sin cargas ni descuentos).
  // Es dinero de la empresa: entra al costo hora hombre para cotizar el valor real.
  const agreedMonthly = isTemporal ? Number(agreedSalary || 0) : 0;
  const fueraBlack = isFueraConvenio ? Number(agreedBlack || 0) : 0;
  const blackMonthly = monthlyBlackPay({ cashBonus, blackPrize, isTemporal, agreedSalary, isFueraConvenio, agreedBlack });
  // El blanco "tal cual" (sin cargas) se recibe entero y cuesta entero, sin descuentos de ley.
  const net = totalGross - descuentos - payroll.anticipos + flatAgreedWhite;
  const netWithCashBonus = net + cashBonus + blackPrize;
  // Contribuciones patronales: si hay desglose real (jubilación/OO.SS/ART), manda; si no, el % lumpeado
  // por mes (employerExtraPct). El seguro de vida es un monto FIJO (no escala con SAC).
  const hasEmployerBreakdown =
    config.employerJubilacionPct != null ||
    config.employerObraSocialPct != null ||
    config.employerArtPct != null;
  const employerContribPct = hasEmployerBreakdown
    ? Number(config.employerJubilacionPct || 0) +
      Number(config.employerObraSocialPct || 0) +
      Number(config.employerArtPct || 0)
    : Number(payroll.employerExtraPct || 0);
  // Las tres contribuciones NO van sobre la misma base, y eso importa:
  //
  //  - JUBILACION: sobre el remunerativo MENOS la detraccion de la ley 27.430 (importe fijo por
  //    empleado). No se detrae cuando se liquida SAC.
  //  - OBRA SOCIAL: sobre el remunerativo, sin detraccion.
  //  - ART: sobre el BRUTO (remunerativo + no remunerativo), y ademas lleva la cuota FIJA del fondo
  //    fiduciario. Con el porcentaje solo, el ART del recibo no cierra.
  const detraccion = payroll.liquidaSAC ? 0 : Number(config.detraccionLey27430 || 0);
  const baseJubilacion = Math.max(0, grossRem - detraccion);
  const employerJubilacion = baseJubilacion * (Number(config.employerJubilacionPct || 0) / 100);
  const employerObraSocial = grossRem * (Number(config.employerObraSocialPct || 0) / 100);
  const employerArt =
    totalGross * (Number(config.employerArtPct || 0) / 100) +
    Number(config.employerArtFondoFiduciario || 0);
  const employerLifeInsurance = hasEmployerBreakdown ? Number(config.employerLifeInsuranceFixed || 0) : 0;
  const employerContrib = grossRem * (employerContribPct / 100);
  const employerInsurance = hasEmployerBreakdown
    ? employerLifeInsurance
    : grossRem * ((config.employerInsurancePct || 0) / 100);
  const annualSACBase = totalGross * (config.aguinaldoAnnualMonths || 0);
  const annualSACCharges =
    annualSACBase *
    ((employerContribPct + (hasEmployerBreakdown ? 0 : Number(config.employerInsurancePct || 0))) / 100);
  // Aguinaldo NEGRO: mismo criterio que el blanco (bruto x meses de aguinaldo) pero SIN cargas y todo
  // dentro del circuito negro. Solo aguinaldo (el negro no genera contribuciones ni descuentos de ley).
  const annualBlackSAC = blackMonthly * (config.aguinaldoAnnualMonths || 0);
  // El blanco acordado "tal cual" (fuera de convenio sin cargas) tambien lo paga la empresa: entra al
  // costo hora (antes quedaba afuera y el costo de esa persona salia por debajo).
  const annualCompanyCost =
    12 * (totalGross + flatAgreedWhite + employerContrib + employerInsurance + monthlyProvisionCost) +
    annualSACBase +
    annualSACCharges +
    12 * blackMonthly +
    annualBlackSAC;
  const annualBaseHours = (config.normalHoursDefault || 198) * 12;
  const monthlySACProration = (annualSACBase + annualSACCharges) / 12;
  const blackSACProration = annualBlackSAC / 12;
  // Desglose del impacto BLANCO en sus tres patas, para el resumen por empresa:
  //   salarios (lo que cobra la persona, incluido el prorrateo del aguinaldo)
  // + cargas sociales (contribuciones patronales + seguro + las cargas del aguinaldo)
  // + provisiones (EPP, insumos, examenes, capacitaciones).
  // La identidad salaryImpactWhite + employerChargesMonthly + monthlyProvisionCost === employerImpact
  // se mantiene exacta: el prorrateo del SAC se parte en su base (salario) y sus cargas.
  const monthlySACBaseProration = annualSACBase / 12;
  const monthlySACChargesProration = monthlySACProration - monthlySACBaseProration;
  const salaryImpactWhite = totalGross + flatAgreedWhite + monthlySACBaseProration;
  const employerChargesMonthly = employerContrib + employerInsurance + monthlySACChargesProration;
  // Impacto BLANCO mensual (vista separada por administracion): bruto + cargas + provisiones + SAC.
  const employerImpact = salaryImpactWhite + employerChargesMonthly + monthlyProvisionCost;
  // Impacto NEGRO mensual (vista separada): premio/acuerdo + prorrateo del aguinaldo negro.
  const blackImpact = blackMonthly + blackSACProration;
  // Impacto TOTAL mensual (blanco + negro): lo real que le cuesta el empleado a la empresa.
  const totalMonthlyImpact = employerImpact + blackImpact;
  // Horas PRODUCTIVAS = nominales anuales − dias no trabajados (feriados+vacaciones) en horas.
  // El costo-hora se reparte sobre lo realmente trabajado. Si no hay dias cargados, == nominales.
  const dailyHours = (config.normalHoursDefault || 198) / WORK_DAYS_PER_MONTH;
  const nonProductiveDays =
    Number(config.annualHolidayDays || 0) + Number(config.annualVacationDays || 0);
  const productiveAnnualHours = Math.max(1, annualBaseHours - nonProductiveDays * dailyHours);
  const hourlyCost = annualBaseHours > 0 ? annualCompanyCost / productiveAnnualHours : 0;
  const netHourly = hourlyNetManual || Math.max(net / Math.max(payableHours || 1, 1), 0);

  return {
    scale,
    baseHourly,
    grossReference,
    nonRemHourly,
    nonRemItems,
    grossNormal,
    grossHoliday,
    // Los importes de cada tipo de hora y el detalle de descuentos salen ACA y no se recalculan en el
    // recibo: el recibo los repetia por su cuenta, que es como se termina imprimiendo un numero que
    // no coincide con el que liquido.
    extra50,
    extra100,
    night50,
    night,
    holidayWorked,
    night100,
    jubilacion,
    ley19032,
    obraSocial,
    sindicato,
    baseSindical,
    seguro,
    grossRem,
    totalGross,
    nonRem,
    // Fuera de convenio: el sueldo blanco acordado, con cargas (ya esta dentro de grossRem) o sin (se suma al neto).
    // El recibo los muestra como renglones propios para que la grilla cierre con el neto.
    agreedWhiteCharged: chargedAgreedWhite,
    agreedWhiteFlat: flatAgreedWhite,
    // Lo adelantado en el mes (se descuenta del neto).
    anticipos: Number(payroll.anticipos || 0),
    seniorityBonus,
    presentismo,
    employerContrib,
    employerInsurance,
    employerContribPct,
    employerJubilacion,
    employerObraSocial,
    employerArt,
    employerLifeInsurance,
    monthlyProvisionCost,
    annualSACBase,
    annualSACCharges,
    monthlySACProration,
    monthlySACBaseProration,
    monthlySACChargesProration,
    salaryImpactWhite,
    employerChargesMonthly,
    descuentos,
    net,
    cashBonus,
    blackPrize,
    whiteBonus,
    blackMonthly,
    annualBlackSAC,
    blackSACProration,
    blackImpact,
    netWithCashBonus,
    employerImpact,
    totalMonthlyImpact,
    productiveAnnualHours,
    annualBaseHours,
    hourlyCost,
    netHourly,
    acuerdoEnValor,
  };
}

// VALOR HORA QUE SE IMPUTA (Nicolas, 17/12/2026: "necesito saber el valor hora que se esta tomando para cada
// categoria a la hora de definir el pago de horas"). Es el mismo baseHourly de computePayrollSummary: el
// cargado a mano en la ficha le gana a la escala; si no, el basico de la escala de su categoria para el mes.
// Fuera de convenio y temporales por mes/dia no se liquidan por hora: valor null y el motivo.
export function valorHoraImputado(
  employee: {
    employmentType?: string;
    temporalAgreementMode?: string;
    agreedHourlyRate?: number;
    agreedDailyRate?: number;
    hourlyGrossManual?: number;
    category?: string;
  },
  scale?: { baseHourly?: number; vht?: number; month?: string; category?: string } | null
): { valor: number | null; origen: string; falta: boolean } {
  if (employee.employmentType === "fuera_convenio")
    return { valor: null, origen: "Fuera de convenio: cobra lo acordado, no se liquida por hora", falta: false };
  if (employee.employmentType === "temporal") {
    if (employee.temporalAgreementMode === "hora") {
      const v = Number(employee.agreedHourlyRate || 0);
      return { valor: v, origen: "Acuerdo por valor hora (negro), cargado en la ficha", falta: v <= 0 };
    }
    if (employee.temporalAgreementMode === "diario")
      return { valor: null, origen: "Acuerdo por día: cobra por día trabajado, no por hora", falta: false };
    return { valor: null, origen: "Sueldo mensual fijo: no se liquida por hora", falta: false };
  }
  const manual = Number(employee.hourlyGrossManual || 0);
  if (manual > 0) return { valor: manual, origen: "Cargado a mano en la ficha (le gana a la escala)", falta: false };
  const v = Number(scale?.baseHourly || 0) || Number(scale?.vht || 0);
  if (v > 0)
    return {
      valor: v,
      origen: `Escala: ${scale?.category || employee.category || ""}${scale?.month ? ` · ${scale.month}` : ""}`,
      falta: false,
    };
  return { valor: 0, origen: `Sin escala para la categoría «${employee.category || "sin categoría"}»: las horas se pagan en $0`, falta: true };
}
