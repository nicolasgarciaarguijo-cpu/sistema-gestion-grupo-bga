import { classifyPath, cleanOrphanHtmlFiles, writeFileToFolder } from "./folderSync";

describe("classifyPath", () => {
  it("compras por mes", () => {
    expect(classifyPath("Compras/2026-03/factura.pdf")).toEqual({
      docType: "compras",
      month: "2026-03",
    });
  });

  it("acepta variantes de nombre (acentos/mayusculas)", () => {
    expect(classifyPath("Facturas emitidas/2026-01/A-347.pdf").docType).toBe("facturas-emitidas");
    expect(classifyPath("Documentación/2026-02/afip.pdf").docType).toBe("documentacion");
    expect(classifyPath("CAJA CHICA/2026-02/ticket.jpg").docType).toBe("caja-chica");
  });

  it("presupuestos y recibos (import/export)", () => {
    expect(classifyPath("Presupuestos/2026-06/3400.pdf").docType).toBe("presupuestos");
    expect(classifyPath("Recibos/2026-06/recibo-3389.pdf").docType).toBe("recibos");
  });

  it("banco y cobranzas", () => {
    expect(classifyPath("Banco/2026-05/resumen.pdf").docType).toBe("banco");
    expect(classifyPath("Cobranzas/2026-05/recibo.pdf").docType).toBe("cobranzas");
  });

  it("remitos: top-level y dentro de Stocks/<EMPRESA>/Remitos", () => {
    expect(classifyPath("Remitos/2026/remito.pdf").docType).toBe("remitos");
    expect(classifyPath("Stocks/DE RAIZ/Remitos/remito-123.pdf")).toMatchObject({
      docType: "remitos",
      company: "DE RAIZ",
    });
    // el remito de producto terminado de un trabajo sigue clasificando por el flujo del trabajo
    expect(classifyPath("Trabajos aprobados/Cliente/3400/Remitos/entrega.pdf").docType).toBe("remitos");
  });

  it("documentacion de la empresa: permanente sin fecha y vencimientos con mes", () => {
    expect(
      classifyPath("Documentacion/DE RAIZ/Societario y permanente/Estatuto.pdf")
    ).toMatchObject({ docType: "documentacion", company: "DE RAIZ", month: "" });
    expect(
      classifyPath(
        "Documentacion/BGA/Vencimientos/Ejercicio 2025-2026 (nov-oct)/2026-07 Julio/Seguro ART.pdf"
      )
    ).toMatchObject({ docType: "documentacion", company: "BGA", month: "2026-07" });
  });

  it("caja chica: lee la estructura nueva (con empresa) y la vieja", () => {
    expect(
      classifyPath(
        "Caja chica/BGA/Cajas cerradas/NICOLAS/Recibos/Ejercicio 2025-2026 (nov-oct)/2026-06 Junio/Recibo.html"
      )
    ).toMatchObject({ docType: "caja-chica", company: "BGA", month: "2026-06" });
    expect(
      classifyPath("Caja chica/BGA/Cajas abiertas/NICOLAS/Rendicion de tickets y facturas/ticket.pdf")
    ).toMatchObject({ docType: "caja-chica", company: "BGA" });
    // vieja (sin empresa, Recibos/AAAA-MM): sigue entrando
    expect(classifyPath("Caja chica/Cajas cerradas/LUCAS/Recibos/2026-06/Recibo.html")).toMatchObject({
      docType: "caja-chica",
      month: "2026-06",
    });
  });

  it("presupuestos: lee la estructura nueva (con empresa) y la vieja", () => {
    expect(classifyPath("Presupuestos/DE RAIZ/CONTRACT RENT SA/Vigente/P-1043.html")).toMatchObject({
      docType: "presupuestos",
      company: "DE RAIZ",
    });
    expect(
      classifyPath(
        "Presupuestos/BGA/Historial de presupuestos/Ejercicio 2025-2026 (nov-oct)/2026-05 Mayo/P-1043 - Perez.html"
      )
    ).toMatchObject({ docType: "presupuestos", company: "BGA", month: "2026-05" });
    // vieja (sin empresa): sigue entrando
    expect(classifyPath("Presupuestos/Perez SA/Vigente/P-1043.html").docType).toBe("presupuestos");
  });

  it("personal: extrae empleado y subarea", () => {
    expect(classifyPath("Personal/Juan Perez/Documentacion/dni.pdf")).toEqual({
      docType: "personal",
      month: "",
      employee: "Juan Perez",
      subArea: "Documentacion",
    });
    expect(classifyPath("Personal/Ana Lopez/EPP/entrega.pdf")).toEqual({
      docType: "personal",
      month: "",
      employee: "Ana Lopez",
      subArea: "EPP",
    });
    expect(classifyPath("Personal/Ana Lopez/Recibos/2026-03/recibo.pdf")).toEqual({
      docType: "personal",
      month: "2026-03",
      employee: "Ana Lopez",
      subArea: "Recibos",
    });
  });

  it("escalas dentro de Personal se clasifica como escalas (prioridad)", () => {
    expect(classifyPath("Personal/Escalas salariales/2026-06 a 09 Escala.pdf").docType).toBe("escalas");
    expect(classifyPath("Escalas/2026-06/x.pdf").docType).toBe("escalas");
  });

  it("subcarpetas de un trabajo: factura/pago/remito dejados por el usuario se ingresan", () => {
    // Trabajos aprobados / <cliente> / <N presup - proyecto> / <sub> / archivo
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Facturas/factura.pdf").docType
    ).toBe("facturas-emitidas");
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Pagos y tickets/ticket.jpg").docType
    ).toBe("recibos");
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Remitos/remito.pdf").docType
    ).toBe("remitos");
  });

  it("subcarpetas de un trabajo: los .html que genera el export NO se re-ingresan; planos van aparte", () => {
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Facturas/Factura A 1.html").docType
    ).toBeNull();
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Resumen del trabajo.html").docType
    ).toBeNull();
    // Planos se adjuntan al trabajo por su propio flujo, no como documento suelto.
    expect(
      classifyPath("Trabajos aprobados/Perez SA/P-1043 - Porton/Planos/plano.dwg").docType
    ).toBeNull();
  });

  it("facturacion y cobranzas por mes, y presentismo dentro de personal", () => {
    expect(classifyPath("Facturacion y cobranzas/2026-07/Resumen 2026-07.html").docType).toBe(
      "cobranzas"
    );
    expect(classifyPath("Facturas/2026/2026-07/Factura.pdf").docType).toBe("facturas-emitidas");
    expect(classifyPath("Personal/Ana Lopez/Presentismo/parte.pdf")).toEqual({
      docType: "personal",
      month: "",
      employee: "Ana Lopez",
      subArea: "Presentismo",
    });
  });

  it("carpeta desconocida = docType null", () => {
    expect(classifyPath("Otra cosa/archivo.pdf").docType).toBeNull();
  });

  it("sin mes = month vacio", () => {
    expect(classifyPath("Escalas/tabla.xlsx").month).toBe("");
  });

  it("acepta 'Escala salarial' (singular) en la raiz, sin mes", () => {
    expect(classifyPath("Escala salarial/UOM 2026-06.xlsx")).toEqual({
      docType: "escalas",
      month: "",
    });
  });

  // --- Estructura NUEVA: <carpeta>/<EMPRESA>/Ejercicio .../<AAAA-MM Mes>/... ---

  it("nueva: personal con empresa, ejercicio fiscal y mes con nombre", () => {
    expect(
      classifyPath(
        "Personal/DE RAIZ/MAXIMILIANO EZEQUIEL PACIFICO/Recibos/Ejercicio 2025-2026 (nov-oct)/2026-05 Mayo/2026-05_Sueldo.pdf"
      )
    ).toEqual({
      docType: "personal",
      company: "DE RAIZ",
      employee: "MAXIMILIANO EZEQUIEL PACIFICO",
      subArea: "Recibos",
      month: "2026-05",
    });
  });

  it("nueva: la documentacion cruda del empleado no tiene mes", () => {
    const r = classifyPath("Personal/BGA/JUAN PEREZ/Documentacion/contrato.pdf");
    expect(r.docType).toBe("personal");
    expect(r.company).toBe("BGA");
    expect(r.employee).toBe("JUAN PEREZ");
    expect(r.subArea).toBe("Documentacion");
    expect(r.month).toBe("");
  });

  it("nueva: detecta la empresa y el mes con nombre en otras carpetas", () => {
    const r = classifyPath("Compras/DE RAIZ/Ejercicio 2025-2026 (nov-oct)/2026-03 Marzo/factura.pdf");
    expect(r.docType).toBe("compras");
    expect(r.company).toBe("DE RAIZ");
    expect(r.month).toBe("2026-03");
  });

  it("nueva: GENERAL (la conjunta) se reconoce como empresa", () => {
    expect(classifyPath("Compras/General/Ejercicio 2025-2026 (nov-oct)/2026-03 Marzo/x.pdf").company).toBe("GENERAL");
  });

  it("nueva: la escala salarial va suelta POR EMPRESA (fuera de los empleados) y trae la empresa", () => {
    // La escala se carga aparte para tener los valores reales de calculo: no es de un empleado.
    // De Raíz se rige por convenio; BGA por acuerdo entre partes, pero puede cargar la suya.
    const r = classifyPath(
      "Personal/DE RAIZ/ESCALAS SALARIALES/Ejercicio 2025-2026 (nov-oct)/2026-06 a 09 Escala.pdf"
    );
    expect(r.docType).toBe("escalas");
    expect(r.company).toBe("DE RAIZ");
    expect(classifyPath("Personal/BGA/ESCALAS SALARIALES/UOM 2026.pdf").company).toBe("BGA");
  });

  it("la estructura VIEJA (sin empresa) sigue funcionando", () => {
    const r = classifyPath("Personal/ADALBERTO SORIA/Recibos/2026-05/recibo.pdf");
    expect(r.docType).toBe("personal");
    expect(r.employee).toBe("ADALBERTO SORIA");
    expect(r.subArea).toBe("Recibos");
    expect(r.month).toBe("2026-05");
    expect(r.company).toBeUndefined();
  });
});

// Carpeta de mentira en memoria. Como Windows: no distingue mayusculas y conserva el nombre con el que se creo.
type Nodo = { kind: string; name: string; [k: string]: any };
const carpeta = (name: string): Nodo => {
  const hijos = new Map<string, Nodo>();
  return {
    kind: "directory",
    name,
    hijos,
    values: () => hijos.values(),
    getDirectoryHandle: async (n: string, o?: { create?: boolean }) => {
      if (!hijos.has(n.toLowerCase())) {
        if (!o?.create) throw new Error("no existe");
        hijos.set(n.toLowerCase(), carpeta(n));
      }
      return hijos.get(n.toLowerCase());
    },
    getFileHandle: async (n: string) => {
      if (!hijos.has(n.toLowerCase())) {
        const a: Nodo = { kind: "file", name: n, texto: "", escrituras: 0 };
        a.getFile = async () => ({ size: new Blob([a.texto]).size, text: async () => a.texto });
        a.createWritable = async () => ({
          write: async (x: string) => {
            a.texto = x;
            a.escrituras += 1;
          },
          close: async () => undefined,
        });
        hijos.set(n.toLowerCase(), a);
      }
      return hijos.get(n.toLowerCase());
    },
    removeEntry: async (n: string) => void hijos.delete(n.toLowerCase()),
  };
};
const buscar = (raiz: Nodo, ruta: string) =>
  ruta.split("/").reduce<Nodo | undefined>((n, p) => n?.hijos?.get(p.toLowerCase()), raiz);

describe("escribir y limpiar la carpeta", () => {
  it("lo que no cambio no se vuelve a escribir (OneDrive no lo sube de nuevo)", async () => {
    const raiz = carpeta("raiz");
    await writeFileToFolder(raiz, "Compras/BGA/a.html", "año 1");
    await writeFileToFolder(raiz, "Compras/BGA/a.html", "año 1");
    expect(buscar(raiz, "Compras/BGA/a.html")?.escrituras).toBe(1);
    await writeFileToFolder(raiz, "Compras/BGA/a.html", "año 2");
    expect(buscar(raiz, "Compras/BGA/a.html")?.texto).toBe("año 2");
  });

  it("borra solo los sobrantes: ni lo recien escrito con otras mayusculas, ni el historico, ni los archivos cargados", async () => {
    const raiz = carpeta("raiz");
    await writeFileToFolder(raiz, "Personal/BGA/Ana/Presentismo/2026-10/Presentismo 2026-10.html", "x");
    await writeFileToFolder(raiz, "Personal/BGA/Ana/viejo.html", "x");
    await writeFileToFolder(raiz, "Personal/BGA/Ana/dni.pdf", "x");
    await writeFileToFolder(raiz, "PERSONAL/BGA/ANA/Resumen.html", "x");
    const borrados = await cleanOrphanHtmlFiles(raiz, ["Personal"], new Set(["PERSONAL/BGA/ANA/Resumen.html"]), (p) =>
      /\/presentismo\//i.test(p)
    );
    expect(borrados).toBe(1);
    expect(buscar(raiz, "Personal/BGA/Ana/viejo.html")).toBeUndefined();
    expect(buscar(raiz, "Personal/BGA/Ana/Resumen.html")).toBeDefined();
    expect(buscar(raiz, "Personal/BGA/Ana/dni.pdf")).toBeDefined();
    expect(buscar(raiz, "Personal/BGA/Ana/Presentismo/2026-10/Presentismo 2026-10.html")).toBeDefined();
  });
});
