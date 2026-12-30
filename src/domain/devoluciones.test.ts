import { cobrosNetos, devueltoAlCliente, efectoDeDevolucion, entradasDevoluciones, faltantesDeDevolucion, netoPorFacturar, valorQueNoCompra, RENGLON_DEVOLUCIONES, type Devolucion } from "./devoluciones";
import { CALENDAR_ITEM_INDEX } from "./calendarStructure";
import { egresoDeEntrada } from "./analisisGastos";
import { plataDelSistema } from "./plataDelSistema";
import { fichasDeExtracto } from "./fichaExtracto";
import { dondeSeEdita, permisoDeRenglon } from "./calendarWriteback";

const dev = (x: Partial<Devolucion> = {}): Devolucion => ({
  id: 5, fecha: "2026-12-30", motivo: "Compra menos de lo presupuestado", currency: "ARS", administration: "negro",
  valorMenos: 300, monto: 200, cuentaId: "efectivo|BGA|negro|ARS", transactionType: "efectivo", ...x,
});
const fuentes = (devoluciones: Devolucion[]): any => ({
  jobs: [{ company: "BGA", budgetNumber: "3500", client: "Cliente", payments: [], devoluciones }],
  costEntries: [], financialItems: [], haberes: [], pettyCashFunds: [], pettyCashExpenses: [], internalTransfers: [], cashHoldings: [], personLedgerEntries: [], capitalEntries: [], ivaVepPayments: [],
});
const HOY = "2026-12-30";

describe("devolución al cliente", () => {
  it("lo cobrado queda neto y los dólares no se mezclan", () => {
    const job = { payments: [{ id: 1, amount: 1000, paymentDate: "2026-12-01" }], devoluciones: [dev(), dev({ id: 6, currency: "USD", monto: 50, valorMenos: 50 })] };
    const netos = cobrosNetos(job);
    expect(netos.filter((p: any) => p.currency !== "USD").reduce((a, p) => a + p.amount, 0)).toBe(800);
    expect(netos.filter((p: any) => p.currency === "USD").reduce((a, p) => a + p.amount, 0)).toBe(-50);
    expect(devueltoAlCliente(job, "ARS")).toBe(200);
    expect(devueltoAlCliente(job, "ARS", "blanco")).toBe(0);
    expect(valorQueNoCompra(job, "USD")).toBe(50);
  });

  it("sin devoluciones devuelve los mismos cobros", () => {
    const payments = [{ id: 1, amount: 1000 }];
    expect(cobrosNetos({ payments })).toBe(payments);
  });

  it("muestra cómo queda: saldado, debiendo o con plata a favor", () => {
    const s = { valor: 1000, cobrado: 1000 };
    expect(efectoDeDevolucion(s, { valorMenos: 300, monto: 300 })).toEqual({ valor: 700, cobrado: 700, falta: 0, aFavor: 0 });
    expect(efectoDeDevolucion(s, { valorMenos: 0, monto: 300 }).falta).toBe(300);
    expect(efectoDeDevolucion(s, { valorMenos: 300, monto: 200 }).aFavor).toBe(100);
  });

  it("no se guarda incompleta ni por más de lo que pagó", () => {
    const s = { valor: 1000, cobrado: 1100, plataCobrada: 1000 };
    expect(faltantesDeDevolucion(dev(), s, HOY)).toEqual([]);
    expect(faltantesDeDevolucion(dev({ valorMenos: 0 }), s, HOY)).toEqual([]);
    expect(faltantesDeDevolucion(dev({ cuentaId: undefined }), s, HOY)).toEqual(["la cuenta de la que sale"]);
    expect(faltantesDeDevolucion(dev({ monto: 1050 }), s, HOY)[0]).toContain("no supere lo que el cliente pagó");
    expect(faltantesDeDevolucion(dev({ valorMenos: 1200 }), s, HOY)[0]).toContain("no supere el valor");
    expect(faltantesDeDevolucion(dev({ fecha: "2027-01-02", motivo: " ", monto: 0 }), s, HOY)).toHaveLength(3);
  });

  it("lo que deja de comprar en blanco ya no falta facturar (sin su IVA); lo negro no cambia nada", () => {
    const job = { soldNetPrice: 1000, billedPct: 50, invoices: [{ subtotal: 200 }], snapshot: { params: { vatPct: 21 } } };
    expect(netoPorFacturar(job)).toBe(300);
    expect(netoPorFacturar({ ...job, devoluciones: [dev({ administration: "blanco", valorMenos: 121 })] })).toBe(200);
    expect(netoPorFacturar({ ...job, devoluciones: [dev({ valorMenos: 121 })] })).toBe(300);
  });

  it("va al cash flow como egreso, en su renglón, y no cuenta como gasto", () => {
    const jobs = [{ company: "BGA", budgetNumber: "3500", client: "Cliente", devoluciones: [dev(), dev({ id: 6, currency: "USD" })] }];
    const [e, ...resto] = entradasDevoluciones(jobs, "ARS");
    expect(resto).toHaveLength(0);
    expect(e).toMatchObject({ id: "devcliente-5", amount: 200, title: "Devolución · 3500 · Cliente", administration: "negro", conceptKey: RENGLON_DEVOLUCIONES });
    expect(CALENDAR_ITEM_INDEX[RENGLON_DEVOLUCIONES].dir).toBe("out");
    expect(egresoDeEntrada(e as any)).toBeNull();
    expect(permisoDeRenglon(e.id).editable).toBe(false);
    expect(dondeSeEdita(e.id)).toContain("trabajo");
  });

  it("sale de su cuenta, en su moneda", () => {
    const movs = plataDelSistema(fuentes([dev(), dev({ id: 6, currency: "USD", monto: 50 })]));
    expect(movs).toEqual([
      expect.objectContaining({ refId: "devolucion-5", sentido: "sale", moneda: "ARS", color: "negro", amount: 200, cuentaId: "efectivo|BGA|negro|ARS" }),
      expect.objectContaining({ refId: "devolucion-6", sentido: "sale", moneda: "USD", amount: 50 }),
    ]);
  });

  it("se une con el débito del extracto: primero la sugiere, después queda linkeada", () => {
    const mov: any = { id: 9, company: "BGA", bank: "Santander", date: "2026-12-31", movementType: "debito", amount: 200, concept: "Transferencia", currency: "ARS" };
    const d = { id: 5, company: "BGA", date: "2026-12-30", amount: 200, detalle: "3500 · Cliente", cuentaId: "banco|BGA|Santander|ARS" };
    const ficha = (bankEntryId?: number) => fichasDeExtracto([mov], [], [], [], [], [], [{ ...d, bankEntryId }])[0].movimientos[0];
    expect(ficha()).toMatchObject({ estado: "sugerido", sugerencia: { tipo: "devolucion", devolucionId: 5 } });
    expect(ficha(9)).toMatchObject({ estado: "linkeado", detalle: "Devolución al cliente · 3500 · Cliente" });
  });
});
