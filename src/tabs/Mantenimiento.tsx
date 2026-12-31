// SOLAPA MANTENIMIENTO (Nicolas, 2026-10-26). Las maquinas y herramientas son items de Stock (grupos
// Maquinas pesadas / manuales / Herramientas); aca cada una tiene su FICHA (compra, especificaciones, usos,
// estado, reposicion, mantenimiento diario, periodico y service, amortizacion, operarios, repuestos,
// consumibles e historial), con las columnas de la planilla de Nicolas (26/12/2026). Los preventivos se programan como
// tarea del dia de alguien idoneo (organizacion diaria) y al marcarlos hechos quedan en el historial. La ficha
// dice tambien que tareas la usan y si alguna quedo trabada. La logica vive en domain/mantenimiento.ts.
import React, { useContext, useEffect, useState } from "react";
import { Panel, ButtonLike, QuickMenu, QuickMenuTitle, QuickMenuSep, quickMenuItem } from "../ui/primitives";
import {
  usePlanillaWidths, planillaWrap, planillaTable, colLabel, colDato, colFlexible,
  thEsquina, thColumna, thFlexible, tdNombre, tdDato, tdFlexible, PlanillaManija,
} from "../ui/planilla";
import {
  ESTADOS_MAQUINA,
  estadoInfo,
  fichaDe,
  GRUPOS_MAQUINAS,
  conPersona,
  conUnidad,
  nombreUnidad,
  resumenEstado,
  unidadesDe,
  vaPorUnidad,
  idoneosPara,
  nivelVencimiento,
  proximaFecha,
  registrarMantenimiento,
  tareaDeMantenimientoEnElDia,
  tareasQueUsan,
  tareasTrabadasPorHerramientas,
  amortizacionMensual,
  vencimientosDeMantenimiento,
  diasHasta,
  type EstadoMaquina,
  type FichaMaquina,
  type UnidadMaquina,
  type MaquinaStock,
  type PlanMantenimiento,
  type TipoRegistro,
} from "../domain/mantenimiento";
import { CamposFichaContext, CamposPropios } from "../ui/CamposPropios";
import { columnasDe, textoDelCampo } from "../domain/camposFicha";
import type { AsignacionDiaria, GrupoTrabajo, TipoTarea } from "../domain/organizacionDiaria";
import { puedeHacer, tieneCapacidades, type CategoriaEmpleado } from "../domain/categoriasEmpleado";

type EmpleadoMant = { id: number; name: string; company: string; categoriasInternas?: number[]; tareasDominadas?: number[] };

const overlay: React.CSSProperties = { position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 4700, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "40px 12px", overflowY: "auto" };
const caja: React.CSSProperties = { background: "#fff", borderRadius: 12, width: "min(900px, 100%)", padding: 18, display: "grid", gap: 10, boxShadow: "0 20px 50px rgba(0,0,0,0.25)" };
const sub: React.CSSProperties = { fontSize: 11.5, fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: 0.4, marginTop: 6 };
const campo: React.CSSProperties = { display: "grid", gap: 2, fontSize: 11.5, color: "#64748b" };
const input: React.CSSProperties = { fontSize: 13, padding: "5px 7px", borderRadius: 6, border: "1px solid #cbd5e1", width: "100%", boxSizing: "border-box", fontFamily: "inherit" };
const colorNivel = { rojo: "#dc2626", amarillo: "#d97706", verde: "#16a34a", gris: "#94a3b8" } as const;
const fechaCorta = (f?: string | null) => (f ? f.split("-").reverse().join("/") : "—");
const textoDias = (d: number | null) => (d == null ? "sin fecha" : d < 0 ? `vencido hace ${-d} d` : d === 0 ? "hoy" : `en ${d} d`);

export function Mantenimiento({
  maquinas,
  fichas,
  tipos,
  grupos,
  categorias,
  empleados,
  asignaciones,
  hoy,
  companyShort,
  onGuardarFicha,
  onGuardarAsignacion,
  onCrearEnStock,
  empresas = [],
  onCambiarEmpresa,
  onPrepararCatalogo,
  onIrAStock,
  nuevoId,
  onGuardarGrupo,
  onCambiarCantidad,
  onCambiarGrupoStock,
  abrirFicha,
  onFichaAbierta,
}: {
  // Pedido desde otro bloque (Entrada y salida): abrir esta ficha.
  abrirFicha?: number | null;
  onFichaAbierta?: () => void;
  // En que tareas se usa: se tilda en la ficha de la maquina y queda en la tarea.
  onGuardarGrupo?: (g: GrupoTrabajo) => void;
  onCambiarCantidad?: (stockItemId: number, cantidad: number) => void;
  // Pesada, liviana, manual o herramienta: es el grupo de Stock.
  onCambiarGrupoStock?: (stockItemId: number, grupo: string) => void;
  maquinas: MaquinaStock[];
  fichas: FichaMaquina[];
  tipos: TipoTarea[];
  grupos: GrupoTrabajo[];
  categorias: CategoriaEmpleado[];
  empleados: EmpleadoMant[];
  asignaciones: AsignacionDiaria[];
  hoy: string;
  companyShort: (c: string) => string;
  onGuardarFicha: (f: FichaMaquina) => void;
  onGuardarAsignacion: (a: AsignacionDiaria) => void;
  // La maquina es de una empresa (su valor) y la usan las dos: se pregunta la duena.
  onCrearEnStock: (descripcion: string, grupo: string, empresa?: string) => number;
  empresas?: Array<{ value: string; label: string }>;
  // Cambiar la empresa duena (su valor impacta en esa; el uso sigue siendo de las dos).
  onCambiarEmpresa?: (stockItemId: number, empresa: string) => void;
  onPrepararCatalogo: () => void;
  onIrAStock: () => void;
  nuevoId: () => number;
}) {
  const anchos = usePlanillaWidths("mantenimiento.maquinas", { label: 240, col: 110, colCompact: 80 });
  const [menu, setMenu] = useState<{ x: number; y: number; m: MaquinaStock; unidadId?: number } | null>(null);
  const [fichaAbierta, setFichaAbierta] = useState<number | null>(null);
  useEffect(() => {
    if (abrirFicha == null) return;
    setFichaAbierta(abrirFicha);
    onFichaAbierta?.();
  }, [abrirFicha]);
  const [programar, setProgramar] = useState<{ m: MaquinaStock; planId?: number; unidadId?: number } | null>(null);
  const [nueva, setNueva] = useState<{ descripcion: string; grupo: string; empresa?: string } | null>(null);
  const ordenadas = [...maquinas].sort((a, b) => GRUPOS_MAQUINAS.indexOf(a.group) - GRUPOS_MAQUINAS.indexOf(b.group) || a.description.localeCompare(b.description));
  const vencimientos = vencimientosDeMantenimiento(maquinas, fichas, hoy);
  const trabadas = tareasTrabadasPorHerramientas(tipos, maquinas, fichas);
  const { campos } = useContext(CamposFichaContext);
  const columnas = columnasDe(campos, "maquina");
  const vencidos = vencimientos.filter((v) => v.dias != null && v.dias < 0).length;
  const hayGrupoMant = grupos.some((g) => /manten/i.test(g.nombre));
  const proximoDe = (id: number) => vencimientos.find((v) => v.stockItemId === id);
  const abrirMenu = (ev: React.MouseEvent, m: MaquinaStock, unidadId?: number) => {
    ev.preventDefault();
    ev.stopPropagation();
    setMenu({ x: ev.clientX, y: ev.clientY, m, unidadId });
  };
  const guardar = (f: FichaMaquina) => onGuardarFicha(f);
  // El estado se cambia de a una: con varias iguales, desde el renglon de esa unidad.
  const unidadDelMenu = menu ? unidadesDe(menu.m, fichaDe(fichas, menu.m.id)).find((u) => u.id === menu.unidadId) : undefined;
  const menuSinUnidad = !!menu && !unidadDelMenu && vaPorUnidad(menu.m, fichaDe(fichas, menu.m.id));
  const maqAbierta = maquinas.find((m) => m.id === fichaAbierta);

  return (
    <>
      <Panel
        span="full"
        title="Máquinas y herramientas"
        actions={
          <span style={{ display: "flex", gap: 6 }}>
            {!hayGrupoMant && <ButtonLike secondary onClick={onPrepararCatalogo}>Preparar tareas de mantenimiento</ButtonLike>}
            <ButtonLike onClick={() => setNueva({ descripcion: "", grupo: "Maquinas pesadas" })}>+ Máquina o herramienta</ButtonLike>
          </span>
        }
      >
        <div style={{ fontSize: 12.5, color: "#64748b", marginBottom: 8 }}>
          Tocá el nombre para abrir la ficha: ahí está todo (estado, compra, tareas en que se usa, mantenimientos, service, amortización, operarios, repuestos e insumos). Click derecho: cambiar el estado o programar un mantenimiento.
          {vencidos > 0 && <strong style={{ color: "#dc2626" }}> {vencidos} mantenimiento{vencidos === 1 ? " vencido" : "s vencidos"}.</strong>}
          {trabadas.length > 0 && <strong style={{ color: "#dc2626" }}> {trabadas.length} tarea{trabadas.length === 1 ? "" : "s"} sin poder hacerse por una máquina que falta o no anda.</strong>}
        </div>
        {!hayGrupoMant && (
          <div style={{ fontSize: 12.5, color: "#b45309", marginBottom: 8 }}>
            Todavía no hay un grupo de trabajo de Mantenimiento en el catálogo de tareas. "Preparar tareas de mantenimiento" lo crea con sus tareas y se las da al "Oficial múltiple de fabricación" (así el sistema sabe quiénes son idóneos).
          </div>
        )}
        {ordenadas.length === 0 ? (
          <div style={{ fontSize: 12.5, color: "#94a3b8" }}>
            No hay máquinas ni herramientas en Stock. Sumalas con "+ Máquina o herramienta" (se crean en Stock) o desde{" "}
            <button type="button" onClick={onIrAStock} style={{ border: "none", background: "none", color: "#0f766e", cursor: "pointer", padding: 0, fontSize: 12.5 }}>Stock</button>.
          </div>
        ) : (
          <div style={{ ...planillaWrap, ...anchos.vars }}>
            <table className="planilla" style={planillaTable}>
              <colgroup>
                <col style={colLabel} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                <col style={colDato} />
                {columnas.map((c) => <col key={c.id} style={colDato} />)}
                <col style={colFlexible} />
              </colgroup>
              <thead>
                <tr>
                  <th style={thEsquina}>
                    Máquina / herramienta
                    <PlanillaManija onMouseDown={(ev) => anchos.startResize(ev, "label")} onDoubleClick={anchos.resetLabel} />
                  </th>
                  <th style={thColumna}>
                    Estado
                    <PlanillaManija onMouseDown={(ev) => anchos.startResize(ev, "col")} onDoubleClick={anchos.resetCol} />
                  </th>
                  <th style={{ ...thColumna, textAlign: "right" }}>Cant.</th>
                  <th style={thColumna}>Compra</th>
                  <th style={thColumna}>Próximo preventivo</th>
                  <th style={thColumna}>Reposición</th>
                  {columnas.map((c) => <th key={c.id} style={thColumna}>{c.nombre}</th>)}
                  <th style={thFlexible}>Tareas que la usan</th>
                </tr>
              </thead>
              <tbody>
                {ordenadas.map((m, i) => {
                  const f = fichaDe(fichas, m.id);
                  const est = resumenEstado(m, f);
                  const iguales = unidadesDe(m, f);
                  const prox = proximoDe(m.id);
                  const usan = tareasQueUsan(m.id, tipos);
                  const titulo = i === 0 || ordenadas[i - 1].group !== m.group;
                  const diasRepo = f.fechaReposicion ? diasHasta(f.fechaReposicion, hoy) : null;
                  return (
                    <React.Fragment key={m.id}>
                      {titulo && (
                        <tr>
                          <td colSpan={7 + columnas.length} style={{ background: "#f8fafc", fontSize: 11, fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: 0.4, padding: "5px 8px" }}>{m.group}</td>
                        </tr>
                      )}
                      <tr onContextMenu={(ev) => abrirMenu(ev, m)} onDoubleClick={() => setFichaAbierta(m.id)} style={{ opacity: m.active === false ? 0.5 : 1 }}>
                        <td style={tdNombre}>
                          <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span title={est.texto} style={{ width: 8, height: 8, borderRadius: 999, background: est.color, flex: "none" }} />
                            <button type="button" title="Abrir la ficha" onClick={() => setFichaAbierta(m.id)} style={{ border: "none", background: "none", padding: 0, font: "inherit", fontWeight: 700, color: "#1d4ed8", cursor: "pointer" }}>{m.description}</button>
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>{[m.code, f.marca, f.modelo].filter(Boolean).join(" · ")}</span>
                          </span>
                        </td>
                        <td style={{ ...tdDato, fontSize: 12, color: est.color, fontWeight: 600 }}>{est.texto}</td>
                        <td style={{ ...tdDato, textAlign: "right", color: Number(m.quantity) > 0 ? undefined : "#dc2626" }}>{m.quantity}</td>
                        <td style={{ ...tdDato, fontSize: 12 }}>{fechaCorta(f.fechaCompra)}</td>
                        <td style={{ ...tdDato, fontSize: 12, color: colorNivel[nivelVencimiento(prox?.dias ?? null)] }} title={prox ? `${prox.plan.descripcion}` : "Sin preventivos cargados"}>
                          {prox ? `${fechaCorta(prox.fecha)} · ${textoDias(prox.dias)}` : "—"}
                        </td>
                        <td style={{ ...tdDato, fontSize: 12, color: diasRepo != null && diasRepo <= 30 ? "#7c3aed" : undefined }}>{fechaCorta(f.fechaReposicion)}</td>
                        {columnas.map((c) => <td key={c.id} style={{ ...tdDato, fontSize: 12 }}>{textoDelCampo(c, f.extras) || "—"}</td>)}
                        <td style={{ ...tdFlexible, fontSize: 12, color: usan.length ? undefined : "#94a3b8" }}>
                          {usan.length ? usan.map((t) => t.nombre).join(" · ") : "Ninguna tarea la pide todavía"}
                        </td>
                      </tr>
                      {iguales.length > 1 && iguales.map((u) => {
                        const e = estadoInfo(u.estado);
                        return (
                          <tr key={u.id} data-unidad-fila onContextMenu={(ev) => abrirMenu(ev, m, u.id)} onDoubleClick={() => setFichaAbierta(m.id)}>
                            <td style={{ ...tdNombre, paddingLeft: 26, fontSize: 12, color: "#475569" }}>↳ {nombreUnidad(u)}</td>
                            <td style={{ ...tdDato, fontSize: 12, color: e.color, fontWeight: 600 }}>{e.label}</td>
                            <td colSpan={5 + columnas.length} style={{ ...tdFlexible, fontSize: 12, color: "#64748b" }}>
                              {[u.nroSerie && `serie ${u.nroSerie}`, u.ubicacionActual && `está en ${u.ubicacionActual}`, u.notas].filter(Boolean).join(" · ")}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {menu && (
        <QuickMenu x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          <QuickMenuTitle>{menu.m.description}{unidadDelMenu ? ` · ${nombreUnidad(unidadDelMenu)}` : ""}</QuickMenuTitle>
          <button type="button" style={quickMenuItem} onClick={() => { setFichaAbierta(menu.m.id); setMenu(null); }}>Ficha…</button>
          <button type="button" style={quickMenuItem} onClick={() => { setProgramar({ m: menu.m, unidadId: menu.unidadId }); setMenu(null); }}>Programar mantenimiento como tarea…</button>
          <QuickMenuSep />
          {menuSinUnidad && <button type="button" style={quickMenuItem} onClick={() => { setFichaAbierta(menu.m.id); setMenu(null); }}>Estado de cada una…</button>}
          {!menuSinUnidad && ESTADOS_MAQUINA.map((e) => (
            <button
              key={e.value}
              type="button"
              style={{ ...quickMenuItem, fontWeight: ((unidadDelMenu || fichaDe(fichas, menu.m.id)).estado || "operativa") === e.value ? 800 : undefined }}
              onClick={() => {
                const f = fichaDe(fichas, menu.m.id);
                guardar(unidadDelMenu ? { ...f, unidades: conUnidad(menu.m, f, unidadDelMenu.id, { estado: e.value }) } : { ...f, estado: e.value });
                setMenu(null);
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 999, background: e.color }} /> {e.label}
            </button>
          ))}
          <QuickMenuSep />
          <button type="button" style={quickMenuItem} onClick={() => { onIrAStock(); setMenu(null); }}>Ver en Stock</button>
        </QuickMenu>
      )}

      {nueva && (
        <div style={overlay} onClick={() => setNueva(null)}>
          <div style={{ ...caja, width: "min(460px, 100%)" }} onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 15 }}>Nueva máquina o herramienta</strong>
            <div style={{ fontSize: 12.5, color: "#64748b" }}>Se crea en Stock (con cantidad 1) y se abre su ficha.</div>
            <label style={campo}>
              Nombre
              <input autoFocus style={input} value={nueva.descripcion} onChange={(e) => setNueva({ ...nueva, descripcion: e.target.value })} />
            </label>
            <label style={campo}>
              Grupo
              <select style={input} value={nueva.grupo} onChange={(e) => setNueva({ ...nueva, grupo: e.target.value })}>
                {GRUPOS_MAQUINAS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            {empresas.length > 1 && (
              <label style={campo}>
                ¿De qué empresa es? (su valor impacta en esa; la usan las dos)
                <select style={input} value={nueva.empresa || ""} onChange={(e) => setNueva({ ...nueva, empresa: e.target.value })}>
                  <option value="">Elegí la empresa…</option>
                  {empresas.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
              </label>
            )}
            <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
              <ButtonLike secondary onClick={() => setNueva(null)}>Cancelar</ButtonLike>
              <ButtonLike
                onClick={() => {
                  if (!nueva.descripcion.trim()) return;
                  if (empresas.length > 1 && !nueva.empresa) return;
                  const id = onCrearEnStock(nueva.descripcion.trim(), nueva.grupo, nueva.empresa || empresas[0]?.value);
                  setNueva(null);
                  setFichaAbierta(id);
                }}
              >
                Crear
              </ButtonLike>
            </div>
          </div>
        </div>
      )}

      {fichaAbierta != null && (
        <FichaDeMaquina
          maquina={maqAbierta}
          stockItemId={fichaAbierta}
          ficha={fichaDe(fichas, fichaAbierta)}
          tipos={tipos}
          hoy={hoy}
          onGuardar={guardar}
          onProgramar={(planId) => maqAbierta && setProgramar({ m: maqAbierta, planId })}
          onCerrar={() => setFichaAbierta(null)}
          nuevoId={nuevoId}
          empresas={empresas}
          onCambiarEmpresa={onCambiarEmpresa}
          empleados={empleados}
          categorias={categorias}
          grupos={grupos}
          onGuardarGrupo={onGuardarGrupo}
          onCambiarCantidad={onCambiarCantidad}
          onCambiarGrupoStock={onCambiarGrupoStock}
          trabadas={trabadas.filter((t) => t.faltantes.some((x) => x.stockItemId === fichaAbierta)).map((t) => t.nombre)}
        />
      )}

      {programar && (
        <ProgramarTarea
          m={programar.m}
          ficha={fichaDe(fichas, programar.m.id)}
          planIdInicial={programar.planId}
          unidadInicial={programar.unidadId}
          tipos={tipos}
          categorias={categorias}
          empleados={empleados}
          asignaciones={asignaciones}
          hoy={hoy}
          companyShort={companyShort}
          onConfirmar={(a) => { onGuardarAsignacion(a); setProgramar(null); }}
          onCerrar={() => setProgramar(null)}
          nuevoId={nuevoId}
        />
      )}
    </>
  );
}

function FichaDeMaquina({ empleados, categorias, grupos, onGuardarGrupo, onCambiarCantidad, onCambiarGrupoStock, trabadas,
  maquina,
  stockItemId,
  ficha,
  tipos,
  hoy,
  onGuardar,
  onProgramar,
  onCerrar,
  nuevoId,
  empresas = [],
  onCambiarEmpresa,
}: {
  grupos: GrupoTrabajo[];
  onGuardarGrupo?: (g: GrupoTrabajo) => void;
  onCambiarCantidad?: (stockItemId: number, cantidad: number) => void;
  onCambiarGrupoStock?: (stockItemId: number, grupo: string) => void;
  // Tareas que hoy no se pueden hacer por esta maquina.
  trabadas: string[];
  empresas?: Array<{ value: string; label: string }>;
  onCambiarEmpresa?: (stockItemId: number, empresa: string) => void;
  maquina?: MaquinaStock;
  stockItemId: number;
  ficha: FichaMaquina;
  tipos: TipoTarea[];
  hoy: string;
  onGuardar: (f: FichaMaquina) => void;
  onProgramar: (planId?: number) => void;
  onCerrar: () => void;
  nuevoId: () => number;
  empleados: EmpleadoMant[];
  categorias: CategoriaEmpleado[];
}) {
  const [registro, setRegistro] = useState<{ fecha: string; tipo: TipoRegistro; planId?: number; unidadId?: number; descripcion: string; empleado: string; costo: string } | null>(null);
  const set = (cambios: Partial<FichaMaquina>) => onGuardar({ ...ficha, stockItemId, ...cambios });
  const setPlan = (p: PlanMantenimiento) => set({ planes: ficha.planes.map((x) => (x.id === p.id ? p : x)) });
  const texto = (k: keyof FichaMaquina, label: string, tipo: "text" | "date" = "text") => (
    <label style={campo}>
      {label}
      <input type={tipo} {...(tipo === "date" ? { min: "2015-01-01", max: "2100-12-31" } : {})} style={input} value={(ficha[k] as string) || ""} onChange={(e) => set({ [k]: e.target.value || undefined } as Partial<FichaMaquina>)} />
    </label>
  );
  // Varias iguales: cada una con su recuadro (estado, serie, compra, donde esta y notas).
  const porUnidad = !!maquina && vaPorUnidad(maquina, ficha);
  const unidades = maquina ? unidadesDe(maquina, ficha) : [];
  const setUnidad = (id: number, cambios: Partial<UnidadMaquina>) => maquina && set({ unidades: conUnidad(maquina, ficha, id, cambios) });
  const quitarUnidad = (u: UnidadMaquina) => {
    if (!maquina || !window.confirm(`¿Quitar ${maquina.description} ${nombreUnidad(u)}? Se borran sus datos y la cantidad en Stock baja a ${unidades.length - 1}.`)) return;
    set({ unidades: conUnidad(maquina, ficha, u.id, {}).filter((x) => x.id !== u.id) });
    onCambiarCantidad?.(stockItemId, unidades.length - 1);
  };
  const usan = tareasQueUsan(stockItemId, tipos);
  const tareasMant = tipos.filter((t) => t.activa !== false);
  const amort = amortizacionMensual(ficha);
  const chico: React.CSSProperties = { fontSize: 12, border: "1px solid #fecaca", color: "#b91c1c", borderRadius: 6, background: "#fff", padding: "5px 8px", cursor: "pointer" };
  const diarios = ficha.mantenimientoDiario || [];
  const insumos = ficha.consumibles || [];

  return (
    <div style={overlay} onClick={onCerrar}>
      <div style={caja} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <strong style={{ fontSize: 16, flex: 1 }}>
            {maquina?.description || "Máquina"} <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 400 }}>{maquina ? `${maquina.group} · ${maquina.quantity} en stock` : ""}</span>
          </strong>
          <ButtonLike onClick={onCerrar}>Listo</ButtonLike>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 8 }}>
          {onCambiarEmpresa && empresas.length > 1 && maquina && (
            <label style={campo} title="La máquina es de una empresa (su valor impacta en esa); la usan las dos">
              Empresa dueña
              <select style={input} value={maquina.company} onChange={(e) => onCambiarEmpresa(stockItemId, e.target.value)}>
                {empresas.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                {!empresas.some((x) => x.value === maquina.company) && <option value={maquina.company}>{maquina.company}</option>}
              </select>
            </label>
          )}
          <label style={campo}>
            Estado
            {porUnidad && maquina ? <b data-estado-general style={{ fontSize: 13, padding: "5px 0", color: resumenEstado(maquina, ficha).color }}>{resumenEstado(maquina, ficha).texto}</b> :
            <select style={input} value={ficha.estado || "operativa"} onChange={(e) => set({ estado: e.target.value as EstadoMaquina })}>
              {ESTADOS_MAQUINA.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>}
          </label>
          {maquina && (
            <label style={campo} title="Es el grupo de Stock">
              Tipo de máquina
              <select data-grupo style={input} disabled={!onCambiarGrupoStock} value={maquina.group} onChange={(e) => onCambiarGrupoStock?.(stockItemId, e.target.value)}>
                {GRUPOS_MAQUINAS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
          )}
          {maquina && (
            <label style={campo} title="Es la cantidad de Stock: define cuántos trabajos a la vez la pueden usar">
              Cantidad
              <input type="number" min={0} style={input} disabled={!onCambiarCantidad} value={maquina.quantity} onChange={(e) => onCambiarCantidad?.(stockItemId, Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
            </label>
          )}
          {!porUnidad && texto("fechaCompra", "Fecha de compra", "date")}
          {texto("puestaEnMarcha", "Puesta en marcha", "date")}
          {texto("fechaReposicion", "Fecha de reposición", "date")}
          {texto("marca", "Marca")}
          {texto("modelo", "Modelo")}
          {!porUnidad && texto("nroSerie", "N.º de serie")}
          {texto("proveedor", "Proveedor / service")}
          <label style={campo}>
            Dónde opera
            <select style={input} value={ficha.dondeOpera || ""} onChange={(e) => set({ dondeOpera: (e.target.value || undefined) as FichaMaquina["dondeOpera"] })}>
              <option value="">—</option><option value="fabrica">Fábrica</option><option value="obra">Obra</option><option value="ambas">Fábrica y obra</option>
            </select>
          </label>
          {!porUnidad && texto("ubicacionActual", "Dónde está ahora")}
        </div>
        {porUnidad && (
          <>
            <div style={sub}>Cada una de las {unidades.length}</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>Lo de abajo (características, quién la opera, mantenimientos) vale para todas. Para dar de baja una, usá su ✕.</div>
            {unidades.map((u) => {
              const e = estadoInfo(u.estado);
              const dato = (k: "nombre" | "nroSerie" | "ubicacionActual" | "notas", label: string, ayuda = "") => (
                <label style={campo}>{label}<input data-dato={k} placeholder={ayuda} style={input} value={u[k] || ""} onChange={(ev) => setUnidad(u.id, { [k]: ev.target.value || undefined })} /></label>
              );
              return (
                <div key={u.id} data-unidad={u.id} style={{ border: "1px solid #e2e8f0", borderLeft: `4px solid ${e.color}`, borderRadius: 8, padding: "8px 10px", display: "grid", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{maquina?.description} {nombreUnidad(u)}</strong>
                    <span style={{ fontSize: 12, fontWeight: 700, color: e.color, flex: 1 }}>{e.label}</span>
                    {onCambiarCantidad && unidades.length > 1 && <button type="button" title="Quitar esta máquina" style={chico} onClick={() => quitarUnidad(u)}>✕</button>}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
                    <label style={campo}>
                      Estado
                      <select data-estado-unidad style={input} value={u.estado || "operativa"} onChange={(ev) => setUnidad(u.id, { estado: ev.target.value as EstadoMaquina })}>
                        {ESTADOS_MAQUINA.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                      </select>
                    </label>
                    {dato("nombre", "Cómo la llaman", "opcional")}
                    {dato("nroSerie", "N.º de serie")}
                    <label style={campo}>Fecha de compra<input type="date" min="2015-01-01" max="2100-12-31" style={input} value={u.fechaCompra || ""} onChange={(ev) => setUnidad(u.id, { fechaCompra: ev.target.value || undefined })} /></label>
                    {dato("ubicacionActual", "Dónde está ahora")}
                    {dato("notas", "Notas", "qué le pasa, quién la tiene…")}
                  </div>
                </div>
              );
            })}
          </>
        )}
        {trabadas.length > 0 && <div style={{ fontSize: 12.5, color: "#991b1b", fontWeight: 700 }}>⚠ Hoy no se puede hacer: {trabadas.join(", ")}</div>}

        <div style={sub}>Valor y amortización</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 8 }}>
          <label style={campo}>Valor de compra<input type="number" min={0} style={input} value={ficha.valorCompra ?? ""} onChange={(e) => set({ valorCompra: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} /></label>
          <label style={campo}>Moneda<select style={input} value={ficha.monedaCompra || "ARS"} onChange={(e) => set({ monedaCompra: e.target.value as "ARS" | "USD" })}><option value="ARS">Pesos</option><option value="USD">Dólares</option></select></label>
          <label style={campo}>Se amortiza en (años)<input type="number" min={0} step={0.5} style={input} value={ficha.amortizacionAnios ?? ""} onChange={(e) => set({ amortizacionAnios: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} /></label>
          <div style={campo}>Amortización por mes<b style={{ fontSize: 14, color: "#0f172a" }}>{amort == null ? "—" : `${ficha.monedaCompra === "USD" ? "U$S" : "$"} ${Math.round(amort).toLocaleString("es-AR")}`}</b><span>Por ahora es informativa: todavía no suma en los presupuestos.</span></div>
        </div>

        <div style={sub}>Características y uso</div>
        <label style={campo}>
          Especificaciones
          <textarea style={{ ...input, minHeight: 54, resize: "vertical" }} value={ficha.especificaciones || ""} onChange={(e) => set({ especificaciones: e.target.value || undefined })} />
        </label>
        <label style={campo}>
          Para qué se usa
          <textarea style={{ ...input, minHeight: 44, resize: "vertical" }} value={ficha.usos || ""} onChange={(e) => set({ usos: e.target.value || undefined })} />
        </label>
        <label style={campo}>
          Cómo se opera (características, protecciones y consejos)
          <textarea style={{ ...input, minHeight: 54, resize: "vertical" }} value={ficha.comoSeUsa || ""} onChange={(e) => set({ comoSeUsa: e.target.value || undefined })} />
        </label>
        <div style={campo}>
          Qué tipo de empleados la pueden operar
          {Array.from(new Set(categorias.filter((c) => c.activa !== false).map((c) => c.area || ""))).map((area) => (
            <div key={area} data-categorias style={{ display: "grid", gap: 2, marginBottom: 6 }}>
              {area && <b style={{ color: "#475569" }}>{area}</b>}
              <span style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: "#0f172a" }}>
                {categorias.filter((c) => c.activa !== false && (c.area || "") === area).map((c) => (
                  <label key={c.id} title={c.descripcion} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                    <input type="checkbox" checked={(ficha.categoriasQueOperan || []).includes(c.id)} onChange={(e) => set({ categoriasQueOperan: e.target.checked ? [...(ficha.categoriasQueOperan || []), c.id] : (ficha.categoriasQueOperan || []).filter((x) => x !== c.id) })} />
                    {c.nombre}
                  </label>
                ))}
              </span>
            </div>
          ))}
          Quiénes la operan
          <span data-operadores style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: "#0f172a", marginBottom: 6 }}>
            {empleados.map((p) => (
              <label key={p.id} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                <input type="checkbox" checked={(ficha.operadores || []).includes(p.id)} onChange={(e) => set(conPersona(ficha, p.id, e.target.checked ? "opera" : null))} />
                {p.name}
              </label>
            ))}
          </span>
          <label style={{ ...campo, maxWidth: 320, marginBottom: 6 }}>
            Suplente (la opera si falta el operador)
            <select
              data-suplente
              style={input}
              value={ficha.suplenteId ?? ""}
              onChange={(e) => set(e.target.value ? conPersona(ficha, Number(e.target.value), "suplente") : { suplenteId: undefined })}
            >
              <option value="">Sin suplente</option>
              {empleados.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          Grupo de asistencia (los +1 si hace falta ayuda)
          <span data-asistentes style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: "#0f172a" }}>
            {empleados.map((p) => (
              <label key={p.id} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                <input type="checkbox" checked={(ficha.asistentes || []).includes(p.id)} onChange={(e) => set(conPersona(ficha, p.id, e.target.checked ? "asiste" : null))} />
                {p.name}
              </label>
            ))}
          </span>
          {usan.length > 0 && (
            <span>
              Por las tareas que dominan, la usarían: {empleados.filter((p) => tieneCapacidades(p.categoriasInternas, p.tareasDominadas) && usan.some((t) => puedeHacer(p.categoriasInternas, t.id, categorias, p.tareasDominadas))).map((p) => p.name).join(", ") || "nadie todavía"}
            </span>
          )}
        </div>
        <label style={campo}>
          Notas
          <textarea style={{ ...input, minHeight: 44, resize: "vertical" }} value={ficha.notas || ""} onChange={(e) => set({ notas: e.target.value || undefined })} />
        </label>
        <CamposPropios ficha="maquina" valores={ficha.extras} onCambiar={(extras) => set({ extras })} />
        <div style={campo}>
          En qué tareas se usa (la organización diaria la pide sola)
          <span data-tareas-maquina style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: "#0f172a", maxHeight: 170, overflow: "auto" }}>
            {[...grupos].sort((a, b) => a.nombre.localeCompare(b.nombre)).map((g) => {
              const ids = g.herramientas || [];
              return (
                <label key={g.id} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                  <input type="checkbox" disabled={!onGuardarGrupo} checked={ids.includes(stockItemId)} onChange={(e) => onGuardarGrupo?.({ ...g, herramientas: e.target.checked ? [...ids, stockItemId] : ids.filter((x) => x !== stockItemId) })} />
                  {g.nombre}
                </label>
              );
            })}
          </span>
        </div>

        <div style={sub}>Mantenimiento diario</div>
        <div style={{ fontSize: 12, color: "#64748b" }}>Aparece solo en Entrada y salida de fábrica, para quienes la pueden operar.</div>
        {diarios.map((x) => {
          const cambiar = (c: Partial<typeof x>) => set({ mantenimientoDiario: diarios.map((y) => (y.id === x.id ? { ...y, ...c } : y)) });
          return (
            <div key={x.id} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr auto", gap: 6 }}>
              <input aria-label="Qué se hace todos los días" placeholder="Ej.: limpiar la bancada" style={input} value={x.que} onChange={(e) => cambiar({ que: e.target.value })} />
              <select aria-label="Momento" style={input} value={x.momento} onChange={(e) => cambiar({ momento: e.target.value as "entrada" | "salida" })}><option value="entrada">Al entrar</option><option value="salida">Al salir</option></select>
              <select aria-label="Quién controla" style={input} value={x.controlaId ?? ""} onChange={(e) => cambiar({ controlaId: e.target.value ? Number(e.target.value) : undefined })}><option value="">¿Quién controla?</option>{empleados.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
              <button type="button" title="Quitar" style={chico} onClick={() => set({ mantenimientoDiario: diarios.filter((y) => y.id !== x.id) })}>✕</button>
            </div>
          );
        })}
        <div><ButtonLike secondary onClick={() => set({ mantenimientoDiario: [...diarios, { id: nuevoId(), que: "", momento: "salida" }] })}>+ Tarea diaria</ButtonLike></div>

        <div style={sub}>Mantenimiento periódico y service</div>
        <datalist id="tipos-service">
          {["Service general", "Cambio de aceite y filtros", "Lubricación", "Calibración", "Cambio de correas", "Cambio de rodamientos", "Revisión eléctrica", "Afilado"].map((x) => <option key={x} value={x} />)}
        </datalist>
        {ficha.planes.length === 0 && <div style={{ fontSize: 12.5, color: "#94a3b8" }}>Sin mantenimientos periódicos. Sumá uno: qué se hace, cada cuántos días y con qué tarea del catálogo (así se sabe quién es idóneo).</div>}
        {ficha.planes.map((p) => {
          const prox = proximaFecha(p);
          const d = prox ? diasHasta(prox, hoy) : null;
          return (
            <div key={p.id} style={{ display: "grid", gridTemplateColumns: "105px 2fr 80px 130px 130px 1.5fr 70px auto", gap: 6, alignItems: "end", opacity: p.activo === false ? 0.5 : 1 }}>
              <label style={campo}>Tipo<select style={input} value={p.clase || "periodico"} onChange={(e) => setPlan({ ...p, clase: e.target.value as PlanMantenimiento["clase"] })}><option value="periodico">Periódico</option><option value="service">Service</option></select></label>
              <label style={campo}>Qué se hace<input style={input} list={p.clase === "service" ? "tipos-service" : undefined} value={p.descripcion} onChange={(e) => setPlan({ ...p, descripcion: e.target.value })} /></label>
              <label style={campo}>Cada (días)<input type="number" min={1} style={input} value={p.cadaDias} onChange={(e) => setPlan({ ...p, cadaDias: Math.max(1, Number(e.target.value) || 1) })} /></label>
              <label style={campo}>Último hecho<input type="date" min="2015-01-01" max="2100-12-31" style={input} value={p.ultimaFecha || ""} onChange={(e) => setPlan({ ...p, ultimaFecha: e.target.value || undefined })} /></label>
              <label style={campo} title="Se calcula sola; si la fijás, manda la tuya">
                Próximo {d != null && <span style={{ color: colorNivel[nivelVencimiento(d)] }}>({textoDias(d)})</span>}
                <input type="date" min="2015-01-01" max="2100-12-31" style={input} value={prox || ""} onChange={(e) => setPlan({ ...p, proximaFecha: e.target.value || undefined })} />
              </label>
              <label style={campo}>
                Tarea del catálogo
                <select style={input} value={p.tareaId ?? ""} onChange={(e) => setPlan({ ...p, tareaId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">—</option>
                  {tareasMant.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </label>
              <label style={campo}>Horas<input type="number" min={0} step={0.25} style={input} value={p.horas ?? ""} onChange={(e) => setPlan({ ...p, horas: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>
              <span style={{ display: "flex", gap: 4 }}>
                <button type="button" style={{ fontSize: 12, border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", padding: "5px 8px", cursor: "pointer" }} onClick={() => onProgramar(p.id)}>Programar</button>
                <button
                  type="button"
                  title="Quitar este preventivo"
                  style={{ fontSize: 12, border: "1px solid #fecaca", color: "#b91c1c", borderRadius: 6, background: "#fff", padding: "5px 8px", cursor: "pointer" }}
                  onClick={() => window.confirm(`¿Quitar el preventivo "${p.descripcion}"?`) && set({ planes: ficha.planes.filter((x) => x.id !== p.id) })}
                >
                  ✕
                </button>
              </span>
            </div>
          );
        })}
        <div>
          <span style={{ display: "flex", gap: 6 }}>
            <ButtonLike secondary onClick={() => set({ planes: [...ficha.planes, { id: nuevoId(), descripcion: "Mantenimiento", cadaDias: 90, activo: true, clase: "periodico" }] })}>+ Periódico</ButtonLike>
            <ButtonLike secondary onClick={() => set({ planes: [...ficha.planes, { id: nuevoId(), descripcion: "Service", cadaDias: 365, activo: true, clase: "service" }] })}>+ Service</ButtonLike>
          </span>
        </div>

        <div style={sub}>Repuestos y consumibles</div>
        <label style={campo}>Repuestos a tener en cuenta<textarea style={{ ...input, minHeight: 44, resize: "vertical" }} value={ficha.repuestos || ""} onChange={(e) => set({ repuestos: e.target.value || undefined })} /></label>
        {insumos.map((x) => {
          const cambiar = (c: Partial<typeof x>) => set({ consumibles: insumos.map((y) => (y.id === x.id ? { ...y, ...c } : y)) });
          return (
            <div key={x.id} style={{ display: "grid", gridTemplateColumns: "2fr 1fr auto", gap: 6 }}>
              <input aria-label="Consumible" placeholder="Ej.: disco de 300 mm" style={input} value={x.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
              <input aria-label="Se reemplaza cada (días)" placeholder="cada cuántos días" type="number" min={0} style={input} value={x.cadaDias ?? ""} onChange={(e) => cambiar({ cadaDias: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })} />
              <button type="button" title="Quitar" style={chico} onClick={() => set({ consumibles: insumos.filter((y) => y.id !== x.id) })}>✕</button>
            </div>
          );
        })}
        <div><ButtonLike secondary onClick={() => set({ consumibles: [...insumos, { id: nuevoId(), nombre: "" }] })}>+ Consumible o insumo</ButtonLike></div>

        <div style={sub}>Historial</div>
        {ficha.historial.length === 0 ? (
          <div style={{ fontSize: 12.5, color: "#94a3b8" }}>Sin registros. Se suman solos al marcar hecha una tarea de mantenimiento, o a mano.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr style={{ color: "#64748b", textAlign: "left" }}>
                <th style={{ padding: "3px 6px" }}>Fecha</th>
                <th style={{ padding: "3px 6px" }}>Tipo</th>
                <th style={{ padding: "3px 6px" }}>Qué se hizo</th>
                <th style={{ padding: "3px 6px" }}>Quién</th>
                <th style={{ padding: "3px 6px", textAlign: "right" }}>Costo</th>
              </tr>
            </thead>
            <tbody>
              {ficha.historial.map((r) => (
                <tr key={r.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "3px 6px" }}>{fechaCorta(r.fecha)}</td>
                  <td style={{ padding: "3px 6px" }}>{r.tipo}</td>
                  <td style={{ padding: "3px 6px" }}>{r.unidadId != null && <b>{nombreUnidad((ficha.unidades || []).find((u) => u.id === r.unidadId) || { id: r.unidadId })} · </b>}{r.descripcion}</td>
                  <td style={{ padding: "3px 6px" }}>{r.empleado || "—"}</td>
                  <td style={{ padding: "3px 6px", textAlign: "right" }}>{r.costo ? `$ ${r.costo.toLocaleString("es-AR")}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {registro ? (
          <div style={{ display: "grid", gridTemplateColumns: porUnidad ? "repeat(auto-fit, minmax(130px, 1fr))" : "130px 130px 1.4fr 2fr 1fr 100px auto", gap: 6, alignItems: "end", background: "#f8fafc", padding: 8, borderRadius: 8 }}>
            <label style={campo}>Fecha<input type="date" min="2015-01-01" max="2100-12-31" style={input} value={registro.fecha} onChange={(e) => setRegistro({ ...registro, fecha: e.target.value })} /></label>
            <label style={campo}>
              Tipo
              <select style={input} value={registro.tipo} onChange={(e) => setRegistro({ ...registro, tipo: e.target.value as TipoRegistro })}>
                <option value="preventivo">Preventivo</option>
                <option value="correctivo">Correctivo</option>
                <option value="reposicion">Reposición</option>
              </select>
            </label>
            <label style={campo}>
              Preventivo
              <select style={input} value={registro.planId ?? ""} onChange={(e) => setRegistro({ ...registro, planId: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">—</option>
                {ficha.planes.map((p) => <option key={p.id} value={p.id}>{p.descripcion}</option>)}
              </select>
            </label>
            {porUnidad && (
              <label style={campo}>
                ¿A cuál?
                <select data-registro-unidad style={input} value={registro.unidadId ?? ""} onChange={(e) => setRegistro({ ...registro, unidadId: e.target.value ? Number(e.target.value) : undefined })}>
                  <option value="">Todas / sin aclarar</option>
                  {unidades.map((u) => <option key={u.id} value={u.id}>{nombreUnidad(u)}</option>)}
                </select>
              </label>
            )}
            <label style={campo}>Qué se hizo<input style={input} value={registro.descripcion} onChange={(e) => setRegistro({ ...registro, descripcion: e.target.value })} /></label>
            <label style={campo}>Quién<input style={input} value={registro.empleado} onChange={(e) => setRegistro({ ...registro, empleado: e.target.value })} /></label>
            <label style={campo}>Costo $<input type="number" min={0} style={input} value={registro.costo} onChange={(e) => setRegistro({ ...registro, costo: e.target.value })} /></label>
            <span style={{ display: "flex", gap: 4 }}>
              <ButtonLike
                onClick={() => {
                  if (!registro.fecha) return;
                  onGuardar(
                    registrarMantenimiento({ ...ficha, stockItemId }, {
                      id: nuevoId(),
                      fecha: registro.fecha,
                      tipo: registro.tipo,
                      planId: registro.planId,
                      ...(registro.unidadId != null ? { unidadId: registro.unidadId } : {}),
                      descripcion: registro.descripcion || (registro.tipo === "reposicion" ? "Reposición" : "Mantenimiento"),
                      empleado: registro.empleado || undefined,
                      costo: Number(registro.costo) || undefined,
                    })
                  );
                  setRegistro(null);
                }}
              >
                Asentar
              </ButtonLike>
              <ButtonLike secondary onClick={() => setRegistro(null)}>✕</ButtonLike>
            </span>
          </div>
        ) : (
          <div>
            <ButtonLike secondary onClick={() => setRegistro({ fecha: hoy, tipo: "preventivo", descripcion: "", empleado: "", costo: "" })}>+ Registrar un mantenimiento hecho</ButtonLike>
          </div>
        )}
      </div>
    </div>
  );
}

function ProgramarTarea({
  m,
  ficha,
  planIdInicial,
  unidadInicial,
  tipos,
  categorias,
  empleados,
  asignaciones,
  hoy,
  companyShort,
  onConfirmar,
  onCerrar,
  nuevoId,
}: {
  m: MaquinaStock;
  ficha: FichaMaquina;
  planIdInicial?: number;
  unidadInicial?: number;
  tipos: TipoTarea[];
  categorias: CategoriaEmpleado[];
  empleados: EmpleadoMant[];
  asignaciones: AsignacionDiaria[];
  hoy: string;
  companyShort: (c: string) => string;
  onConfirmar: (a: AsignacionDiaria) => void;
  onCerrar: () => void;
  nuevoId: () => number;
}) {
  const iguales = vaPorUnidad(m, ficha) ? unidadesDe(m, ficha) : [];
  const [unidadId, setUnidadId] = useState<number | undefined>(unidadInicial);
  const planInicial = ficha.planes.find((p) => p.id === planIdInicial);
  const [planId, setPlanId] = useState<number | undefined>(planInicial?.id);
  const plan = ficha.planes.find((p) => p.id === planId);
  const [fecha, setFecha] = useState(() => {
    const prox = plan ? proximaFecha(plan) : null;
    return prox && prox > hoy ? prox : hoy;
  });
  const [descripcion, setDescripcion] = useState("");
  const [horas, setHoras] = useState<number>(planInicial?.horas || 1);
  const [empleadoId, setEmpleadoId] = useState<number | null>(null);
  const idoneos = idoneosPara(plan?.tareaId ?? null, empleados, categorias);
  const otros = empleados.filter((e) => !idoneos.some((i) => i.id === e.id));
  const emp = empleados.find((e) => e.id === empleadoId);
  const yaTiene = emp ? asignaciones.find((a) => a.empleadoId === emp.id && a.fecha === fecha) : undefined;
  const tarea = tipos.find((t) => t.id === plan?.tareaId);

  return (
    <div style={overlay} onClick={onCerrar}>
      <div style={{ ...caja, width: "min(560px, 100%)" }} onClick={(e) => e.stopPropagation()}>
        <strong style={{ fontSize: 15 }}>Programar mantenimiento · {m.description}</strong>
        <div style={{ fontSize: 12.5, color: "#64748b" }}>
          Se suma como tarea al día de la persona (Fabricación → Organización diaria), a continuación de lo que ya tenga. Al marcarla hecha queda en el historial de la máquina.
        </div>
        {iguales.length > 0 && (
          <label style={campo}>
            ¿A cuál?
            <select style={input} value={unidadId ?? ""} onChange={(e) => setUnidadId(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">Todas / sin aclarar</option>
              {iguales.map((u) => <option key={u.id} value={u.id}>{nombreUnidad(u)} · {estadoInfo(u.estado).label}</option>)}
            </select>
          </label>
        )}
        <label style={campo}>
          Qué mantenimiento
          <select
            style={input}
            value={planId ?? ""}
            onChange={(e) => {
              const p = ficha.planes.find((x) => x.id === Number(e.target.value));
              setPlanId(p?.id);
              if (p?.horas) setHoras(p.horas);
            }}
          >
            <option value="">Correctivo / otro (no es un preventivo)</option>
            {ficha.planes.map((p) => <option key={p.id} value={p.id}>{p.descripcion} (cada {p.cadaDias} d)</option>)}
          </select>
        </label>
        {!plan && (
          <label style={campo}>Qué hay que hacer<input style={input} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: cambiar rodamiento" /></label>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 100px", gap: 8 }}>
          <label style={campo}>Día<input type="date" min="2015-01-01" max="2100-12-31" style={input} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          <label style={campo}>Horas<input type="number" min={0.25} step={0.25} style={input} value={horas} onChange={(e) => setHoras(Number(e.target.value) || 1)} /></label>
        </div>
        <label style={campo}>
          Quién
          <select style={input} value={empleadoId ?? ""} onChange={(e) => setEmpleadoId(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Elegí a la persona…</option>
            {idoneos.length > 0 && (
              <optgroup label={`Idóneos (tienen "${tarea?.nombre || "la tarea"}" en sus categorías)`}>
                {idoneos.map((e) => <option key={e.id} value={e.id}>{e.name} · {companyShort(e.company)}</option>)}
              </optgroup>
            )}
            <optgroup label={idoneos.length ? "Otros" : "Personal"}>
              {otros.map((e) => <option key={e.id} value={e.id}>{e.name} · {companyShort(e.company)}</option>)}
            </optgroup>
          </select>
        </label>
        {plan && !plan.tareaId && <div style={{ fontSize: 12, color: "#b45309" }}>Este preventivo no tiene tarea del catálogo: no se puede saber quién es idóneo. Elegila en la ficha.</div>}
        {plan?.tareaId && idoneos.length === 0 && <div style={{ fontSize: 12, color: "#b45309" }}>Nadie tiene esa tarea en sus categorías internas (Personal → Categorías internas).</div>}
        {emp && <div style={{ fontSize: 12, color: "#64748b" }}>{yaTiene ? `${emp.name} ya tiene ${yaTiene.tareas.length} tarea(s) ese día: va a continuación.` : `${emp.name} no tiene el día armado: se arma en fábrica con los turnos de siempre.`}</div>}
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
          <ButtonLike secondary onClick={onCerrar}>Cancelar</ButtonLike>
          <ButtonLike
            onClick={() => {
              if (!emp || !fecha) return;
              onConfirmar(
                tareaDeMantenimientoEnElDia(asignaciones, {
                  fecha,
                  empleadoId: emp.id,
                  empleado: emp.name,
                  company: emp.company,
                  stockItemId: m.id,
                  maquina: m.description,
                  unidad: iguales.find((u) => u.id === unidadId),
                  plan,
                  descripcion: plan ? undefined : descripcion || "correctivo",
                  horas,
                  nuevoId,
                })
              );
            }}
          >
            Programar
          </ButtonLike>
        </div>
      </div>
    </div>
  );
}
