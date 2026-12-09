import React from "react";
import { money, formatDateDisplay } from "../lib/format";
import { DIAS_BASE_NEGRO, numeroALetras, paymentDateForPeriod, valorDiarioNegro } from "../domain/recibo";
import { componerRecibo } from "../domain/reciboComposicion";

type Deposito = { date: string; amount: number } | null | undefined;

// Recibos de sueldo imprimibles. BLANCO = legal (LCT art. 140, réplica del recibo del usuario).
// NEGRO = interno, el acuerdo en negro prorrateado por días trabajados (total ÷ días laborables × días).

const MES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const monthTitle = (monthKey: string) => {
  const [y, m] = (monthKey || "").split("-").map(Number);
  return m ? `${MES[m - 1]} ${y}` : monthKey;
};
const antiguedadText = (hireDate: string | undefined, monthKey: string, fallbackYears: number) => {
  if (!hireDate) return `${fallbackYears || 0} años`;
  const start = new Date(hireDate);
  const [y, m] = monthKey.split("-").map(Number);
  const end = new Date(y, m, 0);
  let months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) months -= 1;
  months = Math.max(0, months);
  return `${Math.floor(months / 12)} años y ${months % 12} meses`;
};

const box: React.CSSProperties = { border: "1px solid #111", borderCollapse: "collapse", width: "100%", fontSize: 11 };
const cell: React.CSSProperties = { border: "1px solid #111", padding: "3px 6px", verticalAlign: "top" };
const lbl: React.CSSProperties = { ...cell, fontWeight: 700, background: "#f1f1f1", whiteSpace: "nowrap" };
const right: React.CSSProperties = { ...cell, textAlign: "right" };

type ReciboEmployee = {
  name: string; legajo: string; cuil?: string; category: string; hireDate?: string; seniorityYears: number;
};
type ReciboCompany = { name: string; taxId: string; domicilio?: string; bankName?: string };

export function ReciboBlancoDocument({
  employee, company, summary, config, monthKey, logo, sussDeposit, ivaVep, hours,
}: {
  employee: ReciboEmployee;
  company: ReciboCompany;
  summary: any;
  config: { unionPct: number; insurancePct: number };
  monthKey: string;
  logo?: string;
  sussDeposit?: Deposito;
  ivaVep?: Deposito;
  // Horas del mes, para la columna UNIDAD (el recibo real la muestra con 5 decimales).
  hours?: {
    normalHours?: number;
    extra50Hours?: number;
    extra100Hours?: number;
    night50Hours?: number;
    holidayHours?: number;
    holidayWorkedHours?: number;
    night100Hours?: number;
  };
}) {
  const s = summary || {};
  const grossRem = Number(s.grossRem || 0);
  // Los descuentos salen de la liquidacion, no se recalculan aca: si se recalculan, el dia que cambie
  // una alicuota el recibo imprime un numero distinto del que se liquido.
  const jubilacion = Number(s.jubilacion || 0);
  const ley19032 = Number(s.ley19032 || 0);
  const obraSocial = Number(s.obraSocial || 0);
  const sindicato = Number(s.sindicato || 0);
  const seguro = Number(s.seguro || 0);
  const contribSubtotal = Number(s.employerJubilacion || 0) + Number(s.employerObraSocial || 0) + Number(s.employerArt || 0) + Number(s.employerLifeInsurance || 0);
  // Fuera de convenio: el sueldo acordado. Con cargas va en el remunerativo; sin cargas se cobra tal cual (sin aportes).
  const acordadoConCargas = Number(s.agreedWhiteCharged || 0);
  const acordadoSinCargas = Number(s.agreedWhiteFlat || 0);
  const anticipos = Number(s.anticipos || 0);
  const costoTotal = Number(s.totalGross || 0) + acordadoSinCargas + contribSubtotal;
  const h = hours || {};
  // Cantidad con 5 decimales, como la columna UNIDAD del recibo del usuario.
  const u = (n: number) => (n ? Number(n).toFixed(5).replace(".", ",") : "");

  // Grilla de conceptos con su CODIGO, igual que el recibo real.
  const haberes = ([
    ["0010", "SUELDO ACORDADO", "", acordadoConCargas],
    ["0017", "HORAS TRABAJADAS", u(Number(h.normalHours || 0)), Number(s.grossNormal || 0)],
    ["0018", "HORAS EXTRAS 50%", u(Number(h.extra50Hours || 0)), Number(s.extra50 || 0)],
    ["0021", "HORAS EXTRAS 100%", u(Number(h.extra100Hours || 0)), Number(s.extra100 || 0)],
    ["0022", "HORAS NOCTURNAS 50%", u(Number(h.night50Hours || 0)), Number(s.night50 || 0)],
    ["0023", "HORAS NOCTURNAS 100%", u(Number(h.night100Hours || 0)), Number(s.night100 || 0)],
    ["0043", "HS FERIADO", u(Number(h.holidayHours || 0)), Number(s.grossHoliday || 0)],
    ["0044", "HS FERIADO TRABAJADO 100%", u(Number(h.holidayWorkedHours || 0)), Number(s.holidayWorked || 0)],
    ["0180", "ANTIGÜEDAD", u(Number(employee.seniorityYears || 0)), Number(s.seniorityBonus || 0)],
    ["0190", "PRESENTISMO", u(Number(s.presentismoPct || 10)), Number(s.presentismo || 0)],
    ["0200", "ADICIONAL REMUNERATIVO", "", Number(s.whiteBonus || 0)],
    // No remunerativo: un renglon por concepto cuando la escala trae varios (ej. 1,90% + 1,90%).
    ...((Array.isArray(s.nonRemItems) && s.nonRemItems.length > 1
      ? s.nonRemItems.map((i: any) => ["0250", `ASIG. SNR${i.label ? " " + i.label : ""}`, u(Number(i.hourly || 0)), Number(i.amount || 0)])
      : [["0250", "ASIG. SNR", "", Number(s.nonRem || 0)]]) as Array<[string, string, string, number]>),
    ["0260", "SUELDO ACORDADO SIN APORTES", "", acordadoSinCargas],
  ] as Array<[string, string, string, number]>).filter((r) => r[3] !== 0);
  const descuentos: Array<[string, string, string, number]> = [
    ["0300", "JUBILACION", "11,000000", jubilacion],
    ["0302", "LEY 19032", "3,0000000", ley19032],
    ["0310", "OBRA SOCIAL", "3,0000000", obraSocial],
    ["0322", "APORTE SINDICAL", u(Number(config.unionPct || 0)), sindicato],
    ["0324", "SEG VIDA Y SEPELIO", u(Number(config.insurancePct || 0)), seguro],
    ...(anticipos ? [["0400", "ANTICIPOS", "", anticipos] as [string, string, string, number]] : []),
  ];

  // El bloque de abajo: cuanto cuesta cada concepto y quien lo paga. Ver domain/reciboComposicion.ts,
  // verificado contra el recibo real de De Raiz.
  const comp = componerRecibo({
    jubilacion, ley19032, obraSocial, sindicato, seguroVidaSepelio: seguro,
    contribJubilacion: Number(s.employerJubilacion || 0),
    contribObraSocial: Number(s.employerObraSocial || 0),
    art: Number(s.employerArt || 0),
    scvo: Number(s.employerLifeInsurance || 0),
    neto: Number(s.net || 0),
  });

  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#111", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
        {logo ? <img src={logo} alt="logo" style={{ height: 54, objectFit: "contain" }} /> : null}
        <div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{company.name}</div>
          <div style={{ fontSize: 11 }}>CUIT: {company.taxId}{company.domicilio ? ` · ${company.domicilio}` : ""}</div>
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right", fontSize: 11 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>RECIBO DE HABERES</div>
          <div>Período: <strong>{monthTitle(monthKey)}</strong></div>
        </div>
      </div>

      <table style={box}>
        <tbody>
          <tr>
            <td style={lbl}>Apellido y nombre</td><td style={cell}>{employee.name}</td>
            <td style={lbl}>Legajo</td><td style={cell}>{employee.legajo}</td>
            <td style={lbl}>CUIL</td><td style={cell}>{employee.cuil || "—"}</td>
          </tr>
          <tr>
            <td style={lbl}>Categoría</td><td style={cell}>{employee.category}</td>
            <td style={lbl}>Fecha de ingreso</td><td style={cell}>{employee.hireDate ? formatDateDisplay(employee.hireDate) : "—"}</td>
            <td style={lbl}>Antigüedad</td><td style={cell}>{antiguedadText(employee.hireDate, monthKey, employee.seniorityYears)}</td>
          </tr>
          <tr>
            <td style={lbl}>Valor hora</td><td style={cell}>{money(Number(s.baseHourly || 0))}</td>
            <td style={lbl}>Fecha de pago (4º día hábil)</td><td style={cell}>{formatDateDisplay(paymentDateForPeriod(monthKey)) || "—"}</td>
            <td style={lbl}>Banco</td><td style={cell}>{company.bankName || "—"}</td>
          </tr>
          <tr>
            <td style={lbl}>Costo total empleador</td><td style={right} colSpan={5}>{money(costoTotal)}</td>
          </tr>
        </tbody>
      </table>

      <table style={{ ...box, marginTop: 8 }}>
        <thead>
          <tr>
            <td style={lbl}>CÓDIGO</td><td style={lbl}>CONCEPTO</td>
            <td style={lbl}>UNIDAD</td><td style={{ ...lbl, textAlign: "right" }}>MONTO</td>
          </tr>
        </thead>
        <tbody>
          {haberes.map(([cod, con, uni, v], i) => (
            <tr key={`h-${i}`}>
              <td style={cell}>{cod}</td><td style={cell}>{con}</td>
              <td style={cell}>{uni}</td><td style={right}>{money(v)}</td>
            </tr>
          ))}
          {descuentos.map(([cod, con, uni, v], i) => (
            <tr key={`d-${i}`}>
              <td style={cell}>{cod}</td><td style={cell}>{con}</td>
              <td style={cell}>{uni}</td><td style={{ ...right, color: "#b00" }}>- {money(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table style={{ ...box, marginTop: 8 }}>
        <tbody>
          <tr>
            <td style={lbl}>Remunerativo</td><td style={right}>{money(Number(s.grossRem || 0))}</td>
            <td style={lbl}>No remunerativo</td><td style={right}>{money(Number(s.nonRem || 0))}</td>
          </tr>
          {(acordadoSinCargas > 0 || anticipos > 0) && (
            <tr>
              <td style={lbl}>Sin aportes</td><td style={right}>{money(acordadoSinCargas)}</td>
              <td style={lbl}>Anticipos</td><td style={{ ...right, color: "#b00" }}>{anticipos ? `- ${money(anticipos)}` : money(0)}</td>
            </tr>
          )}
          <tr>
            <td style={lbl}>Descuentos</td><td style={{ ...right, color: "#b00" }}>- {money(Number(s.descuentos || 0))}</td>
            <td style={lbl}>SUELDO NETO</td><td style={{ ...right, fontWeight: 800, fontSize: 13 }}>{money(Number(s.net || 0))}</td>
          </tr>
          <tr>
            <td style={cell} colSpan={4}>Son: <strong>{numeroALetras(Number(s.net || 0))}</strong></td>
          </tr>
        </tbody>
      </table>

      <table style={{ ...box, marginTop: 8 }}>
        <thead><tr><td style={lbl} colSpan={3}>CONTRIBUCIONES PATRONALES</td></tr></thead>
        <tbody>
          <tr><td style={cell}>Jubilación patronal</td><td style={cell}>18%</td><td style={right}>{money(Number(s.employerJubilacion || 0))}</td></tr>
          <tr><td style={cell}>Obra social patronal</td><td style={cell}>6%</td><td style={right}>{money(Number(s.employerObraSocial || 0))}</td></tr>
          <tr><td style={cell}>ART</td><td style={cell}>—</td><td style={right}>{money(Number(s.employerArt || 0))}</td></tr>
          <tr><td style={cell}>Seguro de vida (fijo)</td><td style={cell}>fijo</td><td style={right}>{money(Number(s.employerLifeInsurance || 0))}</td></tr>
          <tr><td style={lbl} colSpan={2}>Subtotal contribuciones</td><td style={{ ...right, fontWeight: 800 }}>{money(contribSubtotal)}</td></tr>
        </tbody>
      </table>

      {/* DETALLE DE LA COMPOSICION SALARIAL. Agrupa distinto que la grilla de arriba: muestra el
          costo TOTAL de cada concepto y quien pone cada parte. Ver domain/reciboComposicion.ts. */}
      <table style={{ ...box, marginTop: 8 }}>
        <thead>
          <tr>
            <td style={lbl} colSpan={2}>DETALLE DE LA COMPOSICIÓN SALARIAL</td>
            <td style={{ ...lbl, textAlign: "right" }}>Empleador</td>
            <td style={{ ...lbl, textAlign: "right" }}>Trabajador</td>
            <td style={{ ...lbl, textAlign: "right" }}>Total</td>
          </tr>
        </thead>
        <tbody>
          {comp.lineas.map((l) => (
            <tr key={l.clave}>
              <td style={cell} colSpan={2}>{l.label}</td>
              <td style={right}>{l.empleador ? money(l.empleador) : "—"}</td>
              <td style={right}>{l.trabajador ? money(l.trabajador) : "—"}</td>
              <td style={{ ...right, fontWeight: 700 }}>{money(l.total)}</td>
            </tr>
          ))}
          <tr>
            <td style={lbl} colSpan={2}>Totales</td>
            <td style={{ ...right, fontWeight: 800 }}>{money(comp.totalEmpleador)}</td>
            <td style={{ ...right, fontWeight: 800 }}>{money(comp.totalTrabajador)}</td>
            <td style={{ ...right, fontWeight: 800 }}>{money(comp.totalEmpleador + comp.totalTrabajador)}</td>
          </tr>
          <tr>
            <td style={lbl} colSpan={4}>COSTO TOTAL EMPLEADOR</td>
            <td style={{ ...right, fontWeight: 800 }}>{money(comp.costoTotalEmpleador)}</td>
          </tr>
        </tbody>
      </table>

      {/* Como se reparte ese costo total. Es la torta del recibo, en texto: se imprime en blanco y
          negro y una torta gris no se lee. */}
      <table style={{ ...box, marginTop: 8 }}>
        <thead><tr><td style={lbl} colSpan={2}>CÓMO SE REPARTE EL COSTO TOTAL</td></tr></thead>
        <tbody>
          {comp.reparto
            .filter((x) => x.pct > 0)
            .map((x) => (
              <tr key={x.label}>
                <td style={cell}>{x.label}</td>
                <td style={right}>{x.pct.toFixed(2).replace(".", ",")}%</td>
              </tr>
            ))}
        </tbody>
      </table>

      <table style={{ ...box, marginTop: 8 }}>
        <thead><tr><td style={lbl} colSpan={3}>ÚLTIMOS DEPÓSITOS (art. 140 inc. h) · del extracto bancario</td></tr></thead>
        <tbody>
          <tr>
            <td style={cell}>Aportes Seguridad Social (SUSS/CCSS)</td>
            <td style={cell}>{sussDeposit ? formatDateDisplay(sussDeposit.date) : "—"}</td>
            <td style={right}>{sussDeposit ? money(sussDeposit.amount) : "—"}</td>
          </tr>
          <tr>
            <td style={cell}>VEP IVA</td>
            <td style={cell}>{ivaVep ? formatDateDisplay(ivaVep.date) : "—"}</td>
            <td style={right}>{ivaVep ? money(ivaVep.amount) : "—"}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 40, fontSize: 11 }}>
        <div style={{ textAlign: "center" }}>__________________________<br />Firma empleador</div>
        <div style={{ textAlign: "center" }}>__________________________<br />Firma empleado · Recibí conforme</div>
      </div>
    </div>
  );
}

export function ReciboNegroDocument({
  employee, company, monthKey, totalBlack, diasHabiles, diasTrabajados, sinProrrateo, tarifa, negroAmount, acuerdoAmount, premio, logo,
}: {
  tarifa?: number; // temporal por dia u hora: la tarifa por lo trabajado, que va entera
  employee: ReciboEmployee;
  company: ReciboCompany;
  monthKey: string;
  totalBlack: number;
  diasHabiles: number;
  // 09/12/2026: el acuerdo se paga por dia (acuerdo / 22 por los dias habiles presentes, tope en el acuerdo).
  diasTrabajados: number;
  sinProrrateo?: boolean; // socio / fuera de convenio y temporal por dia u hora: entero
  negroAmount: number;
  // Lo que sale del acuerdo ya prorrateado por horas. Ausente (datos viejos) = el total.
  acuerdoAmount?: number;
  // Premio en negro: monto fijo, NO se prorratea. Va en su propio renglon.
  premio?: number;
  logo?: string;
}) {
  const premioN = Math.max(0, Number(premio || 0));
  const acuerdoN = acuerdoAmount != null ? Number(acuerdoAmount || 0) : Number(negroAmount || 0) - premioN;
  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#111", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
        {logo ? <img src={logo} alt="logo" style={{ height: 54, objectFit: "contain" }} /> : null}
        <div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{company.name}</div>
          {company.domicilio ? <div style={{ fontSize: 11 }}>{company.domicilio}</div> : null}
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right", fontSize: 11 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>CONSTANCIA DE PAGO (ACUERDO)</div>
          <div>Período: <strong>{monthTitle(monthKey)}</strong></div>
        </div>
      </div>

      <table style={box}>
        <tbody>
          <tr>
            <td style={lbl}>Apellido y nombre</td><td style={cell}>{employee.name}</td>
            <td style={lbl}>Legajo</td><td style={cell}>{employee.legajo}</td>
          </tr>
          <tr>
            <td style={lbl}>Acuerdo total (mes)</td><td style={right}>{money(Number(totalBlack || 0))}</td>
            <td style={lbl}>Días hábiles del mes</td><td style={cell}>{diasHabiles}</td>
          </tr>
          {sinProrrateo ? (
            <tr>
              <td style={lbl}>Cálculo</td><td style={cell} colSpan={3}>Acuerdo entero (no se reparte por días)</td>
            </tr>
          ) : (
            <>
              <tr>
                <td style={lbl}>Valor diario (÷ {DIAS_BASE_NEGRO} días)</td><td style={right}>{money(valorDiarioNegro(Number(totalBlack || 0) - Number(tarifa || 0)))}</td>
                <td style={lbl}>Días hábiles trabajados</td><td style={cell}>{diasTrabajados}</td>
              </tr>
              <tr>
                <td style={lbl}>Cálculo</td>
                <td style={cell} colSpan={3}>
                  {Number(tarifa || 0) > 0 ? `${money(Number(tarifa))} (tarifa por lo trabajado) + ` : ""}
                  {money(valorDiarioNegro(Number(totalBlack || 0) - Number(tarifa || 0)))} × {diasTrabajados} días
                  {diasTrabajados >= DIAS_BASE_NEGRO ? " (tope: el acuerdo del mes)" : ""}
                </td>
              </tr>
            </>
          )}
          <tr>
            <td style={lbl}>Acuerdo a entregar</td>
            <td style={right} colSpan={3}>{money(acuerdoN)}</td>
          </tr>
          {premioN > 0 ? (
            <tr>
              <td style={lbl}>Premio (no remunerativo, monto fijo)</td>
              <td style={right} colSpan={3}>{money(premioN)}</td>
            </tr>
          ) : null}
          <tr>
            <td style={lbl}>TOTAL A ENTREGAR</td>
            <td style={{ ...right, fontWeight: 800, fontSize: 14 }} colSpan={3}>{money(Number(negroAmount || 0))}</td>
          </tr>
          <tr>
            <td style={cell} colSpan={4}>Son: <strong>{numeroALetras(Number(negroAmount || 0))}</strong></td>
          </tr>
        </tbody>
      </table>

      <div style={{ fontSize: 10, color: "#555", marginTop: 8 }}>
        Documento interno. Deja constancia de la entrega efectiva del acuerdo del período
        {sinProrrateo ? "" : `, que se paga por día hábil trabajado: el acuerdo dividido ${DIAS_BASE_NEGRO} días, por los días trabajados, sin superar el acuerdo del mes`}
        {premioN > 0 ? ", y del premio no remunerativo, que es un monto fijo y no depende de las horas trabajadas" : ""}.
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 46, fontSize: 11 }}>
        <div style={{ textAlign: "center" }}>__________________________<br />Entregó</div>
        <div style={{ textAlign: "center" }}>__________________________<br />Recibí conforme</div>
      </div>
    </div>
  );
}

// RECIBO DEL DÍA TRABAJADO PAGADO EN MANO (Nicolas, 09/12/2026; ver domain/reciboDia.ts). Lo que se paga hoy, lo
// acumulado del mes en días pagados, el acuerdo con la persona (blanco y negro) y la firma y aclaración del empleado.
type FilaDia = { dias: string[]; fechaPago: string; blanco: number; negro: number; total: number; esEste: boolean };
const diaCorto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const montoONada = (v?: number) => (Number(v || 0) > 0 ? money(Number(v)) : "—");

export function ReciboDiaDocument({
  employee, company, logo, periodo, este, filas, acumulado, acuerdo, horasDe, medio, notas,
}: {
  employee: ReciboEmployee;
  company: ReciboCompany;
  logo?: string;
  periodo: string;
  este: FilaDia;
  filas: FilaDia[];
  acumulado: { blanco: number; negro: number; total: number };
  acuerdo: { modalidad: string; renglones: Array<{ concepto: string; blanco?: number; negro?: number }> };
  horasDe: (dia: string) => number;
  medio?: string;
  notas?: string;
}) {
  const horas = (dias: string[]) => Math.round(dias.reduce((a, d) => a + Number(horasDe(d) || 0), 0) * 100) / 100;
  const hayBlanco = filas.some((f) => f.blanco > 0) || acuerdo.renglones.some((r) => Number(r.blanco || 0) > 0);
  const hayNegro = filas.some((f) => f.negro > 0) || acuerdo.renglones.some((r) => Number(r.negro || 0) > 0);
  const variosEnElMes = filas.length > 1;
  const h2: React.CSSProperties = { fontSize: 12, fontWeight: 800, margin: "12px 0 4px" };
  return (
    <div data-recibo-dia style={{ fontFamily: "Arial, sans-serif", color: "#111", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
        {logo ? <img src={logo} alt="logo" style={{ height: 54, objectFit: "contain" }} /> : null}
        <div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{company.name}</div>
          {company.taxId ? <div style={{ fontSize: 11 }}>CUIT {company.taxId}</div> : null}
          {company.domicilio ? <div style={{ fontSize: 11 }}>{company.domicilio}</div> : null}
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right", fontSize: 11 }}>
          <div style={{ fontWeight: 800, fontSize: 13 }}>RECIBO DE PAGO · {este.dias.length === 1 ? "DÍA TRABAJADO" : "DÍAS TRABAJADOS"}</div>
          <div>Fecha de pago: <strong>{formatDateDisplay(este.fechaPago)}</strong></div>
          <div>Período: <strong>{monthTitle(periodo)}</strong></div>
        </div>
      </div>

      <table style={box}>
        <tbody>
          <tr>
            <td style={lbl}>Apellido y nombre</td><td style={cell}>{employee.name}</td>
            <td style={lbl}>Legajo</td><td style={cell}>{employee.legajo || "—"}</td>
          </tr>
          <tr>
            <td style={lbl}>CUIL</td><td style={cell}>{employee.cuil || "—"}</td>
            <td style={lbl}>Categoría</td><td style={cell}>{employee.category || "—"}</td>
          </tr>
        </tbody>
      </table>

      <div style={h2}>Acuerdo con el empleado · {acuerdo.modalidad}</div>
      <table style={box}>
        <tbody>
          <tr>
            <td style={lbl}>Concepto</td>
            <td style={{ ...lbl, textAlign: "right" }}>Parte blanco</td>
            <td style={{ ...lbl, textAlign: "right" }}>Parte negro</td>
          </tr>
          {acuerdo.renglones.length === 0 ? (
            <tr><td style={cell} colSpan={3}>Sin acuerdo cargado en la ficha.</td></tr>
          ) : (
            acuerdo.renglones.map((r) => (
              <tr key={r.concepto}>
                <td style={cell}>{r.concepto}</td>
                <td style={right}>{montoONada(r.blanco)}</td>
                <td style={right}>{montoONada(r.negro)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div style={h2}>Este pago</div>
      <table style={box}>
        <tbody>
          <tr>
            <td style={lbl}>{este.dias.length === 1 ? "Día trabajado" : "Días trabajados"}</td>
            <td style={cell} colSpan={3}>{este.dias.map((d) => `${diaCorto(d)}/${d.slice(0, 4)}`).join(", ")} · {horas(este.dias)} h</td>
          </tr>
          {hayBlanco ? (<tr><td style={lbl}>Parte blanco</td><td style={right} colSpan={3}>{montoONada(este.blanco)}</td></tr>) : null}
          {hayNegro ? (<tr><td style={lbl}>Parte negro</td><td style={right} colSpan={3}>{montoONada(este.negro)}</td></tr>) : null}
          {medio ? (<tr><td style={lbl}>Medio de pago</td><td style={cell} colSpan={3}>{medio}</td></tr>) : null}
          <tr>
            <td style={lbl}>TOTAL PAGADO</td>
            <td style={{ ...right, fontWeight: 800, fontSize: 14 }} colSpan={3}>{money(este.total)}</td>
          </tr>
          <tr><td style={cell} colSpan={4}>Son: <strong>{numeroALetras(este.total)}</strong></td></tr>
          {notas ? (<tr><td style={lbl}>Notas</td><td style={cell} colSpan={3}>{notas}</td></tr>) : null}
        </tbody>
      </table>

      {variosEnElMes ? (
        <>
          <div style={h2}>Días pagados en {monthTitle(periodo)} (acumulado)</div>
          <table style={box}>
            <tbody>
              <tr>
                <td style={lbl}>Fecha de pago</td>
                <td style={lbl}>Días</td>
                <td style={{ ...lbl, textAlign: "right" }}>Horas</td>
                {hayBlanco ? <td style={{ ...lbl, textAlign: "right" }}>Blanco</td> : null}
                {hayNegro ? <td style={{ ...lbl, textAlign: "right" }}>Negro</td> : null}
                <td style={{ ...lbl, textAlign: "right" }}>Total</td>
              </tr>
              {filas.map((f) => (
                <tr key={`${f.fechaPago}|${f.dias.join(",")}`} style={f.esEste ? { fontWeight: 800, background: "#fffbe6" } : undefined}>
                  <td style={cell}>{formatDateDisplay(f.fechaPago)}{f.esEste ? " (este)" : ""}</td>
                  <td style={cell}>{f.dias.map(diaCorto).join(", ")}</td>
                  <td style={right}>{horas(f.dias)}</td>
                  {hayBlanco ? <td style={right}>{montoONada(f.blanco)}</td> : null}
                  {hayNegro ? <td style={right}>{montoONada(f.negro)}</td> : null}
                  <td style={right}>{money(f.total)}</td>
                </tr>
              ))}
              <tr>
                <td style={lbl} colSpan={2}>ACUMULADO DEL MES</td>
                <td style={{ ...right, fontWeight: 800 }}>{horas(filas.flatMap((f) => f.dias))}</td>
                {hayBlanco ? <td style={{ ...right, fontWeight: 800 }}>{montoONada(acumulado.blanco)}</td> : null}
                {hayNegro ? <td style={{ ...right, fontWeight: 800 }}>{montoONada(acumulado.negro)}</td> : null}
                <td style={{ ...right, fontWeight: 800 }}>{money(acumulado.total)}</td>
              </tr>
            </tbody>
          </table>
        </>
      ) : null}

      <div style={{ fontSize: 11, marginTop: 12 }}>
        Recibí de <strong>{company.name}</strong> la suma de <strong>{money(este.total)}</strong> ({numeroALetras(este.total)}) en
        concepto de pago {este.dias.length === 1 ? "del día trabajado" : "de los días trabajados"} detallado{este.dias.length === 1 ? "" : "s"} arriba
        {variosEnElMes ? `, con lo que llevo cobrado en días pagados de ${monthTitle(periodo)} un total de ${money(acumulado.total)}` : ""}.
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", gap: 24, marginTop: 56, fontSize: 11 }}>
        <div style={{ textAlign: "center", flex: 1 }}>______________________________<br />Firma del empleado</div>
        <div style={{ textAlign: "center", flex: 1 }}>______________________________<br />Aclaración</div>
        <div style={{ textAlign: "center", flex: 1 }}>______________________________<br />Entregó (por la empresa)</div>
      </div>
    </div>
  );
}
