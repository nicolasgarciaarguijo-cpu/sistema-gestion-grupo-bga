import { ANCHO_FICHA } from "../ui/anchoFicha";
import React, { useState } from "react";
import { cobraNegroFijo, DIAS_BASE_NEGRO, valorDiarioNegro } from "../domain/recibo";
import { InterruptorPrecarga } from "../ui/InterruptorPrecarga";
import { styles } from "../ui/styles";
import {
  Panel,
  ButtonLike,
  Field,
  FileDropButton,
  MiniMetric,
  Semaforo,
  SemaforoResumen,
  TwoCol,
  AmountInput,
  MONEY_OUT_COLOR,
  QuickMenu,
  QuickMenuTitle,
  QuickMenuSep,
  quickMenuItem,
} from "../ui/primitives";
import {
  usePlanillaWidths, planillaWrap, planillaTable, colLabel, colDato, colFlexible,
  thEsquina, thColumna, thFlexible, tdNombre, tdDato, tdFlexible, PlanillaManija,
  inputCelda, inputCeldaDerecha, focoCelda,
} from "../ui/planilla";
import { money, pct, localMonthKey, formatDateDisplay } from "../lib/format";
import { PERSONAL_PROVISION_KINDS } from "../domain/types";
import {
  TERMINATION_REASON_OPTIONS,
  employedYears,
  terminationReasonLabel,
} from "../domain/employeeStatus";
import type { CompanyName } from "../domain/types";
import { computeMonthAttendance, dayHoursTotal, deriveConvenioHours, horasTrabajadasEnMes, reflejarHorario } from "../domain/attendance";
import { reglasDeLiquidacion } from "../domain/reglasLiquidacion";
import type { DayAttendance } from "../domain/attendance";
import { esFinDeSemana, mapaDeFeriados } from "../domain/feriadosArgentina";

import NumInput from "../ui/NumInput";
import { CategoriasInternas, CategoriasDelEmpleado, ListosParaAumento } from "./CategoriasInternas";
import { Organigrama } from "./Organigrama";
import { categoriaPrincipal, etiquetaCategoria } from "../domain/categoriasEmpleado";
import { isEmployeeActive } from "../domain/employeeStatus";
import { getScaleForCategory } from "../domain/scale";
import { valorHoraImputado } from "../domain/payroll";
import type { CategoriaEmpleado } from "../domain/categoriasEmpleado";
import type { GrupoTrabajo, TipoTarea } from "../domain/organizacionDiaria";
type PersonalTabProps = {
  employees: any[];
  onPayrollMonthReport: (month: string, employeeIds?: number[]) => void;
  // Recibo oficial (PDF del estudio) y pago de haberes del mes en el cash flow.
  onCargarReciboOficial: (employee: any, month: string, file: File | null) => void;
  setPayrollHaberes: (employeeId: number, month: string, patch: any) => void;
  // Ficha de pago de haberes de la persona (recibo oficial, pagos, comprobantes, saldo).
  onFichaPagoHaberes?: (employee: any) => void;
  // PAGOS A CUENTA del mes (Nicolas, 11/11/2026): lo ya pagado del periodo desde la ficha de haberes (tambien lo pagado
  // con la caja chica de otro) y lo que le resta cobrar. Solo se muestra: el descuento ya esta en la ficha de haberes.
  pagosACuentaDelMes?: (employeeId: number, mes: string) => null | {
    pagos: Array<{ id: number; date: string; amount: number; administration: string; cuenta: string }>;
    corresponde: number;
    pagado: number;
    saldo: number;
  };
  precargaAuto?: boolean;
  onPrecargaAuto?: (activa: boolean) => void;
  onContarHorasMes?: (employeeId: number) => void;
  visibleEmployees: any[];
  formerEmployees: any[];
  selectedEmployee: any;
  selectedEmployeeId: any;
  employeeBaseConfig: any;
  payrollMonth: any;
  newEmployeeDraft: any;
  employeeProvisionModal: any;
  employeeDocumentModal: any;
  stockPersonalItems: any[];
  personalReminders: any[];
  scaleRows: any[];
  isEmployeeSetupModalOpen: any;
  uploadMessage: any;
  COMPANY_OPTIONS: any[];
  CATEGORY_OPTIONS: readonly any[];
  companyCategoryCostRows: any;
  canAccessCompany: any;
  totalCompanyPayroll: any;
  employeesSortedByPay: any[];
  attendanceMonthData: any;
  shiftMonthKey: any;
  getCompanyMeta: (company: CompanyName) => any;
  getAttendanceRecord: any;
  getAttendanceSummary: any;
  getCurrentPayroll: any;
  getEmployeeDocumentState: any;
  getEmployeeDocumentSummary: any;
  getEmployeePayrollSummary: any;
  // Costo hora para COTIZAR: mes completo con la ultima escala vigente (no el del mes a medias).
  costoHoraDe?: (employee: any) => number;
  getEmployeeProvisionSummary: any;
  getEmployeeSemaphore: any;
  getScaleSemaphore: any;
  getStockPersonalItemForCompany: any;
  monthLabel: (month: string) => string;
  formatDateTimeDisplay: (dateText: any) => string;
  setEmployeeBaseConfig: any;
  setEmployeeDocumentModal: any;
  setEmployeeProvisionModal: any;
  setIsEmployeeSetupModalOpen: any;
  setNewEmployeeDraft: any;
  setPayrollMonth: any;
  setScaleRows: any;
  setSelectedEmployeeId: any;
  addEmployee: any;
  createEmployeeDocumentFromModal: any;
  createEmployeeProvisionFromModal: any;
  exportPersonalReport: any;
  exportReciboBlanco: any;
  exportReciboNegro: any;
  // Logo del recibo POR EMPRESA (cada empresa tiene el suyo). Clave = value de la empresa.
  companyReciboLogos: Record<string, string>;
  setCompanyReciboLogo: (companyValue: string, file: File | null) => void;
  handleAttendanceAttachment: any;
  handleEmployeeDocumentUpload: any;
  handleEmployeeProvisionUpload: any;
  handleScalePdfUpload: any;
  removeEmployee: any;
  terminateEmployee: any;
  reinstateEmployee: any;
  removeEmployeeDocument: any;
  removeEmployeeProvisionItem: any;
  saveEmployeePayrollMonth: any;
  syncLaborMarkersFromPersonal: any;
  updateAttendanceRecord: any;
  // Dia trabajado que se paga en mano (01/12/2026): abre el pago de ese dia y dice si ya esta pagado.
  onPagarDia?: (employeeId: number, dates: string[]) => void;
  pagoDeDia?: (employeeId: number, date: string) => { monto: number; fecha: string; cuentas: string; dias: number } | null;
  updateEmployeeDocument: any;
  updateEmployeeField: any;
  // Categorias internas (capacidades) y el catalogo de tareas de Fabricacion que dan.
  // Puestos y sectores de fabrica (el mismo bloque que en Fabricacion).
  puestosDePersona?: (employeeId: number) => React.ReactNode;
  categoriasInternas: CategoriaEmpleado[];
  tiposTarea: TipoTarea[];
  gruposTrabajo: GrupoTrabajo[];
  onGuardarCategoria: (c: CategoriaEmpleado) => void;
  onBorrarCategoria: (id: number) => void;
  escalonesInternos: string[];
  onGuardarEscalones: (escalones: string[], categorias?: CategoriaEmpleado[]) => void;
  nuevoId: () => number;
  updateEmployeePayrollManual: any;
  updateEmployeeProvisionItem: any;
};

// Sugerencias de categoria para el personal FUERA DE CONVENIO. No es una lista cerrada: el campo es
// texto libre (no sale de la escala del convenio), esto solo evita tipear lo de siempre.
const CATEGORIAS_FUERA_CONVENIO = [
  "Socio",
  "Socio gerente",
  "Administracion",
  "Encargado",
  "Jefe de obra",
  "Ventas",
];

// Los tipos de provision se guardan sin acento (son el valor del dato); en pantalla van acentuados.
const ETIQUETA_PROVISION: Record<string, string> = {
  EPP: "EPP",
  Insumos: "Insumos",
  Examenes: "Exámenes",
  Capacitaciones: "Capacitaciones",
};

// Renglon de desglose dentro de una tarjeta del resumen por empresa: rotulo a la izquierda, monto a
// la derecha. `sangria` es para los que cuelgan del renglon de arriba (blanco/negro, tipos de
// provision) y `separador` abre una linea de aire antes de cada pata del impacto.
function LineaResumen({
  label,
  value,
  sangria,
  fuerte,
  separador,
  color,
}: {
  label: string;
  value: string;
  sangria?: boolean;
  fuerte?: boolean;
  separador?: boolean;
  color?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 10,
        marginTop: separador ? 6 : 0,
        paddingLeft: sangria ? 10 : 0,
      }}
    >
      <span style={{ ...styles.muted, fontWeight: fuerte ? 700 : 400 }}>{label}</span>
      <span style={{ fontWeight: fuerte ? 700 : 400, color }}>{value}</span>
    </div>
  );
}

// Reglas de liquidacion a la vista. El texto sale de domain/reglasLiquidacion, que se arma con las
// mismas constantes del calculo: lo que se lee es lo que se liquida.
function ReglasLiquidacion({ config }: { config: any }) {
  const secciones = reglasDeLiquidacion({
    seniorityPctPerYear: config?.seniorityPctPerYear,
    unionPct: config?.unionPct,
    insurancePct: config?.insurancePct,
  });
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        gap: 12,
      }}
    >
      {secciones.map((s) => (
        <div key={s.titulo} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 12px" }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{s.titulo}</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5, color: "#334155" }}>
            {s.reglas.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function PersonalTab(props: PersonalTabProps) {
  // Categorias del gremio: las de la escala, de la que paga menos a la que paga mas (valor hora basico del mes).
  const valorGremio = (categoria: string) => Number(getScaleForCategory(props.scaleRows || [], categoria, props.payrollMonth || new Date().toISOString().slice(0, 7))?.baseHourly || 0);
  // Las del listado editable (Acceso → Listados del sistema), de la que paga menos a la que paga mas.
  const categoriasGremio = Array.from(new Set(((props.CATEGORY_OPTIONS || []) as string[]).map((c) => String(c).trim()).filter(Boolean)))
    .sort((a, b) => valorGremio(a) - valorGremio(b) || a.localeCompare(b));
  const {
    employees, onPayrollMonthReport, onCargarReciboOficial, setPayrollHaberes, onFichaPagoHaberes, pagosACuentaDelMes, precargaAuto = true, onPrecargaAuto, onContarHorasMes, visibleEmployees, formerEmployees, selectedEmployee, selectedEmployeeId,
    employeeBaseConfig, payrollMonth, newEmployeeDraft,
    employeeProvisionModal, employeeDocumentModal, stockPersonalItems, personalReminders, scaleRows,
    isEmployeeSetupModalOpen, uploadMessage, COMPANY_OPTIONS, CATEGORY_OPTIONS,
    companyCategoryCostRows, canAccessCompany, totalCompanyPayroll,
    employeesSortedByPay, attendanceMonthData, shiftMonthKey,
    getCompanyMeta, getAttendanceRecord, getAttendanceSummary, getCurrentPayroll,
    getEmployeeDocumentState, getEmployeeDocumentSummary, getEmployeePayrollSummary, costoHoraDe,
    getEmployeeProvisionSummary, getEmployeeSemaphore, getScaleSemaphore,
    getStockPersonalItemForCompany, monthLabel, formatDateTimeDisplay,
    setEmployeeBaseConfig, setEmployeeDocumentModal, setEmployeeProvisionModal,
    setIsEmployeeSetupModalOpen, setNewEmployeeDraft, setPayrollMonth, setScaleRows,
    setSelectedEmployeeId, addEmployee, createEmployeeDocumentFromModal,
    createEmployeeProvisionFromModal, exportPersonalReport, exportReciboBlanco, exportReciboNegro,
    companyReciboLogos, setCompanyReciboLogo, handleAttendanceAttachment,
    handleEmployeeDocumentUpload, handleEmployeeProvisionUpload, handleScalePdfUpload,
    removeEmployee, terminateEmployee, reinstateEmployee,
    removeEmployeeDocument, removeEmployeeProvisionItem,
    saveEmployeePayrollMonth, syncLaborMarkersFromPersonal, updateAttendanceRecord, onPagarDia, pagoDeDia,
    updateEmployeeDocument, updateEmployeeField, updateEmployeePayrollManual,
    puestosDePersona, categoriasInternas, tiposTarea, gruposTrabajo, onGuardarCategoria, onBorrarCategoria, escalonesInternos, onGuardarEscalones, nuevoId,
    updateEmployeeProvisionItem,
  } = props;
  // Escalas: se muestran las VIGENTES = la que rige este mes (la ultima cargada <= mes en curso, aunque
  // sea de un mes anterior por como venga la escala del sindicato) y todas las siguientes. Las viejas
  // se ocultan salvo que se pida verlas.
  const [showOldScales, setShowOldScales] = useState(false);
  // PAGAR VARIOS DIAS JUNTOS (01/12/2026): null = no se esta eligiendo; un Set = los dias tildados en el calendario.
  const [diasAPagar, setDiasAPagar] = useState<Set<string> | null>(null);
  // Mes del bloque "Liquidacion mensual". Arranca en el mes ANTERIOR: es el que se liquida.
  const [liqMonth, setLiqMonth] = useState<string>(() => shiftMonthKey(localMonthKey(), -1));
  // Empleados TILDADOS para el PDF. Arranca vacio: se eligen solo los que se quieren exportar, y el
  // "mes guardado" se les pide solo a ellos (pedido de Nicolas: no tener que guardar a todos).
  const [liqElegidos, setLiqElegidos] = useState<Set<number>>(() => new Set());
  const scaleMonthsSorted = Array.from(
    new Set((scaleRows as any[]).map((r) => r.month).filter(Boolean))
  ).sort() as string[];
  const curScaleMonth = (payrollMonth || "").slice(0, 7);
  const inForceMonths = scaleMonthsSorted.filter((m) => m <= curScaleMonth);
  const vigenteFromMonth = inForceMonths.length
    ? inForceMonths[inForceMonths.length - 1]
    : scaleMonthsSorted[0] || curScaleMonth;
  // Capacidad horaria de la dotacion visible (anual). Nominales = horas teoricas; productivas =
  // nominales menos feriados y vacaciones (base para costo hora y futuras estadisticas).
  const workforceHours = (visibleEmployees as any[]).reduce(
    (acc, emp) => {
      const s = getEmployeePayrollSummary(emp);
      acc.nominal += Number(s.annualBaseHours || 0);
      acc.productive += Number(s.productiveAnnualHours || 0);
      return acc;
    },
    { nominal: 0, productive: 0 }
  );
  const workforceProductivityPct =
    workforceHours.nominal > 0 ? (workforceHours.productive / workforceHours.nominal) * 100 : 0;
  const nfHours = (n: number) => Math.round(n).toLocaleString("es-AR");
  const anchosNomina = usePlanillaWidths("personal.nomina", { label: 280, col: 116, colCompact: 88 });
  const [menuNomina, setMenuNomina] = useState<null | { x: number; y: number; id: number }>(null);
  const [menuBajas, setMenuBajas] = useState<null | { x: number; y: number; id: number }>(null);
  const anchosBajas = usePlanillaWidths("personal.bajas", { label: 280, col: 116, colCompact: 88 });
  // Borrador de la baja: se pide fecha y motivo antes de sacar a nadie de la nomina.
  const [bajaDraft, setBajaDraft] = useState<null | {
    id: number;
    name: string;
    date: string;
    reason: string;
    notes: string;
  }>(null);
  const anchosRecordatorios = usePlanillaWidths("personal.recordatorios", { label: 260, col: 130, colCompact: 100 });
  const anchosCategorias = usePlanillaWidths("personal.categorias", { label: 260, col: 116, colCompact: 88 });
  const anchosEscalas = usePlanillaWidths("personal.escalas", { label: 220, col: 116, colCompact: 88 });

  // La nomina se lee SEPARADA POR EMPRESA (pedido de Nicolas): una sola lista mezclada no dejaba ver
  // cuanta gente tiene cada una. Se respeta el orden por sueldo dentro de cada grupo.
  const empleadosPorEmpresa = COMPANY_OPTIONS.filter((c: any) => c.value && c.value !== "General")
    .map((c: any) => {
      const meta = getCompanyMeta(c.value);
      return {
        company: c.value,
        short: meta.short || c.value,
        primary: meta.primary,
        soft: meta.soft,
        items: employeesSortedByPay.filter((e: any) => e.company === c.value),
      };
    })
    .filter((g: any) => g.items.length > 0);

  return (
        <div style={styles.personalStack}>
          {/* BAJAS QUE SIGUEN EN EL RELOJ (Nicolas, 2026-10-17): ocupan lugar en el equipo y no deberian.
              El sync del reloj anota quien esta dado de alta; la persona con baja hay que retirarla del equipo. */}
          {(() => {
            const enRelojConBaja = (formerEmployees || []).filter((e: any) => e.reloj?.userId);
            if (enRelojConBaja.length === 0) return null;
            return (
              <div style={{ order: 0, gridColumn: "1 / -1", border: "1px solid #fdba74", background: "#fff7ed", borderRadius: 10, padding: "10px 14px", color: "#7c2d12", fontSize: 13 }}>
                <strong>⚠ Hay {enRelojConBaja.length === 1 ? "una persona dada de baja que sigue" : `${enRelojConBaja.length} personas dadas de baja que siguen`} en el reloj de asistencia.</strong>{" "}
                Retiralas del equipo para que no ocupen lugar ni puedan fichar:{" "}
                {enRelojConBaja.map((e: any) => `${e.name} (n.º ${e.reloj.userId} en el reloj)`).join(", ")}.
                <span style={{ color: "#9a3412" }}> El aviso se va solo en la próxima sincronización, cuando ya no figuren en el reloj.</span>
              </div>
            );
          })()}
          {/* Alta de la baja: fecha y motivo. Sin fecha no hay baja (es la que define de que mes en
              adelante deja de pesar en la nomina). */}
          {bajaDraft && (
            <div
              style={styles.modalBackdrop}
              onClick={() => setBajaDraft(null)}
            >
              <div
                style={styles.employeeSetupModal}
                onClick={(ev) => ev.stopPropagation()}
              >
                <Panel title={`Dar de baja a ${bajaDraft.name}`} span="full">
                  <div style={styles.muted}>
                    No se borra nada: el empleado sale de la nómina y pasa a la sección
                    “Bajas” con su ficha, su asistencia y sus liquidaciones. Hasta el mes de la
                    baja inclusive sigue contando en el costo de ese mes.
                  </div>
                  {(() => {
                    const emp = (employees || []).find((e: any) => e.id === bajaDraft.id);
                    return emp?.reloj?.userId ? (
                      <div style={{ marginTop: 8, color: "#b45309", fontWeight: 700, fontSize: 13 }}>
                        ⚠ Está dado de alta en el reloj (n.º {emp.reloj.userId}): después de la baja, retiralo del equipo.
                      </div>
                    ) : null;
                  })()}
                  <TwoCol>
                    <Field label="Fecha de baja">
                      <input
                        type="date" min="2015-01-01" max="2100-12-31"
                        style={styles.input}
                        value={bajaDraft.date}
                        onChange={(e) =>
                          setBajaDraft((d) => (d ? { ...d, date: e.target.value } : d))
                        }
                      />
                    </Field>
                    <Field label="Motivo">
                      <select
                        style={styles.input}
                        value={bajaDraft.reason}
                        onChange={(e) =>
                          setBajaDraft((d) => (d ? { ...d, reason: e.target.value } : d))
                        }
                      >
                        {TERMINATION_REASON_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </TwoCol>
                  <Field label="Observaciones (opcional)">
                    <input
                      style={styles.input}
                      value={bajaDraft.notes}
                      placeholder="Preaviso, liquidación final, telegrama, etc."
                      onChange={(e) =>
                        setBajaDraft((d) => (d ? { ...d, notes: e.target.value } : d))
                      }
                    />
                  </Field>
                  <div style={{ ...styles.inlineActions, marginTop: 12 }}>
                    <ButtonLike
                      onClick={() => {
                        terminateEmployee(bajaDraft.id, {
                          date: bajaDraft.date,
                          reason: bajaDraft.reason,
                          notes: bajaDraft.notes,
                        });
                        setBajaDraft(null);
                      }}
                      disabled={!bajaDraft.date}
                    >
                      Confirmar baja
                    </ButtonLike>
                    <ButtonLike onClick={() => setBajaDraft(null)}>Cancelar</ButtonLike>
                  </div>
                  {!bajaDraft.date && (
                    <div style={{ ...styles.muted, fontSize: 12, marginTop: 6 }}>
                      Cargá la fecha de baja.
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          )}

          {(
          <div style={{ order: 1, gridColumn: "1 / -1" }}>
          {(() => {
            let rojo = 0;
            let amarillo = 0;
            let verde = 0;
            employeesSortedByPay.forEach((employee) => {
              const level = getEmployeeSemaphore(employee).level;
              if (level === "rojo") rojo += 1;
              else if (level === "amarillo") amarillo += 1;
              else verde += 1;
            });
            return (
              <Panel span="full" title="Semaforo de personal">
                <SemaforoResumen
                  items={[
                    { level: "verde", label: "Fichas completas", value: String(verde) },
                    { level: "amarillo", label: "Documentacion por vencer", value: String(amarillo) },
                    { level: "rojo", label: "Falta info / vencidos", value: String(rojo) },
                  ]}
                />
              </Panel>
            );
          })()}
          </div>
          )}

          <div style={{ order: 2, gridColumn: "1 / -1" }}>
          <Panel
            title="Resumen por empresa"
            span="full"
            actions={
              <div style={styles.inlineActions}>
                <ButtonLike onClick={() => exportPersonalReport("General")} secondary>
                  Reporte general
                </ButtonLike>
                {COMPANY_OPTIONS.filter((company) => canAccessCompany(company.value)).map((company) => (
                  <ButtonLike
                    key={`personal-report-${company.value}`}
                    onClick={() => exportPersonalReport(company.value)}
                    secondary
                  >
                    Reporte {company.short}
                  </ButtonLike>
                ))}
                <ButtonLike onClick={anchosNomina.toggleCompacto} secondary>
                  {anchosNomina.esCompacto ? "Ancho normal" : "Compacto"}
                </ButtonLike>
              </div>
            }
          >
            <div style={styles.metricGrid}>
              {totalCompanyPayroll.map((row: any) => {
                const meta = getCompanyMeta(row.company);
                const porTipo = row.provisionesPorTipo || {};
                const tiposConCosto = PERSONAL_PROVISION_KINDS.filter(
                  (kind) => Number(porTipo[kind] || 0) > 0
                );
                // Desglose por concepto: solo se muestran los que tienen monto, para no llenar de ceros.
                const salDet = row.salariosDetalle || {};
                const salLineas = (
                  [
                    ["normal", "Normal"],
                    ["feriado", "Feriado"],
                    ["extra50", "Extra 50%"],
                    ["extra100", "Extra 100%"],
                    ["nocturnas", "Nocturnas"],
                    ["antiguedad", "Antigüedad"],
                    ["presentismo", "Presentismo"],
                    ["premios", "Premio blanco"],
                    ["noRem", "No remunerativo"],
                    ["aguinaldo", "Aguinaldo (base)"],
                    ["acordadoYOtros", "Sueldo acordado / otros"],
                  ] as Array<[string, string]>
                ).filter(([k]) => Math.abs(Number(salDet[k] || 0)) >= 0.005);
                const negroDet = row.negroDetalle || {};
                const negroLineas = (
                  [
                    ["acuerdo", "Acuerdo / sueldo negro"],
                    ["premio", "Premio negro"],
                    ["aguinaldo", "Aguinaldo negro"],
                  ] as Array<[string, string]>
                ).filter(([k]) => Number(negroDet[k] || 0) > 0.005);
                const cargasDet = row.cargasDetalle || {};
                const cargasLineas = (
                  [
                    ["contribuciones", "Contribuciones patronales"],
                    ["seguro", "Seguro"],
                    ["aguinaldo", "Cargas del aguinaldo"],
                  ] as Array<[string, string]>
                ).filter(([k]) => Number(cargasDet[k] || 0) > 0.005);
                const subLinea = (key: string, label: string, val: number, color?: string) => (
                  <div
                    key={key}
                    style={{ display: "flex", justifyContent: "space-between", gap: 10, paddingLeft: 22 }}
                  >
                    <span style={{ ...styles.muted, fontSize: 11 }}>{label}</span>
                    <span style={{ fontSize: 11, color }}>{money(val)}</span>
                  </div>
                );
                return (
                  <div key={row.company} style={{ ...styles.metric, borderColor: meta.primary, background: meta.soft }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                      <span style={{ fontWeight: 800, color: meta.primary }}>{row.label}</span>
                      <span style={styles.muted}>
                        {row.headcount} {row.headcount === 1 ? "empleado" : "empleados"}
                      </span>
                    </div>
                    <div style={styles.muted}>Total neto</div>
                    <div style={{ fontWeight: 700 }}>{money(row.totalNet)}</div>

                    <LineaResumen label="Salarios" value={money(row.salarios)} fuerte separador />
                    <LineaResumen label="Blanco" value={money(row.salariosWhite)} sangria />
                    {salLineas.map(([k, label]) => subLinea(`${row.company}-sal-${k}`, label, Number(salDet[k] || 0)))}
                    <LineaResumen
                      label="Negro"
                      value={money(row.salariosBlack)}
                      sangria
                      color={MONEY_OUT_COLOR}
                    />
                    {negroLineas.map(([k, label]) =>
                      subLinea(`${row.company}-neg-${k}`, label, Number(negroDet[k] || 0), MONEY_OUT_COLOR)
                    )}

                    <LineaResumen label="Cargas sociales" value={money(row.cargasSociales)} fuerte separador />
                    {cargasLineas.map(([k, label]) => subLinea(`${row.company}-car-${k}`, label, Number(cargasDet[k] || 0)))}

                    <LineaResumen
                      label="Exámenes, EPP y capacitaciones"
                      value={money(row.provisiones)}
                      fuerte
                      separador
                    />
                    {tiposConCosto.length === 0 ? (
                      <div style={{ ...styles.muted, paddingLeft: 10 }}>Sin provisiones cargadas.</div>
                    ) : (
                      tiposConCosto.map((kind) => (
                        <LineaResumen
                          key={`${row.company}-prov-${kind}`}
                          label={ETIQUETA_PROVISION[kind]}
                          value={money(Number(porTipo[kind] || 0))}
                          sangria
                        />
                      ))
                    )}

                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 6, borderTop: "1px solid rgba(0,0,0,0.12)", paddingTop: 4 }}>
                      <span style={{ ...styles.muted, fontWeight: 700 }}>Impacto total</span>
                      <span style={{ fontWeight: 800 }}>{money(row.totalImpact)}</span>
                    </div>
                    <div style={{ ...styles.muted, fontSize: 11 }}>
                      Blanco {money(row.totalWhite)} · Negro {money(row.totalBlack)}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={styles.sectionHeader}>Capacidad horaria de la dotación</div>
              <div style={styles.metricGrid}>
                <MiniMetric label="Horas nominales / año" value={nfHours(workforceHours.nominal)} />
                <MiniMetric label="Horas productivas / año" value={nfHours(workforceHours.productive)} />
                <MiniMetric
                  label="No productivas (feriados+vac.)"
                  value={nfHours(workforceHours.nominal - workforceHours.productive)}
                />
                <MiniMetric label="Productividad" value={pct(workforceProductivityPct)} />
              </div>
          </Panel>
          </div>

          {(
          <div style={{ order: 3, gridColumn: "1 / -1" }}>
          <Panel title="Empleados" span="full">
            <div style={{ ...planillaWrap, ...anchosNomina.vars }}>
            <table className="planilla" style={planillaTable}>
              {/* Antes la ultima columna metia asistencia, documentacion, las cuatro provisiones,
                  categoria, antiguedad, ingreso, impacto y empresa en un solo renglon: no se leia
                  nada. Ahora cada cosa tiene su columna, y la empresa pasa al encabezado de grupo. */}
              <colgroup>
                <col style={colLabel} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colFlexible} />
                <col style={colAcciones} />
              </colgroup>
              <thead>
                <tr>
                  <th style={thEsquina}>
                    Empleado
                    <PlanillaManija
                      onMouseDown={(ev) => anchosNomina.startResize(ev, "label")}
                      onDoubleClick={anchosNomina.resetLabel}
                    />
                  </th>
                  <th style={{ ...thColumna, textAlign: "right" }} title="El valor hora con que se pagan las horas en la liquidación del mes (sin extras ni recargos)">
                    Valor hora
                  </th>
                  <th style={{ ...thColumna, textAlign: "right" }}>
                    Hs mes
                    <PlanillaManija
                      onMouseDown={(ev) => anchosNomina.startResize(ev, "col")}
                      onDoubleClick={anchosNomina.resetCol}
                    />
                  </th>
                  <th style={{ ...thColumna, textAlign: "right" }}>Bruto</th>
                  <th style={{ ...thColumna, textAlign: "right" }}>Neto</th>
                  <th style={{ ...thColumna, textAlign: "right" }}>Costo hora real</th>
                  <th style={thColumna}>Categoría</th>
                  <th style={thColumna}>Asistencia</th>
                  <th style={thColumna}>Documentación</th>
                  <th style={thColumna}>EPP · insumos</th>
                  <th style={thFlexible}>Impacto mensual</th>
                  <th style={thAcciones} />
                </tr>
              </thead>
              <tbody>
                {empleadosPorEmpresa.map((grupo) => (
                  <React.Fragment key={`grupo-${grupo.company}`}>
                    <tr>
                      <td colSpan={12} style={styles.sectionCell}>
                        <div
                          style={{
                            ...styles.sectionHeader,
                            background: grupo.soft,
                            color: grupo.primary,
                            borderColor: grupo.primary,
                          }}
                        >
                          {grupo.short} · {grupo.company}
                          <span style={{ fontWeight: 400, marginLeft: 8 }}>
                            {grupo.items.length} {grupo.items.length === 1 ? "empleado" : "empleados"}
                          </span>
                        </div>
                      </td>
                    </tr>
                    {grupo.items.map((employee: any) => {
                  const meta = getCompanyMeta(employee.company);
                  const att = getAttendanceSummary(employee);
                  const docs = getEmployeeDocumentSummary(employee);
                  const salary = getEmployeePayrollSummary(employee);
                  const toneStyle =
                    att.tone === "green"
                      ? styles.statusGreen
                      : att.tone === "red"
                      ? styles.statusRed
                      : att.tone === "yellow"
                      ? styles.statusYellow
                      : att.tone === "blue"
                      ? styles.statusBlue
                      : styles.statusGray;
                  const docsStyle =
                    docs.tone === "green"
                      ? styles.statusGreen
                      : docs.tone === "yellow"
                      ? styles.statusYellow
                      : styles.statusRed;
                  const payroll = getCurrentPayroll(employee);
                  return (
                    <tr
                      key={employee.id}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        setMenuNomina({ x: ev.clientX, y: ev.clientY, id: employee.id });
                      }}
                      title="Click derecho: abrir la ficha del empleado"
                    >
                      <td
                        style={{ ...tdNombre, fontWeight: 400, boxShadow: `inset 4px 0 0 ${meta.primary}` }}
                        title={`${employee.name} · legajo ${employee.legajo}`}
                      >
                        {(() => {
                          const se = getEmployeeSemaphore(employee);
                          return (
                            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <Semaforo level={se.level} size={10} title={se.label} />
                              <span style={{ display: "inline-flex", flexDirection: "column", minWidth: 0 }}>
                                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {employee.name}
                                </span>
                                <span style={{ ...styles.muted, fontSize: 11 }}>
                                  {employee.legajo} · {se.label}
                                </span>
                              </span>
                            </span>
                          );
                        })()}
                      </td>
                      {(() => {
                        // Valor hora que se imputa (17/12/2026): el mismo que usa la liquidacion.
                        const vh = valorHoraImputado(employee, salary.scale);
                        return (
                          <td style={{ ...tdDato, textAlign: "right" }} title={vh.origen}>
                            {vh.valor === null ? (
                              <span style={{ ...styles.muted, fontSize: 11 }}>—</span>
                            ) : (
                              <span
                                data-valor-hora={employee.id}
                                style={{
                                  display: "inline-block",
                                  padding: "2px 6px",
                                  borderRadius: 6,
                                  border: `1px solid ${vh.falta ? "#dc2626" : "#cbd5e1"}`,
                                  background: vh.falta ? "#fef2f2" : "#f8fafc",
                                  color: vh.falta ? "#dc2626" : "#0f172a",
                                  fontWeight: 600,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {vh.falta ? "⚠ " : ""}
                                {money(vh.valor)}
                              </span>
                            )}
                            <div style={{ ...styles.muted, fontSize: 9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {vh.valor === null ? "no va por hora" : vh.origen.startsWith("Escala") ? "escala" : vh.falta ? "sin escala" : "manual"}
                            </div>
                          </td>
                        );
                      })()}
                      <td style={{ ...tdDato, textAlign: "right" }}>
                        {Number(
                          (
                            payroll.normalHours +
                            payroll.extra50Hours +
                            payroll.extra100Hours +
                            Number(payroll.holidayWorkedHours || 0)
                          ).toFixed(2)
                        )}
                      </td>
                      <td style={{ ...tdDato, textAlign: "right" }}>
                        {money(
                          employee.employmentType === "temporal"
                            ? Number(employee.agreedSalary || 0)
                            : employee.employmentType === "fuera_convenio"
                            ? Number(employee.agreedWhite || 0) + Number(employee.agreedBlack || 0)
                            : salary.totalGross
                        )}
                      </td>
                      <td style={{ ...tdDato, textAlign: "right", fontWeight: 600 }}>
                        {money(
                          employee.employmentType === "temporal"
                            ? Number(employee.agreedSalary || 0)
                            : employee.employmentType === "fuera_convenio"
                            ? Number(employee.agreedWhite || 0) + Number(employee.agreedBlack || 0)
                            : salary.netSalary
                        )}
                      </td>
                      <td style={{ ...tdDato, textAlign: "right", fontWeight: 700 }}>{money(costoHoraDe ? costoHoraDe(employee) : salary.hourlyCost)}</td>
                      <td style={{ ...tdDato, color: "#64748b", fontSize: 11 }}>
                        {employee.category}
                        <div style={{ ...styles.muted, fontSize: 10 }}>
                          {employee.seniorityYears} años
                          {employee.hireDate ? ` · desde ${formatDateDisplay(employee.hireDate)}` : ""}
                        </div>
                      </td>
                      <td style={tdDato}>
                        <span style={{ ...styles.statusPill, ...toneStyle }}>{att.label}</span>
                      </td>
                      <td style={tdDato}>
                        <span style={{ ...styles.statusPill, ...docsStyle }}>{docs.label}</span>
                      </td>
                      <td style={tdDato}>
                        <span style={{ display: "inline-flex", gap: 3, flexWrap: "wrap" }}>
                          {PERSONAL_PROVISION_KINDS.map((k) => {
                            const prov = getEmployeeProvisionSummary(employee, k);
                            const provStyle =
                              prov.tone === "green"
                                ? styles.statusGreen
                                : prov.tone === "yellow"
                                ? styles.statusYellow
                                : styles.statusRed;
                            return (
                              <span
                                key={k}
                                style={{ ...styles.statusPill, ...provStyle, fontSize: 9, padding: "1px 5px" }}
                                title={`${k}: ${prov.label}`}
                              >
                                {k.slice(0, 3)}
                              </span>
                            );
                          })}
                        </span>
                      </td>
                      <td style={{ ...tdFlexible, color: "#64748b" }}>
                        {money(employee.employmentType === "temporal" ? 0 : salary.employerImpact)}
                        {Number(salary.blackImpact || 0) > 0 && (
                          <span style={{ color: MONEY_OUT_COLOR }}>
                            {" + "}
                            {money(Number(salary.blackImpact || 0))} negro
                          </span>
                        )}
                      </td>
                      <AccionesFila
                        tituloEditar={selectedEmployeeId === employee.id ? "Cerrar ficha" : "Abrir ficha de personal"}
                        onEditar={() => setSelectedEmployeeId(selectedEmployeeId === employee.id ? null : employee.id)}
                        onBorrar={() => {
                          if (
                            window.confirm(
                              `¿Borrar el registro de ${employee.name}? Se pierden ficha, asistencia y liquidaciones. Si dejó de trabajar, usá "Dar de baja".`
                            )
                          )
                            removeEmployee(employee.id);
                        }}
                      />
                    </tr>
                  );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            </div>
            {menuNomina && (() => {
              const emp = employeesSortedByPay.find((x: any) => x.id === menuNomina.id);
              const cerrar = () => setMenuNomina(null);
              if (!emp) return null;
              return (
                <QuickMenu x={menuNomina.x} y={menuNomina.y} onClose={cerrar}>
                  <QuickMenuTitle>{emp.name || "empleado"} · legajo {emp.legajo}</QuickMenuTitle>
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      setSelectedEmployeeId(selectedEmployeeId === emp.id ? null : emp.id);
                      cerrar();
                    }}
                  >
                    {selectedEmployeeId === emp.id ? "Cerrar ficha" : "Abrir ficha de personal"}
                  </button>
                  {onFichaPagoHaberes && (
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        onFichaPagoHaberes(emp);
                        cerrar();
                      }}
                    >
                      💵 Ficha de pago de haberes
                    </button>
                  )}
                  <QuickMenuSep />
                  {/* A fin de mes hay que corroborar recibo por recibo: desde la nomina se imprimen
                      sin tener que abrir y cerrar la ficha de cada uno. */}
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      exportReciboBlanco(emp);
                      cerrar();
                    }}
                  >
                    Recibo blanco
                  </button>
                  <button
                    style={quickMenuItem}
                    onClick={() => {
                      exportReciboNegro(emp);
                      cerrar();
                    }}
                  >
                    Recibo negro
                  </button>
                  <QuickMenuSep />
                  {/* Baja: el empleado NO se borra. Sale de la nomina y pasa a "Bajas" con su ficha,
                      su asistencia y sus liquidaciones. Se puede reincorporar cuando haga falta. */}
                  <button
                    style={{ ...quickMenuItem, color: "#b45309" }}
                    onClick={() => {
                      setBajaDraft({
                        id: emp.id,
                        name: emp.name || "Empleado",
                        date: new Date().toISOString().slice(0, 10),
                        reason: "renuncia",
                        notes: "",
                      });
                      cerrar();
                    }}
                  >
                    Dar de baja…
                  </button>
                  <button
                    style={{ ...quickMenuItem, color: "#b91c1c" }}
                    onClick={() => {
                      if (
                        window.confirm(
                          `¿Borrar el registro de ${emp.name}? Se pierden ficha, asistencia y liquidaciones. Si dejó de trabajar, usá "Dar de baja".`
                        )
                      )
                        removeEmployee(emp.id);
                      cerrar();
                    }}
                  >
                    Borrar registro (no deja historial)
                  </button>
                </QuickMenu>
              );
            })()}
            <div style={styles.sectionHeader}>Alta de empleado</div>
                <div style={styles.muted}>
                  Carga rapida: empresa, legajo, nombre, categoria base y horas nominales. La
                  ficha completa se edita luego desde el boton Abrir.
                </div>
                <TwoCol>
                  <Field label="Empresa">
                    <select
                      style={styles.input}
                      value={newEmployeeDraft.company}
                      onChange={(e) =>
                        setNewEmployeeDraft((d: any) => ({ ...d, company: e.target.value }))
                      }
                    >
                      {COMPANY_OPTIONS.map((c: any) => (
                        <option key={c.value} value={c.value}>
                          {c.short || c.value}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Tipo de empleado">
                    <select
                      style={styles.input}
                      value={newEmployeeDraft.employmentType}
                      onChange={(e) =>
                        setNewEmployeeDraft((d: any) => ({ ...d, employmentType: e.target.value }))
                      }
                    >
                      <option value="convenio">Convenio (blanco, por escala)</option>
                      <option value="temporal">Temporal (negro, por acuerdo)</option>
                      <option value="fuera_convenio">Fuera de convenio (socio/administrativo)</option>
                    </select>
                  </Field>
                </TwoCol>
                <TwoCol>
                  <Field label="Nombre y apellido">
                    <input
                      style={styles.input}
                      value={newEmployeeDraft.name}
                      placeholder="Ej. Juan Pérez"
                      onChange={(e) =>
                        setNewEmployeeDraft((d: any) => ({ ...d, name: e.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Legajo (opcional)">
                    <input
                      style={styles.input}
                      value={newEmployeeDraft.legajo}
                      placeholder="Se asigna solo si lo dejás vacío"
                      onChange={(e) =>
                        setNewEmployeeDraft((d: any) => ({ ...d, legajo: e.target.value }))
                      }
                    />
                  </Field>
                </TwoCol>
                <TwoCol>
                  {newEmployeeDraft.employmentType === "convenio" ? (
                    <Field label="Categoría (escala)">
                      <input
                        style={styles.input}
                        list="categorias-alta"
                        value={newEmployeeDraft.category}
                        placeholder="Categoría del convenio"
                        onChange={(e) =>
                          setNewEmployeeDraft((d: any) => ({ ...d, category: e.target.value }))
                        }
                      />
                      <datalist id="categorias-alta">
                        {(CATEGORY_OPTIONS || []).map((c: any) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </Field>
                  ) : (
                    <Field label="Categoría">
                      <div style={{ ...styles.muted, fontSize: 12, paddingTop: 8 }}>
                        {newEmployeeDraft.employmentType === "temporal"
                          ? "Temporal: la categoría es \"Temporal\" (se acuerda el monto en la ficha)."
                          : "Fuera de convenio: la categoría se escribe libre en la ficha."}
                      </div>
                    </Field>
                  )}
                  <Field label="Horas nominales / mes">
                    <NumInput
                      style={styles.input}
                      value={newEmployeeDraft.nominalHours}
                      onChange={(e) =>
                        setNewEmployeeDraft((d: any) => ({
                          ...d,
                          nominalHours: Number(e.target.value || 0),
                        }))
                      }
                    />
                  </Field>
                </TwoCol>
                <div style={{ marginTop: 8 }}>
                  <ButtonLike
                    onClick={addEmployee}
                    disabled={!String(newEmployeeDraft.name || "").trim()}
                  >
                    Agregar empleado
                  </ButtonLike>
                  {!String(newEmployeeDraft.name || "").trim() && (
                    <span style={{ ...styles.muted, fontSize: 12, marginLeft: 8 }}>
                      Cargá al menos el nombre.
                    </span>
                  )}
                </div>
          </Panel>
          </div>
          )}

          {(() => {
            // LIQUIDACION MENSUAL: se elige el mes y, cuando TODA la nomina lo tiene guardado, se
            // exporta el PDF con la situacion de todos, separado por empresa. Mientras falte guardar
            // alguno, el boton queda apagado y se dice quien falta (asi no sale un PDF a medio cargar).
            const nomina = (visibleEmployees as any[]).slice().sort((a, b) =>
              String(a.name || "").localeCompare(String(b.name || ""), "es")
            );
            const guardado = (e: any) =>
              (e.payrolls || []).find((p: any) => p.month === liqMonth)?.savedAt || "";
            const elegidos = nomina.filter((e) => liqElegidos.has(e.id));
            const faltan = elegidos.filter((e) => !guardado(e));
            const listo = elegidos.length > 0 && faltan.length === 0;
            const porEmpresa = Array.from(new Set(nomina.map((e) => e.company)));
            const toggle = (id: number) =>
              setLiqElegidos((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              });
            const setEmpresa = (company: string, incluir: boolean) =>
              setLiqElegidos((prev) => {
                const next = new Set(prev);
                nomina
                  .filter((e) => e.company === company)
                  .forEach((e) => (incluir ? next.add(e.id) : next.delete(e.id)));
                return next;
              });
            const empresaCorta = (company: string) =>
              (COMPANY_OPTIONS as any[]).find((c) => c.value === company)?.short || company;
            return (
              <div style={{ order: 3, gridColumn: "1 / -1" }}>
                <Panel title="Liquidacion mensual" span="full">
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
                    <Field label="Mes a liquidar">
                      <input
                        style={styles.input}
                        type="month"
                        value={liqMonth}
                        onChange={(e) => e.target.value && setLiqMonth(e.target.value)}
                      />
                    </Field>
                    <ButtonLike
                      onClick={() => onPayrollMonthReport(liqMonth, elegidos.map((e) => e.id))}
                      disabled={!listo}
                    >
                      Exportar liquidación {monthLabel(liqMonth)} (PDF)
                    </ButtonLike>
                    <span
                      style={{
                        ...styles.statusPill,
                        ...(listo ? styles.statusGreen : styles.statusYellow),
                      }}
                    >
                      {elegidos.length === 0
                        ? "Tildá los empleados que querés exportar"
                        : listo
                        ? `Mes guardado · ${elegidos.length} empleado${elegidos.length === 1 ? "" : "s"} en el PDF`
                        : `${elegidos.length - faltan.length} de ${elegidos.length} elegidos con el mes guardado`}
                    </span>
                  </div>
                  <div style={{ ...styles.muted, marginTop: 8 }}>
                    El PDF trae toda la nómina separada por empresa: horas normales, feriado, extras 50 y
                    100, nocturnas 50 y 100, ausencias, vacaciones, presentismo y anticipos. Se habilita
                    cuando todos los elegidos tienen {monthLabel(liqMonth)} guardado (botón "Guardar mes" en
                    la ficha). Tildá solo los que querés exportar: a los demás no hace falta guardarlos.
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                      gap: 12,
                      marginTop: 10,
                    }}
                  >
                    {porEmpresa.map((company) => {
                      const deEmpresa = nomina.filter((e) => e.company === company);
                      return (
                        <div
                          key={company}
                          style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 10px" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: 4,
                            }}
                          >
                            <strong>{empresaCorta(company)}</strong>
                            <span style={{ display: "flex", gap: 6 }}>
                              <button style={styles.smallBtn} onClick={() => setEmpresa(company, true)}>
                                Todos
                              </button>
                              <button style={styles.smallBtn} onClick={() => setEmpresa(company, false)}>
                                Ninguno
                              </button>
                            </span>
                          </div>
                          {deEmpresa.map((e) => {
                            const ok = !!guardado(e);
                            return (
                              <label
                                key={e.id}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                  padding: "3px 0",
                                  fontSize: 13,
                                  cursor: "pointer",
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={liqElegidos.has(e.id)}
                                  onChange={() => toggle(e.id)}
                                />
                                <span style={{ flex: 1 }}>{e.name}</span>
                                <span
                                  title={ok ? "Mes guardado" : "Falta guardar el mes"}
                                  style={{ fontSize: 11, fontWeight: 700, color: ok ? "#166534" : "#92400e" }}
                                >
                                  {ok ? "guardado" : "sin guardar"}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                  {!listo && faltan.length > 0 && (
                    <div style={{ marginTop: 8, fontSize: 13 }}>
                      <strong>De los tildados, falta guardar el mes:</strong>{" "}
                      {porEmpresa
                        .map((c) => {
                          const n = faltan.filter((e) => e.company === c).map((e) => e.name);
                          return n.length ? `${n.join(", ")}` : "";
                        })
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  )}
                </Panel>
              </div>
            );
          })()}

          {(
            <div style={{ order: 3, gridColumn: "1 / -1" }}>
              <Panel title="Reglas de liquidacion" span="full">
                <ReglasLiquidacion config={employeeBaseConfig} />
              </Panel>
            </div>
          )}

          {(
            <div style={{ order: 3, gridColumn: "1 / -1" }}>
              <CategoriasInternas
                categorias={categoriasInternas}
                tipos={tiposTarea}
                grupos={gruposTrabajo}
                empleados={visibleEmployees}
                onGuardar={onGuardarCategoria}
                onBorrar={onBorrarCategoria}
                nuevoId={nuevoId}
                escalones={escalonesInternos}
                onGuardarEscalones={onGuardarEscalones}
                categoriasGremio={categoriasGremio}
              />
            </div>
          )}

          <div style={{ order: 3, gridColumn: "1 / -1" }}>
            <Organigrama
              personas={visibleEmployees.filter(isEmployeeActive).map((e) => ({ id: e.id, name: e.name, company: e.company, puesto: e.puesto, reportaA: e.reportaA, equipo: e.equipo }))}
              categoriaDe={(id) => {
                const c = categoriaPrincipal(visibleEmployees.find((e) => e.id === id)?.categoriasInternas, categoriasInternas);
                return c ? etiquetaCategoria(c, categoriasInternas) : "";
              }}
              color={(c) => getCompanyMeta(c as CompanyName).primary}
              corto={(c) => getCompanyMeta(c as CompanyName).short}
              onGuardar={(id, cambio) => {
                updateEmployeeField(id, "puesto", cambio.puesto);
                updateEmployeeField(id, "reportaA", cambio.reportaA);
                updateEmployeeField(id, "equipo", cambio.equipo);
              }}
            />
          </div>

          <div style={{ order: 3, gridColumn: "1 / -1" }}>
            <ListosParaAumento
              empleados={visibleEmployees}
              categorias={categoriasInternas}
              tipos={tiposTarea}
              valorGremio={valorGremio}
              onAbrir={(id) => setSelectedEmployeeId(id)}
            />
          </div>

          <div style={{ order: 4, gridColumn: "1 / -1" }}>
              <Panel title="Escalas salariales" span="full">
                <div style={styles.uploadActions}>
                  <label style={styles.buttonLikeLabel}>
                    Cargar PDF de escala
                    <input
                      type="file"
                      accept="application/pdf"
                      style={{ display: "none" }}
                      onChange={(e) => handleScalePdfUpload(e.target.files?.[0] || null)}
                    />
                  </label>
                  {uploadMessage && <span style={styles.muted}>{uploadMessage}</span>}
                </div>

                <Field label="Mes de liquidacion">
                  <input
                    style={styles.input}
                    type="month"
                    value={payrollMonth}
                    onChange={(e) => setPayrollMonth(e.target.value)}
                  />
                </Field>

                {(() => {
                  const cats = Array.from(
                    new Set([
                      ...visibleEmployees.map((e) => (e.category || "").trim()).filter(Boolean),
                      ...scaleRows.map((r) => r.category),
                    ])
                  ).sort();
                  if (cats.length === 0) return null;
                  return (
                    <div style={{ marginBottom: 12 }}>
                      <div style={styles.label}>
                        Estado de escalas por categoria · {monthLabel(payrollMonth)}
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                          gap: 8,
                          marginTop: 6,
                        }}
                      >
                        {cats.map((cat) => {
                          const s = getScaleSemaphore(cat);
                          return (
                            <div
                              key={cat}
                              style={{ ...styles.metric, display: "flex", alignItems: "center", gap: 10 }}
                            >
                              <Semaforo level={s.level} size={16} ring title={s.label} />
                              <div>
                                <div style={{ fontWeight: 700 }}>{cat}</div>
                                <div style={styles.muted}>{s.label}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
                  <ButtonLike onClick={() => setShowOldScales((v) => !v)} secondary>
                    {showOldScales ? "Ocultar escalas anteriores" : "Ver escalas anteriores"}
                  </ButtonLike>
                </div>
                <div style={{ ...planillaWrap, ...anchosEscalas.vars }}>
                <table className="planilla" style={planillaTable}>
                  <colgroup>
                    <col style={colLabel} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colFlexible} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={thEsquina}>
                        Mes · categoría
                        <PlanillaManija
                          onMouseDown={(ev) => anchosEscalas.startResize(ev, "label")}
                          onDoubleClick={anchosEscalas.resetLabel}
                        />
                      </th>
                      <th style={{ ...thColumna, textAlign: "right" }}>
                        Base hora
                        <PlanillaManija
                          onMouseDown={(ev) => anchosEscalas.startResize(ev, "col")}
                          onDoubleClick={anchosEscalas.resetCol}
                        />
                      </th>
                      <th style={{ ...thColumna, textAlign: "right" }}>No remun./hora</th>
                      <th style={{ ...thColumna, textAlign: "right" }}>VHT</th>
                      <th style={thFlexible}>Fuente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scaleRows
                      .slice()
                      .filter((r) => showOldScales || (r.month || "") >= vigenteFromMonth)
                      .sort((a, b) => `${a.month}-${a.category}`.localeCompare(`${b.month}-${b.category}`))
                      .map((row) => (
                        <tr key={row.id}>
                          <td style={{ ...tdNombre, fontWeight: 400, padding: 0 }}>
                            <span style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 8px" }}>
                              <span style={{ whiteSpace: "nowrap" }}>{monthLabel(row.month)}</span>
                              <select
                                style={{ ...inputCelda, width: "auto" }}
                                value={row.category}
                                onChange={(e) =>
                                  setScaleRows((prev) =>
                                    prev.map((item) =>
                                      item.id === row.id ? { ...item, category: e.target.value } : item
                                    )
                                  )
                                }
                              >
                                {CATEGORY_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            </span>
                          </td>
                          <td style={{ ...tdDato, padding: 0 }}>
                            <AmountInput
                              style={inputCeldaDerecha}
                              {...focoCelda}
                              value={row.baseHourly}
                              onChange={(n) =>
                                setScaleRows((prev) =>
                                  prev.map((item) => (item.id === row.id ? { ...item, baseHourly: n } : item))
                                )
                              }
                            />
                          </td>
                          <td style={{ ...tdDato, padding: 0 }}>
                            <AmountInput
                              style={inputCeldaDerecha}
                              {...focoCelda}
                              value={row.nonRemHourly}
                              onChange={(n) =>
                                setScaleRows((prev) =>
                                  // Corregir el total a mano lo deja como UN concepto (los separados quedarian viejos).
                                  prev.map((item) => (item.id === row.id ? { ...item, nonRemHourly: n, nonRemItems: undefined } : item))
                                )
                              }
                            />
                            {Array.isArray(row.nonRemItems) && row.nonRemItems.length > 1 && (
                              <div style={{ fontSize: 10, color: "#64748b", textAlign: "right", padding: "0 6px 2px" }}>
                                {row.nonRemItems.map((i: any) => `${i.label} ${money(i.hourly)}`).join(" + ")}
                              </div>
                            )}
                          </td>
                          <td style={{ ...tdDato, padding: 0 }}>
                            <AmountInput
                              style={inputCeldaDerecha}
                              {...focoCelda}
                              value={row.vht}
                              onChange={(n) =>
                                setScaleRows((prev) =>
                                  prev.map((item) => (item.id === row.id ? { ...item, vht: n } : item))
                                )
                              }
                            />
                          </td>
                          <td style={{ ...tdFlexible, color: "#94a3b8" }} title={row.sourceFileName}>
                            {row.sourceFileName}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                </div>
              </Panel>
          </div>

          <div style={{ order: 5, gridColumn: "1 / -1" }}>
            <Panel
              title="Costo real por empresa y categoria"
              span="full"
              actions={
                <ButtonLike onClick={syncLaborMarkersFromPersonal}>
                  Volcar a mano de obra base
                </ButtonLike>
              }
            >
              <div style={styles.muted}>
                Este bloque consolida el costo integral real por empresa y categoria a partir de
                los empleados cargados. Sirve para actualizar la mano de obra base de Marcadores
                con un valor hora mas fiel, sin perder la edicion manual posterior.
              </div>

              <div style={{ ...styles.metricGrid, marginTop: 12 }}>
                <MiniMetric
                  label="Empleados en nómina"
                  value={String(employees.filter((e: any) => !e.terminationDate).length)}
                />
                <MiniMetric label="Bajas" value={String(formerEmployees.length)} />
                <MiniMetric
                  label="Categorias activas"
                  value={String(companyCategoryCostRows.length)}
                />
              </div>

              {companyCategoryCostRows.length === 0 ? (
                <div style={{ ...styles.empty, marginTop: 12 }}>
                  Cuando cargues empleados, aqui vas a ver el costo real promedio por categoria y
                  empresa.
                </div>
              ) : (
                <div style={{ ...planillaWrap, ...anchosCategorias.vars, marginTop: 12 }}>
                <table className="planilla" style={planillaTable}>
                  <colgroup>
                    <col style={colLabel} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colFlexible} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={thEsquina}>
                        Categoría
                        <PlanillaManija
                          onMouseDown={(ev) => anchosCategorias.startResize(ev, "label")}
                          onDoubleClick={anchosCategorias.resetLabel}
                        />
                      </th>
                      <th style={{ ...thColumna, textAlign: "right" }}>
                        Empleados
                        <PlanillaManija
                          onMouseDown={(ev) => anchosCategorias.startResize(ev, "col")}
                          onDoubleClick={anchosCategorias.resetCol}
                        />
                      </th>
                      <th style={{ ...thColumna, textAlign: "right" }}>Bruto prom.</th>
                      <th style={{ ...thColumna, textAlign: "right" }}>Neto prom.</th>
                      <th style={{ ...thColumna, textAlign: "right" }}>Costo hora prom.</th>
                      <th style={thFlexible}>Impacto · cargas · provisión · presentismo · antigüedad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {companyCategoryCostRows.map((row) => {
                      const meta = getCompanyMeta(row.company);
                      return (
                        <tr key={`${row.company}-${row.category}`}>
                          <td
                            style={{ ...tdNombre, fontWeight: 400, boxShadow: `inset 4px 0 0 ${meta.primary}` }}
                            title={`${row.category} · ${meta.short}`}
                          >
                            {row.category}
                            <span style={{ color: "#94a3b8" }}> · {meta.short}</span>
                          </td>
                          <td style={{ ...tdDato, textAlign: "right" }}>{row.employeeCount}</td>
                          <td style={{ ...tdDato, textAlign: "right" }}>{money(row.avgGross)}</td>
                          <td style={{ ...tdDato, textAlign: "right", fontWeight: 600 }}>{money(row.avgNet)}</td>
                          <td style={{ ...tdDato, textAlign: "right", fontWeight: 700 }}>{money(row.avgHourlyCost)}</td>
                          <td style={{ ...tdFlexible, color: "#64748b" }}>
                            <strong style={{ color: "#0f172a" }}>{money(row.avgEmployerImpact)}</strong>
                            <span style={{ color: "#94a3b8" }}>
                              {" · cargas "}{money(row.avgEmployerImpact - row.avgGross - row.avgMonthlyProvisionCost)}
                              {" · provisión "}{money(row.avgMonthlyProvisionCost)}
                              {" · descuentos "}{money(row.avgGross - row.avgNet)}
                              {" · presentismo "}{pct(row.avgPresentismoPct)}
                              {" · antig. "}{row.avgSeniorityYears.toFixed(1)} años
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              )}
            <div style={styles.sectionHeader}>Recordatorios de personal</div>
              {personalReminders.length === 0 ? (
                <div style={styles.empty}>
                  No hay vencimientos ni documentacion pendiente en los proximos 30 dias.
                </div>
              ) : (
                <div style={{ ...planillaWrap, ...anchosRecordatorios.vars }}>
                <table className="planilla" style={planillaTable}>
                  <colgroup>
                    <col style={colLabel} />
                    <col style={colDato} />
                    <col style={colDato} />
                    <col style={colFlexible} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={thEsquina}>
                        Empleado
                        <PlanillaManija
                          onMouseDown={(ev) => anchosRecordatorios.startResize(ev, "label")}
                          onDoubleClick={anchosRecordatorios.resetLabel}
                        />
                      </th>
                      <th style={thColumna}>
                        Vence
                        <PlanillaManija
                          onMouseDown={(ev) => anchosRecordatorios.startResize(ev, "col")}
                          onDoubleClick={anchosRecordatorios.resetCol}
                        />
                      </th>
                      <th style={{ ...thColumna, textAlign: "right" }}>Días</th>
                      <th style={thFlexible}>Qué falta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {personalReminders.map((rem, i) => {
                      const level = rem.state === "vence_pronto" ? "amarillo" : "rojo";
                      const estadoLabel =
                        rem.state === "faltante"
                          ? "Falta cargar"
                          : rem.state === "vencido"
                          ? "Vencido"
                          : "Vence pronto";
                      return (
                        <tr key={`${rem.type}-${rem.employeeName}-${rem.label}-${i}`}>
                          <td style={{ ...tdNombre, fontWeight: 400 }} title={rem.employeeName}>
                            <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <Semaforo level={level} size={10} title={estadoLabel} />
                              {rem.employeeName}
                            </span>
                          </td>
                          <td style={{ ...tdDato, color: "#475569" }}>
                            {rem.dueDate ? formatDateDisplay(rem.dueDate) : "—"}
                          </td>
                          <td
                            style={{
                              ...tdDato, textAlign: "right", fontWeight: 700,
                              color: rem.state === "faltante" ? "#94a3b8" : rem.daysLeft < 0 ? "#dc2626" : "#ca8a04",
                            }}
                          >
                            {rem.state === "faltante"
                              ? "—"
                              : rem.daysLeft < 0
                              ? `${Math.abs(rem.daysLeft)} d vencido`
                              : `${rem.daysLeft} d`}
                          </td>
                          <td style={{ ...tdFlexible, color: "#64748b" }}>
                            <strong style={{ color: "#0f172a" }}>{estadoLabel}</strong>
                            <span style={{ color: "#94a3b8" }}>
                              {" · "}{rem.type === "provision" ? "Provisión" : "Documento"}
                              {" · "}{rem.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              )}
            </Panel>
          </div>

          {/* BAJAS. El que deja de trabajar no se borra: sale de la nomina y queda aca, con su ficha,
              su asistencia, sus recibos y sus liquidaciones. Se puede reincorporar. */}
          {formerEmployees.length > 0 && (
          <div style={{ order: 6, gridColumn: "1 / -1" }}>
            <Panel title={`Bajas (${formerEmployees.length})`} span="full">
              <div style={styles.muted}>
                Gente que ya no esta en la nomina. No suman sueldo, ni cargas, ni provisiones de los
                meses posteriores a la baja: hasta el mes de la baja siguen contando, para que la
                liquidacion de ese mes no cambie. Click derecho para abrir la ficha, imprimir recibos
                o reincorporar.
              </div>
              <div style={{ ...planillaWrap, ...anchosBajas.vars, marginTop: 12 }}>
              <table className="planilla" style={planillaTable}>
                <colgroup>
                  <col style={colLabel} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colDato} />
                  <col style={colFlexible} />
                  <col style={colAcciones} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={thEsquina}>
                      Empleado
                      <PlanillaManija
                        onMouseDown={(ev) => anchosBajas.startResize(ev, "label")}
                        onDoubleClick={anchosBajas.resetLabel}
                      />
                    </th>
                    <th style={thColumna}>
                      Empresa
                      <PlanillaManija
                        onMouseDown={(ev) => anchosBajas.startResize(ev, "col")}
                        onDoubleClick={anchosBajas.resetCol}
                      />
                    </th>
                    <th style={thColumna}>Categoría</th>
                    <th style={thColumna}>Ingreso</th>
                    <th style={thColumna}>Baja</th>
                    <th style={thColumna}>Antigüedad</th>
                    <th style={thFlexible}>Motivo</th>
                    <th style={thAcciones} />
                  </tr>
                </thead>
                <tbody>
                  {formerEmployees.map((emp: any) => {
                    const meta = getCompanyMeta(emp.company);
                    const anios = employedYears(emp);
                    return (
                      <tr
                        key={emp.id}
                        onContextMenu={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setMenuBajas({ x: ev.clientX, y: ev.clientY, id: emp.id });
                        }}
                        title="Click derecho: ficha, recibos o reincorporar"
                      >
                        <td
                          style={{
                            ...tdNombre,
                            fontWeight: 400,
                            boxShadow: `inset 4px 0 0 ${meta.primary}`,
                          }}
                          title={`${emp.name} · legajo ${emp.legajo}`}
                        >
                          <span style={{ display: "inline-flex", flexDirection: "column", minWidth: 0 }}>
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {emp.name}
                            </span>
                            <span style={{ ...styles.muted, fontSize: 11 }}>legajo {emp.legajo}</span>
                          </span>
                        </td>
                        <td style={{ ...tdDato, color: meta.primary, fontWeight: 600, fontSize: 11 }}>
                          {meta.short || emp.company}
                        </td>
                        <td style={{ ...tdDato, color: "#64748b", fontSize: 11 }}>{emp.category}</td>
                        <td style={{ ...tdDato, color: "#64748b", fontSize: 11 }}>
                          {emp.hireDate ? formatDateDisplay(emp.hireDate) : "—"}
                        </td>
                        <td style={{ ...tdDato, fontWeight: 600 }}>
                          {emp.terminationDate ? formatDateDisplay(emp.terminationDate) : "—"}
                        </td>
                        <td style={{ ...tdDato, color: "#64748b", fontSize: 11 }}>
                          {anios === null ? "—" : `${anios} ${anios === 1 ? "año" : "años"}`}
                        </td>
                        <td style={{ ...tdFlexible, color: "#64748b" }}>
                          <strong style={{ color: "#0f172a" }}>
                            {terminationReasonLabel(emp.terminationReason)}
                          </strong>
                          {emp.terminationNotes ? ` · ${emp.terminationNotes}` : ""}
                          {emp.terminatedBy ? (
                            <span style={{ color: "#94a3b8" }}>{` · cargó ${emp.terminatedBy}`}</span>
                          ) : null}
                        </td>
                        <AccionesFila
                          tituloEditar="Abrir ficha"
                          onEditar={() => setSelectedEmployeeId(selectedEmployeeId === emp.id ? null : emp.id)}
                          onBorrar={() => {
                            if (
                              window.confirm(
                                `¿Borrar definitivamente el registro de ${emp.name}? Se pierden ficha, asistencia y liquidaciones.`
                              )
                            )
                              removeEmployee(emp.id);
                          }}
                        />
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
              {menuBajas && (() => {
                const emp = formerEmployees.find((x: any) => x.id === menuBajas.id);
                const cerrar = () => setMenuBajas(null);
                if (!emp) return null;
                return (
                  <QuickMenu x={menuBajas.x} y={menuBajas.y} onClose={cerrar}>
                    <QuickMenuTitle>{emp.name || "empleado"} · legajo {emp.legajo}</QuickMenuTitle>
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        setSelectedEmployeeId(selectedEmployeeId === emp.id ? null : emp.id);
                        cerrar();
                      }}
                    >
                      Abrir ficha
                    </button>
                    <QuickMenuSep />
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        exportReciboBlanco(emp);
                        cerrar();
                      }}
                    >
                      Recibo blanco
                    </button>
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        exportReciboNegro(emp);
                        cerrar();
                      }}
                    >
                      Recibo negro
                    </button>
                    <QuickMenuSep />
                    <button
                      style={quickMenuItem}
                      onClick={() => {
                        if (window.confirm(`¿Reincorporar a ${emp.name} a la nómina?`))
                          reinstateEmployee(emp.id);
                        cerrar();
                      }}
                    >
                      Reincorporar a la nómina
                    </button>
                    <button
                      style={{ ...quickMenuItem, color: "#b91c1c" }}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Borrar definitivamente el registro de ${emp.name}? Se pierden ficha, asistencia y liquidaciones.`
                          )
                        )
                          removeEmployee(emp.id);
                        cerrar();
                      }}
                    >
                      Borrar registro definitivo
                    </button>
                  </QuickMenu>
                );
              })()}
            </Panel>
          </div>
          )}

          {/* La ficha como VENTANA EMERGENTE (como la del proveedor): el listado queda atras. zIndex 70: arriba
              de la barra y el chat, abajo de las ventanas del sistema que se abren desde la ficha. */}
          {selectedEmployee && (
            <div
              onClick={() => setSelectedEmployeeId(null)}
              style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", zIndex: 70, display: "flex", alignItems: "flex-start", justifyContent: "center", overflowY: "auto", padding: "40px 12px" }}
            >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ background: "#ffffff", borderRadius: 12, width: ANCHO_FICHA, padding: 6, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" }}
            >
            <Panel abierto
              span="full"
              title={`Ficha del empleado: ${selectedEmployee.name || "Empleado"}`}
              actions={
                <div style={styles.inlineActions}>
                  {/* El recibo sale con el logo de LA EMPRESA DEL EMPLEADO, no con el del presupuesto
                      abierto. Se carga una vez por empresa y queda. */}
                  {(() => {
                    const empresa = String(selectedEmployee.company);
                    const logo = companyReciboLogos?.[empresa] || "";
                    const meta = getCompanyMeta(selectedEmployee.company);
                    return (
                      <label
                        style={{ ...styles.buttonLikeLabel, display: "inline-flex", alignItems: "center", gap: 6 }}
                        title={
                          logo
                            ? `Logo del recibo de ${meta.short || empresa}. Click derecho para quitarlo.`
                            : `${meta.short || empresa} no tiene logo de recibo cargado`
                        }
                        onContextMenu={(ev) => {
                          if (!logo) return;
                          ev.preventDefault();
                          if (window.confirm(`¿Quitar el logo del recibo de ${meta.short || empresa}?`)) {
                            setCompanyReciboLogo(empresa, null);
                          }
                        }}
                      >
                        {logo ? (
                          <img src={logo} alt="" style={{ height: 18, maxWidth: 70, objectFit: "contain" }} />
                        ) : (
                          <span style={{ color: "#b45309", fontWeight: 700 }}>Sin logo</span>
                        )}
                        <span style={{ color: meta.primary, fontWeight: 700 }}>{meta.short || empresa}</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            setCompanyReciboLogo(empresa, e.target.files?.[0] || null);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    );
                  })()}
                  <ButtonLike onClick={() => exportReciboBlanco(selectedEmployee)}>Recibo blanco</ButtonLike>
                  <ButtonLike onClick={() => exportReciboNegro(selectedEmployee)} secondary>Recibo negro</ButtonLike>
                  <ButtonLike onClick={() => setSelectedEmployeeId(null)} secondary>Cerrar ficha</ButtonLike>
                </div>
              }
            >
              {(() => {
                const meta = getCompanyMeta(selectedEmployee.company);
                const semaphore = getAttendanceSummary(selectedEmployee);
                const documentSemaphore = getEmployeeDocumentSummary(selectedEmployee);
                const semaphoreStyle =
                  semaphore.tone === "green"
                    ? styles.statusGreen
                    : semaphore.tone === "red"
                    ? styles.statusRed
                    : semaphore.tone === "yellow"
                    ? styles.statusYellow
                    : semaphore.tone === "blue"
                    ? styles.statusBlue
                    : styles.statusGray;
                const payroll = getCurrentPayroll(selectedEmployee);
                const payrollSummary = getEmployeePayrollSummary(selectedEmployee);
                const attendanceWeeks = attendanceMonthData.weeks;
                // Semaforo de puntualidad por dia (verde/amarillo/rojo) para colorear el calendario.
                const monthSemaphore: Map<string, DayAttendance> = computeMonthAttendance(
                  selectedEmployee.attendance || [],
                  payrollMonth
                );
                // Feriados del ano en pantalla, para pintar findes y feriados con fondo rojo.
                const feriadosMap = mapaDeFeriados([
                  Number((payrollMonth || "").slice(0, 4)) || new Date().getFullYear(),
                ]);
                const semColorFor = (level?: string) =>
                  level === "green"
                    ? "#16a34a"
                    : level === "yellow"
                    ? "#ca8a04"
                    : level === "red"
                    ? "#dc2626"
                    : level === "off"
                    ? "#2563eb"
                    : "#cbd5e1";
                // Conteo en masa: recalcula las horas de los dias del mes que tienen entrada y salida y no coinciden con
                // ellas (util para los dias traidos del reloj). Reaplica checkOut -> dispara el calculo. Con candado no se toca.
                const precargarMesDesdeFichadas = () => {
                  (selectedEmployee.attendance || [])
                    .filter((r: any) => {
                      if (!r.date.startsWith(`${payrollMonth}-`) || !r.checkIn || !r.checkOut) return false;
                      if (r.locked) return false; // bloqueado: la carga manual gana
                      if (["vacaciones", "ausente_justificado", "ausente_injustificado"].includes(r.status)) return false;
                      const h: any = reflejarHorario(r);
                      return ["normalHours", "extra50Hours", "extra100Hours", "night50Hours", "holidayHours", "night100Hours"].some(
                        (k) => Math.abs(Number(r[k] || 0) - Number(h[k] || 0)) >= 0.01
                      );
                    })
                    .forEach((r: any) =>
                      updateAttendanceRecord(selectedEmployee.id, r.date, "checkOut", r.checkOut, {
                        fromAutofill: true,
                      })
                    );
                };

                return (
                  <>
                    {/* Si la ficha es de alguien dado de baja, que se vea de entrada: la ficha se lee
                        igual (asistencia, recibos, liquidaciones) pero ya no está en la nómina. */}
                    {selectedEmployee.terminationDate && (
                      <div
                        style={{
                          ...styles.semaphoreBanner,
                          background: "#fef3c7",
                          borderColor: "#b45309",
                          color: "#7c2d12",
                          marginBottom: 10,
                        }}
                      >
                        <strong>
                          Dado de baja el {formatDateDisplay(selectedEmployee.terminationDate)}
                        </strong>
                        <span>
                          {terminationReasonLabel(selectedEmployee.terminationReason)}
                          {selectedEmployee.terminationNotes
                            ? ` · ${selectedEmployee.terminationNotes}`
                            : ""}
                        </span>
                        <ButtonLike
                          onClick={() => {
                            if (
                              window.confirm(
                                `¿Reincorporar a ${selectedEmployee.name} a la nómina?`
                              )
                            )
                              reinstateEmployee(selectedEmployee.id);
                          }}
                        >
                          Reincorporar
                        </ButtonLike>
                      </div>
                    )}
                    <div style={{ ...styles.semaphoreBanner, background: meta.soft, borderColor: meta.primary, color: meta.primary }}>
                      <span style={{ ...styles.statusPill, ...semaphoreStyle }}>{semaphore.label}</span>
                      <span
                        style={{
                          ...styles.statusPill,
                          ...(documentSemaphore.tone === "green"
                            ? styles.statusGreen
                            : documentSemaphore.tone === "yellow"
                            ? styles.statusYellow
                            : styles.statusRed),
                        }}
                      >
                        {documentSemaphore.label}
                      </span>
                      {PERSONAL_PROVISION_KINDS.map((k) => {
                        const prov = getEmployeeProvisionSummary(selectedEmployee, k);
                        return (
                          <span
                            key={k}
                            style={{
                              ...styles.statusPill,
                              ...(prov.tone === "green"
                                ? styles.statusGreen
                                : prov.tone === "yellow"
                                ? styles.statusYellow
                                : styles.statusRed),
                            }}
                          >
                            {k}: {prov.label}
                          </span>
                        );
                      })}
                      <strong>{meta.short}</strong>
                      <span>Liquidacion: {monthLabel(payrollMonth)}</span>
                      <span>Categoria: {selectedEmployee.category}</span>
                    </div>

                    <div style={styles.personalFichaStack}>
                      <Panel title="Datos basicos empleado" span="full" nested>
                        <TwoCol>
                          <Field label="Empresa">
                            <select
                              style={styles.input}
                              value={selectedEmployee.company}
                              onChange={(e) => updateEmployeeField(selectedEmployee.id, "company", e.target.value)}
                            >
                              {COMPANY_OPTIONS.map((company) => (
                                <option key={company.value} value={company.value}>
                                  {company.short || company.value}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Legajo">
                            <input
                              style={styles.input}
                              value={selectedEmployee.legajo}
                              onChange={(e) => updateEmployeeField(selectedEmployee.id, "legajo", e.target.value)}
                            />
                          </Field>
                          <Field label="Nombre y apellido">
                            <input
                              style={styles.input}
                              value={selectedEmployee.name}
                              onChange={(e) => updateEmployeeField(selectedEmployee.id, "name", e.target.value)}
                            />
                          </Field>
                          <Field label="CUIL">
                            <input
                              style={styles.input}
                              value={selectedEmployee.cuil || ""}
                              placeholder="20-12345678-9"
                              onChange={(e) => updateEmployeeField(selectedEmployee.id, "cuil", e.target.value)}
                            />
                          </Field>
                          <Field label="Fecha de ingreso">
                            <input
                              style={styles.input}
                              type="date" min="2015-01-01" max="2100-12-31"
                              value={selectedEmployee.hireDate || ""}
                              onChange={(e) => updateEmployeeField(selectedEmployee.id, "hireDate", e.target.value)}
                            />
                          </Field>
                          {selectedEmployee.employmentType === "temporal" ? (
                            <>
                              <Field label="Forma del acuerdo (temporal, negro)">
                                <select
                                  style={styles.input}
                                  value={selectedEmployee.temporalAgreementMode || "mensual"}
                                  onChange={(e) =>
                                    updateEmployeeField(
                                      selectedEmployee.id,
                                      "temporalAgreementMode",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="mensual">Sueldo mensual fijo</option>
                                  <option value="diario">Acuerdo por día</option>
                                  <option value="hora">Acuerdo por valor hora</option>
                                </select>
                              </Field>
                              {selectedEmployee.temporalAgreementMode === "hora" ? (
                                <Field label="Valor hora ($, negro)">
                                  <AmountInput
                                    style={styles.input}
                                    value={selectedEmployee.agreedHourlyRate ?? 0}
                                    onChange={(n) =>
                                      updateEmployeeField(selectedEmployee.id, "agreedHourlyRate", n)
                                    }
                                    placeholder="Monto por hora"
                                  />
                                  {(() => {
                                    // ACUERDO POR HORA (2026-10-21): valor hora x horas trabajadas del mes.
                                    const horas = horasTrabajadasEnMes(selectedEmployee.attendance || [], payrollMonth);
                                    const tarifa = Number(selectedEmployee.agreedHourlyRate || 0);
                                    return (
                                      <div style={{ ...styles.muted, fontSize: 11, marginTop: 2 }}>
                                        {horas.toLocaleString("es-AR")} hora(s) trabajada(s) este mes × {money(tarifa)} ={" "}
                                        <strong>{money(Math.round(tarifa * horas * 100) / 100)}</strong>. Las horas salen de la
                                        asistencia (las que precarga la fichada).
                                      </div>
                                    );
                                  })()}
                                </Field>
                              ) : (selectedEmployee.temporalAgreementMode || "mensual") === "diario" ? (
                                <Field label="Tarifa por día ($, negro)">
                                  <AmountInput
                                    style={styles.input}
                                    value={selectedEmployee.agreedDailyRate ?? 0}
                                    onChange={(n) =>
                                      updateEmployeeField(selectedEmployee.id, "agreedDailyRate", n)
                                    }
                                    placeholder="Monto por día"
                                  />
                                  {(() => {
                                    const dias = (selectedEmployee.attendance || []).filter(
                                      (a: any) =>
                                        a.date?.startsWith(payrollMonth) &&
                                        (a.status === "presente" || !!a.checkIn)
                                    ).length;
                                    const tarifa = Number(selectedEmployee.agreedDailyRate || 0);
                                    return (
                                      <div style={{ ...styles.muted, fontSize: 11, marginTop: 2 }}>
                                        {dias} día(s) trabajado(s) este mes × {money(tarifa)} ={" "}
                                        <strong>{money(tarifa * dias)}</strong>. Los días salen de la
                                        asistencia (presente o con fichada).
                                      </div>
                                    );
                                  })()}
                                </Field>
                              ) : (
                                <Field label="Sueldo acordado (temporal, negro)">
                                  <AmountInput
                                    style={styles.input}
                                    value={selectedEmployee.agreedSalary ?? 0}
                                    onChange={(n) =>
                                      updateEmployeeField(selectedEmployee.id, "agreedSalary", n)
                                    }
                                    placeholder="Monto acordado"
                                  />
                                </Field>
                              )}
                            </>
                          ) : selectedEmployee.employmentType === "fuera_convenio" ? (
                            <>
                              <Field label="Categoria (texto libre)">
                                <input
                                  style={styles.input}
                                  value={selectedEmployee.category || ""}
                                  list="categorias-fuera-convenio"
                                  placeholder="Socio gerente, Administracion, Encargado..."
                                  onChange={(e) =>
                                    updateEmployeeField(selectedEmployee.id, "category", e.target.value)
                                  }
                                />
                                <datalist id="categorias-fuera-convenio">
                                  {CATEGORIAS_FUERA_CONVENIO.map((option) => (
                                    <option key={option} value={option} />
                                  ))}
                                </datalist>
                                <div style={{ ...styles.muted, fontSize: 11, marginTop: 2 }}>
                                  Cobra el valor acordado: no se liquida por horas ni tiene horas extra. La categoría se escribe libre.
                                </div>
                              </Field>
                              <Field label="Sueldo blanco acordado ($)">
                                <AmountInput
                                  style={styles.input}
                                  value={selectedEmployee.agreedWhite ?? 0}
                                  onChange={(n) => updateEmployeeField(selectedEmployee.id, "agreedWhite", n)}
                                  placeholder="Parte en blanco"
                                />
                              </Field>
                              <Field label="Sueldo negro acordado ($)">
                                <AmountInput
                                  style={styles.input}
                                  value={selectedEmployee.agreedBlack ?? 0}
                                  onChange={(n) => updateEmployeeField(selectedEmployee.id, "agreedBlack", n)}
                                  placeholder="Parte en negro"
                                />
                              </Field>
                              <Field label="Blanco registrado (cargas de ley)">
                                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                                  <input
                                    type="checkbox"
                                    checked={!!selectedEmployee.computeWhiteCharges}
                                    onChange={(e) =>
                                      updateEmployeeField(selectedEmployee.id, "computeWhiteCharges", e.target.checked)
                                    }
                                  />
                                  Calcular descuentos + cargas sobre el blanco
                                </label>
                              </Field>
                              <Field label="Presentismo">
                                <label style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                                  <input
                                    type="checkbox"
                                    disabled={!selectedEmployee.computeWhiteCharges}
                                    checked={!!selectedEmployee.aplicaPresentismo && !!selectedEmployee.computeWhiteCharges}
                                    onChange={(e) =>
                                      updateEmployeeField(selectedEmployee.id, "aplicaPresentismo", e.target.checked)
                                    }
                                  />
                                  Aplicar presentismo sobre el blanco acordado
                                </label>
                                {!selectedEmployee.computeWhiteCharges && (
                                  <div style={{ ...styles.muted, fontSize: 11, marginTop: 2 }}>
                                    Se habilita con los descuentos sobre el blanco.
                                  </div>
                                )}
                              </Field>
                            </>
                          ) : (
                            <Field label="Categoria base">
                              <select
                                style={styles.input}
                                value={selectedEmployee.category}
                                onChange={(e) => updateEmployeeField(selectedEmployee.id, "category", e.target.value)}
                              >
                                {CATEGORY_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            </Field>
                          )}
                          {/* VIATICO FIJO del acuerdo: sale solo cada mes (renglon Viaticos del Calendario). */}
                          <Field label="Viático fijo mensual · blanco ($)">
                            <AmountInput
                              style={styles.input}
                              value={selectedEmployee.viaticoFijo?.blanco ?? 0}
                              onChange={(n) =>
                                updateEmployeeField(selectedEmployee.id, "viaticoFijo", {
                                  blanco: n,
                                  negro: selectedEmployee.viaticoFijo?.negro ?? 0,
                                  desde: selectedEmployee.viaticoFijo?.desde || new Date().toISOString().slice(0, 7),
                                })
                              }
                              placeholder="0 = sin viático fijo"
                            />
                          </Field>
                          <Field label="Viático fijo mensual · negro ($)">
                            <AmountInput
                              style={styles.input}
                              value={selectedEmployee.viaticoFijo?.negro ?? 0}
                              onChange={(n) =>
                                updateEmployeeField(selectedEmployee.id, "viaticoFijo", {
                                  blanco: selectedEmployee.viaticoFijo?.blanco ?? 0,
                                  negro: n,
                                  desde: selectedEmployee.viaticoFijo?.desde || new Date().toISOString().slice(0, 7),
                                })
                              }
                              placeholder="0 = sin viático fijo"
                            />
                          </Field>
                          {selectedEmployee.viaticoFijo && (
                            <Field label="Viático fijo desde (mes)">
                              <input
                                style={styles.input}
                                type="month"
                                value={selectedEmployee.viaticoFijo.desde || ""}
                                onChange={(e) =>
                                  updateEmployeeField(selectedEmployee.id, "viaticoFijo", {
                                    ...selectedEmployee.viaticoFijo!,
                                    desde: e.target.value,
                                  })
                                }
                              />
                            </Field>
                          )}
                          <Field label="Horas nominales">
                            <NumInput
                              style={styles.input}
                              value={selectedEmployee.nominalHours}
                              onChange={(e) =>
                                updateEmployeeField(
                                  selectedEmployee.id,
                                  "nominalHours",
                                  Number(e.target.value)
                                )
                              }
                            />
                          </Field>
                          {selectedEmployee.employmentType === "temporal" && (
                            <Field label="En el sistema desde (editable)">
                              <input
                                style={styles.input}
                                type="date" min="2015-01-01" max="2100-12-31"
                                value={(selectedEmployee.createdAt || "").slice(0, 10)}
                                onChange={(e) =>
                                  updateEmployeeField(selectedEmployee.id, "createdAt", e.target.value)
                                }
                              />
                            </Field>
                          )}
                        </TwoCol>

                        {selectedEmployee.employmentType === "temporal" && (
                          <div style={{ marginTop: 8, marginBottom: 4 }}>
                            <ButtonLike
                              onClick={() => {
                                updateEmployeeField(selectedEmployee.id, "employmentType", "convenio");
                                updateEmployeeField(selectedEmployee.id, "category", CATEGORY_OPTIONS[0]);
                              }}
                            >
                              Efectivizar (pasar a convenio)
                            </ButtonLike>
                            <div style={{ ...styles.muted, marginTop: 4 }}>
                              Pasa de Temporal (negro, por acuerdo) a Convenio (blanco, por escala). Despues de
                              efectivizar, elegi la categoria de la escala arriba.
                            </div>
                          </div>
                        )}

                        <div style={styles.employeeSubsection}>
                          <div style={styles.panelHeader}>
                            <h4 style={{ margin: 0, fontSize: 15 }}>Documentacion importante</h4>
                            <ButtonLike
                              onClick={() =>
                                setEmployeeDocumentModal({
                                  employeeId: selectedEmployee.id,
                                  name: "",
                                  dueDate: "",
                                })
                              }
                              secondary
                            >
                              Agregar documento
                            </ButtonLike>
                          </div>

                          {selectedEmployee.documents.length === 0 ? (
                            <div style={styles.empty}>Todavia no hay documentacion importante cargada.</div>
                          ) : (
                            <div style={styles.tarjetasEnColumnas}>
                            {selectedEmployee.documents.map((doc) => {
                              const docState = getEmployeeDocumentState(doc);
                              const docTone =
                                docState === "vigente"
                                  ? styles.statusGreen
                                  : docState === "vence_pronto"
                                  ? styles.statusYellow
                                  : styles.statusRed;
                              return (
                                <div key={doc.id} style={styles.subCard}>
                                  <div style={styles.inlineActions}>
                                    <button
                                      style={styles.smallBtn}
                                      onClick={() => removeEmployeeDocument(selectedEmployee.id, doc.id)}
                                    >
                                      Quitar documento
                                    </button>
                                  </div>
                                  <TwoCol>
                                    <Field label="Documento">
                                      <input
                                        style={styles.input}
                                        value={doc.name}
                                        onChange={(e) =>
                                          updateEmployeeDocument(
                                            selectedEmployee.id,
                                            doc.id,
                                            "name",
                                            e.target.value
                                          )
                                        }
                                      />
                                    </Field>
                                    <Field label="Vencimiento">
                                      <input
                                        style={styles.input}
                                        type="date" min="2015-01-01" max="2100-12-31"
                                        value={doc.dueDate}
                                        onChange={(e) =>
                                          updateEmployeeDocument(
                                            selectedEmployee.id,
                                            doc.id,
                                            "dueDate",
                                            e.target.value
                                          )
                                        }
                                      />
                                    </Field>
                                  </TwoCol>
                                  <div style={styles.uploadActions}>
                                    <span style={{ ...styles.statusPill, ...docTone }}>{docState}</span>
                                    <FileDropButton
                                      label="Cargar documento"
                                      fileName={doc.attachmentName}
                                      accept="image/*,.pdf,application/pdf"
                                      onFileSelected={(file) =>
                                        handleEmployeeDocumentUpload(selectedEmployee.id, doc.id, file)
                                      }
                                    />
                                  </div>
                                </div>
                              );
                            })}
                            </div>
                          )}
                        </div>

                        <div style={styles.employeeSubsection}>
                          <div style={styles.panelHeader}>
                            <h4 style={{ margin: 0, fontSize: 15 }}>
                              EPP, insumos, examenes y capacitaciones
                            </h4>
                            <div style={styles.inlineActions}>
                              {PERSONAL_PROVISION_KINDS.map((k) => (
                                <ButtonLike
                                  key={k}
                                  onClick={() =>
                                    setEmployeeProvisionModal({
                                      employeeId: selectedEmployee.id,
                                      kind: k,
                                      title: "",
                                      dueDate: "",
                                      unitPrice: 0,
                                    })
                                  }
                                  secondary
                                >
                                  Agregar {k}
                                </ButtonLike>
                              ))}
                            </div>
                          </div>

                          {selectedEmployee.provisionItems.length === 0 ? (
                            <div style={styles.empty}>No hay entregas cargadas.</div>
                          ) : (
                            <div style={styles.tarjetasEnColumnas}>
                            {selectedEmployee.provisionItems.map((item) => {
                              const stockItem = getStockPersonalItemForCompany(item.stockCode, selectedEmployee.company);
                              const requirement = employeeBaseConfig.provisionTemplates.find(
                                (template) => template.stockCode === item.stockCode && template.kind === item.kind
                              );
                              const stockEnough = Number(stockItem?.quantity || 0) >= Number(requirement?.quantity || item.quantity || 0);
                              return (
                                <div key={item.id} style={styles.subCard}>
                                  <div style={styles.grid2}>
                                    <Field label="Item">
                                      <select
                                        style={styles.input}
                                        value={item.stockCode}
                                        onChange={(e) =>
                                          updateEmployeeProvisionItem(selectedEmployee.id, item.id, "stockCode", e.target.value)
                                        }
                                      >
                                        {stockPersonalItems.map((stock) => (
                                          <option key={stock.code} value={stock.code}>
                                            {stock.description}
                                          </option>
                                        ))}
                                      </select>
                                    </Field>
                                    <Field label="Tipo">
                                      <input style={styles.inputReadOnly} value={item.kind} readOnly />
                                    </Field>
                                    <Field label="Cantidad entregada">
                                      <NumInput
                                        style={styles.input}
                                        value={item.quantity}
                                        onChange={(e) =>
                                          updateEmployeeProvisionItem(selectedEmployee.id, item.id, "quantity", Number(e.target.value))
                                        }
                                      />
                                    </Field>
                                    <Field label="Vigencia / vence">
                                      <input
                                        style={styles.input}
                                        type="date" min="2015-01-01" max="2100-12-31"
                                        value={item.dueDate}
                                        onChange={(e) =>
                                          updateEmployeeProvisionItem(selectedEmployee.id, item.id, "dueDate", e.target.value)
                                        }
                                      />
                                    </Field>
                                  </div>
                                  <div style={styles.uploadActions}>
                                    <span style={{ ...styles.statusPill, ...(stockEnough ? styles.statusGreen : styles.statusRed) }}>
                                      {stockEnough ? `Reposicion disponible (${Number(stockItem?.quantity || 0)})` : `Reposicion faltante (${Number(stockItem?.quantity || 0)})`}
                                    </span>
                                    <span style={styles.muted}>
                                      Precio stock: {stockItem ? money(stockItem.unitPrice) : "-"}
                                    </span>
                                    <label style={styles.buttonLikeLabel}>
                                      Cargar certificado
                                      <input
                                        type="file"
                                        style={{ display: "none" }}
                                        onChange={(e) =>
                                          handleEmployeeProvisionUpload(
                                            selectedEmployee.id,
                                            item.id,
                                            e.target.files?.[0] || null
                                          )
                                        }
                                      />
                                    </label>
                                    {item.attachmentName && <div style={styles.fileName}>{item.attachmentName}</div>}
                                    <button
                                      style={styles.smallBtn}
                                      onClick={() => removeEmployeeProvisionItem(selectedEmployee.id, item.id)}
                                    >
                                      Quitar item
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                            </div>
                          )}
                        </div>
                      </Panel>

                    </div>

                    <CategoriasDelEmpleado
                      empleado={selectedEmployee}
                      categorias={categoriasInternas}
                      tipos={tiposTarea}
                      grupos={gruposTrabajo}
                      escalones={escalonesInternos}
                      onCambiar={(ids) => updateEmployeeField(selectedEmployee.id, "categoriasInternas", ids)}
                      onCambiarDominadas={(ids) => updateEmployeeField(selectedEmployee.id, "tareasDominadas", ids)}
                      valorGremio={valorGremio}
                    />

                    {puestosDePersona && <Panel title="Puestos y sectores de fábrica" span="full" nested>{puestosDePersona(selectedEmployee.id)}</Panel>}

                    <div style={styles.personalAttendancePayrollGrid}>
                      <div style={styles.personalAttendancePane}>
                    <Panel title="Presentismo y ausencias" span="full" nested>
                      <div style={styles.attendanceToolbar}>
                        <div>
                          <div style={styles.attendanceMonthTitle}>
                            {attendanceMonthData.labelUpper}
                          </div>
                          <div style={styles.muted}>
                            Al guardar el mes quedara registrado como {attendanceMonthData.label}.
                          </div>
                        </div>
                        <div style={styles.inlineActions}>
                          <button
                            style={styles.smallBtn}
                            onClick={() => setPayrollMonth(shiftMonthKey(payrollMonth, -1))}
                          >
                            Mes anterior
                          </button>
                          <button
                            style={styles.smallBtn}
                            onClick={() => setPayrollMonth(localMonthKey())}
                          >
                            Mes actual
                          </button>
                          <button
                            style={styles.smallBtn}
                            onClick={() => setPayrollMonth(shiftMonthKey(payrollMonth, 1))}
                          >
                            Mes siguiente
                          </button>
                          {/* VARIOS DIAS EN UN PAGO: se tildan en el calendario y se pagan juntos. */}
                          {onPagarDia &&
                            (diasAPagar ? (
                              <>
                                <button
                                  data-pagar-elegidos
                                  style={{ ...styles.smallBtn, background: "#166534", color: "#fff", borderColor: "#166534", opacity: diasAPagar.size ? 1 : 0.5 }}
                                  disabled={diasAPagar.size === 0}
                                  onClick={() => {
                                    onPagarDia(selectedEmployee.id, Array.from(diasAPagar));
                                    setDiasAPagar(null);
                                  }}
                                >
                                  💵 Pagar {diasAPagar.size} día{diasAPagar.size === 1 ? "" : "s"}
                                </button>
                                <button style={styles.smallBtn} onClick={() => setDiasAPagar(null)}>
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <button
                                data-elegir-dias
                                style={styles.smallBtn}
                                title="Tildá en el calendario los días que se pagan en mano y pagalos juntos, en un solo pago."
                                onClick={() => setDiasAPagar(new Set())}
                              >
                                💵 Pagar varios días
                              </button>
                            ))}
                          {/* El boton ES el interruptor: tocarlo enciende o apaga la precarga. Al encenderla se
                              calculan enseguida los dias del mes que ya tienen entrada y salida. */}
                          {onPrecargaAuto ? (
                            <InterruptorPrecarga
                              activa={precargaAuto}
                              onChange={(v) => {
                                onPrecargaAuto(v);
                                if (v) {
                                  precargarMesDesdeFichadas();
                                  onContarHorasMes?.(selectedEmployee.id);
                                }
                              }}
                            />
                          ) : (
                            <button
                              style={{ ...styles.smallBtn, background: "#0f172a", color: "#fff", borderColor: "#0f172a" }}
                              onClick={precargarMesDesdeFichadas}
                            >
                              ⧗ Precargar horas del mes
                            </button>
                          )}
                        </div>
                      </div>
                      <div style={styles.attendanceWeekdayHeader}>
                        {attendanceMonthData.weekdays.map((weekday) => (
                          <div key={weekday} style={styles.attendanceWeekdayCell}>
                            {weekday}
                          </div>
                        ))}
                      </div>
                      <div style={styles.attendanceCalendar}>
                        {attendanceWeeks.map((week, weekIndex) => (
                          <div key={`attendance-week-${weekIndex}`} style={styles.attendanceWeek}>
                            <div style={styles.attendanceWeekTitle}>Semana {weekIndex + 1}</div>
                            <div style={styles.attendanceWeekGrid}>
                              {week.map((day, dayIndex) => {
                                if (!day) {
                                  return (
                                    <div
                                      key={`attendance-empty-${weekIndex}-${dayIndex}`}
                                      style={styles.attendanceEmptyCard}
                                    />
                                  );
                                }
                                const record = getAttendanceRecord(selectedEmployee, day.key);
                                const status = record?.status || "sin_cargar";
                                const feriadoNombre = feriadosMap.get(day.key);
                                // Findes y feriados: fondo rojo suave (dias no laborables).
                                const esRojo = esFinDeSemana(day.key) || feriadoNombre !== undefined;
                                const isLocked = record?.locked === true;
                                const statusStyle =
                                  status === "presente"
                                    ? styles.statusGreen
                                    : status === "ausente_injustificado"
                                    ? styles.statusRed
                                    : status === "ausente_justificado"
                                    ? styles.statusYellow
                                    : status === "vacaciones"
                                    ? styles.statusBlue
                                    : status === "feriado" || status === "fin_de_semana"
                                    ? styles.statusRed
                                    : styles.statusGray;
                                const sem = monthSemaphore.get(day.key);
                                const semColor = semColorFor(sem?.level);
                                const cInput = { ...styles.input, padding: "4px 6px", fontSize: 12 };
                                const hourInput = (
                                  label: string,
                                  field: string,
                                  val: number
                                ) => (
                                  <div>
                                    <span
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 800,
                                        color: "#64748b",
                                        letterSpacing: 0.2,
                                        display: "block",
                                        marginBottom: 1,
                                      }}
                                    >
                                      {label}
                                    </span>
                                    <NumInput
                                      style={cInput}
                                      min={0}
                                      step={0.5}
                                      value={val}
                                      onChange={(e) =>
                                        updateAttendanceRecord(
                                          selectedEmployee.id,
                                          day.key,
                                          field,
                                          Number(e.target.value)
                                        )
                                      }
                                    />
                                  </div>
                                );
                                return (
                                  <div
                                    key={day.key}
                                    style={{
                                      ...styles.attendanceCard,
                                      borderLeft: `4px solid ${semColor}`,
                                      ...(esRojo ? { background: "#fee2e2" } : {}),
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "baseline",
                                        marginBottom: 4,
                                      }}
                                    >
                                      <div>
                                        <strong style={{ fontSize: 16, color: "#0f172a" }}>{day.day}</strong>{" "}
                                        <span style={{ fontSize: 11, color: "#64748b", textTransform: "capitalize" }}>
                                          {day.weekday}
                                        </span>
                                      </div>
                                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                        {/* Candado: fija el dia para que la precarga del reloj no lo pise. */}
                                        <button
                                          type="button"
                                          title={
                                            isLocked
                                              ? "Con candado: el fichero no lo toca, aunque esté en blanco. Si corregís la entrada o la salida a mano, las horas se recalculan. Click para desbloquear."
                                              : "Sin candado: el conteo de horas puede recalcularlo desde el fichero. Click para bloquear."
                                          }
                                          onClick={() => {
                                            // QUITAR el candado se confirma (21/11/2026). Corregir las horas a mano ya
                                            // deja el dia con candado; si despues se apretaba el candado "para cerrarlo",
                                            // en realidad se ABRIA, y el fichero volvia a calcular las horas encima de
                                            // la correccion. Poner el candado no pregunta nada.
                                            if (
                                              isLocked &&
                                              !window.confirm(
                                                "Este día YA tiene candado (se pone solo al corregir las horas a mano). ¿Querés QUITARLO? Sin candado, el fichero vuelve a calcular las horas de este día y pisa lo que corregiste."
                                              )
                                            )
                                              return;
                                            updateAttendanceRecord(
                                              selectedEmployee.id,
                                              day.key,
                                              "locked",
                                              !isLocked
                                            );
                                          }}
                                          style={{
                                            border: "none",
                                            background: "transparent",
                                            cursor: "pointer",
                                            fontSize: 13,
                                            lineHeight: 1,
                                            padding: 0,
                                            opacity: isLocked ? 1 : 0.35,
                                          }}
                                        >
                                          {isLocked ? "🔒" : "🔓"}
                                        </button>
                                        <span
                                          title={sem?.label || status.replaceAll("_", " ")}
                                          style={{
                                            width: 11,
                                            height: 11,
                                            borderRadius: "50%",
                                            background: semColor,
                                            flexShrink: 0,
                                          }}
                                        />
                                      </div>
                                    </div>
                                    {feriadoNombre && (
                                      <div style={{ fontSize: 10, fontWeight: 800, color: "#b91c1c", marginBottom: 3 }}>
                                        {feriadoNombre}
                                      </div>
                                    )}
                                    <select
                                      style={{ ...styles.input, padding: "4px 6px", fontSize: 12 }}
                                      value={status}
                                      onChange={(e) =>
                                        updateAttendanceRecord(selectedEmployee.id, day.key, "status", e.target.value)
                                      }
                                    >
                                      <option value="sin_cargar">Sin cargar</option>
                                      <option value="presente">Presente</option>
                                      <option value="ausente_injustificado">Ausente s/ justificar</option>
                                      <option value="ausente_justificado">Ausente justificado</option>
                                      <option value="vacaciones">Vacaciones</option>
                                      <option value="feriado">Feriado</option>
                                      <option value="fin_de_semana">Fin de semana</option>
                                    </select>

                                    {status === "presente" && (
                                      <>
                                        <div
                                          style={{
                                            display: "grid",
                                            gridTemplateColumns: "1fr 1fr",
                                            gap: 6,
                                            marginTop: 6,
                                          }}
                                        >
                                          <div>
                                            <span
                                              style={{
                                                fontSize: 10,
                                                fontWeight: 800,
                                                color: "#64748b",
                                                display: "block",
                                                marginBottom: 1,
                                              }}
                                            >
                                              ENTRADA
                                            </span>
                                            <input
                                              style={cInput}
                                              type="time"
                                              value={record?.checkIn ?? ""}
                                              onChange={(e) =>
                                                updateAttendanceRecord(
                                                  selectedEmployee.id,
                                                  day.key,
                                                  "checkIn",
                                                  e.target.value
                                                )
                                              }
                                            />
                                          </div>
                                          <div>
                                            <span
                                              style={{
                                                fontSize: 10,
                                                fontWeight: 800,
                                                color: "#64748b",
                                                display: "block",
                                                marginBottom: 1,
                                              }}
                                            >
                                              SALIDA
                                            </span>
                                            <input
                                              style={cInput}
                                              type="time"
                                              value={record?.checkOut ?? ""}
                                              onChange={(e) =>
                                                updateAttendanceRecord(
                                                  selectedEmployee.id,
                                                  day.key,
                                                  "checkOut",
                                                  e.target.value
                                                )
                                              }
                                            />
                                          </div>
                                        </div>
                                        {sem?.label && (
                                          <div style={{ fontSize: 11, fontWeight: 700, color: semColor, marginTop: 4 }}>
                                            {sem.label}
                                          </div>
                                        )}
                                        <div
                                          style={{
                                            display: "grid",
                                            gridTemplateColumns: "repeat(3, 1fr)",
                                            gap: 4,
                                            marginTop: 6,
                                          }}
                                        >
                                          {hourInput("NORM", "normalHours", record?.normalHours ?? 0)}
                                          {hourInput("50%", "extra50Hours", record?.extra50Hours ?? 0)}
                                          {hourInput("100%", "extra100Hours", record?.extra100Hours ?? 0)}
                                          {hourInput("FERIADO", "holidayHours", record?.holidayHours ?? 0)}
                                          {hourInput("NOC 50", "night50Hours", record?.night50Hours ?? 0)}
                                          {hourInput("NOC 100", "night100Hours", record?.night100Hours ?? 0)}
                                        </div>
                                      </>
                                    )}

                                    {/* DIA PAGADO EN MANO (01/12/2026): cualquier dia trabajado, solo o junto con otros. Pagado =
                                        se ve cuanto, cuando y desde donde; sus horas no se suman a la liquidacion del mes. */}
                                    {onPagarDia &&
                                      (() => {
                                        const pago = pagoDeDia ? pagoDeDia(selectedEmployee.id, day.key) : null;
                                        if (pago)
                                          return (
                                            <button
                                              type="button"
                                              data-dia-pagado={day.key}
                                              title="Día pagado aparte: sus horas no se suman a la liquidación del mes. Click para ver o corregir el pago."
                                              onClick={() => onPagarDia(selectedEmployee.id, [day.key])}
                                              style={{ marginTop: 6, width: "100%", textAlign: "left", border: "1px solid #86efac", background: "#dcfce7", color: "#166534", borderRadius: 6, padding: "4px 6px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                            >
                                              ✓ Pagado {money(pago.monto)}
                                              {pago.dias > 1 ? <span style={{ fontWeight: 500 }}> · junto con otros {pago.dias - 1}</span> : null}
                                              <div style={{ fontWeight: 500 }}>
                                                {formatDateDisplay(pago.fecha)}
                                                {pago.cuentas ? ` · ${pago.cuentas}` : ""}
                                              </div>
                                            </button>
                                          );
                                        // Cualquier dia de la semana, siempre que se haya trabajado (presente, feriado o con fichada).
                                        if (!(status === "presente" || status === "feriado" || !!record?.checkIn)) return null;
                                        if (diasAPagar)
                                          return (
                                            <label
                                              data-elegir-dia={day.key}
                                              style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 5, border: `1px solid ${diasAPagar.has(day.key) ? "#166534" : "#cbd5e1"}`, background: diasAPagar.has(day.key) ? "#dcfce7" : "#fff", borderRadius: 6, padding: "3px 6px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={diasAPagar.has(day.key)}
                                                onChange={(e) => {
                                                  const sig = new Set(diasAPagar);
                                                  if (e.target.checked) sig.add(day.key);
                                                  else sig.delete(day.key);
                                                  setDiasAPagar(sig);
                                                }}
                                              />
                                              Pagar este día
                                            </label>
                                          );
                                        return (
                                          <button
                                            type="button"
                                            data-pagar-dia={day.key}
                                            title="El día se paga en mano: abre la ficha de pago con el monto calculado por las horas (se puede corregir)."
                                            onClick={() => onPagarDia(selectedEmployee.id, [day.key])}
                                            style={{ marginTop: 6, width: "100%", border: "1px solid #cbd5e1", background: "#fff", borderRadius: 6, padding: "3px 6px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                                          >
                                            💵 Pagar este día
                                          </button>
                                        );
                                      })()}

                                    {status !== "presente" && status !== "sin_cargar" && (
                                      <div style={{ marginTop: 6 }}>
                                        <span style={{ ...styles.statusPill, ...statusStyle }}>
                                          {status.replaceAll("_", " ")}
                                        </span>
                                      </div>
                                    )}

                                    {status === "ausente_justificado" && (
                                      <div style={{ marginTop: 8 }}>
                                        <FileDropButton
                                          label="Cargar justificativo"
                                          fileName={record?.attachmentName}
                                          accept="image/*,.pdf,application/pdf"
                                          onFileSelected={(file) =>
                                            handleAttendanceAttachment(
                                              selectedEmployee.id,
                                              day.key,
                                              file
                                            )
                                          }
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Panel>
                      </div>

                      <div style={styles.personalPayrollPane}>
                        <Panel title="Liquidacion del mes" span="full" nested>
                          <details style={{ ...styles.noticeBox, marginBottom: 10 }}>
                            <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                              Ver las reglas de liquidación
                            </summary>
                            <div style={{ marginTop: 8 }}>
                              <ReglasLiquidacion config={employeeBaseConfig} />
                            </div>
                          </details>
                          <div style={styles.liquidationColumn}>
                            <Field label={precargaAuto ? "Horas normales (desde calendario)" : "Horas normales (a mano)"}>
                              <NumInput
                                style={precargaAuto ? styles.inputReadOnly : styles.input}
                                value={payroll.normalHours}
                                readOnly={precargaAuto}
                                onChange={(e) =>
                                  !precargaAuto &&
                                  updateEmployeePayrollManual(selectedEmployee.id, payrollMonth, "normalHours", Number(e.target.value))
                                }
                              />
                            </Field>
                            <Field label={precargaAuto ? "Horas extra 50 (desde calendario)" : "Horas extra 50 (a mano)"}>
                              <NumInput
                                style={precargaAuto ? styles.inputReadOnly : styles.input}
                                value={payroll.extra50Hours}
                                readOnly={precargaAuto}
                                onChange={(e) =>
                                  !precargaAuto &&
                                  updateEmployeePayrollManual(selectedEmployee.id, payrollMonth, "extra50Hours", Number(e.target.value))
                                }
                              />
                            </Field>
                            <Field label={precargaAuto ? "Horas extra 100 (desde calendario)" : "Horas extra 100 (a mano)"}>
                              <NumInput
                                style={precargaAuto ? styles.inputReadOnly : styles.input}
                                value={payroll.extra100Hours}
                                readOnly={precargaAuto}
                                onChange={(e) =>
                                  !precargaAuto &&
                                  updateEmployeePayrollManual(selectedEmployee.id, payrollMonth, "extra100Hours", Number(e.target.value))
                                }
                              />
                            </Field>
                            <Field label={precargaAuto ? "Hs feriado trabajadas al 100% (desde calendario)" : "Hs feriado trabajadas al 100% (a mano)"}>
                              <NumInput
                                style={precargaAuto ? styles.inputReadOnly : styles.input}
                                value={Number(payroll.holidayWorkedHours || 0)}
                                readOnly={precargaAuto}
                                onChange={(e) =>
                                  !precargaAuto &&
                                  updateEmployeePayrollManual(selectedEmployee.id, payrollMonth, "holidayWorkedHours", Number(e.target.value))
                                }
                              />
                            </Field>
                            <Field label={precargaAuto ? "Hs nocturnas al 100% (desde calendario)" : "Hs nocturnas al 100% (a mano)"}>
                              <NumInput
                                style={precargaAuto ? styles.inputReadOnly : styles.input}
                                value={Number(payroll.night100Hours || 0)}
                                readOnly={precargaAuto}
                                onChange={(e) =>
                                  !precargaAuto &&
                                  updateEmployeePayrollManual(selectedEmployee.id, payrollMonth, "night100Hours", Number(e.target.value))
                                }
                              />
                            </Field>
                            <Field label="Hs nocturnas al 50% (+13,33%)">
                              <NumInput
                                style={styles.input}
                                value={payroll.night50Hours}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "night50Hours",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Hs nocturnas (+13,33%)">
                              <NumInput
                                style={styles.input}
                                value={payroll.nightHours}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "nightHours",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Horas feriado pago NO trabajado">
                              <NumInput
                                style={styles.input}
                                value={payroll.holidayHours}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "holidayHours",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Ausencias injustificadas (hs)">
                              <NumInput
                                style={styles.input}
                                value={payroll.unjustifiedAbsenceHours}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "unjustifiedAbsenceHours",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Ausencias justificadas (hs)">
                              <NumInput
                                style={styles.input}
                                value={payroll.justifiedAbsenceHours}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "justifiedAbsenceHours",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Vacaciones (dias)">
                              <NumInput
                                style={styles.input}
                                value={payroll.vacationsDays}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "vacationsDays",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <Field label="Presentismo % (cuánto representa)">
                              <NumInput
                                style={styles.input}
                                value={payroll.presentismoPctOverride ?? 0}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "presentismoPctOverride",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            {/* CUANTO COBRA del presentismo este mes. Sale de la asistencia (1 tarde
                                75%, 2 tardes 50%, 3 lo pierde; 1 ausente 50%, 2 lo pierde) y se puede
                                fijar a mano con los botones. Criterio de Nicolas, 2026-08-31. */}
                            <Field label="Presentismo que cobra">
                              {(() => {
                                const actual =
                                  payroll.presentismoAsistenciaPct === null ||
                                  payroll.presentismoAsistenciaPct === undefined
                                    ? null
                                    : Number(payroll.presentismoAsistenciaPct);
                                const setPct = (v: number | null) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "presentismoAsistenciaPct" as any,
                                    v as any
                                  );
                                return (
                                  <div>
                                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                      {[25, 50, 75, 100].map((v) => (
                                        <button
                                          key={v}
                                          onClick={() => setPct(v)}
                                          style={{
                                            flex: "1 1 0", minWidth: 52, cursor: "pointer",
                                            padding: "6px 4px", borderRadius: 8, fontWeight: 800,
                                            fontSize: 13,
                                            background: actual === v ? "#0f172a" : "#fff",
                                            color: actual === v ? "#fff" : "#334155",
                                            border: `2px solid ${actual === v ? "#0f172a" : "#cbd5e1"}`,
                                          }}
                                        >
                                          {v}%
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      onClick={() => setPct(null)}
                                      style={{
                                        marginTop: 6, width: "100%", cursor: "pointer", fontSize: 11,
                                        padding: "4px", borderRadius: 6, border: "1px dashed #cbd5e1",
                                        background: actual === null ? "#f1f5f9" : "#fff",
                                        color: "#475569", fontWeight: actual === null ? 800 : 400,
                                      }}
                                      title="Vuelve a lo que diga la asistencia del mes"
                                    >
                                      {actual === null ? "✓ Según la asistencia" : "Volver a la asistencia"}
                                    </button>
                                  </div>
                                );
                              })()}
                            </Field>
                            <Field label="Anticipos">
                              <AmountInput
                                style={styles.input}
                                value={payroll.anticipos}
                                onChange={(n) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "anticipos",
                                    n
                                  )
                                }
                              />
                            </Field>
                            {/* ACUERDO EN NEGRO: por dias trabajados o entero fijo (Nicolas, 14/12/2026). La cajita es de la persona. */}
                            <Field label="Acuerdo en negro">
                              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 0" }}>
                                <input
                                  type="checkbox"
                                  data-negro-fijo
                                  checked={cobraNegroFijo(selectedEmployee)}
                                  onChange={(e) => updateEmployeeField(selectedEmployee.id, "negroAcuerdoFijo", e.target.checked)}
                                />
                                Cobra el acuerdo entero (fijo)
                              </label>
                              <div style={{ ...styles.muted, fontSize: 11, marginTop: 2 }}>
                                {cobraNegroFijo(selectedEmployee)
                                  ? "Cobra el acuerdo completo sin importar la asistencia."
                                  : `Se paga por día hábil trabajado: acuerdo ÷ ${DIAS_BASE_NEGRO} × días presentes (sin pasar del acuerdo). Feriados, vacaciones y ausencias no suman.`}
                              </div>
                            </Field>
                            <Field label={cobraNegroFijo(selectedEmployee) ? "Acuerdo (negro · entero)" : "Acuerdo (negro · por días trabajados)"}>
                              <AmountInput
                                style={styles.input}
                                value={payroll.cashBonus}
                                onChange={(n) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "cashBonus",
                                    n
                                  )
                                }
                              />
                            </Field>
                            <Field label="Premio (negro · monto fijo)">
                              <AmountInput
                                style={styles.input}
                                value={payroll.blackPrize || 0}
                                onChange={(n) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "blackPrize",
                                    n
                                  )
                                }
                              />
                            </Field>
                            <Field label="Adicional en blanco (con cargas)">
                              <AmountInput
                                style={styles.input}
                                value={payroll.whiteBonus || 0}
                                onChange={(n) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "whiteBonus",
                                    n
                                  )
                                }
                              />
                            </Field>
                            <Field label="Impacto empresa %">
                              <NumInput
                                style={styles.input}
                                value={payroll.employerExtraPct}
                                onChange={(e) =>
                                  updateEmployeePayrollManual(
                                    selectedEmployee.id,
                                    payrollMonth,
                                    "employerExtraPct",
                                    Number(e.target.value)
                                  )
                                }
                              />
                            </Field>
                            <div style={{ gridColumn: "1 / -1" }}>
                              <Field label="Notas de liquidacion">
                                <textarea
                                  style={styles.textarea}
                                  value={payroll.notes}
                                  onChange={(e) =>
                                    updateEmployeePayrollManual(
                                      selectedEmployee.id,
                                      payrollMonth,
                                      "notes",
                                      e.target.value
                                    )
                                  }
                                />
                              </Field>
                            </div>
                          </div>

                          <div style={{ ...styles.metricGrid, marginTop: 12 }}>
                            <MiniMetric label="Neto blanco" value={money(payrollSummary.net)} />
                            <MiniMetric label="Adicional blanco" value={money(payrollSummary.whiteBonus || 0)} />
                            <MiniMetric label="Acuerdo (negro)" value={money(Number(payrollSummary.blackMonthly || 0) - Number(payrollSummary.blackPrize || 0))} />
                            {/* El negro se paga por dia (09/12/2026): acuerdo / 22 por los dias habiles trabajados. Salvo que cobre el acuerdo entero fijo (cajita, 14/12/2026). */}
                            {!cobraNegroFijo(selectedEmployee) &&
                              !(selectedEmployee.employmentType === "temporal" && (selectedEmployee.temporalAgreementMode === "diario" || selectedEmployee.temporalAgreementMode === "hora")) &&
                              Number(payrollSummary.blackMonthly || 0) - Number(payrollSummary.blackPrize || 0) > 0 && (
                                <MiniMetric label={`Valor diario negro (÷ ${DIAS_BASE_NEGRO})`} value={money(valorDiarioNegro(Number(payrollSummary.blackMonthly || 0) - Number(payrollSummary.blackPrize || 0)))} />
                              )}
                            <MiniMetric label="Premio (negro)" value={money(payrollSummary.blackPrize || 0)} />
                            <MiniMetric label="Total empleado" value={money(payrollSummary.netWithCashBonus)} />
                          </div>

                          {payroll.manualOverride && (
                            <div style={{ marginTop: 10 }}>
                              <span style={{ ...styles.statusPill, ...styles.statusYellow }}>
                                Corregido manualmente
                              </span>
                            </div>
                          )}

                          <div style={{ ...styles.inlineActions, marginTop: 12 }}>
                            <ButtonLike
                              onClick={() => saveEmployeePayrollMonth(selectedEmployee.id, payrollMonth)}
                            >
                              Guardar mes
                            </ButtonLike>
                            {payroll.savedAt && (
                              <span style={styles.muted}>
                                Guardado: {formatDateTimeDisplay(payroll.savedAt)}
                              </span>
                            )}
                          </div>

                          {pagosACuentaDelMes && (() => {
                            const r = pagosACuentaDelMes(selectedEmployee.id, payrollMonth);
                            if (!r || r.pagos.length === 0) return null;
                            const fmt = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`;
                            const f = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
                            return (
                              <div style={{ marginTop: 14, border: "1px solid #fdba74", background: "#fff7ed", borderRadius: 8, padding: "10px 12px", fontSize: 13 }}>
                                <div style={{ fontWeight: 800, color: "#9a3412", marginBottom: 6 }}>Anticipos y pagos a cuenta del mes</div>
                                {r.pagos.map((p) => (
                                  <div key={p.id} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    <span>{f(p.date)}</span>
                                    <strong>{fmt(p.amount)}</strong>
                                    <span style={{ fontWeight: 700 }}>{p.administration === "negro" ? "N" : "B"}</span>
                                    <span style={{ color: "#64748b" }}>{p.cuenta || "sin cuenta"}</span>
                                  </div>
                                ))}
                                <div style={{ marginTop: 6, borderTop: "1px solid #fed7aa", paddingTop: 6 }}>
                                  Corresponde {fmt(r.corresponde)} · pagado {fmt(r.pagado)} ·{" "}
                                  {r.saldo > 0.5 ? (
                                    <strong style={{ color: "#b91c1c" }}>le resta cobrar {fmt(r.saldo)}</strong>
                                  ) : r.saldo < -0.5 ? (
                                    <strong style={{ color: "#1e40af" }}>a favor de la empresa {fmt(-r.saldo)}</strong>
                                  ) : (
                                    <strong style={{ color: "#166534" }}>saldado</strong>
                                  )}
                                </div>
                                <div style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>
                                  Salen de la ficha de pago de haberes y ya se descuentan ahí: no hace falta cargarlos en "Anticipos".
                                </div>
                              </div>
                            );
                          })()}

                          {/* El recibo oficial y los pagos ya no viven aca: van en la FICHA DE PAGO DE HABERES
                              (click derecho sobre la persona en la nomina). Personal no alimenta el cash flow. */}
                          {onFichaPagoHaberes && (
                            <div style={{ ...styles.noticeBox, marginTop: 14 }}>
                              El recibo oficial, los pagos y su comprobante se cargan en la{" "}
                              <button type="button" style={{ ...styles.smallBtn, fontWeight: 800 }} onClick={() => onFichaPagoHaberes(selectedEmployee)}>
                                ficha de pago de haberes
                              </button>
                              . Solo lo que se paga ahí va al cash flow.
                            </div>
                          )}

                          {selectedEmployee.payrolls.filter((item) => item.savedAt).length > 0 && (
                            <div style={styles.savedMonthsList}>
                              <strong>Meses guardados</strong>
                              {selectedEmployee.payrolls
                                .filter((item) => item.savedAt)
                                .slice()
                                .sort((a, b) => b.month.localeCompare(a.month))
                                .map((item) => (
                                  <button
                                    key={`${selectedEmployee.id}-${item.month}`}
                                    style={styles.smallBtn}
                                    onClick={() => setPayrollMonth(item.month)}
                                  >
                                    {monthLabel(item.month)} -{" "}
                                    {item.manualOverride ? "corregido manualmente" : "desde calendario"}
                                  </button>
                                ))}
                            </div>
                          )}
                        </Panel>
                      </div>
                    </div>

                    <div style={styles.personalFichaStack}>
                      <Panel title="Sueldo e impacto empresa" nested>
                        <div style={styles.metricGrid}>
                          <MiniMetric label="Escala mes" value={payrollSummary.scale ? `${payrollSummary.scale.category} · ${monthLabel(payrollSummary.scale.month)}` : "Manual"} />
                          <MiniMetric label="Hora base" value={money(payrollSummary.baseHourly)} />
                          <MiniMetric label="No remun./hora" value={money(payrollSummary.nonRemHourly)} />
                          <MiniMetric label="Hora neta ref." value={money(payrollSummary.netHourly)} />
                          <MiniMetric label="Bruto remunerativo" value={money(payrollSummary.grossRem)} />
                          <MiniMetric label="No remunerativo" value={money(payrollSummary.nonRem)} />
                          <MiniMetric label="Aportes empresa" value={money(payrollSummary.employerContrib + payrollSummary.employerInsurance)} />
                            <MiniMetric label="Provision mensual" value={money(payrollSummary.monthlyProvisionCost)} />
                            <MiniMetric label="SAC mensual" value={money(payrollSummary.monthlySACProration)} />
                            <MiniMetric label="Aguinaldo anual" value={money(payrollSummary.annualSACBase)} />
                          <MiniMetric label="Neto" value={money(payrollSummary.net)} />
                          <MiniMetric
                            label="Impacto empresa BLANCO"
                            value={money(selectedEmployee.employmentType === "temporal" ? 0 : payrollSummary.employerImpact)}
                          />
                          <MiniMetric
                            label="Impacto empresa NEGRO"
                            value={money(payrollSummary.blackImpact || 0)}
                          />
                          <MiniMetric
                            label="Impacto empresa TOTAL"
                            value={money(payrollSummary.totalMonthlyImpact || 0)}
                          />
                          <MiniMetric label="Horas productivas/año" value={String(Math.round(payrollSummary.productiveAnnualHours || 0))} />
                          <MiniMetric
                            label="Costo hora para cotizar (mes completo, blanco+negro)"
                            value={money(costoHoraDe ? costoHoraDe(selectedEmployee) : payrollSummary.hourlyCost)}
                          />
                        </div>
                        <Field label="Experiencias y destrezas">
                          <textarea style={styles.textarea} value={selectedEmployee.skills} onChange={(e) => updateEmployeeField(selectedEmployee.id, "skills", e.target.value)} />
                        </Field>
                        <Field label="Observaciones">
                          <textarea style={styles.textarea} value={selectedEmployee.notes} onChange={(e) => updateEmployeeField(selectedEmployee.id, "notes", e.target.value)} />
                        </Field>
                      </Panel>
                    </div>
                  </>
                );
              })()}
            </Panel>
            </div>
            </div>
          )}
        </div>
  );
}

// Columna de acciones visibles al final de cada fila de Empleados y Bajas. El click derecho
// sigue igual; esto es para que abrir la ficha y borrar no queden escondidos. Llaman a lo
// mismo que el menú (el borrado con la misma confirmación).
const ANCHO_ACCIONES = 64;
const colAcciones: React.CSSProperties = { width: ANCHO_ACCIONES };
const thAcciones: React.CSSProperties = {
  ...thColumna, width: ANCHO_ACCIONES, minWidth: ANCHO_ACCIONES, maxWidth: ANCHO_ACCIONES,
};
const tdAcciones: React.CSSProperties = {
  padding: "2px 4px", borderBottom: "1px solid #f1f5f9", textAlign: "center", whiteSpace: "nowrap",
  verticalAlign: "middle", width: ANCHO_ACCIONES, minWidth: ANCHO_ACCIONES, maxWidth: ANCHO_ACCIONES,
};
const btnFila: React.CSSProperties = {
  border: "1px solid #cbd5e1", background: "#fff", color: "#334155", borderRadius: 6,
  padding: "1px 6px", fontSize: 12, lineHeight: 1.4, cursor: "pointer",
};
const btnBorrarFila: React.CSSProperties = { ...btnFila, color: "#b91c1c", border: "1px solid #fecaca", marginLeft: 4 };

function AccionesFila({
  onEditar,
  tituloEditar = "Editar",
  onBorrar,
}: {
  onEditar: () => void;
  tituloEditar?: string;
  onBorrar: () => void;
}) {
  return (
    <td style={tdAcciones}>
      <button
        type="button"
        title={tituloEditar}
        style={btnFila}
        onClick={(e) => {
          e.stopPropagation();
          onEditar();
        }}
      >
        ✎
      </button>
      <button
        type="button"
        title="Borrar"
        style={btnBorrarFila}
        onClick={(e) => {
          e.stopPropagation();
          onBorrar();
        }}
      >
        🗑
      </button>
    </td>
  );
}
