// ORGANIGRAMA Y EQUIPOS (Nicolas, 26/12/2026): "ir viendo como van reportando las distintas personas y a quien". Cada persona
// guarda en su ficha su puesto, a quien reporta y en que equipo trabaja. Aca se arma el arbol y se controla que no haya vueltas.
export type PersonaOrg = { id: number; name: string; company: string; puesto?: string; reportaA?: number; equipo?: string };
export type NodoOrg = { persona: PersonaOrg; aCargo: NodoOrg[] };

const porNombre = (a: PersonaOrg, b: PersonaOrg) => a.name.localeCompare(b.name);

/** Toda la gente que depende de alguien, en cualquier nivel. */
export function dependenDe(id: number, personas: PersonaOrg[]): Set<number> {
  const out = new Set<number>();
  const cola = [id];
  while (cola.length) {
    const jefe = cola.pop();
    personas.forEach((p) => {
      if (p.reportaA === jefe && p.id !== id && !out.has(p.id)) {
        out.add(p.id);
        cola.push(p.id);
      }
    });
  }
  return out;
}

/** A quien puede reportar: cualquiera menos ella misma y la gente que depende de ella. */
export function jefesPosibles(id: number, personas: PersonaOrg[]): PersonaOrg[] {
  const abajo = dependenDe(id, personas);
  return personas.filter((p) => p.id !== id && !abajo.has(p.id)).sort(porNombre);
}

/** El arbol. Quien no reporta a nadie (o a alguien que ya no esta) va arriba. Nadie se pierde ni se repite. */
export function armarOrganigrama(personas: PersonaOrg[]): NodoOrg[] {
  const ids = new Set(personas.map((p) => p.id));
  const puestos = new Set<number>();
  const nodo = (persona: PersonaOrg): NodoOrg => {
    puestos.add(persona.id);
    const aCargo = personas.filter((p) => p.reportaA === persona.id && p.id !== persona.id).sort(porNombre);
    return { persona, aCargo: aCargo.filter((p) => !puestos.has(p.id)).map(nodo) };
  };
  const arbol = personas.filter((p) => p.reportaA == null || !ids.has(p.reportaA)).sort(porNombre).map(nodo);
  // Dos personas que quedaron reportandose entre si (cargadas a la vez en dos maquinas): igual se muestran.
  personas.forEach((p) => {
    if (!puestos.has(p.id)) arbol.push(nodo(p));
  });
  // Primero los que tienen gente a cargo; los sueltos, al final.
  return arbol.sort((a, b) => Number(b.aCargo.length > 0) - Number(a.aCargo.length > 0));
}

export function equiposDeTrabajo(personas: PersonaOrg[]): Array<{ equipo: string; personas: PersonaOrg[] }> {
  const m = new Map<string, PersonaOrg[]>();
  personas.forEach((p) => {
    const e = (p.equipo || "").trim();
    if (e) m.set(e, [...(m.get(e) || []), p]);
  });
  return Array.from(m, ([equipo, ps]) => ({ equipo, personas: ps.sort(porNombre) })).sort((a, b) => a.equipo.localeCompare(b.equipo));
}
