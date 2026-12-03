// PAGO EN CONJUNTO CON TARJETA (Nicolas, 03/12/2026): "con la tarjeta de credito pagamos en cuotas el conjunto de
// facturas efectuadas en un periodo. Cargo el resumen, tengo el importe y quiero vincularlo con los pagos de esas
// facturas".
//
// El pago en conjunto (domain/pagoEnConjunto) parte UNA compra en varios pagos, uno por factura, para que la cuenta
// corriente del proveedor diga que factura quedo cancelada. Pero para la tarjeta es UNA sola compra: el resumen trae un
// renglon por cuota con el TOTAL de la compra dividido en las cuotas. Por eso, para todo lo que mira la tarjeta
// (cuotas esperadas, sugerencias, linkeo del renglon), las partes del mismo pago se juntan en una sola compra.
//
// La compra junta usa el id de una de sus partes (la de id mas chico, siempre la misma) como REPRESENTANTE: el renglon
// del resumen se linkea con ese id y el resto de las partes lo sigue a traves de este mapa. Puro.

export type PagoConTarjetaParte = {
  id: number;
  amount: number;
  pagoConjuntoId?: number;
  pagoConjuntoParte?: string;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const claveDe = (p: PagoConTarjetaParte) =>
  p.pagoConjuntoId != null && p.pagoConjuntoParte ? `${p.pagoConjuntoId}:${p.pagoConjuntoParte}` : null;

export type ConjuntosConTarjeta<T> = {
  // Los pagos con tarjeta como los ve la tarjeta: cada pago en conjunto es UNA compra por el total.
  compras: T[];
  // id de cualquier parte -> id del representante (los pagos sueltos no estan).
  representante: Map<number, number>;
  // id del representante -> ids de todas sus partes (solo los que tienen mas de una).
  partes: Map<number, number[]>;
};

export function agruparConjuntosConTarjeta<T extends PagoConTarjetaParte>(pagos: T[]): ConjuntosConTarjeta<T> {
  const grupos = new Map<string, T[]>();
  pagos.forEach((p) => {
    const k = claveDe(p);
    if (k) grupos.set(k, [...(grupos.get(k) || []), p]);
  });
  const representante = new Map<number, number>();
  const partes = new Map<number, number[]>();
  const juntas = new Map<number, T>(); // representante -> compra junta
  grupos.forEach((lista) => {
    if (lista.length < 2) return;
    const rep = lista.reduce((a, b) => (b.id < a.id ? b : a));
    lista.forEach((p) => representante.set(p.id, rep.id));
    partes.set(rep.id, lista.map((p) => p.id));
    juntas.set(rep.id, { ...rep, amount: r2(lista.reduce((a, p) => a + Number(p.amount || 0), 0)) });
  });
  const compras: T[] = [];
  pagos.forEach((p) => {
    const rep = representante.get(p.id);
    if (rep == null) compras.push(p);
    else if (rep === p.id) compras.push(juntas.get(rep)!);
  });
  return { compras, representante, partes };
}

// Total de la compra con tarjeta a partir de UN renglon del resumen: el renglon es una cuota ("02/06"), asi que la
// compra es el importe por la cantidad de cuotas. Sin cuotas en el texto, el renglon es la compra entera.
export function compraDelRenglon(importe: number, cuotas: { cuota: number; de: number } | null): { total: number; cuotas: number; cuota: number } {
  const de = cuotas ? Math.max(1, cuotas.de) : 1;
  return { total: r2(Number(importe || 0) * de), cuotas: de, cuota: cuotas ? cuotas.cuota : 1 };
}
