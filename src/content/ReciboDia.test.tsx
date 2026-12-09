import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReciboDiaDocument } from "./ReciboDocuments";

const base = {
  employee: { name: "JUAN PEREZ", legajo: "12", category: "Ayudante", seniorityYears: 0 },
  company: { name: "De Raíz", taxId: "30-1" },
  periodo: "2026-12",
  acuerdo: { modalidad: "Fuera de convenio · sueldo acordado", renglones: [{ concepto: "Sueldo mensual acordado", blanco: 800000, negro: 400000 }] },
  horasDe: () => 8,
};

test("recibo del dia: acuerdo blanco/negro, total, acumulado y firma con aclaracion", () => {
  const este = { dias: ["2026-12-03"], fechaPago: "2026-12-03", blanco: 0, negro: 25000, total: 25000, esEste: true };
  const html = renderToStaticMarkup(
    <ReciboDiaDocument {...base} este={este} filas={[{ dias: ["2026-12-01"], fechaPago: "2026-12-01", blanco: 0, negro: 30000, total: 30000, esEste: false }, este]} acumulado={{ blanco: 0, negro: 55000, total: 55000 }} />
  );
  expect(html).toContain("Parte blanco");
  expect(html).toContain("Parte negro");
  expect(html).toContain("ACUMULADO DEL MES");
  expect(html).toContain("Firma del empleado");
  expect(html).toContain("Aclaración");
  expect(html).toMatch(/55\.000/);
});

test("un solo pago en el mes: no muestra la tabla del acumulado", () => {
  const este = { dias: ["2026-12-03"], fechaPago: "2026-12-03", blanco: 0, negro: 25000, total: 25000, esEste: true };
  const html = renderToStaticMarkup(<ReciboDiaDocument {...base} este={este} filas={[este]} acumulado={{ blanco: 0, negro: 25000, total: 25000 }} />);
  expect(html).not.toContain("ACUMULADO DEL MES");
  expect(html).toContain("TOTAL PAGADO");
});
