import { abrirFoto, armarSiempre, crearCacheCampos, crearCopiaLocal, firmaDeCampos, fotoDelEstado, jsonDeCampo, mismaFoto } from "./guardadoLiviano";

// Base del navegador de mentira: alcanza con get / put / delete / clear y el aviso de "termino".
const baseFalsa = () => {
  const datos = new Map<string, any>();
  const puestas: string[] = [];
  const abrir = async () =>
    ({
      close: () => undefined,
      transaction: () => {
        const tx: any = {};
        let pendientes = 0;
        const revisar = () => setTimeout(() => pendientes === 0 && !tx.fin && ((tx.fin = true), tx.oncomplete?.()), 0);
        const pedir = (hacer: () => unknown) => {
          const p: any = {};
          pendientes += 1;
          setTimeout(() => {
            p.result = hacer();
            p.onsuccess?.();
            pendientes -= 1;
            revisar();
          }, 0);
          return p;
        };
        tx.objectStore = () => ({
          get: (k: string) => pedir(() => datos.get(k)),
          put: (v: any, k: string) => pedir(() => (puestas.push(k), datos.set(k, v), k)),
          delete: (k: string) => pedir(() => void datos.delete(k)),
          clear: () => pedir(() => datos.clear()),
        });
        return tx;
      },
    }) as any;
  return { datos, puestas, abrir };
};

const estado = (extra = {}) => ({ trabajos: [{ id: 1, n: "Río — ñ" }], gastos: [{ id: 2, v: undefined }], mes: "2026-12", nada: undefined, ...extra });

test("la firma es identica a JSON.stringify, con y sin cache", () => {
  const d = estado();
  expect(firmaDeCampos(d)).toBe(JSON.stringify(d));
  const c = crearCacheCampos();
  const conCache = { ...d, trabajos: c("trabajos", d.trabajos, () => d.trabajos.map((x) => ({ ...x }))) };
  expect(firmaDeCampos(conCache)).toBe(JSON.stringify(d));
  expect(firmaDeCampos(conCache)).toBe(JSON.stringify(d));
  expect(firmaDeCampos(d, ["mes", "nada", "gastos"])).toBe(JSON.stringify({ mes: d.mes, nada: undefined, gastos: d.gastos }));
});

test("el cache rehace solo el campo cuya fuente cambio", () => {
  const c = crearCacheCampos();
  const armar = jest.fn(() => [1]);
  const fuente = [1];
  const a = c("x", fuente, armar);
  expect(c("x", fuente, armar)).toBe(a);
  expect(armar).toHaveBeenCalledTimes(1);
  expect(c("x", [1], armar)).not.toBe(a);
  armarSiempre("x", fuente, armar);
  expect(armar).toHaveBeenCalledTimes(3);
});

test("lo que no sale del cache se pasa a texto siempre de nuevo", () => {
  const v = [{ a: 1 }];
  expect(jsonDeCampo(v)).toBe('[{"a":1}]');
  v[0].a = 2;
  expect(jsonDeCampo(v)).toBe('[{"a":2}]');
});

test("atras: la foto vuelve al estado exacto y detecta los cambios", () => {
  const uno = fotoDelEstado(estado());
  const dos = fotoDelEstado(estado({ mes: "2027-01" }), uno);
  expect(mismaFoto(uno, fotoDelEstado(estado(), uno))).toBe(true);
  expect(mismaFoto(uno, dos)).toBe(false);
  expect(abrirFoto(uno)).toEqual(JSON.parse(JSON.stringify(estado())));
});

test("copia local: guarda, relee y reescribe solo lo que cambio", async () => {
  const b = baseFalsa();
  const copia = crearCopiaLocal(b.abrir, "s", "main");
  expect(await copia.leer()).toBeUndefined();
  await copia.escribir({ version: 1, savedAt: "2026-12-19T10", data: estado() });
  b.puestas.length = 0;
  await copia.escribir({ version: 1, savedAt: "2026-12-19T11", data: estado({ mes: "2027-01" }) });
  expect(b.puestas).toEqual(["campo:mes", "ficha"]);
  expect(await copia.leer()).toEqual({ version: 1, savedAt: "2026-12-19T11", data: JSON.parse(JSON.stringify(estado({ mes: "2027-01" }))) });
  await copia.borrar();
  expect(b.datos.size).toBe(0);
});

test("copia local: lee la copia vieja, la reemplaza, y con otra pestaña escribe todo", async () => {
  const b = baseFalsa();
  const vieja = { version: 1, savedAt: "2026-12-18", data: { mes: "v" } };
  b.datos.set("main", vieja);
  const a = crearCopiaLocal(b.abrir, "s", "main");
  const otra = crearCopiaLocal(b.abrir, "s", "main");
  expect(await a.leer()).toEqual(vieja);
  await a.escribir({ version: 1, savedAt: "2026-12-19T1", data: estado() });
  expect(b.datos.has("main")).toBe(false);
  await otra.escribir({ version: 1, savedAt: "2026-12-19T2", data: estado({ trabajos: [] }) });
  await a.escribir({ version: 1, savedAt: "2026-12-19T3", data: estado() });
  expect(((await a.leer()) as any).data.trabajos).toHaveLength(1);
});
