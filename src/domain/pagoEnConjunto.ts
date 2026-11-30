// PAGO EN CONJUNTO (Nicolas, 30/11/2026):
//   "existe la posibilidad que se paguen varias facturas con pagos dividiendo el total en X cantidades, por lo que habria
//    que ver la forma de vincular que sume los totales para ir descontando del pago en conjunto".
//
// Se eligen varias facturas de un proveedor, se suma lo que falta pagar de todas y los pagos (un cheque, tres cheques, una
// transferencia) se cargan contra ESE total. Ningun pago corresponde a una factura en particular: el sistema lo reparte.
//
// Regla acordada: las facturas se van cancelando DE A UNA, en orden, de la mas vieja a la mas nueva. Asi la cuenta
// corriente del proveedor siempre dice que factura esta cancelada y cual tiene saldo. Un pago que termina una factura y
// empieza la siguiente se parte en dos (o mas) partes: cada parte queda como un pago normal de su factura, asi nada del
// resto del sistema cambia. Las partes del mismo pago llevan la misma clave, para verlas juntas y linkearlas con el
// movimiento del banco (que ya admite varios pagos que suman).
// Puro.

const r2 = (n: number) => Math.round(n * 100) / 100;
const TOL = 1;

export type FacturaDelConjunto = { id: number; fecha: string; numero: string; saldo: number };
export type PagoDelConjunto = { key: string; fecha: string; monto: number };
export type ParteDePago = { pagoKey: string; facturaId: number; monto: number };
export type RepartoEnConjunto = {
  partes: ParteDePago[];
  // Como queda cada factura: cuanto se le aplica en esta carga y cuanto le sigue faltando.
  facturas: Array<{ id: number; saldoAntes: number; aplicado: number; saldoDespues: number; cancelada: boolean }>;
  totalFacturas: number; // lo que falta pagar de las facturas elegidas
  totalPagos: number;
  falta: number; // lo que queda sin pagar del conjunto despues de esta carga
  sobra: number; // lo que los pagos pasan del total: no se puede guardar asi
};

/** Las facturas en el orden en que se cancelan: de la mas vieja a la mas nueva (y por numero si son del mismo dia). */
export const ordenDeCancelacion = <T extends { fecha: string; numero: string; id: number }>(facturas: T[]): T[] =>
  facturas.slice().sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "") || String(a.numero || "").localeCompare(String(b.numero || ""), undefined, { numeric: true }) || a.id - b.id);

export function repartirPagos(facturas: FacturaDelConjunto[], pagos: PagoDelConjunto[]): RepartoEnConjunto {
  const orden = ordenDeCancelacion(facturas.filter((f) => Number(f.saldo) > 0));
  const resta = new Map(orden.map((f) => [f.id, r2(Number(f.saldo))]));
  const partes: ParteDePago[] = [];
  let sobra = 0;
  let i = 0;
  pagos
    .filter((p) => Number(p.monto) > 0)
    .forEach((p) => {
      let queda = r2(Number(p.monto));
      while (queda > 0.005 && i < orden.length) {
        const f = orden[i];
        const saldo = resta.get(f.id) || 0;
        const usa = r2(Math.min(queda, saldo));
        if (usa > 0) {
          partes.push({ pagoKey: p.key, facturaId: f.id, monto: usa });
          resta.set(f.id, r2(saldo - usa));
          queda = r2(queda - usa);
        }
        if ((resta.get(f.id) || 0) <= 0.005) i += 1;
      }
      sobra = r2(sobra + queda);
    });
  const totalFacturas = r2(orden.reduce((a, f) => a + Number(f.saldo), 0));
  const totalPagos = r2(pagos.reduce((a, p) => a + Math.max(0, Number(p.monto) || 0), 0));
  return {
    partes,
    facturas: orden.map((f) => {
      const despues = resta.get(f.id) || 0;
      return { id: f.id, saldoAntes: r2(Number(f.saldo)), aplicado: r2(Number(f.saldo) - despues), saldoDespues: despues, cancelada: despues <= TOL };
    }),
    totalFacturas,
    totalPagos,
    falta: r2(Math.max(0, totalFacturas - totalPagos)),
    sobra: sobra > TOL ? sobra : 0,
  };
}
