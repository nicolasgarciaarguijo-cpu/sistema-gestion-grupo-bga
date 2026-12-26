// CADA SOLAPA SE CARGA APARTE (26/12/2026, pedido de velocidad): el sistema abria con el codigo de TODAS las solapas. Ahora la
// pantalla de ingreso trae lo justo y el resto baja solo, de a una, apenas se abre (`precargarSolapas`): al tocar una solapa ya esta.
//
// Bajarlas de entrada tambien evita la trampa de las publicaciones: al subir una version nueva los archivos viejos desaparecen, y una
// sesion abierta de antes no podria abrir una solapa que todavia no bajo. Si igual pasa, se avisa y se ofrece recargar; nunca se
// recarga sola, porque puede haber algo a medio escribir.
import React, { useEffect, useState } from "react";

const pendientes: Array<() => Promise<unknown>> = [];

export function cargarSolapa<P>(traer: () => Promise<React.ComponentType<P>>): React.FC<P> {
  let Lista: React.ComponentType<P> | null = null;
  let bajando: Promise<void> | null = null;
  const bajar = () => {
    if (!bajando) {
      bajando = traer().then(
        (c) => {
          Lista = c;
        },
        (err) => {
          bajando = null; // la proxima vez se vuelve a intentar
          throw err;
        }
      );
    }
    return bajando;
  };
  pendientes.push(bajar);

  return function Solapa(props: P) {
    const [, redibujar] = useState(0);
    const [fallo, setFallo] = useState(false);
    const [intento, setIntento] = useState(0);
    useEffect(() => {
      if (Lista) return;
      let montada = true;
      setFallo(false);
      bajar().then(
        () => montada && redibujar((n) => n + 1),
        () => montada && setFallo(true)
      );
      return () => {
        montada = false;
      };
    }, [intento]);
    if (Lista) {
      const C = Lista as React.ComponentType<any>;
      return <C {...props} />;
    }
    if (!fallo) return <div data-solapa="cargando" style={{ padding: 24, color: "#64748b", fontWeight: 600 }}>Abriendo…</div>;
    return (
      <div data-solapa="fallo" style={{ padding: 16, border: "1px solid #fcd34d", background: "#fffbeb", color: "#92400e", borderRadius: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span>No se pudo abrir esta parte. Puede ser la conexión, o que se haya publicado una versión nueva del sistema.</span>
        <button type="button" onClick={() => setIntento((n) => n + 1)}>Probar de nuevo</button>
        <button type="button" onClick={() => window.location.reload()}>Recargar el sistema</button>
      </div>
    );
  };
}

/** Baja todas las solapas, de a una, sin trabar la pantalla. Si una falla se sigue con las demas (al abrirla se reintenta). */
export async function precargarSolapas(): Promise<void> {
  for (const bajar of pendientes) {
    try {
      await bajar();
    } catch {
      /* se reintenta al abrirla */
    }
  }
}
