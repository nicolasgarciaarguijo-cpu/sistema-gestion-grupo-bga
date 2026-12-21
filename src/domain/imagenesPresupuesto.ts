// Imagenes pegadas adentro de los presupuestos guardados (logos y referencias). El mismo logo estaba copiado entero en
// cada presupuesto (126 veces, 3,9 MB). Se sube UNA vez y todos apuntan al mismo archivo.

type ConImagen = { preview?: string };
type ConFoto = { snapshot?: any };

const esPegada = (src?: string): src is string => typeof src === "string" && src.startsWith("data:");

/** Las imagenes pegadas, sin repetir. */
export const imagenesPegadas = (presupuestos: readonly ConFoto[]): string[] => {
  const unicas = new Set<string>();
  presupuestos.forEach((p) => {
    const b = p.snapshot?.budget;
    [...(b?.logos || []), ...(b?.referenceImages || [])].forEach((img: ConImagen) => {
      if (esPegada(img?.preview)) unicas.add(img.preview);
    });
  });
  return Array.from(unicas);
};

export const conEnlaces = <I extends ConImagen>(imagenes: I[] | undefined, enlaces: ReadonlyMap<string, string>): I[] | undefined =>
  imagenes?.some((img) => img.preview && enlaces.has(img.preview))
    ? imagenes.map((img) => (img.preview && enlaces.has(img.preview) ? { ...img, preview: enlaces.get(img.preview) } : img))
    : imagenes;

/** Cambia cada imagen ya subida por su enlace. Lo que no se pudo subir queda como estaba. */
export const presupuestosConEnlaces = <P extends ConFoto>(presupuestos: P[], enlaces: ReadonlyMap<string, string>): P[] =>
  presupuestos.map((p) => {
    const b = p.snapshot?.budget;
    if (!b) return p;
    const logos = conEnlaces(b.logos, enlaces);
    const referenceImages = conEnlaces(b.referenceImages, enlaces);
    if (logos === b.logos && referenceImages === b.referenceImages) return p;
    return { ...p, snapshot: { ...p.snapshot, budget: { ...b, logos, referenceImages } } };
  });
