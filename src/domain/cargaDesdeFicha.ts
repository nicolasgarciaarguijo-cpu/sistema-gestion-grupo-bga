// LA FICHA CARGA LA PLANILLA DEL PRESUPUESTO (Nicolas, 27/12/2026): "voy armando el mueble y a partir del tipo de mueble y sus selecciones me va
// cargando la planilla de presupuestacion". Cada fila que viene de la ficha guarda lo que puso la ficha (`sello`): si despues se corrigio a
// mano, ese dato no se pisa. Las filas cargadas a mano no se tocan nunca (por ahora se cotiza de las dos formas).
export type FilaDeFicha = { id: number; desdeMuebles?: boolean; sello?: Record<string, string | number> };

const tocado = <T extends FilaDeFicha>(f: T, campo: string) => !!f.sello && campo in f.sello && f.sello[campo] !== (f as Record<string, unknown>)[campo];

export function mezclarDesdeFicha<T extends FilaDeFicha>(previas: T[], nuevas: Array<Omit<T, "id">>, claveDe: (f: Omit<T, "id">) => string, campos: Array<keyof T & string>, identidad: keyof T & string, nuevoId: () => number): T[] {
  const sellar = (f: Omit<T, "id">) => Object.fromEntries(campos.map((c) => [c, (f as Record<string, unknown>)[c] as string | number]));
  const porClave = new Map(nuevas.map((f) => [claveDe(f), f]));
  const out: T[] = [];
  previas.forEach((p) => {
    if (!p.desdeMuebles) { out.push(p); return; }
    const clave = claveDe(p);
    const nueva = porClave.get(clave);
    const corregidos = campos.filter((c) => tocado(p, c));
    if (!nueva) { if (corregidos.length) out.push(p); return; } // ya no esta en la ficha: se va, salvo que se haya corregido
    porClave.delete(clave);
    if (tocado(p, identidad)) { out.push(p); return; } // le cambiaron el articulo o la persona: es suya
    const f = { ...p, ...nueva, id: p.id, sello: sellar(nueva) } as T;
    corregidos.forEach((c) => { (f as Record<string, unknown>)[c] = p[c]; });
    out.push(f);
  });
  nuevas.forEach((f) => { if (porClave.get(claveDe(f)) === f) out.push({ ...f, id: nuevoId(), desdeMuebles: true, sello: sellar(f) } as unknown as T); });
  return out;
}
