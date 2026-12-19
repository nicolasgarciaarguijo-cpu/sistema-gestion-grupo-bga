import { administracionSegunPct, partesAdicional, pctFacturadoAdicional } from "./adicionales";

describe("% facturado de un adicional (18/12/2026)", () => {
  it("lo facturado es blanco con IVA y el resto negro sin IVA", () => {
    expect(partesAdicional({ amount: 1000000, billedPct: 50 })).toEqual({
      pct: 50, ivaPct: 21, neto: 1000000, netoBlanco: 500000, iva: 105000, totalBlanco: 605000, negro: 500000, total: 1105000,
    });
  });
  it("los de antes no cambian: blanco 100%, negro 0%", () => {
    expect(partesAdicional({ amount: 1000 }).totalBlanco).toBe(1210);
    expect(partesAdicional({ amount: 1000 }).negro).toBe(0);
    expect(partesAdicional({ amount: 1000, administration: "negro" })).toMatchObject({ netoBlanco: 0, iva: 0, negro: 1000, total: 1000 });
  });
  it("el 0% cargado vale 0 (no vuelve a 100) y no pasa de 100", () => {
    expect(pctFacturadoAdicional({ billedPct: 0, administration: "blanco" })).toBe(0);
    expect(pctFacturadoAdicional({ billedPct: 150 })).toBe(100);
    expect(administracionSegunPct(0)).toBe("negro");
    expect(administracionSegunPct(30)).toBe("blanco");
  });
});
