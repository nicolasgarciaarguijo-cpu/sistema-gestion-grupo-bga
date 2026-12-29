import { enNegativo, entradasReintegros, faltaEnReintegro, plataDeReintegros, reintegroRepetido, reintegrosEnResumenes, type ReintegroLike } from "./reintegros";
import { repartoDeResumenes } from "./pagoResumenTarjeta";
import { fichaDelResumen, type RenglonF, type ResumenF, type TarjetaF } from "./fichaTarjeta";
import { fichasDeExtracto, type MovimientoF } from "./fichaExtracto";
import { plataDelSistema } from "./plataDelSistema";
import { splitModuleDataByCompany } from "./companyState";

const r = (p: Partial<ReintegroLike>): ReintegroLike => ({ id: 1, company: "BGA", fecha: "2026-11-10", monto: 10, donde: "cuenta", cuentaId: "c1", motivo: "Promoción", ...p });
const deTarjeta = (p: Partial<ReintegroLike> = {}) => r({ donde: "tarjeta", cuentaId: undefined, tarjetaId: 9, ...p });
const resumen = { id: 100, company: "BGA", cardId: 9, closingDate: "2026-11-26", dueDate: "2026-12-07", totalArs: 90 };
const viejo = { id: 50, company: "BGA", cardId: 9, closingDate: "2026-09-26", dueDate: "2026-10-07", totalArs: 90 };
const porId = new Map([resumen, viejo].map((x) => [x.id, x]));
const cuentaDe = () => "banco";

describe("reintegros del banco y de la tarjeta", () => {
  it("pide lo necesario para guardar", () => {
    expect(faltaEnReintegro(r({}))).toBeNull();
    expect(faltaEnReintegro(r({ monto: 0 }))).toContain("monto");
    expect(faltaEnReintegro(r({ cuentaId: undefined }))).toContain("cuenta");
    expect(faltaEnReintegro(deTarjeta({ tarjetaId: undefined }))).toContain("tarjeta");
    expect(faltaEnReintegro(r({ motivo: " " }))).toContain("motivo");
  });

  it("en la cuenta: entra ese dia, en el saldo y en el cash flow", () => {
    expect(plataDeReintegros([r({})], [], porId, cuentaDe)).toEqual([expect.objectContaining({ date: "2026-11-10", cuentaId: "c1", amount: 10 })]);
    expect(entradasReintegros([r({ moneda: "USD" })], [], new Map())[0]).toEqual(expect.objectContaining({ date: "2026-11-10", amount: 10, statusLabel: "credito", currency: "USD", conceptKey: "iv_reintegro_banco" }));
  });

  it("en la tarjeta: descuenta del resumen, no entra en la cuenta y el cash flow da lo que se pago", () => {
    const q = reintegrosEnResumenes([deTarjeta()], [resumen]);
    expect(q[0].statementId).toBe(100);
    const reparto = repartoDeResumenes([resumen], [{ statementId: 100, monto: 100 }, ...enNegativo(q)]);
    expect(reparto.get(100)).toEqual(expect.objectContaining({ linkeado: 90, resto: 0, deMas: 0, montoPagado: 90 }));
    const e = entradasReintegros([deTarjeta()], q, reparto)[0];
    expect(e.date).toBe("2026-12-07");
    expect(-100 + e.amount - reparto.get(100)!.restoPagado).toBe(-90);
    expect(plataDeReintegros([deTarjeta()], q, porId, cuentaDe)).toEqual([]);
  });

  it("resumen pagado en parte: el cash flow sigue dando lo que salio del banco", () => {
    const q = reintegrosEnResumenes([deTarjeta()], [resumen]);
    const reparto = repartoDeResumenes([{ ...resumen, paid: true, paidAmountArs: 45 }], [{ statementId: 100, monto: 100 }, ...enNegativo(q)]);
    const e = entradasReintegros([deTarjeta()], q, reparto)[0];
    expect(e.amount).toBe(5); // las compras entran por 50
  });

  it("sin resumen todavia: en su fecha y sin tocar la cuenta; en un resumen viejo vuelve a la cuenta", () => {
    const sin = reintegrosEnResumenes([deTarjeta()], []);
    expect(entradasReintegros([deTarjeta()], sin, new Map())[0].date).toBe("2026-11-10");
    expect(plataDeReintegros([deTarjeta()], sin, porId, cuentaDe)).toEqual([]);
    const v = deTarjeta({ fecha: "2026-09-10" });
    expect(plataDeReintegros([v], reintegrosEnResumenes([v], [viejo]), porId, cuentaDe)).toEqual([expect.objectContaining({ date: "2026-10-07", cuentaId: "banco" })]);
  });

  it("avisa del repetido solo en el mismo lugar", () => {
    expect(reintegroRepetido(r({ id: 2, fecha: "2026-11-12" }), [r({})])?.id).toBe(1);
    expect(reintegroRepetido(r({ id: 2, fecha: "2026-11-20" }), [r({})])).toBeUndefined();
    expect(reintegroRepetido(deTarjeta({ id: 2 }), [r({})])).toBeUndefined();
  });

  it("suma en el saldo de la cuenta y se guarda por empresa", () => {
    const vacias: any = new Proxy({ reintegrosBanco: plataDeReintegros([r({})], [], porId, cuentaDe) }, { get: (t: any, k) => (k in t ? t[k] : []) });
    expect(plataDelSistema(vacias).filter((x) => x.origen === "Reintegro del banco")).toEqual([expect.objectContaining({ sentido: "entra", amount: 10, cuentaId: "c1" })]);
    expect((splitModuleDataByCompany("cash-flow", { reintegros: [r({})] }, ["BGA"]).BGA as any).reintegros).toHaveLength(1);
  });
});

describe("linkear el reintegro", () => {
  const tarjetas: TarjetaF[] = [{ id: 9, company: "BGA", name: "Visa", bank: "Patagonia", lastDigits: "" }];
  const renglon = (p: Partial<RenglonF>): RenglonF => ({ id: 1, company: "BGA", cardId: 9, statementId: 100, date: "2026-11-11", description: "BONIF PROMO", amount: -10, currency: "ARS", cardDigits: "", holder: "", ...p });
  const reint = { id: 1, company: "BGA", tarjetaId: 9, date: "2026-11-10", amount: 10, motivo: "Promoción" };
  const ficha = (rs: RenglonF[], rr = [reint]) => fichaDelResumen(resumen as ResumenF, rs, [], tarjetas, [resumen as ResumenF], rs, [], rr);

  it("el renglon en negativo se sugiere, se linkea y no cuenta como comision", () => {
    const comision = renglon({ id: 2, description: "IMPUESTO DE SELLOS", amount: 40 });
    expect(ficha([renglon({})]).renglones[0]).toEqual(expect.objectContaining({ estado: "sugerido", reintegroSugerido: reint }));
    const f = ficha([renglon({ reintegroId: 1 }), comision]);
    expect(f.renglones[0]).toEqual(expect.objectContaining({ estado: "linkeado", reintegro: reint }));
    expect(f.comisionesArs).toBe(40);
    // Un solo reintegro no se sugiere para dos renglones.
    expect(ficha([renglon({}), renglon({ id: 3 })]).renglones.filter((x) => x.reintegroSugerido)).toHaveLength(1);
  });

  it("el pago del resumen anterior no es un reintegro, y un link a uno borrado vuelve a quedar abierto", () => {
    expect(ficha([renglon({ description: "SU PAGO EN PESOS" })]).renglones[0].estado).toBe("pago_resumen");
    expect(ficha([renglon({ reintegroId: 77 })], []).renglones[0].estado).not.toBe("linkeado");
  });

  it("el credito del extracto se sugiere y queda linkeado", () => {
    const mov: MovimientoF = { id: 5, company: "BGA", bank: "Santander", currency: "ARS", date: "2026-11-11", concept: "Devolucion", movementType: "credito", amount: 10, balance: 100 };
    const c = { id: 1, company: "BGA", date: "2026-11-10", amount: 10, motivo: "Promoción", cuentaId: undefined as string | undefined, bankEntryId: null as number | null };
    const con = (x: Partial<typeof c>, m = mov) => fichasDeExtracto([m], [], [], [], [], [{ ...c, ...x }])[0].movimientos[0];
    expect(con({}).sugerencia).toEqual(expect.objectContaining({ tipo: "reintegro", reintegroId: 1 }));
    expect(con({ bankEntryId: 5 })).toEqual(expect.objectContaining({ estado: "linkeado", detalle: "Reintegro · Promoción" }));
    expect(con({}, { ...mov, movementType: "debito" }).sugerencia?.tipo).not.toBe("reintegro");
  });
});
