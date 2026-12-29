// ESTADO DEL TRABAJO (Nicolas, 26/12/2026): "Entregado" = fabricado e instalado, pero todavia falta cobrar. Para la fabrica ya
// termino (sale del Gantt, la carga y las compras); para la plata sigue abierto hasta que se finaliza.
import type { ApprovedJob } from "./types";

export type EstadoTrabajo = ApprovedJob["executionStatus"];

export const ESTADOS_TRABAJO: Array<{ valor: EstadoTrabajo; nombre: string }> = [
  { valor: "pendiente", nombre: "Pendiente" },
  { valor: "en_curso", nombre: "En curso" },
  { valor: "entregado", nombre: "Entregado" },
  { valor: "finalizado", nombre: "Finalizado" },
];

export const nombreEstado = (estado?: string): string => ESTADOS_TRABAJO.find((e) => e.valor === estado)?.nombre || estado || "";

// Lo que ya no tiene nada para hacer en fabrica ni en obra.
export const fueraDeFabrica = (estado?: string): boolean => estado === "entregado" || estado === "finalizado";

// Que le falta a un trabajo entregado. "" = nada: se puede finalizar.
export function faltaDelEntregado(p: { faltaFacturar: number; faltaCobrar: number; faltaCobrarUsd?: number }): string {
  const cobrar = p.faltaCobrar > 1 || Number(p.faltaCobrarUsd || 0) > 1;
  const facturar = p.faltaFacturar > 1;
  if (cobrar) return facturar ? "falta facturar y cobrar" : "solo falta cobrar";
  return facturar ? "falta facturar" : "";
}
