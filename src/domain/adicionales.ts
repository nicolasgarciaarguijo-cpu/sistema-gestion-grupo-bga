// % FACTURADO DE CADA ADICIONAL (Nicolas, 18/12/2026: "la posibilidad de facturar tambien un porcentaje del valor del
// trabajo y dejar estipulado que lo facturado es blanco y lo que no tenga factura es negro"). Igual que el trabajo:
// la parte facturada es BLANCO (neto + IVA) y el resto es NEGRO (sin IVA). El IVA va solo sobre la parte facturada.
// Es la unica cuenta: la usan el resumen del trabajo, los totales de la ficha y el resumen para el cliente.

export type AdicionalFacturable = {
  amount?: number;
  administration?: "blanco" | "negro";
  billedPct?: number;
  vatRate?: number;
};

// Sin % cargado (los de antes): blanco = 100% facturado, negro = 0%.
export function pctFacturadoAdicional(a: AdicionalFacturable): number {
  if (a.billedPct === undefined || a.billedPct === null || !Number.isFinite(Number(a.billedPct)))
    return a.administration === "negro" ? 0 : 100;
  return Math.max(0, Math.min(100, Number(a.billedPct)));
}

export function partesAdicional(a: AdicionalFacturable, ivaPctDefault = 21) {
  const neto = Number(a.amount || 0);
  const pct = pctFacturadoAdicional(a);
  const ivaPct = Number(a.vatRate ?? ivaPctDefault);
  const netoBlanco = neto * (pct / 100);
  const negro = neto - netoBlanco;
  const iva = netoBlanco * (ivaPct / 100);
  return { pct, ivaPct, neto, netoBlanco, iva, totalBlanco: netoBlanco + iva, negro, total: neto + iva };
}

// El circuito que se guarda junto con el %: si algo se factura, blanco; si nada, negro.
export const administracionSegunPct = (pct: number): "blanco" | "negro" => (Number(pct) > 0 ? "blanco" : "negro");
