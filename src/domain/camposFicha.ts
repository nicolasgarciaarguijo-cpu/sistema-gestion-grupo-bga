// DATOS PROPIOS DE CADA FICHA (Nicolas, 26/12/2026: "dejemos que cada ficha sea editable, tanto las columnas como la informacion; que
// podamos agregar columnas o caracteristicas sin comprometer el resto"). La definicion es una sola por tipo de ficha; cada ficha guarda
// sus valores en `extras` por id de campo. No entran en ningun calculo.
export type TipoFicha = "maquina" | "rutina" | "trabajo" | "tarea";
export type TipoCampo = "texto" | "numero" | "fecha" | "lista" | "si_no";
export type CampoFicha = { id: number; ficha: TipoFicha; nombre: string; tipo: TipoCampo; opciones?: string[]; enColumna?: boolean; orden?: number };
export type Extras = Record<string, string>;
export const TIPOS_CAMPO: Array<{ value: TipoCampo; label: string }> = [
  { value: "texto", label: "Texto" },
  { value: "numero", label: "Número" },
  { value: "fecha", label: "Fecha" },
  { value: "lista", label: "Lista para elegir" },
  { value: "si_no", label: "Sí / No" },
];
export const camposDe = (campos: CampoFicha[], ficha: TipoFicha) => campos.filter((c) => c.ficha === ficha).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || a.id - b.id);
export const columnasDe = (campos: CampoFicha[], ficha: TipoFicha) => camposDe(campos, ficha).filter((c) => c.enColumna);
export function textoDelCampo(c: CampoFicha, extras?: Extras): string {
  const v = extras?.[String(c.id)] || "";
  if (!v) return "";
  if (c.tipo === "fecha") return v.split("-").reverse().join("/");
  if (c.tipo === "si_no") return v === "si" ? "Sí" : "No";
  return v;
}
export const conExtra = (extras: Extras | undefined, id: number, valor: string): Extras | undefined => {
  const out = { ...(extras || {}) };
  if (valor) out[String(id)] = valor;
  else delete out[String(id)];
  return Object.keys(out).length ? out : undefined;
};
