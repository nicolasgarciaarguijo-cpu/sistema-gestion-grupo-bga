import React from "react";
import { styles } from "../ui/styles";
import { Panel, ButtonLike } from "../ui/primitives";
import { formatDateDisplay } from "../lib/format";
import type { LinkedDocument, LinkedDocumentType } from "../domain/types";
import { TIPOS_DOCUMENTO, etiquetaTipoDocumento } from "../domain/tiposDocumento";

type DocumentosTabProps = {
  linkedDocuments: LinkedDocument[];
  folderLinked: boolean;
  folderName: string;
  busy: boolean;
  message: string;
  fsSupported: boolean;
  onLink: () => void;
  onUnlink: () => void;
  onSync: () => void;
  onOpen: (doc: LinkedDocument) => void;
  onRemove: (id: number) => void;
  // Corregir donde quedo clasificado un documento: tipo, mes y persona (Nicolas, 2026-10-20).
  onEdit?: (id: number, cambio: { docType: LinkedDocumentType; month: string; employee?: string }) => void;
  onExportManuals: () => void;
  onExportBudgets: () => void;
  onExportCrm: () => void;
  onExportJobs: () => void;
  onExportFacturas: () => void;
  onExportFacturacion: () => void;
  onExportCompras: () => void;
  onExportPersonal: () => void;
  onExportRemitos: () => void;
  onExportPettyCash: () => void;
  onExportDocumentacion: () => void;
  onExportMarcadores: () => void;
  onExportSummary: () => void;
  onExportAll: () => void;
  ultimoGuardado?: string; // ultimo guardado completo de las carpetas en esta computadora
};

// Tipos de documento editables (Acceso → Listados del sistema). Un documento de un tipo pausado o que ya no esta igual se ve.
const DOC_TYPE_LABEL = (t: string) => etiquetaTipoDocumento(t);
const DOC_TYPE_ORDER = (): LinkedDocumentType[] => TIPOS_DOCUMENTO.map((t) => t.value as LinkedDocumentType);

const humanSize = (bytes: number): string => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export function DocumentosTab({
  linkedDocuments,
  folderLinked,
  folderName,
  busy,
  message,
  fsSupported,
  onLink,
  onUnlink,
  onSync,
  onOpen,
  onRemove,
  onEdit,
  onExportManuals,
  onExportBudgets,
  onExportCrm,
  onExportJobs,
  onExportFacturas,
  onExportFacturacion,
  onExportCompras,
  onExportPersonal,
  onExportRemitos,
  onExportPettyCash,
  onExportDocumentacion,
  onExportMarcadores,
  onExportSummary,
  onExportAll,
  ultimoGuardado,
}: DocumentosTabProps) {
  const [editando, setEditando] = React.useState<null | { id: number; docType: LinkedDocumentType; month: string; employee: string }>(null);
  const grouped = React.useMemo(() => {
    const byType = new Map<LinkedDocumentType, LinkedDocument[]>();
    for (const doc of linkedDocuments) {
      const list = byType.get(doc.docType) || [];
      list.push(doc);
      byType.set(doc.docType, list);
    }
    const orden = [...DOC_TYPE_ORDER(), ...Array.from(byType.keys()).filter((t) => !DOC_TYPE_ORDER().includes(t))];
    return orden.filter((type) => byType.has(type)).map((type) => ({
      type,
      label: DOC_TYPE_LABEL(type),
      docs: (byType.get(type) || []).sort(
        (a, b) =>
          (b.month || "").localeCompare(a.month || "") ||
          (a.employee || "").localeCompare(b.employee || "") ||
          a.fileName.localeCompare(b.fileName)
      ),
    }));
  }, [linkedDocuments]);

  return (
    <div style={styles.column}>
      <Panel title="Carga por carpeta vinculada" span="wide">
        {!fsSupported && (
          <div style={{ ...styles.noticeBox, background: "#fef2f2", borderColor: "#fecaca" }}>
            Este navegador no permite vincular una carpeta de tu computadora. Abri el sistema en
            <strong> Chrome o Edge</strong> para usar esta funcion.
          </div>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {folderLinked ? (
            <>
              <span style={{ ...styles.statusPill, background: "#dcfce7", color: "#166534", fontWeight: 700 }}>
                Carpeta vinculada: {folderName || "-"}
              </span>
              <ButtonLike onClick={onSync} disabled={busy}>
                {busy ? "Sincronizando..." : "Sincronizar ahora"}
              </ButtonLike>
              <ButtonLike onClick={onLink} secondary disabled={busy}>
                Re-vincular
              </ButtonLike>
              <ButtonLike onClick={onUnlink} secondary disabled={busy}>
                Desvincular
              </ButtonLike>
            </>
          ) : (
            <ButtonLike onClick={onLink} disabled={!fsSupported}>
              Vincular carpeta
            </ButtonLike>
          )}
        </div>

        {message && (
          <div style={{ ...styles.noticeBox, marginTop: 10 }}>{message}</div>
        )}

        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700, color: "#475569" }}>
            Como armar la carpeta "Sistema de Gestion"
          </summary>
          <div style={{ ...styles.muted, marginTop: 8, whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: 12 }}>
{`Sistema de Gestion/
  Trabajos aprobados/<cliente>/<N presup - trabajo>/
      Facturas/          (dejas una factura aca => aparece en el trabajo)
      Pagos y tickets/
      Planos/
      Remitos/
  FACTURAS EMITIDAS/<EMPRESA>/Ejercicio/<mes>/   (conector: facturas del mes; el PDF vive en Trabajos aprobados)
  Facturacion y cobranzas/<EMPRESA>/Ejercicio/<mes>/
      Recibos/                 (recibos de pago)
  Compras/<EMPRESA>/Ejercicio/<mes>/
      Facturas de compra/
  Personal/<EMPRESA>/<empleado>/
      Documentacion/                    (ficha de alta, DNI, contrato: no vence, sin fecha)
      EPP/   Examenes/   Capacitaciones/   Presentismo/   Recibos/
          Ejercicio AAAA-AAAA (nov-oct)/<AAAA-MM Mes>/    (lo periodico va aca adentro)
  Personal/<EMPRESA>/ESCALAS SALARIALES/Ejercicio AAAA-AAAA (nov-oct)/
  Presupuestos/<EMPRESA>/<cliente>/(Vigente|Viejo)/   (Vigente = ultima revision; sin fecha:
                                                       manda el cliente, no el mes)
  Presupuestos/<EMPRESA>/Historial de presupuestos/Ejercicio AAAA-AAAA (nov-oct)/<AAAA-MM Mes>/
                                                      (P-<n> - cliente - desc [- ACT k], para el cliente)
  Caja chica/<EMPRESA>/(Cajas abiertas|Cajas cerradas)/<caja>/
      Rendicion de tickets y facturas/    (buzon: dejas los tickets aca, sin fecha)
      Recibos/Ejercicio AAAA-AAAA (nov-oct)/<AAAA-MM Mes>/
  Stocks/<EMPRESA>/Remitos/    (remitos = movimientos de stock; sin fecha)
  Documentacion/<EMPRESA>/
      Societario y permanente/          (estatuto, CUIT, poderes: no vence, sin fecha)
      Vencimientos/Ejercicio AAAA-AAAA (nov-oct)/<AAAA-MM Mes>/   (seguros, habilitaciones)
  Marcadores/<EMPRESA>/Ejercicio AAAA-AAAA (nov-oct)/<AAAA-MM Mes>/
      Marcadores AAAA-MM.html           (resumen de valores del mes, para ver la evolucion)
  Escalas/AAAA-MM/             (escalas salariales)`}
          </div>
          <div style={{ ...styles.muted, marginTop: 6 }}>
            Tiras los archivos en la subcarpeta que corresponde (AAAA-MM = ano-mes, ej. 2026-03) y
            tocas Sincronizar. El sistema los sube a la nube y los ordena por tipo y mes. Los que ya
            estaban no se vuelven a subir.
          </div>
        </details>
      </Panel>

      <Panel title="Exportar a la carpeta" span="wide">
        <div style={{ marginBottom: 8 }}>
          <ButtonLike onClick={onExportAll} disabled={busy || !folderLinked}>
            {busy ? "Guardando..." : "Guardar todo ahora"}
          </ButtonLike>
          <div style={{ ...styles.muted, marginTop: 6 }}>
            Se guarda solo cada 3 horas mientras el sistema está abierto, siempre con las dos empresas.{" "}
            {ultimoGuardado
              ? `Último guardado completo en esta computadora: ${new Date(ultimoGuardado).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}.`
              : "En esta computadora todavía no se guardó completo."}
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <ButtonLike onClick={onExportManuals} disabled={busy || !folderLinked} secondary>
            Manuales
          </ButtonLike>
          <ButtonLike onClick={onExportBudgets} disabled={busy || !folderLinked} secondary>
            Presupuestos
          </ButtonLike>
          <ButtonLike onClick={onExportCrm} disabled={busy || !folderLinked} secondary>
            CRM (clientes)
          </ButtonLike>
          <ButtonLike onClick={onExportJobs} disabled={busy || !folderLinked} secondary>
            Trabajos aprobados
          </ButtonLike>
          <ButtonLike onClick={onExportFacturas} disabled={busy || !folderLinked} secondary>
            Facturas emitidas (conector)
          </ButtonLike>
          <ButtonLike onClick={onExportFacturacion} disabled={busy || !folderLinked} secondary>
            Facturacion y cobranzas
          </ButtonLike>
          <ButtonLike onClick={onExportCompras} disabled={busy || !folderLinked} secondary>
            Compras
          </ButtonLike>
          <ButtonLike onClick={onExportPersonal} disabled={busy || !folderLinked} secondary>
            Personal
          </ButtonLike>
          <ButtonLike onClick={onExportRemitos} disabled={busy || !folderLinked} secondary>
            Remitos
          </ButtonLike>
          <ButtonLike onClick={onExportPettyCash} disabled={busy || !folderLinked} secondary>
            Caja chica
          </ButtonLike>
          <ButtonLike onClick={onExportDocumentacion} disabled={busy || !folderLinked} secondary>
            Documentacion (carpetas)
          </ButtonLike>
          <ButtonLike onClick={onExportMarcadores} disabled={busy || !folderLinked} secondary>
            Marcadores (foto del mes)
          </ButtonLike>
          <ButtonLike onClick={onExportSummary} disabled={busy || !folderLinked} secondary>
            Resumenes
          </ButtonLike>
        </div>
        <div style={{ ...styles.muted, marginTop: 8 }}>
          Destinos: Trabajos aprobados/&lt;cliente&gt;/&lt;N&deg; presup - trabajo&gt;/ (con Facturas,
          Pagos y tickets, Planos y Remitos adentro) · FACTURAS EMITIDAS/&lt;empresa&gt;/Ejercicio/&lt;mes&gt;/
          (conector, facturas del mes) · Facturacion y cobranzas/&lt;empresa&gt;/Ejercicio/&lt;mes&gt;/ (+ Recibos) ·
          Compras/&lt;empresa&gt;/Ejercicio/&lt;mes&gt;/ (deja las facturas de compra ahi) ·
          Personal/&lt;empresa&gt;/&lt;empleado&gt;/(Documentacion sin fecha; EPP, Recibos, Examenes,
          Capacitaciones, Presentismo por Ejercicio/&lt;mes&gt;) + Personal/&lt;empresa&gt;/ESCALAS SALARIALES/ ·
          Stocks/&lt;empresa&gt;/Remitos/ · Caja chica/&lt;empresa&gt;/(abiertas|cerradas)/&lt;caja&gt;/ ·
          Documentacion/&lt;empresa&gt;/(Societario y permanente | Vencimientos/Ejercicio/&lt;mes&gt;) ·
          Marcadores/&lt;empresa&gt;/Ejercicio/&lt;mes&gt;/ (resumen de valores del mes; no se borra al
          reexportar, es el historico) ·
          Presupuestos/&lt;empresa&gt;/&lt;cliente&gt;/ (+ Historial de presupuestos y Resumen mensual por
          Ejercicio/&lt;mes&gt;) · Resumenes/&lt;periodo&gt;/. Doble via con OCR: si dejas una
          factura en Facturas/, un comprobante en Pagos y tickets/ de un trabajo, o una factura en
          Compras/&lt;mes&gt;/, al Sincronizar se leen los montos y se crea el registro (revisa los
          numeros despues). La primera vez el navegador pide permiso de escritura. Son HTML
          (se imprimen a PDF con Ctrl+P). <strong>Guardar todo ahora</strong> ademas deja un respaldo completo en Respaldos/ y borra los HTML sobrantes
          (lo que borraste del sistema); nunca toca tus tickets/fotos/PDF cargados.
        </div>
      </Panel>

      <Panel title={`Documentos cargados (${linkedDocuments.length})`} span="wide">
        {grouped.length === 0 ? (
          <div style={styles.calendarEmpty}>
            Todavia no hay documentos. Vincula la carpeta y toca Sincronizar.
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.type} style={{ marginBottom: 14 }}>
              <div style={{ ...styles.sectionHeader, display: "flex", justifyContent: "space-between" }}>
                <span>{group.label}</span>
                <span style={{ ...styles.statusPill, background: "#e2e8f0", color: "#475569" }}>
                  {group.docs.length}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {group.docs.map((doc) => editando?.id === doc.id ? (
                  <div key={doc.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "7px 10px", border: "1px solid #93c5fd", borderRadius: 8, fontSize: 13, background: "#f8fafc" }}>
                    <strong style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 260 }}>{doc.fileName}</strong>
                    <select style={{ ...styles.input, width: "auto" }} value={editando.docType} onChange={(e) => setEditando({ ...editando, docType: e.target.value as LinkedDocumentType })}>
                      {[...DOC_TYPE_ORDER(), ...(DOC_TYPE_ORDER().includes(editando.docType) ? [] : [editando.docType])].map((t) => (
                        <option key={t} value={t}>{DOC_TYPE_LABEL(t)}</option>
                      ))}
                    </select>
                    <input type="month" style={{ ...styles.input, width: "auto" }} value={editando.month} onChange={(e) => setEditando({ ...editando, month: e.target.value })} />
                    {editando.docType === "personal" && (
                      <input style={{ ...styles.input, width: 180 }} placeholder="Persona" value={editando.employee} onChange={(e) => setEditando({ ...editando, employee: e.target.value })} />
                    )}
                    <ButtonLike
                      onClick={() => {
                        onEdit?.(doc.id, { docType: editando.docType, month: editando.month, employee: editando.docType === "personal" ? editando.employee.trim() || undefined : doc.employee });
                        setEditando(null);
                      }}
                    >
                      Guardar
                    </ButtonLike>
                    <ButtonLike onClick={() => setEditando(null)} secondary>
                      Cancelar
                    </ButtonLike>
                  </div>
                ) : (
                  <div
                    key={doc.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: onEdit ? "auto 1fr auto auto auto" : "auto 1fr auto auto",
                      alignItems: "center",
                      gap: 10,
                      padding: "7px 10px",
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                  >
                    <span style={{ ...styles.statusPill, background: "#eff6ff", color: "#1e3a8a" }}>
                      {doc.month || (doc.employee ? doc.employee : "sin mes")}
                    </span>
                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {doc.subArea ? `${doc.subArea} · ` : ""}
                      {doc.employee && group.type === "personal" ? `${doc.employee} · ` : ""}
                      {doc.fileName}
                      <span style={{ ...styles.muted, marginLeft: 8 }}>
                        {humanSize(doc.size)} · {formatDateDisplay(doc.uploadedAt.slice(0, 10))}
                      </span>
                    </span>
                    <ButtonLike onClick={() => onOpen(doc)} secondary>
                      Abrir
                    </ButtonLike>
                    {onEdit && (
                      <ButtonLike onClick={() => setEditando({ id: doc.id, docType: doc.docType, month: doc.month || "", employee: doc.employee || "" })} secondary>
                        ✎ Editar
                      </ButtonLike>
                    )}
                    <ButtonLike onClick={() => window.confirm(`¿Quitar ${doc.fileName} del listado?`) && onRemove(doc.id)} secondary>
                      Quitar
                    </ButtonLike>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}
