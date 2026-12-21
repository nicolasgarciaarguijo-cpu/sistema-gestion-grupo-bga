// GUARDADO LIVIANO (Nicolas, 2026-12-19: "el sistema esta muy lento"). Antes, cada cambio volvia a copiar y a pasar
// a texto la base ENTERA varias veces (para "Atras", para saber si algo cambio y para la copia del navegador).
// Ahora cada campo del estado (trabajos, presupuestos, gastos...) recuerda su texto y solo se rehace el que cambio.
//
// El texto que sale es EXACTAMENTE el de JSON.stringify: las firmas se comparan con las de la base.

type Datos = Record<string, unknown>;

/** Solo entra lo que arma `crearCacheCampos`: cualquier otro valor se pasa a texto siempre de nuevo. */
const textos = new WeakMap<object, { json?: string }>();

export const jsonDeCampo = (valor: unknown): string | undefined => {
  const guardado = typeof valor === "object" && valor !== null ? textos.get(valor) : undefined;
  if (!guardado) return JSON.stringify(valor);
  if (guardado.json === undefined) guardado.json = JSON.stringify(valor);
  return guardado.json;
};

/** Igual a JSON.stringify(datos), reusando el texto de los campos que no cambiaron. */
export const firmaDeCampos = (datos: object, campos: readonly string[] = Object.keys(datos)): string => {
  const partes: string[] = [];
  campos.forEach((campo) => {
    const json = jsonDeCampo((datos as Datos)[campo]);
    if (json !== undefined) partes.push(JSON.stringify(campo) + ":" + json);
  });
  return "{" + partes.join(",") + "}";
};

export type ArmarCampo = <T>(campo: string, fuente: unknown, armar: () => T) => T;

/** Sin recordar nada: arma cada campo de cero. */
export const armarSiempre: ArmarCampo = (_campo, _fuente, armar) => armar();

/** Devuelve la misma copia del campo mientras su fuente (el estado de React) sea la misma. */
export const crearCacheCampos = (): ArmarCampo => {
  const campos = new Map<string, { fuente: unknown; valor: unknown }>();
  return <T,>(campo: string, fuente: unknown, armar: () => T): T => {
    const previo = campos.get(campo);
    if (previo && previo.fuente === fuente) return previo.valor as T;
    const valor = armar();
    campos.set(campo, { fuente, valor });
    if (typeof valor === "object" && valor !== null) textos.set(valor as unknown as object, {});
    return valor;
  };
};

// ---------- "Atras" / "Rehacer" ----------

/** Una foto del estado: el texto de cada campo. Las fotos seguidas comparten el texto de lo que no cambio. */
export type FotoEstado = Record<string, string>;

export const fotoDelEstado = (datos: object, previa?: FotoEstado | null): FotoEstado => {
  const foto: FotoEstado = {};
  Object.keys(datos).forEach((campo) => {
    const json = jsonDeCampo((datos as Datos)[campo]);
    if (json === undefined) return;
    // Mismo contenido: se queda con el texto de la foto anterior, asi no hay dos copias en memoria.
    foto[campo] = previa && previa[campo] === json ? previa[campo] : json;
  });
  return foto;
};

export const mismaFoto = (a: FotoEstado, b: FotoEstado): boolean => {
  const campos = Object.keys(a);
  return campos.length === Object.keys(b).length && campos.every((campo) => a[campo] === b[campo]);
};

export const abrirFoto = (foto: FotoEstado): Datos => {
  const datos: Datos = {};
  Object.keys(foto).forEach((campo) => {
    datos[campo] = JSON.parse(foto[campo]);
  });
  return datos;
};

// ---------- Copia en el navegador (IndexedDB) ----------
// Un registro por campo mas una ficha con la fecha, todo en UNA transaccion: o queda entero, o no queda nada.

type Ficha = { version: unknown; savedAt: string; escritor: string; campos: string[] };

const CLAVE_FICHA = "ficha";
const claveCampo = (campo: string) => `campo:${campo}`;

export const crearCopiaLocal = (abrir: () => Promise<IDBDatabase>, almacen: string, claveVieja: string) => {
  const escritor = `${Date.now()}-${Math.random()}`;
  let escrito: FotoEstado | null = null;

  const transaccion = async <T,>(
    modo: IDBTransactionMode,
    error: string,
    correr: (store: IDBObjectStore, listo: (valor: T) => void) => void,
    alTerminar?: () => void
  ): Promise<T> => {
    const db = await abrir();
    return new Promise<T>((resolve, reject) => {
      let valor: T;
      const tx = db.transaction(almacen, modo);
      const fallo = () => {
        db.close();
        reject(tx.error || new Error(error));
      };
      tx.oncomplete = () => {
        db.close();
        alTerminar?.();
        resolve(valor);
      };
      tx.onabort = fallo;
      correr(tx.objectStore(almacen), (v) => {
        valor = v;
      });
    });
  };

  const escribir = (payload: { version: unknown; savedAt: string; data: object }): Promise<void> => {
    const foto = fotoDelEstado(payload.data, escrito);
    return transaccion<void>(
      "readwrite",
      "No pude guardar los datos en el navegador.",
      (store) => {
        const pedido = store.get(CLAVE_FICHA);
        pedido.onsuccess = () => {
          // Si el ultimo que escribio fue otra pestaña, se escribe todo: nunca queda una mezcla de las dos.
          const esMia = (pedido.result as Ficha | undefined)?.escritor === escritor;
          const previo = esMia ? escrito : null;
          Object.keys(foto).forEach((campo) => {
            if (!previo || previo[campo] !== foto[campo]) store.put(foto[campo], claveCampo(campo));
          });
          const ficha: Ficha = {
            version: payload.version,
            savedAt: payload.savedAt,
            escritor,
            campos: Object.keys(foto),
          };
          store.put(ficha, CLAVE_FICHA);
          store.delete(claveVieja);
        };
      },
      () => {
        escrito = foto;
      }
    );
  };

  /** Lo ultimo guardado, en el formato de siempre. Entiende tambien la copia vieja (un solo registro). */
  const leer = (): Promise<unknown> =>
    transaccion<unknown>("readonly", "No pude leer el guardado local.", (store, listo) => {
      const vieja = store.get(claveVieja);
      const pedido = store.get(CLAVE_FICHA);
      pedido.onsuccess = () => {
        const ficha = pedido.result as Ficha | undefined;
        const anterior = vieja.result as { savedAt?: string } | undefined;
        if (!ficha || (anterior?.savedAt && anterior.savedAt > ficha.savedAt)) {
          listo(anterior);
          return;
        }
        const data: Datos = {};
        listo({ version: ficha.version, savedAt: ficha.savedAt, data });
        ficha.campos.forEach((campo) => {
          const registro = store.get(claveCampo(campo));
          registro.onsuccess = () => {
            if (typeof registro.result === "string") data[campo] = JSON.parse(registro.result);
          };
        });
      };
    });

  const borrar = (): Promise<void> =>
    transaccion<void>(
      "readwrite",
      "No pude borrar el guardado local.",
      (store) => {
        store.clear();
      },
      () => {
        escrito = null;
      }
    );

  return { escribir, leer, borrar };
};
