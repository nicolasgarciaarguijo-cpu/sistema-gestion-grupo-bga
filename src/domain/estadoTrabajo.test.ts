import { faltaDelEntregado, fueraDeFabrica, nombreEstado } from "./estadoTrabajo";
import { getJobBillingSemaphore, getJobSemaphore } from "./semaphores";
import { isPlanoPending } from "./planos";

it("entregado sale de la fabrica, pero no queda finalizado", () => {
  expect(["pendiente", "en_curso", "entregado", "finalizado"].map(fueraDeFabrica)).toEqual([false, false, true, true]);
  expect(isPlanoPending({ workFiles: [], executionStatus: "entregado" })).toBe(false);
  expect(getJobSemaphore({ startDate: "2026-11-02", executionStatus: "entregado" })).toEqual({ level: "amarillo", label: "entregado" });
  expect(nombreEstado("en_curso")).toBe("En curso");
});

it("con saldo sigue avisando que falta cobrar", () => {
  const r = getJobBillingSemaphore({ billedNetTarget: 0, billedNetReal: 0, invoicesCount: 0, remainingToPay: 500, executionStatus: "entregado" });
  expect([r.level, r.label, r.needsCollect]).toEqual(["amarillo", "entregado: falta cobrar", true]);
});

it("dice exactamente que le falta", () => {
  expect(faltaDelEntregado({ faltaFacturar: 0, faltaCobrar: 500 })).toBe("solo falta cobrar");
  expect(faltaDelEntregado({ faltaFacturar: 300, faltaCobrar: 500 })).toBe("falta facturar y cobrar");
  expect(faltaDelEntregado({ faltaFacturar: 300, faltaCobrar: 0 })).toBe("falta facturar");
  expect(faltaDelEntregado({ faltaFacturar: 0, faltaCobrar: 0.5 })).toBe("");
});
