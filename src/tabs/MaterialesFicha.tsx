// MATERIALES DE LA FICHA DEL MUEBLE (Nicolas, 27/12/2026). Las cuentas estan en domain/materialesFicha.ts.
import React, { useState } from "react";
import { ButtonLike } from "../ui/primitives";
import type { FichaMueble } from "../domain/fichaMueble";
import type { FichaFabrica } from "../domain/procesosFabrica";
import type { MuebleDelPresupuesto } from "../domain/presupuestoMuebles";
import { materialesDeLosMuebles, type ConvertidorMateriales, type ItemStockParaMateriales } from "../domain/tiposMueble";
import { claveDeLinea, conDesperdicio, genericosDeLasFichas, materialesDeLaFicha, materialesQuitados, type AjusteMaterial, type LineaMaterial } from "../domain/materialesFicha";

const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const th: React.CSSProperties = { textAlign: "left", fontSize: 11.5, color: "#64748b", fontWeight: 600, padding: "4px 6px", borderBottom: "1px solid #cbd5e1" };
const td: React.CSSProperties = { padding: "5px 6px", borderBottom: "1px solid #f1f5f9", fontSize: 13, verticalAlign: "top" };
const der: React.CSSProperties = { ...td, textAlign: "right", whiteSpace: "nowrap" };
const chico: React.CSSProperties = { fontSize: 11.5, color: "#64748b" };
const enlace: React.CSSProperties = { border: "none", background: "none", padding: 0, font: "inherit", fontSize: 11.5, color: "#1d4ed8", cursor: "pointer" };
const cruz: React.CSSProperties = { border: "none", background: "none", color: "#b91c1c", fontSize: 17, fontWeight: 700, cursor: "pointer", padding: "0 4px" };
const numero = (v: string) => (v.trim() === "" ? undefined : Math.max(0, Number(v) || 0));
const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });
const unidad = (u: string) => (u === "m2" ? "m²" : u === "ml" ? "m" : u);
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function MaterialesFicha({ mueble, ficha, fichas, stock, convertidor, money, onCambiar, nuevoId }: {
  mueble: MuebleDelPresupuesto;
  ficha: FichaMueble;
  fichas: FichaFabrica[];
  stock: ItemStockParaMateriales[];
  convertidor?: ConvertidorMateriales;
  // Solo en el presupuesto: en Fabricacion no se ven precios.
  money?: (n: number) => string;
  onCambiar: (c: Partial<FichaMueble>) => void;
  nuevoId: () => number;
}) {
  const [nuevo, setNuevo] = useState("");
  const lineas = materialesDeLaFicha(ficha, fichas);
  const quitados = materialesQuitados(ficha, fichas);
  const filas = materialesDeLosMuebles([], [], stock, { convertidor, deFichas: genericosDeLasFichas([mueble], fichas) });
  const total = filas.reduce((s, f) => s + f.qty * f.unitPrice, 0);
  const sinPrecio = filas.filter((f) => f.sinPrecio).length;
  const cuantos = Math.max(0, Number(mueble.cantidad) || 0);

  const ajustar = (clave: string, c: AjusteMaterial) => onCambiar({ materiales: { ...(ficha.materiales || {}), [clave]: { ...(ficha.materiales?.[clave] || {}), ...c } } });
  const cambiar = (l: LineaMaterial, c: Omit<AjusteMaterial, "quitado">) =>
    l.agregadoId != null ? onCambiar({ materialesDeMas: (ficha.materialesDeMas || []).map((x) => (x.id === l.agregadoId ? { ...x, ...c } : x)) }) : ajustar(l.clave, c);
  const quitar = (l: LineaMaterial) =>
    l.agregadoId != null ? onCambiar({ materialesDeMas: (ficha.materialesDeMas || []).filter((x) => x.id !== l.agregadoId) }) : ajustar(l.clave, { quitado: true });
  const agregar = () => {
    const texto = nuevo.trim();
    if (!texto) return;
    const it = stock.find((x) => x.description.trim() === texto);
    onCambiar({ materialesDeMas: [...(ficha.materialesDeMas || []), { id: nuevoId(), nombre: texto, unidad: it?.unit || "u", grupo: it?.group || "", stockItemId: it?.id }] });
    setNuevo("");
  };
  const articulos = (l: LineaMaterial) => stock.filter((x) => x.id === l.stockItemId || ((!l.grupo || x.group === l.grupo) && (!l.busca || sinAcentos(x.description).includes(l.busca))));

  return (
    <div data-materiales>
      {lineas.length > 0 && (
        <table style={{ borderCollapse: "collapse", width: "100%" }}>
          <thead><tr>
            <th style={th}>Material</th>
            <th style={{ ...th, width: 120 }}>En un mueble</th>
            <th style={{ ...th, width: 95 }}>Desperdicio %</th>
            <th style={{ ...th, textAlign: "right" }}>Total{cuantos > 1 ? ` (${cuantos} muebles)` : ""}</th>
            {stock.length > 0 && <th style={{ ...th, width: "32%" }}>Artículo de Stock</th>}
            {money && <th style={{ ...th, textAlign: "right" }}>Costo</th>}
            <th style={th} />
          </tr></thead>
          <tbody>
            {lineas.map((l) => {
              const fila = filas.find((x) => x.generico === claveDeLinea(l));
              const aMano = l.agregadoId == null && ficha.materiales?.[l.clave]?.cantidad != null;
              return (
                <tr key={l.clave}>
                  <td style={td}><b>{l.nombre}</b><div style={chico}>{l.de}{aMano && l.automatica != null && <> · a mano <button type="button" style={enlace} onClick={() => cambiar(l, { cantidad: undefined })}>volver a {fmt(l.automatica)}</button></>}</div></td>
                  <td style={td}><span style={{ display: "flex", gap: 5, alignItems: "center" }}><input aria-label={`Cantidad de ${l.nombre}`} type="number" min={0} step="any" style={{ ...input, background: l.cantidad == null ? "#fef9c3" : undefined, fontWeight: aMano ? 700 : undefined }} placeholder="falta" value={l.cantidad ?? ""} onChange={(e) => cambiar(l, { cantidad: numero(e.target.value) })} /><span style={chico}>{unidad(l.unidad)}</span></span></td>
                  <td style={td}><input aria-label={`Desperdicio de ${l.nombre}`} type="number" min={0} step="any" style={input} value={l.desperdicioPct} onChange={(e) => cambiar(l, { desperdicioPct: numero(e.target.value) ?? 0 })} /></td>
                  <td style={der}><b>{l.cantidad == null ? "—" : `${fmt(conDesperdicio(l) * cuantos)} ${unidad(l.unidad)}`}</b>{fila && money && Math.abs(fila.qty - fila.qtyGenerico) > 0.005 && <div style={chico} title={fila.compra}>se compra: {fmt(fila.qty)} {fila.unit}</div>}</td>
                  {stock.length > 0 && <td style={td}>
                    <select aria-label={`Artículo de ${l.nombre}`} style={{ ...input, background: l.stockItemId == null ? "#fef9c3" : undefined }} value={l.stockItemId ?? ""} onChange={(e) => cambiar(l, { stockItemId: e.target.value ? Number(e.target.value) : undefined })}>
                      <option value="">Elegir artículo…</option>
                      {articulos(l).map((x) => <option key={x.id} value={x.id}>{x.description}{money ? ` · ${money(x.unitPrice)}` : ""}</option>)}
                    </select>
                    {fila?.sinEquivalencia && <div style={{ ...chico, color: "#b45309" }}>No hay equivalencia {fila.sinEquivalencia}: pasa la misma cantidad</div>}
                  </td>}
                  {money && <td style={der}>{!fila ? "—" : fila.sinPrecio ? <b style={{ color: "#b91c1c" }}>sin precio</b> : money(fila.qty * fila.unitPrice)}</td>}
                  <td style={{ ...td, width: 26 }}><button type="button" aria-label={`Quitar ${l.nombre}`} title="Quitarlo de este mueble" style={cruz} onClick={() => quitar(l)}>×</button></td>
                </tr>
              );
            })}
            {filas.filter((f) => f.acompanaA).map((f) => (
              <tr key={f.generico}><td style={td}><b>{f.nombre}</b><div style={chico}>acompaña a {f.acompanaA}</div></td><td style={td} /><td style={td} /><td style={der}><b>{fmt(f.uso)} {unidad(f.unidadGenerico)}</b></td>{stock.length > 0 && <td style={{ ...td, ...chico }}>{f.sinPrecio ? "El artículo se elige al pasar los materiales" : f.description}</td>}{money && <td style={der}>{f.sinPrecio ? <b style={{ color: "#b91c1c" }}>sin precio</b> : money(f.qty * f.unitPrice)}</td>}<td style={td} /></tr>
            ))}
            {money && <tr style={{ fontWeight: 800 }}><td style={td}>Total materiales</td><td style={td} /><td style={td} /><td style={td} />{stock.length > 0 && <td style={{ ...td, color: "#b91c1c" }}>{sinPrecio > 0 && `Falta el precio de ${sinPrecio}`}</td>}<td style={der}>{money(total)}</td><td style={td} /></tr>}
          </tbody>
        </table>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        <input aria-label="Agregar un material" list="stock-para-la-ficha" placeholder="Buscar en Stock o escribir otro material…" style={{ ...input, width: 340 }} value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
        <datalist id="stock-para-la-ficha">{stock.map((x) => <option key={x.id} value={x.description.trim()} />)}</datalist>
        <ButtonLike secondary disabled={!nuevo.trim()} onClick={agregar}>+ Material</ButtonLike>
        {quitados.map((x) => <span key={x.clave} style={{ fontSize: 12.5, color: "#64748b" }}>Quitado: {x.nombre} <button type="button" style={{ ...enlace, fontSize: 12.5, fontWeight: 700 }} onClick={() => ajustar(x.clave, { quitado: undefined })}>volver a ponerlo</button></span>)}
      </div>
    </div>
  );
}
