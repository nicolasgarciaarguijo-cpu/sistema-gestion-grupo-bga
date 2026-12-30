// % QUE SE FACTURA DE CADA ADICIONAL (Nicolas, 18/12/2026): lo facturado es blanco con IVA y lo que no tiene
// factura es negro. Se prueba dibujando la solapa de verdad.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";

import { AprobadosTab } from "./Aprobados";

const job = {
  id: 1,
  budgetId: 1,
  budgetNumber: "0001-00000123",
  revisionNumber: 1,
  isUpdate: false,
  company: "De raiz s.r.l",
  client: "CLIENTE SA",
  project: "PROYECTO X",
  executionStatus: "en_curso",
  approvalDate: "2026-09-01",
  startDate: "2026-09-02",
  deliveryDate: "2026-10-01",
  billedPct: 45.66,
  soldNetPrice: 1000,
  workFiles: [],
  invoices: [],
  payments: [],
  retentions: [],
  additionals: [
    { id: 11, date: "2026-12-18", description: "Puerta", amount: 1000000, billedPct: 50, administration: "blanco", notes: "" },
    { id: 12, date: "2026-12-18", description: "Viejo negro", amount: 2000, administration: "negro", notes: "" },
  ],
  discounts: [],
  commissionPayments: [],
  snapshot: {
    budget: {},
    subBudgets: [
      {
        title: "Mesa",
        notes: "roble",
        materials: [{ description: "Tabla roble", qty: 4, unit: "m2", unitPrice: 123456 }],
        basicSupplies: [],
      },
      {
        title: "Puerta",
        quantity: 3,
        materials: [{ description: "Bisagra", qty: 2, unit: "u", unitPrice: 7777 }],
        basicSupplies: [],
      },
    ],
    materials: [],
    basicSupplies: [],
  },
};

const onMaterialsSummary = jest.fn();

const props = {
  jobSemaphoreSummary: { verde: 0, amarillo: 0, rojo: 0 },
  approvedJobsSummary: [job],
  companyApprovedSections: [],
  approvedJobsTimelineRows: [],
  selectedApprovedJobId: job.id,
  selectedApprovedJob: job,
  getCompanyMeta: () => ({ short: "DR", primary: "#7c4a21" }),
  companyOptions: [{ value: "De raiz s.r.l", short: "DR" }],
  getApprovedJobSourceLabel: () => "Presupuesto",
  getJobSemaphore: () => ({ level: "verde", label: "ok" }),
  issuedInvoices: [],
  today: "2026-09-15",
  canEmitFacturas: false,
  onMaterialsSummary,
};

const funcion = () => jest.fn();
const todasLasAcciones = {
  setSelectedApprovedJobId: funcion(),
  createDirectApprovedJob: funcion(),
  importLegacyApprovedJobs: funcion(),
  exportPrint: funcion(),
  updateApprovedJob: funcion(),
  updateIssuedInvoice: funcion(),
  loadBudgetFromSnapshot: funcion(),
  uploadApprovedJobWorkFiles: funcion(),
  removeApprovedJobWorkFile: funcion(),
  confirmApprovedJobPlanos: funcion(),
  addInvoice: funcion(),
  removeInvoice: funcion(),
  emitInvoiceAfip: funcion(),
  updateInvoice: funcion(),
  addPayment: funcion(),
  removePayment: funcion(),
  updatePayment: funcion(),
  addAdditional: funcion(),
  removeAdditional: funcion(),
  updateAdditional: funcion(),
  addDiscount: funcion(),
  removeDiscount: funcion(),
  updateDiscount: funcion(),
  addCommissionPayment: funcion(),
  removeCommissionPayment: funcion(),
  updateCommissionPayment: funcion(),
  addRetention: funcion(),
  removeRetention: funcion(),
  updateRetention: funcion(),
  uploadApprovedJobFile: funcion(),
  exportPaymentReceipt: funcion(),
  onClientSummary: funcion(),
};

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
const render = () => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<AprobadosTab {...({ ...props, ...todasLasAcciones } as any)} />);
  });
  return host;
};
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  jest.clearAllMocks();
});

describe("adicionales: % que se factura", () => {
  it("muestra la parte blanca con IVA, la negra y el total", () => {
    render();
    const t = host.querySelector('[data-partes-adicional="11"]')!.textContent || "";
    expect(t).toContain("605.000,00");
    expect(t).toContain("500.000,00");
    expect(t).toContain("1.105.000,00");
    // El cargado en negro de antes queda sin factura.
    expect((host.querySelector('[data-pct-facturado="12"] input') as HTMLInputElement).value).toBe("0");
  });

  it("el atajo «Como el trabajo» carga el % del trabajo y «Sin factura» el 0", () => {
    const updateAdditional = jest.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => { root.render(<AprobadosTab {...({ ...props, ...todasLasAcciones, updateAdditional } as any)} />); });
    const tarjeta = host.querySelector('[data-pct-facturado="11"]')!.parentElement!;
    act(() => { (tarjeta.querySelector('[data-atajo-pct="45.66"]') as HTMLButtonElement).click(); });
    expect(updateAdditional).toHaveBeenLastCalledWith(1, 11, "billedPct", 45.66);
    act(() => { (tarjeta.querySelector('[data-atajo-pct="0"]') as HTMLButtonElement).click(); });
    expect(updateAdditional).toHaveBeenLastCalledWith(1, 11, "billedPct", 0);
  });
});

describe("estado Entregado", () => {
  const conFila = (extra: any) => {
    const j = { ...job, executionStatus: "entregado", valueToCollect: 1000, collectedTotal: 400, remainingToPay: 600, commissionPending: 0, billedPct: 0, ...extra };
    const updateApprovedJob = jest.fn();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root.render(<AprobadosTab {...({ ...props, ...todasLasAcciones, updateApprovedJob, approvedJobsSummary: [j], selectedApprovedJob: j, companyApprovedSections: [{ value: "De raiz s.r.l", short: "DR", primary: "#000", soft: "#fff", items: [j] }] } as any)} />);
    });
    return updateApprovedJob;
  };

  it("con saldo: avisa que solo falta cobrar y recuadra el saldo", () => {
    conFila({});
    const saldo = host.querySelector('[data-saldo-entregado="1"]')!;
    expect(saldo.textContent).toContain("600");
    expect(saldo.closest("tr")!.textContent).toContain("Entregadosolo falta cobrar");
  });

  it("en curso no lleva recuadro y con click derecho se marca entregado", () => {
    const actualizar = conFila({ executionStatus: "en_curso" });
    expect(host.querySelector("[data-saldo-entregado]")).toBeNull();
    const fila = Array.from(host.querySelectorAll("tr")).find((r) => r.textContent!.includes("CLIENTE SA") && r.textContent!.includes("En curso"))!;
    act(() => { fila.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })); });
    act(() => Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Marcar como entregado")!.click());
    expect(actualizar).toHaveBeenCalledWith(1, "executionStatus", "entregado");
  });
});

describe("financiación de saldo", () => {
  const plan = { id: 3, fecha: "2026-12-29", moneda: "USD", monedaSaldo: "ARS", saldoFinanciado: 10000, cotizacion: 1000, saldoAcordado: 12, administration: "blanco", cuotas: [{ nro: 1, vencimiento: "2027-01-31", monto: 6 }, { nro: 2, vencimiento: "2027-02-28", monto: 6 }] };
  const montar = (extra: any) => {
    const j = { ...job, additionals: [], commissionPending: 0, valueToCollect: 20000, collectedTotal: 20000, remainingToPay: 0, saldoSinPlan: { ars: 10000, usd: 0, blanco: 10000, negro: 0 }, ...extra };
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const acciones = { onGuardarFinanciacion: jest.fn(() => 77), onGuardarPagoDeCuota: jest.fn(() => true), today: "2026-12-29" };
    act(() => {
      root.render(<AprobadosTab {...({ ...props, ...todasLasAcciones, ...acciones, approvedJobsSummary: [j], selectedApprovedJobId: 1, selectedApprovedJob: j, companyApprovedSections: [{ value: "De raiz s.r.l", short: "DR", primary: "#000", soft: "#fff", items: [j] }] } as any)} />);
    });
  };
  const boton = (texto: string) => Array.from(host.querySelectorAll("button")).find((b) => (b.textContent || "").trim() === texto);

  it("con saldo pendiente ofrece financiar y abre la ficha", () => {
    montar({ remainingToPay: 10000 });
    expect(host.querySelector("[data-financiado]")).toBeNull();
    act(() => boton("Financiación de saldo")!.click());
    expect(host.querySelector("[data-ficha-financiacion]")).not.toBeNull();
  });

  it("con una en blanco ofrece otra por la parte en negro, y se pasa de una a otra", () => {
    const blanca = { ...plan, moneda: "ARS", cotizacion: undefined, saldoFinanciado: 4000, saldoAcordado: 4400, cuotas: [{ nro: 1, vencimiento: "2027-01-31", monto: 4400 }] };
    montar({ remainingToPay: 10400, saldoSinPlan: { ars: 10000, usd: 0, blanco: 4000, negro: 6000 }, financiaciones: [blanca] });
    act(() => boton("+ Otra financiación")!.click());
    const ficha = host.querySelector("[data-ficha-financiacion]")!;
    expect((ficha.querySelector("[data-administracion]") as HTMLSelectElement).value).toBe("negro");
    expect(ficha.innerHTML).toContain("6.000");
    act(() => (ficha.querySelector("[data-ver-financiacion='3']") as HTMLButtonElement).click());
    expect((host.querySelector("[data-administracion]") as HTMLSelectElement).value).toBe("blanco");
  });

  it("dos financiaciones: dos resúmenes, la marca cuenta cada una y cada cobro dice de cuál es", () => {
    const negra = { ...plan, id: 4, administration: "negro" };
    montar({ saldoSinPlan: { ars: 20000, usd: 0, blanco: 10000, negro: 10000 }, financiaciones: [plan, negra], payments: [{ id: 9, paymentNumber: "", paymentDate: "2026-12-29", transactionType: "efectivo", currency: "USD", amount: 6, cuotaFinanciacion: 1, financiacionId: 4 }] });
    expect(host.querySelectorAll("[data-resumen-financiacion]").length).toBe(2);
    expect(host.querySelector("[data-financiado]")!.textContent).toBe("FINANCIADO 0/2 + 1/2");
    expect(host.textContent).toContain("CUOTA 1 · Financiación 2 · negro");
    expect(boton("+ Otra financiación")).toBeUndefined(); // ya está todo financiado
  });

  it("sin saldo no la ofrece", () => {
    montar({});
    expect(boton("Financiación de saldo")).toBeUndefined();
  });

  it("financiado en dólares: marca al lado del nombre, saldo en U$S y no figura como cobrado", () => {
    montar({ financiacion: plan, remainingToPayUsd: 6, valorUsd: 12, paymentsUsdTotal: 6, valorSinFinanciar: 30000, payments: [{ id: 9, paymentNumber: "", paymentDate: "2026-12-29", transactionType: "efectivo", currency: "USD", amount: 6, cuotaFinanciacion: 1 }] });
    const fila = Array.from(host.querySelectorAll("tr")).find((r) => r.textContent!.includes("CLIENTE SA") && r.querySelector("[data-financiado]"))!;
    expect(fila.textContent).toContain("FINANCIADO 1/2");
    expect(fila.textContent).toMatch(/U\$S\s*6,00/);
    expect(fila.textContent).not.toContain("●"); // no esta listo para cerrar
    expect(host.querySelector("[data-resumen-financiacion]")!.textContent).toContain("Beneficio");
    expect(host.textContent).toContain("CUOTA 1");
  });
});
