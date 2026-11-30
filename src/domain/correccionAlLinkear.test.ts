import { correccionDelPago, diferenciasDelPago, notaDeCorreccion } from "./correccionAlLinkear";
import { fichasDeExtracto, type MovimientoF, type PagoBancoF } from "./fichaExtracto";

// Nicolas, 30/11/2026: "cuando vinculo un pago del banco o de tarjeta, si esta mal cargado necesito que me sugiera tambien
// ese cambio".
const mov = { company: "De Raiz", bank: "Patagonia", currency: "ARS", date: "2026-11-11", amount: 187650 };
const pago = (extra: any = {}) => ({ company: "De Raiz", date: "2026-11-11", amount: 187650, paymentMethod: "transferencia", cuentaId: "banco|De Raiz|patagonia|ARS", administration: "blanco", ...extra });
const money = (n: number) => `$${n}`;
const nombre = (id?: string) => (id === "efectivo|De Raiz|negro|ARS" ? "Efectivo negro" : id === "banco|De Raiz|santander|ARS" ? "Santander $" : "");
const difs = (p: any) => diferenciasDelPago(p, mov, money, nombre);

describe("corregir un pago al linkearlo con el banco", () => {
  it("un pago bien cargado no tiene nada para corregir", () => {
    expect(difs(pago())).toEqual([]);
  });

  it("cargado otro día: sugiere la fecha del banco", () => {
    const d = difs(pago({ date: "2026-11-10" }));
    expect(d).toEqual([{ campo: "fecha", titulo: "Fecha", cargado: "10/11/2026", banco: "11/11/2026", sugerida: true }]);
    expect(correccionDelPago(["fecha"], pago({ date: "2026-11-10" }), mov, "banco|De Raiz|patagonia|ARS")).toEqual({ date: "2026-11-11" });
  });

  it("un cheque con otra fecha se muestra, pero no se tilda solo", () => {
    const d = difs(pago({ date: "2026-11-01", paymentMethod: "cheque" }));
    expect(d[0].campo).toBe("fecha");
    expect(d[0].sugerida).toBe(false);
  });

  it("cargado en efectivo negro y salió por el banco: sugiere cuenta y medio", () => {
    const p = pago({ paymentMethod: "efectivo", administration: "negro", cuentaId: "efectivo|De Raiz|negro|ARS" });
    const d = difs(p);
    expect(d.map((x) => x.campo)).toEqual(["cuenta", "medio"]);
    expect(d[0].cargado).toBe("Efectivo negro");
    expect(d[0].banco).toBe("Patagonia $");
    expect(correccionDelPago(["cuenta", "medio"], p, mov, "banco|De Raiz|patagonia|ARS")).toEqual({ cuentaId: "banco|De Raiz|patagonia|ARS", paymentMethod: "transferencia", administration: "blanco" });
  });

  it("cargado en otro banco: sugiere la cuenta", () => {
    const d = difs(pago({ cuentaId: "banco|De Raiz|santander|ARS" }));
    expect(d).toEqual([{ campo: "cuenta", titulo: "Cuenta de donde salió", cargado: "Santander $", banco: "Patagonia $", sugerida: true }]);
  });

  it("el importe distinto se muestra pero no se tilda solo", () => {
    const d = difs(pago({ amount: 187000 }));
    expect(d).toEqual([{ campo: "importe", titulo: "Importe", cargado: "$187000", banco: "$187650", sugerida: false }]);
    expect(correccionDelPago(["importe"], pago({ amount: 187000 }), mov, undefined)).toEqual({ amount: 187650 });
  });

  it("solo se cambia lo que se tildó, y queda anotado desde qué valor", () => {
    const p = pago({ date: "2026-11-10", amount: 187000 });
    const d = difs(p);
    expect(correccionDelPago(["fecha"], p, mov, "x")).toEqual({ date: "2026-11-11" });
    expect(notaDeCorreccion(d, ["fecha"], "2026-11-30")).toBe("Corregido al linkear con el extracto el 30/11/2026: fecha 10/11/2026 → 11/11/2026");
    expect(notaDeCorreccion(d, [], "2026-11-30")).toBe("");
  });
});

describe("el extracto sugiere también el pago que está mal cargado", () => {
  const m: MovimientoF = { id: 1, company: "De Raiz", bank: "Patagonia", currency: "ARS", date: "2026-11-11", concept: "TRANSF. TERCEROS", movementType: "debito", amount: 187650, balance: 1000 };
  const p = (extra: Partial<PagoBancoF> = {}): PagoBancoF => ({ id: 50, company: "De Raiz", date: "2026-11-10", amount: 187650, supplier: "Carpintería", description: "Factura A 5070", paymentMethod: "efectivo", cuentaId: "efectivo|De Raiz|negro|ARS", ...extra });

  it("un pago del mismo importe cargado en efectivo se sugiere, avisando que hay que corregirlo", () => {
    const x = fichasDeExtracto([m], [p()], [])[0].movimientos[0];
    expect(x.estado).toBe("sugerido");
    expect((x.sugerencia as any).pagoId).toBe(50);
    expect(x.detalle).toContain("revisar cómo está cargado");
  });

  it("si hay uno bien cargado, gana ese", () => {
    const x = fichasDeExtracto([m], [p(), p({ id: 51, paymentMethod: "transferencia", cuentaId: "banco|De Raiz|patagonia|ARS" })], [])[0].movimientos[0];
    expect((x.sugerencia as any).pagoId).toBe(51);
    expect(x.detalle).not.toContain("revisar");
  });

  it("no sugiere el de otra empresa ni el de fecha lejana", () => {
    expect(fichasDeExtracto([m], [p({ company: "BGA", cuentaId: "efectivo|BGA|negro|ARS" })], [])[0].movimientos[0].estado).toBe("pendiente");
    expect(fichasDeExtracto([m], [p({ date: "2026-09-01" })], [])[0].movimientos[0].estado).toBe("pendiente");
  });
});
