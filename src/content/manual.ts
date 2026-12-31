// Contenido del manual de operacion, por solapa. La solapa "Manual" arma el manual de cada usuario
// mostrando SOLO las secciones de las solapas a las que tiene permiso (se actualiza con los permisos).
// El contenido es didactico: para que sirve, paso a paso, semaforos y errores comunes. Los bloques
// "image" son huecos para las capturas (se agregan mas adelante).
import type { TabKey } from "../domain/types";
import { MANUAL_FIGURES } from "./manualFigures";

export type ManualBlock =
  | { type: "p"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "bullets"; items: string[] }
  | { type: "warn"; text: string }
  | { type: "tip"; text: string }
  | { type: "image"; caption: string; src?: string; svg?: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "faq"; items: { q: string; a: string }[] };

export type ManualSection = { heading: string; blocks: ManualBlock[] };

export type ManualEntry = {
  tabKey: TabKey;
  title: string;
  emoji: string;
  intro: string;
  sections: ManualSection[];
};

export const MANUAL_ENTRIES: ManualEntry[] = [
  {
    tabKey: "acceso",
    title: "Acceso y seguridad",
    emoji: "🔐",
    intro:
      "Es la puerta de entrada al sistema. Aca inicias sesion con tu usuario y ves con que empresa y solapas trabajas segun tus permisos.",
    sections: [
      {
        heading: "Borrar: dentro de la hora, o con autorización",
        blocks: [
          { type: "p", text: "Todo lo que se carga queda marcado con la hora en que se cargó. Durante la primera hora lo puede borrar cualquiera que tenga permiso en esa solapa. Pasada la hora no se borra: queda un pedido de borrado, sigue cargado y aparece un aviso que lo explica. Lo cargado antes del 12/11/2026 cuenta como viejo." },
          { type: "p", text: "Los pedidos los autoriza solo Nicolás (ningún otro usuario, aunque sea superadmin). Al abrir el sistema le aparece la ventana 'Borrados por autorizar' con quién pidió qué y cuándo: 'Autorizar y borrar' lo borra, 'Rechazar' lo deja como está. Si la cierra, queda un botón rojo abajo a la izquierda con la cantidad pendiente. Solo Nicolás borra directo, sin pedido." },
          { type: "tip", text: "Corre para los registros (pagos, gastos, facturas, cajas, cobros y comisiones de los trabajos, banco, tarjetas, movimientos, personal, proveedores, stock, presupuestos guardados y catálogos de Fabricación). Lo que el sistema arma solo, como los reflejos de los trabajos en el calendario, no pide autorización. Los renglones del presupuesto que se está editando tampoco." },
        ],
      },
      {
        heading: "Como ingresar",
        blocks: [
          {
            type: "steps",
            items: [
              "Abri el sistema en Chrome o Edge (algunas funciones, como la carga por carpeta, solo andan en esos navegadores).",
              "Escribi tu correo y tu contraseña, y toca Ingresar.",
              "Vas a ver arriba tu nombre y la vista de empresa (BGA, De Raiz o General).",
            ],
          },
          { type: "image", caption: "Pantalla de inicio de sesion", svg: MANUAL_FIGURES.acceso },
        ],
      },
      {
        heading: "Vista por empresa",
        blocks: [
          {
            type: "p",
            text: "El sistema separa por empresa con un codigo de color: AZUL = BGA, MARRON = De Raiz, GRIS = General (lo compartido). Segun tus permisos vas a ver una empresa, la otra, o las dos.",
          },
          {
            type: "tip",
            text: "Si solo tenes acceso a una empresa, todo lo que cargues y veas es de esa empresa. No te preocupes por elegir mal.",
          },
        ],
      },
      {
        heading: "Que solapas ves",
        blocks: [
          {
            type: "p",
            text: "Las solapas de la izquierda dependen de tus permisos. Si te falta una que necesitas, pedila al administrador; cuando te la habiliten, aparece sola (y este manual suma esa seccion).",
          },
        ],
      },
    ],
  },
  {
    tabKey: "aprobados",
    title: "Trabajos aprobados",
    emoji: "✅",
    intro:
      "Es el corazon operativo: cada trabajo vendido vive aca con su precio, su avance, su facturacion y su cobranza. Desde este trabajo se alimentan Facturacion, Fabricacion y los reportes.",
    sections: [
      {
        heading: "Estado de cada cobro: realizado, estimado o inamovible",
        blocks: [
          { type: "p", text: "Cada cobro de un trabajo tiene un estado. REALIZADO es plata que entró y suma. ESTIMADO (violeta) e INAMOVIBLE (rojo) son la fecha en que se espera cobrar: se ven en la ficha y en el Calendario con '≈', pero NO suman en el cobrado, ni en la planilla, ni en la plata disponible." },
          { type: "steps", items: ["En la ficha del trabajo, en Cobranzas, tocá '+ Cobro estimado' (o 'Agregar cobranza' para uno ya cobrado).", "Arriba de cada cobro elegí el estado: COBRO REALIZADO, COBRO ESTIMADO o COBRO INAMOVIBLE.", "Cuando la plata entra, cambialo a REALIZADO y poné la fecha real: recién ahí empieza a sumar."] },
          { type: "tip", text: "Desde el Calendario: click derecho sobre la celda violeta o roja del trabajo → 'Ya se cobró este día'." }
        ],
      },
      {
        heading: "Financiación de saldo",
        blocks: [
          { type: "p", text: "Cuando un cliente no puede pagar el saldo, se le financia en cuotas, en pesos o en dólares, y se ve cuánto se gana por hacerlo." },
          { type: "steps", items: ["En la ficha del trabajo, en Cobranzas, tocá 'Financiación de saldo'.", "Revisá el saldo a financiar (viene el que debe el trabajo) y elegí en qué moneda se acuerda. Si cambia de moneda, cargá la cotización.", "Escribí el interés o el saldo acordado: uno calcula al otro, y el beneficio sale solo.", "Poné la cantidad de cuotas y el primer vencimiento. Cada cuota se puede corregir a mano; tienen que sumar el saldo acordado.", "Guardá. En la misma ficha, 'Cargar pago' anota lo que pagó de cada cuota."] },
          { type: "bullets", items: ["Se puede financiar una parte en blanco y otra en negro: elegí la parte arriba de la ficha, guardá y tocá '+ Otra financiación' para la que falta. Cada una tiene su interés, su moneda, sus cuotas y sus pagos.", "El trabajo lleva la marca FINANCIADO con las cuotas pagadas, y su saldo pasa a ser el acordado.", "Si el plan es en dólares, el saldo financiado sale de los pesos y se sigue en U$S: nunca se suman.", "El pago de una cuota es una cobranza más: entra en su cuenta y en el Calendario anual. No hay que cargarlo otra vez.", "Si paga en otra moneda, se toma la cotización de ese día.", "Con pagos cargados no se puede quitar la financiación ni cambiarle la moneda: primero hay que borrar los pagos."] },
          { type: "tip", text: "Las cuotas que faltan cobrar se ven en el Calendario anual con el botón Programado. No suman hasta que se cobran." },
        ],
      },
      {
        heading: "Devolución al cliente",
        blocks: [
          { type: "p", text: "Sirve cuando, con el trabajo en marcha, el cliente decide comprar menos de lo presupuestado y se acuerda devolverle plata." },
          { type: "steps", items: ["En la ficha del trabajo, en Cobranzas, tocá 'Devolución al cliente' (aparece cuando ya hay algún cobro).", "Escribí cuánto menos compra. En blanco va con IVA. Si ya lo cargaste en Descuentos, dejalo en 0.", "Escribí cuánto se le devuelve. Si pagó de más, un botón te ofrece ese monto.", "Elegí cómo se le devuelve y de qué cuenta sale. Mirá cómo queda el trabajo y guardá."] },
          { type: "bullets", items: ["El valor del trabajo baja, y lo cobrado queda sin la plata devuelta.", "La salida se ve en la cuenta y en el Calendario anual, en Movimientos internos (egreso), renglón 'Devoluciones a clientes'. Las devoluciones en dólares van en el bloque de dólares.", "Si fue por transferencia, cuando subas el extracto se une con el débito del banco.", "El resumen del cliente muestra lo que dejó de comprar y lo que se le devolvió."] },
          { type: "tip", text: "Si lo que no compra ya se le facturó, hace falta una nota de crédito: consultalo con el contador. El sistema no la emite." },
        ],
      },
      {
        heading: "Cobrar y vender dólares",
        blocks: [
          { type: "p", text: "Los cobros en dólares figuran en el Calendario anual, en el bloque MOVIMIENTOS EN DÓLARES, y en la cuenta en U$S donde entraron." },
          { type: "p", text: "Cuántos dólares hay se ve arriba, en 'Plata disponible': cada empresa tiene su recuadro con el total, los bancos, el efectivo blanco y el negro. Tocá un importe para ver sus movimientos." },
          { type: "steps", items: ["Para pasarlos a pesos, tocá 'Vender U$S' en Movimientos internos o en la cuenta en dólares (Bancos y tarjetas).", "Elegí de qué cuenta salen, a qué cuenta en pesos entran, el monto y la cotización.", "Al guardar, bajan los dólares y suben los pesos el mismo día, con la cotización asentada."] },
        ],
      },
      {
        heading: "💾 Guardar este trabajo",
        blocks: [
          { type: "p", text: "El botón verde de arriba de la ficha sube el trabajo al servidor en el momento (sin esperar el guardado automático) y lo verifica releyéndolo: facturas, cobros, adicionales, descuentos y comisiones." },
          { type: "steps", items: ["Cargá lo que necesites en la ficha.", "Tocá '💾 Guardar este trabajo'.", "Esperá el mensaje verde 'Guardado y verificado en el servidor' con la hora y la cantidad de facturas, cobros y adicionales."] },
          { type: "warn", text: "Si sale en rojo, NO cierres ni recargues la página: volvé a apretar el botón. Si sigue en rojo, avisá antes de seguir cargando." }
        ],
      },
      {
        heading: "A cobrar y el IVA de los adicionales",
        blocks: [
          { type: "p", text: "A cobrar = precio neto + adicionales (blancos y negros) − descuentos + IVA facturado + IVA de los adicionales blancos que todavía no se facturaron. El IVA de cada adicional se cuenta una sola vez: si ya se facturó, va en el IVA de la factura; si no, aparece como 'IVA adicionales sin facturar'." },
          { type: "tip", text: "En cada adicional cargá qué % se factura: esa parte es blanco (con IVA) y lo que no tiene factura es negro (sin IVA). Hay atajos: todo facturado, como el trabajo o sin factura. Un descuento cargalo en Descuentos, no como adicional negativo." }
        ],
      },
      {
        heading: "Trabajo terminado",
        blocks: [
          { type: "p", text: "Un trabajo COMPLETO y FINALIZADO (todo cobrado y comisión paga) se ve celeste y tachado con una línea suave en la lista. En el Calendario, su renglón desaparece el mes siguiente a su último movimiento. Si figura finalizado pero le falta algo, se ve en rojo con ⚠." },
          { type: "p", text: "ENTREGADO es otra cosa: ya se fabricó e instaló, pero falta cobrar. Se marca con click derecho en el trabajo o en el Estado de su ficha. La fila queda en naranja, dice 'solo falta cobrar' (o también facturar, si falta) y el saldo va recuadrado. Cuando se cobra todo, se finaliza." }
        ],
      },
      {
        heading: "La lista y la ficha del trabajo",
        blocks: [
          {
            type: "p",
            text: "A la izquierda ves la lista de trabajos por empresa, con su saldo pendiente. Al tocar uno, se abre su ficha a la derecha con todos los datos y el Resumen economico.",
          },
          { type: "image", caption: "Lista de trabajos y ficha abierta", svg: MANUAL_FIGURES.aprobados },
        ],
      },
      {
        heading: "El Resumen economico (que significa cada linea)",
        blocks: [
          {
            type: "table",
            headers: ["Linea", "Que es"],
            rows: [
              ["Neto presupuesto", "El neto vendido, sin IVA (el presupuesto se maneja en netos)."],
              ["% facturado", "Cuanto del trabajo va por factura (blanco); el resto va en negro. Lo fija Trabajos aprobados."],
              ["IVA 21%", "El IVA, calculado SOLO sobre la parte facturada."],
              ["Valor a cobrar (bruto)", "El bruto del trabajo = neto + IVA facturado + adicionales. Siempre es igual a anticipo + saldo."],
              ["Anticipo a cobrar", "70% del neto + IVA facturado."],
              ["Saldo", "Lo que falta cobrar despues del anticipo (bruto - anticipo)."],
            ],
          },
          {
            type: "warn",
            text: "El IVA se calcula sobre lo FACTURADO, no sobre el total: si facturas el 50%, el IVA es del 50% (el resto va en negro, sin factura).",
          },
          {
            type: "tip",
            text: "El bruto del trabajo siempre es completo: valor a cobrar = anticipo + saldo. Puede diferir del bruto del presupuesto porque el presupuesto se maneja en NETOS y, una vez aprobado el trabajo, en BRUTOS. Lo que rige el % facturado es Trabajos aprobados, no el presupuesto.",
          },
        ],
      },
      {
        heading: "Cargar una factura",
        blocks: [
          {
            type: "steps",
            items: [
              "Abri el trabajo y busca el bloque de facturacion.",
              "Carga el subtotal (neto) y la alicuota (%). El IVA y el total se calculan solos.",
              "Guarda. Se actualiza el % facturado y el resumen.",
            ],
          },
        ],
      },
      {
        heading: "Cargar un pago (cobranza)",
        blocks: [
          {
            type: "steps",
            items: [
              "En el trabajo, toca Agregar pago.",
              "Poné monto, fecha y administracion (blanco o negro).",
              "Guarda. El saldo se recalcula y el pago aparece en el calendario de Facturacion.",
            ],
          },
          {
            type: "tip",
            text: "Podes exportar un recibo del pago para entregar al cliente, con el trabajo, lo pagado y el saldo.",
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Como se define el % facturado (blanco) de un trabajo?",
                a: "Es un acuerdo entre el cliente y la empresa, teniendo en cuenta el desbalance entre blanco y negro. Se fija al aprobar el trabajo, antes de cobrar el anticipo, y despues NO se modifica. Como minimo deberia facturarse la mitad (50 %); lo ideal es el 100 %.",
              },
              {
                q: "¿El anticipo siempre se cobra? ¿De cuanto es?",
                a: "Si, siempre. Es lo que fija la fecha de inicio para Fabricacion y permite dar una fecha de entrega real. Es el 70 % del neto + el IVA facturado. En algunos casos puede ser un porcentaje menor.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "facturacion",
    title: "Facturacion y cobranzas",
    emoji: "📄",
    intro:
      "Aca segui la plata de todos los trabajos: cuanto se facturo, cuanto se cobro y que falta. No se cargan trabajos aca (eso es en Trabajos aprobados); aca ves el estado y el calendario.",
    sections: [
      {
        heading: "Cobros y facturas de un trabajo: se corrigen en el trabajo",
        blocks: [
          { type: "p", text: "Un cobro, una factura o un cobro estimado que sale de un trabajo aprobado se carga y se corrige en el trabajo (Trabajos aprobados). Así el dato es uno solo y queda igual en todo el sistema." },
        ],
      },
      {
        heading: "Lo que ves al entrar",
        blocks: [
          {
            type: "bullets",
            items: [
              "Semaforo de cobros, pagos y fechas: tres luces de resumen.",
              "Facturas emitidas por mes: el listado de cada mes con cliente, número, fecha y monto, y el total abajo. Arriba, el total facturado en el ejercicio con su neto y su IVA. Pasá el mouse sobre una factura para ver el detalle; con el botón derecho se abre el trabajo con la ficha de esa factura.",
              "Las facturas sin fecha no entran en ningún mes: un aviso amarillo las muestra para completarlas.",
              "Fichas por trabajo: una tarjeta por trabajo activo, con su evolucion y su semaforo.",
            ],
          },
          { type: "image", caption: "Solapa Facturacion completa", svg: MANUAL_FIGURES.facturacion },
        ],
      },
      {
        heading: "Blanco y negro",
        blocks: [
          {
            type: "p",
            text: "Cada pago tiene una administracion: blanco o negro. Lo facturado es siempre blanco.",
          },
          {
            type: "warn",
            text: "Antes de guardar un pago, revisa el selector de administracion. Si queda en negro sin querer, va a sumar al circuito negro.",
          },
        ],
      },
      {
        heading: "Semaforos de las fichas",
        blocks: [
          {
            type: "table",
            headers: ["Luz", "Significa"],
            rows: [
              ["Verde", "Al dia: facturado y cobrado."],
              ["Amarillo", "Falta facturar o cobrar (trabajo en curso)."],
              ["Rojo", "Trabajo finalizado con pendientes: hay que corregir."],
            ],
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Se cargan trabajos o facturas nuevas aca?",
                a: "No. Los trabajos, sus facturas y sus pagos se cargan en Trabajos aprobados. En esta solapa solo ves el estado, el calendario y los semaforos.",
              },
              {
                q: "¿Quien usa esta solapa?",
                a: "Hoy suele ser la misma persona que carga los trabajos, pero la idea a futuro es que sea administracion, separada de quien vende o carga.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "cashflow",
    title: "Balance, cash flow y resultados",
    emoji: "📊",
    intro:
      "Es el tablero financiero. Aca ves el balance de facturacion y cobranza, el estado de resultados y el cash flow, todo por empresa y por periodo (año fiscal o mes).",
    sections: [
      {
        heading: "Retiros societarios",
        blocks: [
          { type: "p", text: "Lo que retiran los socios. No es un gasto de funcionamiento: sale del resultado. Cada retiro sale de su cuenta y aparece en el Calendario en EGRESOS · RETIROS SOCIETARIOS." },
          { type: "steps", items: ["En Balance, en el bloque 'Retiros societarios', tocá '+ Retiro'.", "Completá fecha, empresa, socio, monto, moneda, blanco o negro, de qué cuenta sale y el motivo.", "Arriba ves lo retirado en el período y 'resultado − retiros'; abajo, los totales por socio."] },
          { type: "tip", text: "También se carga desde el Calendario, en el renglón 'Retiros de socios' (te pide el socio)." }
        ],
      },
      {
        heading: "La barra del ejercicio: qué se ve y qué no",
        blocks: [
          { type: "p", text: "Arriba de TODAS las solapas de administración hay un botón por ejercicio, con sus fechas. El que está en curso viene en verde. Desde el 18/11/2026, el ejercicio elegido decide QUÉ LISTADOS SE VEN: pedido de Nicolás, porque el ejercicio 2025/26 tuvo mucha prueba y no es real, y a partir de este se trabaja con todo lo real." },
          { type: "bullets", items: ["Cortan por el ejercicio elegido: Pago a proveedores, Compras, Bancos y tarjetas (fichas de cuenta y de tarjeta), Facturación, Emitir facturas, Seguros, Inversiones, Movimientos internos, Caja chica y los trabajos terminados.", "Para ver algo del ejercicio anterior hay que ELEGIR ESE EJERCICIO en la barra. Es la única puerta: desde el ejercicio en curso no se ve, y un cartel rojo avisa cuando estás mirando otro.", "Al pie del listado dice cuántas filas quedaron afuera y de qué lado ('No se muestran 12 de antes del 01/11/2026. Nada se borró')."] },
          { type: "warn", text: "Es un filtro de VISTA, no de cálculo. Los saldos, la cuenta corriente, la deuda y la cadena de saldos se siguen calculando con TODO lo cargado: esconder no cambia ningún número. Por eso una factura impaga del ejercicio pasado sigue contando como deuda aunque no se vea en el listado." },
          { type: "bullets", items: ["Una fila SIN FECHA (o con la fecha mal escrita) no se esconde: no se puede probar que sea vieja, y esconderla sería perderla sin aviso.", "Las deudas con convenio se ven siempre: un plan de pago no es un registro con fecha, es un saldo abierto, y mientras se deba hay que verlo.", "La ficha de la cuenta corta por MES entero, así que la cadena de saldos de cada mes que sí se ve queda igual que antes."] },
        ],
      },
      {
        heading: "Cierre de ejercicio con arqueo",
        blocks: [
          { type: "p", text: "El ejercicio va de noviembre a octubre. Al cerrarlo, el sistema pide la plata REAL de cada cuenta (cada banco, efectivo blanco, efectivo negro, en pesos y en dólares, y las cajas por persona). El ejercicio nuevo arranca con esa plata contada." },
          { type: "steps", items: ["Balance → Cierre de ejercicio → Cerrar (solo el administrador, y con la carpeta del sistema vinculada).", "En la ventana del arqueo, cargá en cada cuenta lo que hay de verdad al último día del ejercicio.", "Si no coincide con el sistema, elegí el motivo: retiro de socios (falta plata), aporte de socios (sobra), diferencia de arqueo u otro, con su explicación.", "Confirmá el arqueo. El sistema guarda todo en la carpeta y pide escribir CERRAR."] },
          { type: "warn", text: "Un retiro o un aporte del arqueo queda asentado solo (en Retiros societarios o en Movimientos internos) con fecha del último día del ejercicio." },
          { type: "tip", text: "El año cerrado se sigue viendo entero, pero solo el superadmin puede editarlo. En los calendarios, una línea violeta marca el salto de año." }
        ],
      },
      {
        heading: "El selector de arriba (empresa y periodo)",
        blocks: [
          {
            type: "p",
            text: "Elegis la empresa (Todas / BGA / De Raiz) y el periodo (Año fiscal / Mes / Todo). Todo lo que ves abajo respeta esa eleccion. El año fiscal arranca en noviembre (configurable por empresa).",
          },
          { type: "image", caption: "Selector de empresa y periodo", svg: MANUAL_FIGURES.cashflow },
        ],
      },
      {
        heading: "Balance",
        blocks: [
          {
            type: "bullets",
            items: [
              "Facturado: lo emitido, cortado por fecha de factura.",
              "Cobrado: total, blanco y negro, cortado por fecha de pago.",
              "Adeudado: lo que falta cobrar, con desglose estimado blanco/negro.",
            ],
          },
        ],
      },
      {
        heading: "Estado de resultados y cash flow",
        blocks: [
          {
            type: "p",
            text: "El estado de resultados del periodo (base percibido) muestra ingresos (cobros) menos egresos (compras, caja chica, comisiones, nomina y amortizacion), separado en blanco y negro. El cash flow muestra el flujo operativo (cobros menos pagos) y el movimiento del banco aparte.",
          },
          {
            type: "warn",
            text: "La nomina del periodo sale del historico mes a mes. Si faltan meses cargados en Personal, el costo laboral va a salir bajo hasta completarlo.",
          },
        ],
      },
      {
        heading: "Año fiscal por empresa",
        blocks: [
          {
            type: "p",
            text: "En el desplegable 'Año fiscal por empresa' podes cambiar el mes de inicio de cada empresa (por defecto noviembre). Sirve si sumas una empresa con otro calendario.",
          },
        ],
      },
    ],
  },
  {
    tabKey: "compras",
    title: "Compras y análisis de gastos",
    emoji: "🛒",
    intro:
      "Todos los pagos del sistema analizados por grupo, las facturas de compra con su pago, las cuentas corrientes y la ficha de cada proveedor.",
    sections: [
      {
        heading: "Facturas de compra: el listado y la ventana",
        blocks: [
          { type: "p", text: "Cada factura en una fila con su estado de pago: ✓ pagada (fecha y cómo), sin pagar con su fecha prevista y su estado, o sin pagar sin fecha. La marca 'cta cte' o 'nuevo' dice si el proveedor tiene cuenta corriente o todavía no está en el listado." },
          { type: "steps", items: ["Tocá '+ Agregar factura'.", "1 · Proveedor: elegilo de la lista de habituales o escribí uno nuevo (y tildá darlo de alta).", "2 · Factura: letra, número, fecha, neto, IVA, total, circuito y tipo de gasto.", "3 · Pago: si se pagó, registrá fecha, monto, cómo y de qué cuenta (o vinculá un pago ya cargado); si no, la fecha prevista y el estado.", "Guardá. El pago queda en el cash flow; lo que falta pagar va a Pagos programados."] },
          { type: "tip", text: "Click en una factura para verla o editarla; 'Asignar pago' en las que faltan pagar; click derecho para abrir la ficha del proveedor." },
          { type: "p", text: "Pagada con tarjeta: la pill 💳 dice en qué resumen se pagó y qué día se paga (el vencimiento del resumen). En rojo, falta linkearla en la ficha de la tarjeta. Click para abrirla." },
          { type: "bullets", items: ["El TIPO se elige de la tabla de AFIP: Factura, Nota de Débito, Nota de Crédito y Recibo de A, B, C y M, Factura E de exportación y las Facturas de Crédito Electrónico MiPyME. Cada uno lleva su código adelante («1 - Factura A»), que es lo que cruza con ARCA.", "UNA FACTURA PARA DOS TRABAJOS: si dos trabajos se facturaron juntos, en cada trabajo va SU parte y se marca «Es un comprobante repartido entre varios trabajos». Ahí el sistema muestra el reparto y la suma de las partes (ese total es el que tiene que decir ARCA) en vez de marcarlo como duplicado. Sin marcar, el mismo número en dos trabajos sale en rojo.", "EMITIR EN AFIP: el facturador del sistema emite Factura A, B y C. Para los demás comprobantes el botón no aparece: se emiten en ARCA y acá se carga el número."] },
          { type: "p", text: "FACTURAS EMITIDAS (14/11/2026): se cargan en la ficha de la factura, adentro del trabajo aprobado (Facturación → click en la factura), y esa ficha pide lo MISMO que trae el listado de ARCA: tipo de comprobante con su código («1 - Factura A»), punto de venta, número, fecha, CUIT del cliente y moneda. Si falta alguno, la fila y la ficha avisan qué falta para poder cruzarla. Cuando no hay trabajo de por medio y la factura es solo para acomodar los movimientos internos entre las dos empresas, se carga con la misma ficha en Movimientos internos → Facturas entre las empresas del grupo. El listado de ARCA es el control: no propone cargar lo que ya está en un trabajo, y si el mismo comprobante quedó cargado dos veces la fila lo marca en rojo. El IVA débito de la Posición de IVA sale de esas facturas (lo que esté en los dos lados se cuenta una vez)." },
        ],
      },
      {
        heading: "Importar el listado de ARCA (con revisión)",
        blocks: [
          { type: "steps", items: ["Facturas de compra → Importar listado de ARCA → elegí el Excel de 'Mis comprobantes' (recibidos o emitidos).", "Se abre la ventana de revisión: no se guarda nada hasta confirmar.", "Las ya cargadas vienen marcadas y no se pueden tildar (no se duplican; la factura existente queda con ✓ ARCA).", "Proveedor reconocido: dice adónde va y su grupo. Proveedor nuevo con nombres parecidos: elegí si es el mismo o uno nuevo.", "Confirmar y cargar: las facturas quedan SIN PAGAR para asignarles el pago."] },
          { type: "warn", text: "Si hay una factura tildada sin proveedor elegido, no deja confirmar: es para que no aparezcan proveedores duplicados." },
        ],
      },
      {
        heading: "Análisis de gastos",
        blocks: [
          { type: "p", text: "Arriba de la solapa están TODOS los egresos del sistema, cargados en la solapa que sea, agrupados en: gastos de personal, gastos empresariales (IVA, impuestos), funcionamiento, materiales e insumos, bancos y tarjetas, deudas y créditos, seguros, caja chica y viáticos. Blanco y negro siempre separados; dólares aparte." },
          { type: "steps", items: ["Elegí el mes y la empresa.", "Tocá un grupo para ver sus renglones, y un renglón para ver cada pago (fecha, de qué solapa vino, B/N, F/V y estado).", "La última columna, 'Previsto', es lo que viene (programado, estimado, inamovible): no suma en los totales."] },
          { type: "tip", text: "Click derecho sobre un pago → 'Ir a' la solapa donde se cargó." }
        ],
      },
      {
        heading: "Fijo o variable, con candado",
        blocks: [
          { type: "p", text: "El tipo de gasto (el renglón) dice si es FIJO o VARIABLE. Con el candado 🔒, todos los pagos de ese tipo quedan así; sin candado es una sugerencia y cada pago puede tener el suyo." },
          { type: "steps", items: ["Click derecho sobre un renglón (en el Análisis o en el Calendario anual) → Fijo o Variable.", "Para fijarlo para todos sus pagos: '🔒 Candado'.", "Para un pago puntual (si su tipo no tiene candado): click derecho sobre el pago → 'Este pago es fijo / variable'."] }
        ],
      },
      {
        heading: "Ficha del proveedor",
        blocks: [
          { type: "p", text: "Click derecho sobre una cuenta corriente o una factura abre la ficha: datos, tipo de gasto con candado, condición de pago habitual, cuenta corriente, próximos pagos e historial." },
          { type: "bullets", items: ["«Proveedor de»: de quién es el proveedor (BGA, De Raíz o las dos empresas). Se elige y se corrige dentro de la ficha; si es de las dos, su cuenta se mira separada una empresa por vez.", "Tipo de gasto con 🔒: cada factura y cada pago nuevo del proveedor quedan clasificados solos.", "Condición de pago (contado, a N días o el día X de cada mes): cada factura sin pagar toma su fecha de pago y aparece en Pagos programados. El proveedor se da de alta SIEMPRE en esta ficha (desde '+ Agregar proveedor', desde su ficha o al cargar una factura), y el listado avisa en ámbar a quién le falta el CUIT, la condición de pago o el grupo de costo.", "Próximos pagos: muestra la fecha de pago de cada factura sin pagar. Para corregirla, 'Abrir la ficha' de la factura: ahí se elige la fecha, el estado (programado / estimado / inamovible) y de qué cuenta sale, y queda firmado."] }
        ],
      },
      {
        heading: "Cargar una factura de compra",
        blocks: [
          {
            type: "steps",
            items: [
              "Toca nueva factura de compra.",
              "Poné proveedor, fecha, numeros y montos (neto, IVA, total).",
              "Si cargas una factura, la compra es blanca (una factura siempre va en blanco).",
              "Guarda. Suma al circuito que corresponde en Contabilidad.",
            ],
          },
          {
            type: "tip",
            text: "Si tenes el PDF o la foto de la factura, se puede leer con OCR para ahorrar tipeo, o cargarla por la carpeta vinculada (solapa Documentos).",
          },
        ],
      },
      {
        heading: "Necesidades de compra",
        blocks: [
          {
            type: "p",
            text: "El sistema cruza los materiales de los trabajos con el stock y te muestra que falta comprar y cuanto. Un semaforo marca lo que esta cubierto, parcial o faltante.",
          },
          { type: "image", caption: "Listado de necesidades de compra", svg: MANUAL_FIGURES.compras },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Una compra es blanca o negra?",
                a: "Si hay factura, es BLANCA: una factura siempre va en blanco, no existe factura en negro. Una compra en negro NO tiene factura; a lo sumo se adjunta un presupuesto como comprobante visual, pero eso no es una factura.",
              },
              {
                q: "¿Las necesidades de compra se vinculan con la factura?",
                a: "No. Las necesidades sirven para salir a comprar por afuera; despues registras la factura, que no queda atada al pedido. Lo que descuenta la necesidad es el ingreso al stock. Puede pasar que no haya factura y que igual aparezca el stock, segun como se consiguio.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "desendeudamiento",
    title: "Desendeudamiento",
    emoji: "📉",
    intro:
      "Todas las deudas de la empresa que se pagan en cuotas: planes de pago, préstamos externos y financiaciones de equipos. Los préstamos entre socios o entre las empresas NO van acá: son movimientos internos.",
    sections: [
      {
        heading: "Lo que se paga cada mes",
        blocks: [
          { type: "p", text: "Es el primer bloque de la solapa y muestra 12 meses juntos, con el total del año, lo pagado, lo que falta y el mes más cargado arriba. Hay una tarjeta por mes con el proveedor, la fecha y el monto de todas las cuotas (préstamos y cuentas corrientes con convenio), y el total del mes abajo. Las cuotas pagadas figuran en verde, en el mes en que se pagaron y con lo que se pagó; las que faltan, en el mes de su vencimiento. Tocá un renglón para abrir la ficha de la deuda. Si hay cuotas sin pagar de meses anteriores, un aviso rojo te lleva a ellas." },
        ],
      },
      {
        heading: "Corregir el pago de una cuota",
        blocks: [
          { type: "p", text: "El pago de una cuota se carga y se corrige con la misma ficha: en la cuota pagada, el lápiz ✎ (o click derecho → 'Editar el pago…') abre el pago con su fecha, monto, medio, cuenta y circuito. Si el pago se abre desde otra solapa (la ficha del proveedor, el cash flow o el banco), te trae acá, a la ficha de la cuota." },
        ],
      },
      {
        heading: "Cargar una deuda",
        blocks: [
          { type: "p", text: "Cada deuda se trata como un proveedor: tiene un acreedor (a quién se le debe), un tipo, la empresa, el grupo de costo donde van sus pagos en el cash flow y si es blanco o negro." },
          { type: "steps", items: ["Tocá '+ Agregar deuda'.", "Completá concepto, acreedor, tipo, empresa, grupo de costo y circuito.", "Estipulá las cuotas: primera fecha, cantidad y monto por cuota, y 'Agregar cuotas'. Cada cuota se puede corregir (fecha y monto).", "'Rehacer pendientes' reemplaza las cuotas impagas por un cronograma nuevo; las pagadas quedan."] }
        ],
      },
      {
        heading: "Pagar una cuota",
        blocks: [
          { type: "p", text: "Click derecho sobre la cuota → 'Asignar el pago'. Se carga un pago nuevo (fecha, monto, cómo se pagó y de qué cuenta) o se vincula uno ya cargado. Ese pago va al cash flow en EGRESOS · PROVEEDORES, en el grupo de la deuda, con el nombre del acreedor. Si sale del banco, lo cuenta el débito del extracto (no se duplica)." },
          { type: "tip", text: "Las cuotas pendientes aparecen en la agenda de pagos inamovibles. Una cuota vencida sin pago se pinta de rojo." }
        ],
      },
    ],
  },
  {
    tabKey: "cajaChica",
    title: "Caja chica",
    emoji: "💵",
    intro:
      "La solapa muestra solo el listado de las cajas chicas asignadas y los tipos de caja. Todo lo de cada persona está en su ficha: click derecho sobre el responsable. Quien tiene una caja en BGA y otra en De Raíz aparece UNA sola vez, con sus cajas debajo y la empresa de cada una; en su ficha cada gasto dice de qué empresa es la caja. La caja no va al cash flow; sus gastos sí, como pago a cada proveedor.",
    sections: [
      {
        heading: "Rendir un gasto: la misma ficha de Compras",
        blocks: [
          { type: "p", text: "'+ Rendir gasto' (o leer un ticket) abre la misma ficha que se usa en Compras para cargar una factura: proveedor, comprobante, neto, alícuota de IVA, exento, otros impuestos, IIBB y total. El pago ya viene puesto: sale de la caja de la persona, en la empresa de la caja, y su monto sigue al total. Un gasto sin factura se carga en Negro (letra X, todo exento)." },
          { type: "p", text: "Arriba de la ficha, «Empresa» dice de quién es TODO esto. Tres cosas tienen su empresa: el proveedor («Proveedor de», se corrige en su ficha), la factura (el gasto) y cada pago (de dónde sale la plata). Si no coinciden, el selector pasa a «⚠ Cruce / desvío», la ficha dice cuánto queda como préstamo y de quién a quién, y ese monto se suma en la cuenta corriente entre las empresas (Movimientos internos, donde el saldo se toca para ver todos sus movimientos). Elegir una empresa arriba acomoda todo lo de abajo a esa empresa." },
          { type: "p", text: "Movimientos internos (14/11/2026): las filas de los cuatro bloques SOLO MUESTRAN. Nada se tipea en la fila: un click en la fila (o el botón de la ficha) abre su ficha y ahí se corrige todo, incluido el valor en U$S de referencia de un aporte y el medio por el que se le devolvió la plata a una persona. El click derecho sigue quitando el movimiento." },
          { type: "p", text: "La cuenta corriente entre las empresas dice DE DÓNDE SALE el saldo: cuánto viene de pases entre empresas, de giros vistos en el banco, de pagos de una empresa por la otra y de plata que quedó en la cuenta de la otra. Por eso ya no hay un panel aparte de «pagos cruzados»: cada cruce se corrige en la ficha de su factura y acá se ve cuánto pesa. Las devoluciones de caja chica que volvieron a otra cuenta las avisa la propia caja en su fila, en Caja chica." },
          { type: "p", text: "EL PAGO DEL IVA SE REGISTRA POR COMPRAS (17/11/2026, decisión de Nicolás): la posición de IVA se paga cargando la factura de ARCA en Compras, no un VEP aparte. En la ficha de esa factura hay que poner el PERÍODO que paga («¿Es el pago del IVA? Período que paga», ej. 2026-08): con eso la Posición de IVA la toma como el pago de ese mes y el control del mes cierra. El campo aparece solo si el proveedor es ARCA o AFIP. Mientras la factura esté impaga no se cuenta como pago: es deuda con ARCA. Arriba de Facturas de compra se avisan las facturas de ARCA que todavía no dicen qué período pagan; si alguna no es IVA (una multa, un plan de pago), se deja vacío." },
          { type: "tip", text: "UN MES DE IVA SIN COMPRAS CARGADAS (17/11/2026): en la Posición de IVA, el mes que tiene IVA de ventas y nada de crédito fiscal queda marcado en ámbar con «sin compras cargadas»: falta cargar las facturas de compra de ese mes, así que el «a pagar» está de más y no hay que creerle. Las facturas de compra se empezaron a cargar en serio en septiembre de 2026." },
          { type: "p", text: "FACTURAS IMPAGAS SIN FECHA DE PAGO (17/11/2026): arriba de Facturas de compra, un aviso con el total de las facturas sin pagar que NO tienen fecha prevista, las cinco más grandes y un click para abrir cada una. Esas facturas no entran al Calendario, así que esa plata no se ve venir. Cuenta las de cualquier mes, no solo el que se está mirando. Se arregla de dos formas: cargándole la condición de pago al proveedor (Pago a proveedores → Revisar el padrón) o eligiéndole la fecha de pago a la factura en su ficha." },
          { type: "tip", text: "LA CONDICIÓN DE PAGO LA SUGIERE EL HISTORIAL (17/11/2026): al proveedor que no la tiene cargada, el sistema le calcula el plazo con los pagos que ya le hiciste (los días entre cada factura y su pago, llevados al plazo habitual más cercano: 7, 15, 21, 30, 45, 60, 75, 90 o 120 días). Si siempre se le paga el mismo día del mes, sugiere ese vencimiento fijo; si se le paga el mismo día de la factura, contado. Hacen falta al menos dos pagos: los que están a más de 180 días de la factura (cheques a fecha, planes de pago) o con el pago anterior a la factura se dejan afuera del promedio y se avisan, porque no son el plazo del proveedor. El botón «Usar» la carga después de confirmar, y siempre se puede cambiar en la ficha del proveedor." },
          { type: "p", text: "REVISAR EL PADRÓN DE PROVEEDORES (16/11/2026): arriba de Pago a proveedores, el sistema muestra lo que conviene limpiar del padrón y aparece solo si hay algo. Por orden de importancia: los proveedores SIN CONDICIÓN DE PAGO con deuda (sus facturas impagas no toman fecha y no entran al Calendario: es plata que no se ve venir), las facturas «mellizas» (el mismo monto el mismo día de dos proveedores distintos, que suele ser el mismo gasto cargado dos veces), los posibles duplicados (mismo nombre, mismo CUIT, o el mismo CUIT con otro dígito verificador), los CUIT que faltan o están mal, y los que no tienen nada cargado. Nada se borra ni se cambia solo: cada renglón abre su ficha, y «Quitar» solo aparece en el proveedor que no tiene ni una factura ni un pago." },
          { type: "p", text: "Tipos de mueble (16/11/2026): la fila del listado SOLO MUESTRA (nombre, descripción, pasos, medidas y horas) y un click abre la ficha, que es donde se corrige todo: el nombre, la descripción, las medidas habituales, la cuadrilla (personas que lo hacen), las tareas que lleva, los materiales y la receta. El click derecho queda para duplicar, pausar o borrar, y el punto verde pausa o activa sin abrir la ficha." },
          { type: "p", text: "EL CÓDIGO DEL ARTÍCULO DE STOCK (16/11/2026): es con lo que el material de un presupuesto encuentra el artículo, así que no puede estar repetido. Si lo está, la fila lo marca en rojo y, pasando el mouse, dice con qué otro artículo se repite: hay que corregir uno de los dos. El código nuevo se calcula por prefijo sobre TODOS los artículos (antes se contaba por grupo, y dos grupos con el mismo prefijo arrancaban los dos en 001). El alta del artículo es la misma desde donde se la llame: la solapa Stock, un material del presupuesto, un remito recibido, la ficha de una máquina o una entrega a un empleado. Si al artículo le falta la descripción, el código, el grupo o la unidad, la fila lo avisa." },
          { type: "p", text: "Marcadores (16/11/2026): las filas de los cuatro bloques (costos fijos, insumos y fletes, mano de obra y provisiones de personal) SOLO MUESTRAN. Un click abre la ficha del marcador y ahí se corrige todo, incluido lo que antes estaba solo en la fila: el tipo de insumo y el tipo de provisión de personal. El grupo del costo fijo se elige de la lista y desde la ficha se puede crear uno nuevo. En la fila quedan el punto verde (activa o desactiva) y el tachito; el costo fijo reemplazado por el promedio de 3 meses lo aclara con una etiqueta." },
          { type: "p", text: "Retiros societarios (16/11/2026): la fila también SOLO MUESTRA y un click abre la ficha del retiro. Ahí van el socio, la fecha, el monto, la moneda, blanco/negro, el motivo y DE QUÉ CUENTA SALE (obligatoria: si falta, la fila lo avisa en rojo). Cambiar la empresa o la moneda suelta la cuenta, porque tiene que ser de esa empresa y de esa moneda. El retiro no es un gasto: sale del resultado y baja el saldo de la cuenta elegida." },
          { type: "p", text: "Seguros, Inversiones y Bancos y tarjetas (14/11/2026): sus filas también SOLO MUESTRAN. Un click en la fila abre la ficha, que es donde se corrige todo, incluido lo que antes estaba solo en la fila: en Seguros, si genera la previsión mensual en el Calendario (el de ART va destildado: su costo ya está en la nómina) y en qué renglón se imputa; en Inversiones, de qué cuenta sale, el monto rescatado y el renglón del rescate. Si a una inversión le falta la cuenta, la fila lo avisa en rojo." },
          { type: "p", text: "Para pagar con la caja de una empresa algo de la otra (por ejemplo, la caja de De Raíz paga un gasto de BGA), elegí arriba la Empresa del gasto; o, desde Compras, en el pago elegí en 'De qué cuenta salió' la caja (o cuenta) de la otra empresa: aparecen agrupadas abajo como 'pago cruzado = préstamo', aunque estés mirando una sola empresa. El pago sigue saliendo de la caja y queda como préstamo de la empresa que pagó a la otra: se suma en la cuenta entre empresas (Movimientos internos), junto con las transferencias y las facturas entre las dos." },
          { type: "p", text: "Cajas con su empresa: cada caja chica muestra al lado del nombre la empresa a la que pertenece (por ejemplo 'Caja de Nicolás (negro) · BGA'). Si una persona tiene una caja en cada empresa, al elegir de dónde sale un pago hay que mirar la empresa para no cargarlo en la caja equivocada." },
          { type: "p", text: "La cuenta entre las empresas junta TODO lo que cruza: los pases entre cuentas de distintas empresas, los giros que aparecen en el extracto, los pagos de una empresa por la otra y la plata que entró (o salió) de una cuenta de la otra, como un cobro depositado en la cuenta equivocada. Cada movimiento lleva su color, y el saldo se lee partido: cuánto se debe en blanco y cuánto en negro. La factura entre las dos cancela solo la plata blanca; la negra se cancela devolviendo plata. Con eso se decide si el próximo préstamo conviene en blanco (para respaldar facturas) o en negro. Click en el saldo: se abren todos los movimientos que lo forman, con su badge B/N y el saldo renglón por renglón." },
          { type: "p", text: "Dólares (14/11/2026): el pase entre cuentas puede cambiar de moneda — se elige la moneda de lo que sale y la de lo que entra y se carga la cotización (pesos por dólar), que queda asentada; sale en dólares de la cuenta en dólares y entran los pesos convertidos en la de pesos. Una deuda de Desendeudamiento puede ser en U$S: su capital, sus cuotas y su pendiente están en dólares, su vencimiento aparece en U$S y los totales de la solapa muestran pesos y dólares por separado. Al pagar una cuota en U$S se cargan los dólares y la cotización: los pesos que salen se calculan solos. Para pagar con dólares, primero se hace el traspaso U$S → pesos." },
          { type: "p", text: "Los gastos cargados con la ficha vieja de caja chica se abren en esta misma ficha; al guardarlos pasan a ser una factura pagada con la caja (no se pierde nada)." },
        ],
      },
      {
        heading: "Sueldos pagados con la caja",
        blocks: [
          { type: "p", text: "Si en la ficha de pago de haberes se elige como cuenta la caja de otra persona (por ejemplo, las horas de un empleado pagadas con la caja de Lucas), ese pago figura como gasto rendido en la caja de esa persona: la abierta a la fecha del pago, en la empresa del empleado. Si la persona no tiene caja, se le crea una en $0 y lo pagado queda como deuda con ella. Para corregirlo, click sobre el gasto: abre el pago de haberes." },
        ],
      },
      {
        heading: "Asignar una caja chica",
        blocks: [
          { type: "steps", items: ["Tocá '+ Nueva caja chica'.", "Mirá el resumen de fondos de arriba (asignado, utilizado y lo que resta, blanco y negro).", "Elegí responsable, tipo de caja (General, Viáticos u otro), empresa, fecha, monto en blanco y en negro, y de qué cuenta sale.", "Guardá: aparece en el listado con lo utilizado y lo que resta."] },
          { type: "tip", text: "Los tipos de caja se agregan, renombran o quitan en el bloque 'Tipos de cajas chicas' (click derecho sobre el tipo). Los viáticos son un tipo de caja chica." }
        ],
      },
      {
        heading: "Deuda por caja chica: por empresa",
        blocks: [
          { type: "p", text: "Cuando una persona gasta más de lo que se le dio, la empresa le queda debiendo. Esa deuda es de la empresa PARA LA QUE se compró, y las empresas no se mezclan: lo que sobra en una caja de De Raíz no tapa lo que le debe BGA, y al revés." },
          { type: "steps", items: ["Abrí la ficha de la persona (click derecho sobre el responsable).", "En 'Deuda por caja chica' aparece una línea por empresa con lo que debe cada una.", "Tocá 'Pagar lo de BGA' o 'Pagar lo de De Raíz', elegí la fecha, el monto y una cuenta de esa empresa, y guardá."] },
          { type: "warn", text: "No se puede devolver más de lo que debe esa empresa: lo de la otra se paga aparte." }
        ],
      },
      {
        heading: "La ficha del responsable",
        blocks: [
          { type: "p", text: "Click derecho sobre el nombre del responsable abre su ficha: el historial de sus cajas (click derecho para editar, cerrar, reabrir o quitar una), sus rendiciones, en qué se gastó por grupo de costo, sus viáticos anteriores y las facturas que pagó de su bolsillo." },
          { type: "steps", items: ["'+ Rendir gasto' o '📷 Leer ticket o factura' (el lector precarga fecha, monto y proveedor).", "Elegí el proveedor habitual o uno nuevo (se le abre ficha) y el grupo de costo (si el proveedor tiene candado, va a su grupo).", "Si es en blanco, cargá la factura (letra, número, neto e IVA): queda en Compras y en la ficha del proveedor, pagada por la caja chica.", "El pago va al cash flow como pago al proveedor."] }
        ],
      },
      {
        heading: "Viáticos fijos",
        blocks: [
          { type: "p", text: "Si un viático es fijo, es parte del acuerdo del empleado: se carga en su ficha de Personal (viático fijo mensual blanco y negro, y desde qué mes) y sale solo cada mes, el día de pago del sueldo." },
          { type: "tip", text: "La tabla 'Viáticos fijos del personal' muestra quién lo tiene y el total mensual. Para cambiarlo, andá a la ficha del empleado." }
        ],
      },
      {
        heading: "Cajas (abiertas y cerradas)",
        blocks: [
          {
            type: "p",
            text: "Cada caja tiene un responsable y un monto asignado. Un semaforo avisa cuando queda poco saldo o se agoto, para reponerlo. Cuando una caja se termina de rendir se marca como cerrada y pasa a 'Cajas cerradas'.",
          },
        ],
      },
      {
        heading: "Cargar un gasto",
        blocks: [
          {
            type: "steps",
            items: [
              "Elegi la caja.",
              "Poné fecha, categoria, descripcion y monto.",
              "Marca la administracion (blanco o negro).",
              "Guarda. El saldo de la caja baja y el gasto entra en Contabilidad.",
            ],
          },
          {
            type: "tip",
            text: "El pago a un empleado temporal se carga aca como un gasto (negro), con el beneficiario. De ese gasto sale su recibo.",
          },
        ],
      },
      {
        heading: "Cargar un ticket con OCR (foto o PDF)",
        blocks: [
          {
            type: "steps",
            items: [
              "En 'Cargar ticket con OCR', elegi la foto o el PDF del ticket.",
              "El sistema lo lee y precompleta un borrador con monto, fecha y proveedor.",
              "Revisá y corregí lo que haga falta (sobre todo el monto y si es blanco o negro).",
              "Guardar gasto: crea el gasto en la caja.",
            ],
          },
          {
            type: "warn",
            text: "El OCR precompleta pero NO es infalible: siempre revisa el monto antes de guardar. Por defecto entra como negro; cambialo si corresponde.",
          },
        ],
      },
      {
        heading: "La carpeta de caja chica (doble via)",
        blocks: [
          {
            type: "p",
            text: "Al exportar, el sistema crea una carpeta por caja con su resumen y una subcarpeta 'Rendicion de tickets y facturas'. Si dejas ahi las fotos de los tickets, al Sincronizar (solapa Documentos) el sistema los lee por OCR y crea los gastos solos. Asi la caja va por las dos vias: la que cargas a mano y la que dejas en la carpeta.",
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Cuando un gasto es blanco y cuando es negro?",
                a: "Es BLANCO cuando la plata sale de la administracion blanca: una transferencia por el monto de la caja, la tarjeta de credito o debito de la empresa, o efectivo blanco. Es NEGRO cuando no entra al circuito blanco: siempre en efectivo, y viene de una cobranza en negro que no se facturo.",
              },
              {
                q: "¿Quien carga la rendicion de tickets de la carpeta?",
                a: "La carga un responsable administrativo (o quien este autorizado a ver esas carpetas), NO los responsables de cada caja. Ellos solo dejan los tickets en la carpeta; administracion los rinde.",
              },
              {
                q: "¿El pago a un empleado temporal sale de aca?",
                a: "Si. Se carga como gasto de caja chica en negro, con el beneficiario, y de ahi sale su recibo de pago.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "presupuesto",
    title: "Presupuesto actual",
    emoji: "🧮",
    intro:
      "Armas el presupuesto de un trabajo: materiales, mano de obra, costos y precio final para el cliente.",
    sections: [
      {
        heading: "Muebles del presupuesto (horas por tipo de mueble)",
        blocks: [
          { type: "p", text: "Cada bloque puede llevar sus muebles: el tipo (de Fabricación → Tipos de mueble), cuántos y sus medidas. Las horas salen de la receta del tipo: las tareas por medida usan las medidas y las que salen de materiales (bisagras, placas, cajones...) usan lo cotizado en el bloque. Si dos muebles usan el mismo rubro, lo cotizado se reparte según cuántos son." },
          { type: "steps", items: ["Presupuesto → Muebles del presupuesto → '+ Mueble…' y elegí el tipo.", "Corregí cantidad y medidas en la fila. Click en las horas (o click derecho → Tareas y materiales…) para ver cada tarea y fijar a mano la cantidad de un rubro.", "Abajo, 'Quién hace qué': cada tarea la hace la persona que sabe hacerla (por sus categorías internas) con el costo hora más alto; si está ocupada con otra tarea en paralelo, la toma el siguiente que sabe, para terminar lo antes posible. Las tareas de 2 o más personas (columna Personas del catálogo de tareas) las encabeza un especialista y lo ayudan aprendices o ayudantes de cualquier rumbo (por su categoría interna, no la de contratación). Si no alcanzan, completa un especialista y el presupuesto avisa, para evaluar contratar un ayudante. El tiempo es el mismo y las horas-hombre y el costo se multiplican. Los especialistas van primero a las tareas más complejas (las que solo saben hacer los escalones más altos). Si la gente que sabe hacer una tarea está ocupada, la tarea espera: el presupuesto muestra el tiempo de fabricación real con este plantel (en horas y en días hábiles) y cuánto de eso son esperas. Se cotiza como si fuera el único trabajo de la fábrica.", "'Pasar a mano de obra (por persona)' reemplaza la mano de obra del bloque por una fila por persona, con sus horas y su costo hora. 'Restaurar' trae de vuelta las categorías."] },
          { type: "tip", text: "Un asterisco en las horas avisa que falta algo: una tarea sin tiempo estándar o un rubro sin materiales cotizados. El total queda corto hasta completarlo." },
        ],
      },
      {
        heading: "Cargar los componentes",
        blocks: [
          {
            type: "bullets",
            items: [
              "Materiales e insumos (cantidad y precio).",
              "Mano de obra (horas por categoria).",
              "Costos fijos y adicionales.",
            ],
          },
        ],
      },
      {
        heading: "Precio: markup, desvio, IVA y descuentos",
        blocks: [
          {
            type: "p",
            text: "El costo se ajusta con el markup y el desvio (que vienen de Marcadores), se le suma el IVA y se aplican descuentos. El sistema calcula el neto y el precio final solo.",
          },
          {
            type: "tip",
            text: "Al escribir el cliente, el sistema autocompleta desde el CRM. Podes dar de alta un cliente nuevo ahi mismo.",
          },
        ],
      },
      {
        heading: "Exportar el presupuesto",
        blocks: [
          {
            type: "steps",
            items: [
              "Revisa que este todo cargado y el precio final correcto.",
              "Exporta el presupuesto para enviar al cliente.",
              "Queda guardado en el Historial (CRM) con su revision y marcado 'Exportado'.",
            ],
          },
          { type: "p", text: "TRAER LOS PRECIOS DE HOY: al abrir un presupuesto vencido, o el de un trabajo aprobado, arriba aparece un aviso con el boton 'Actualizar presupuesto'. Trae los precios de hoy de materiales, insumos, mano de obra y costos fijos; solo aplica aumentos y no cambia cantidades, horas ni markup. En el vencido deja la fecha en hoy; en el de un trabajo aprobado la fecha no cambia. No guarda solo. El 'Actualizar' de la barra de arriba es el de GUARDAR: guarda una actualizacion nueva y deja la pantalla en blanco para el presupuesto siguiente (lo guardado no se pierde)." },
          {
            type: "tip",
            text: "Al exportar a la carpeta, el presupuesto se guarda en Presupuestos/<cliente>/ separado en vigentes y vencidos (segun la validez). Asi lo encontras rapido desde la carpeta sin abrir el sistema.",
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Quien arma los presupuestos?",
                a: "Solo el responsable de presupuestos (o la direccion). Los parametros de Marcadores (markup, desvio) son definiciones de los altos directivos: no se tocan al presupuestar.",
              },
              {
                q: "¿Como se manejan los descuentos?",
                a: "Son un % sobre el neto. Es una definicion comercial (estrategia para cerrar la venta), mas de marketing que de costo real.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "historial",
    title: "CRM (clientes e historial)",
    emoji: "👥",
    intro:
      "La base de clientes y el historial de todos los presupuestos, con sus revisiones y su estado.",
    sections: [
      {
        heading: "Clientes",
        blocks: [
          {
            type: "p",
            text: "El cliente es una entidad con sus datos (CUIT, contacto). Un semaforo marca si los datos estan completos. Desde el presupuesto se autocompletan al escribir el nombre.",
          },
        ],
      },
      {
        heading: "Historial de presupuestos",
        blocks: [
          {
            type: "p",
            text: "Ves cada presupuesto con sus revisiones y si esta aprobado o no. Un presupuesto aprobado se convierte en Trabajo aprobado.",
          },
          { type: "image", caption: "Historial de presupuestos por cliente", svg: MANUAL_FIGURES.historial },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Quien da de alta a los clientes?",
                a: "El area de presupuestos; administracion centraliza los clientes. El cliente es la fuente de verdad: se da de alta una vez y despues se autocompleta al presupuestar.",
              },
              {
                q: "¿Que datos del cliente hay que cargar?",
                a: "Obligatorios: nombre, telefono y direccion. El CUIT/CUIL es ideal para tenerlo completo. El semaforo avisa si faltan datos.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "fabricacion",
    title: "Fabricacion",
    emoji: "🏭",
    intro: "Seguis los trabajos en produccion: que hay en curso, sus fechas y la carga de la fabrica.",
    sections: [
      {
        heading: "Tablero general (Gantt)",
        blocks: [
          { type: "p", text: "Un renglón por trabajo abierto, ordenados por entrega. La flecha abre la línea de tiempo de cada mueble, con sus etapas intercaladas y en cuál está: verde = terminada, borde rojo = atrasada. Se arma solo con lo que ya hay: las tareas repartidas en la gente, si no lo que propone el plan con los muebles, si no el plan por rubros; si no hay nada, se ve solo el plazo." },
          { type: "p", text: "El nombre del trabajo abre su ficha de fabricación: fechas, notas, en qué está cada mueble, los muebles, quién y cuándo, el checklist y los retrabajos." },
          { type: "tip", text: "Sin los muebles cargados no hay etapas para mostrar: se cargan en la ficha del trabajo, sin tocar el precio del presupuesto." },
          { type: "p", text: "Un trabajo ENTREGADO sale del Gantt, de la ocupación y de las compras pendientes, y pasa a la lista 'Entregados' de abajo con lo que falta. Se marca con click derecho en su renglón y se deshace con click derecho en la lista. El importe lo ve solo quien tiene permiso de Trabajos aprobados." },
        ],
      },
      {
        heading: "Organización diaria y cierre del día",
        blocks: [
          { type: "p", text: "La semana de cada empleado, día por día. Lo punteado es una propuesta: 'Asignar' la pasa a la gente. Tocar un casillero abre la ficha de ese día. 'Ver el mes' muestra el calendario mensual." },
          { type: "steps", items: ["Al terminar la jornada: 'Cerrar el día'.", "Tildá lo que se terminó y corregí cuánto tardó. En lo que no, poné cuánto falta.", "Al confirmar, lo pendiente pasa primero al día siguiente de esa persona y el resto de sus tareas se corre."] },
          { type: "p", text: "Con los días cerrados, 'Tiempos: previsto contra real' (en Datos de base) dice qué tareas tardan más o menos de lo previsto y sugiere el tiempo nuevo; se cambia solo si lo confirmás." },
          { type: "tip", text: "El corrimiento es de la persona: si otra esperaba esa tarea para empezar la suya, hay que mover la de la otra a mano. Abajo del calendario avisa si a una misma hora se piden más máquinas de las que hay." },
        ],
      },
      {
        heading: "Grupos de trabajo de dos personas",
        blocks: [
          { type: "p", text: "Cada grupo tiene un encargado de grupo y un subordinado a su cargo. Los que no tienen grupo son los comodines: hacen tareas primarias, ayudan donde haga falta y son los que más tienen que aprender. Si alguien no es de fábrica, tocá su nombre y marcalo: deja de figurar como comodín." },
          { type: "steps", items: ["'+ Grupo' y elegí al encargado y al subordinado. Solo aparecen los que no están en otro grupo.", "La ficha muestra qué tareas pueden hacer los dos y cuáles le falta aprender al subordinado (hace falta que los dos tengan categoría interna).", "Para cambiar a alguien, tocá el grupo. 'Quitar el grupo' deja a los dos como comodines."] },
          { type: "p", text: "En la semana de la organización diaria los dos van uno abajo del otro. En los pasos de los procesos, el encargado ocupa el puesto 'Encargado de grupo' y el subordinado el de 'Ayudante de encargado', sin cargarlo aparte." },
          { type: "tip", text: "Por ahora el cronograma no reparte las tareas por grupo: eso es el paso siguiente." },
        ],
      },
      {
        heading: "Personal de fabricación",
        blocks: [
          { type: "p", text: "El listado de la gente. Tocar un nombre abre su ficha de Personal, donde están sus capacidades; al cerrarla se vuelve a Fabricación." },
        ],
      },
      {
        heading: "Análisis de fabricación: base, cantidades, paso a paso y materiales",
        blocks: [
          { type: "p", text: "En Datos de base, 'Procesos y tiempos' tiene cada proceso con sus pasos. Cada paso lleva sus minutos, por qué se cuentan (placa, metro, pieza, módulo, puerta, cajón, m²), quién lo hace y cuánta gente ocupa: 0 = la máquina trabaja sola." },
          { type: "p", text: "El orden define qué va a la vez: el mismo número con distinta letra (3A, 3B, 3C) se hace al mismo tiempo, cada una con una persona distinta; el número siguiente espera a que terminen todas. Con click derecho en un paso agregás otro después, uno en simultáneo, o lo quitás (también con la ×): el orden se acomoda solo. Abajo de la ficha: 'Vaciar los tiempos', 'Quitar todos los pasos' para armarlo de cero, 'Volver a lo de la planilla' y 'Quitar este proceso'. Lo que falta completar queda en amarillo." },
          { type: "steps", items: ["En el Presupuesto, 'Muebles del presupuesto', tocá '+ Mueble'.", "Elegí la base (melamina, laqueado, enchapado, madera maciza) y, si corresponde, con cuál se combina.", "Cargá las cantidades: módulos con sus medidas, puertas y cajones, placas y cantos. '+ Cantidad' suma cualquier otra (estantes, tiradores). Vacío es que falta; 0 es que no lleva.", "Mirá el paso a paso con sus tiempos. Lo que cambies queda solo en ese mueble. Con la × quitás un proceso; con '+ Agregar un proceso ya cargado' o '+ Proceso nuevo' sumás otros.", "En Materiales, revisá la cantidad y el desperdicio (20% en placas y cantos, 0% en herrajes) y elegí el artículo de Stock.", "Los materiales y la mano de obra se cargan solos en la planilla del presupuesto. Lo que corrijas ahí a mano no se pisa; para sacar algo que trae la ficha, quitalo en la ficha.", "Al aprobarlo, la misma ficha está en Fabricación y el trabajo entra al Gantt separado por procesos."] },
          { type: "p", text: "Los procesos se cargan una sola vez y los comparten todos los muebles. Lo que cambies en la ficha de un mueble queda solo ahí; 'Cambiarlo en todos los muebles' abre el compartido. Qué procesos trae cada base se tilda en Datos de base → Bases de mueble." },
          { type: "p", text: "Cada paso se le asigna a quien ocupa ese puesto (Datos de base → Puestos y sectores). Si nadie lo ocupa, se cotiza al costo hora más alto del plantel y queda marcado." },
          { type: "p", text: "También en Datos de base: 'Etapas y encargados', 'Bases de mueble' y 'Puestos y sectores'. Nada se borra: con click derecho se quita y se recupera desde 'Ver lo quitado'. Tareas y su paso a paso, Tipos de mueble, Cronograma en tabla y Plan por rubros quedaron en 'Ver lo anterior'." },
          { type: "tip", text: "Si a un trabajo le faltan datos, el Tablero general lo marca con 'faltan datos' y su ficha dice cuáles." },
        ],
      },
      {
        heading: "Entrada y salida de fábrica",
        blocks: [
          { type: "p", text: "Las tareas comunes: 10 minutos al entrar (07:30 a 07:40), 10 al salir (16:50 a 17:00) y las periódicas del día. La producción se planifica de 07:40 a 16:50." },
          { type: "steps", items: ["'+ Tarea' en el momento que corresponda: se abre su ficha.", "Cargá qué hay que hacer, el tipo, cada cuánto, quiénes la hacen y quién controla.", "'Repartir el día' o 'Repartir la semana' se las pone a la gente en la organización diaria.", "En la ficha del día, cuando está hecha, quien controla la tilda como controlada."] },
          { type: "tip", text: "El mantenimiento diario de una máquina aparece solo acá: se carga en la ficha de la máquina." },
        ],
      },
      {
        heading: "Datos de base y datos propios en las fichas",
        blocks: [
          { type: "p", text: "Tareas, tipos de mueble, tiempos, cobertura, retrabajos, cronograma en tabla, plan por rubros y equivalencias se abren desde 'Datos de base y análisis'. '¿Dónde conviene crecer?' compara sumar una máquina o una persona. 'Cobertura de tareas' arranca vacía: se eligen las tareas que se quieren controlar." },
          { type: "p", text: "En las fichas de máquinas, tareas, trabajos y entrada y salida, '+ Agregar un dato a esta ficha' suma un dato nuevo (texto, número, fecha, lista o sí/no) a todas las fichas de ese tipo; en máquinas y en entrada y salida se puede mostrar también como columna. Click derecho en el dato para cambiarlo o quitarlo. No cambian ningún cálculo." },
        ],
      },
      {
        heading: "Cronograma automático",
        blocks: [
          { type: "p", text: "Los trabajos en curso con sus muebles cargados se reparten entre la gente de De Raíz: cada tarea la hace quien la sabe hacer con el costo hora más alto, y lo que va en paralelo se reparte para terminar antes. Se trabaja de lunes a viernes de 07:40 a 16:50 con el almuerzo de 13:30 a 14:00, sin feriados. Cada trabajo arranca en su inicio (editable) y se ve cuándo termina, el margen hasta la entrega y si llega con la holgura pedida (10 días hábiles por defecto, editable por trabajo)." },
          { type: "steps", items: ["Fabricación → Datos de base → Cronograma en tabla (o la ficha de cada trabajo).", "'Muebles…' carga o corrige los muebles del trabajo. Los presupuestos hechos a la manera vieja se completan acá, sin tocar su precio.", "'Quién y cuándo…' muestra cada tarea por día y persona; 'Pasar a la organización diaria' la carga en el día de cada uno."] },
          { type: "p", text: "Descuenta lo que ya está ocupado en la organización diaria: los días en obra, las tareas cargadas a mano (las de los trabajos del cronograma no, porque ya son parte de su receta) y los mantenimientos. Si alguien de la tarea no está, la tarea se corta y sigue después. Las máquinas pesadas y manuales de Stock hacen una tarea por unidad a la vez, un mantenimiento las para mientras dura, y si una máquina que pide la tarea no anda (en mantenimiento, fuera de servicio o sin unidades) el trabajo avisa que la fecha no es real." },
          { type: "tip", text: "Hace falta que las tareas tengan tiempo estándar y que la gente de De Raíz tenga sus categorías internas. Lo que no tiene muebles sigue con el Gantt por rubros como siempre." },
        ],
      },
      {
        heading: "Retrabajos",
        blocks: [
          { type: "p", text: "Cada retrabajo es de un trabajo y de una tarea: quién la hizo (cuenta en su efectividad), quién la rehace, cuánto se rehace (100% = la tarea entera), las horas de la tarea original y los materiales. Costo = horas × costo hora de quien rehace + materiales. Sus horas se suman al final del trabajo en el cronograma automático (se corre la fecha de fin). En Personal, 'Efectividad (retrabajos)' muestra por persona y por mes las horas de tareas tildadas hechas contra las horas rehechas por su culpa." },
          { type: "tip", text: "Desde la organización diaria: click derecho sobre una tarea → 'Hubo que rehacerla: registrar retrabajo…' abre el retrabajo con el trabajo, la tarea, quién la hizo y sus horas ya cargadas." },
        ],
      },
      {
        heading: "Tipos de mueble",
        blocks: [
          { type: "p", text: "Cada tipo de mueble es una receta de tareas del catálogo, ordenada por pasos. Mismo número de paso = en paralelo (3.1, 3.2, por distintas personas); el paso siguiente espera a que termine todo el anterior. Cada renglón dice cuánto lleva y de qué sale: una medida del mueble (por mueble, por ml de largo, por m² de frente o por m³) o un material del presupuesto (por placa, por bisagra, por cajón…: los rubros del Gantt, con sus palabras clave). Con el tiempo estándar de la tarea da las horas." },
          { type: "p", text: "Cada grupo de tareas es una operación (Corte CNC, Pegado de cantos, Armado…) con sus tareas en orden. En Tipos de tarea y grupos de trabajo, 'Pegar lista…' carga todas las tareas de una vez ('1. Limpieza del CNC 2. Control de presión…' o una por renglón); las que ya existen se llaman y son la misma tarea. '+ Tarea existente…' llama una tarea escrita en otro grupo; ↑ ↓ ordenan y 'Sacar' la quita del grupo." },
          { type: "p", text: "Las tareas que se repiten en muchos muebles se juntan en grupos de tareas (en Tipos de tarea y grupos de trabajo). En la receta, '+ Grupo de tareas…' suma todas las tareas del grupo de una vez (quedan en verde). Si el grupo cambia en el catálogo, arriba de la receta aparece 'cambió · actualizar' para sumar lo nuevo y sacar lo que ya no está." },
          { type: "steps", items: ["Fabricación → Tipos de mueble → '+ Tipo de mueble' (o 'Crear desde un grupo de trabajo…', que copia sus tareas como pasos).", "Click derecho → 'Receta y tiempos…': agregá tareas, ajustá paso, cantidad y de qué medida sale. Click derecho sobre un renglón para subirlo, bajarlo o ponerlo en paralelo con el paso anterior.", "Abajo, 'Probar tiempos': con otras medidas ves las horas-hombre y las horas de reloj; podés corregir una cantidad a mano para comparar."] },
          { type: "tip", text: "Las horas salen del tiempo estándar de cada tarea (catálogo de tareas). Si una tarea no lo tiene cargado, el total queda corto y se marca con *." }
        ],
      },
      {
        heading: "Trabajos en curso",
        blocks: [
          {
            type: "p",
            text: "Ves los trabajos aprobados que estan en fabricacion, con su fecha de entrega estimada y su estado.",
          },
          { type: "image", caption: "Calendario de fabricacion", svg: MANUAL_FIGURES.fabricacion },
        ],
      },
      {
        heading: "Ocupacion y compras pendientes",
        blocks: [
          {
            type: "bullets",
            items: [
              "Ocupacion: las horas de mano de obra de los trabajos aprobados abiertos que caen en el mes (repartidas entre su inicio y su entrega) contra las horas por mes de la gente de De Raiz. Un trabajo atrasado (la entrega ya paso y no esta finalizado) carga todas sus horas en el mes, asi que marcá como finalizado lo que ya se entrego. Ya no depende del presupuesto que tengas abierto.",
              "Compras pendientes: que falta comprar para poder producir cada trabajo.",
            ],
          },
        ],
      },
      {
        heading: "Mantenimiento · Fichas de máquinas y herramientas",
        blocks: [
          { type: "p", text: "Las máquinas y herramientas son los items de Stock de los grupos Máquinas pesadas, Máquinas manuales y Herramientas (la cantidad se lleva en Stock). Cada una tiene su ficha: estado, cantidad, compra, puesta en marcha, dónde opera y dónde está, valor y amortización, características, en qué tareas se usa, quiénes la pueden operar, mantenimiento diario, periódico y service, repuestos, consumibles e historial. La amortización por ahora es informativa: todavía no suma en los presupuestos." },
          { type: "steps", items: ["Fabricación → bloque Máquinas y herramientas → '+ Máquina o herramienta' (se crea en Stock) o cargala directo en Stock.", "Click derecho sobre una máquina → 'Ficha…' (o tocá el nombre). El estado también se cambia desde el click derecho.", "En la ficha, '+ Periódico' o '+ Service': qué se hace, cada cuántos días, el último hecho y con qué tarea del catálogo se hace.", "En la ficha, 'Tipo de máquina': pesada, liviana, manual o herramienta. En 'Características y uso' se marca qué categorías la pueden operar, quiénes la operan, el suplente y el grupo de asistencia (los +1 si hace falta ayuda).", "Si hay varias iguales, poné la cantidad: se abre un recuadro por máquina con su estado, número de serie, fecha de compra, dónde está y notas. Para dar de baja una, usá su ✕ (también baja la cantidad en Stock)."] },
        ],
      },
      {
        heading: "Mantenimiento · Preventivos como tareas para los idóneos",
        blocks: [
          { type: "p", text: "Cada preventivo vence a los N días del último hecho (o en la fecha que fijes). 'Programar' lo suma como tarea al día de una persona en la organización diaria de Fabricación; arriba aparecen los idóneos: los que tienen esa tarea en sus categorías internas (por ejemplo la habilidad extra 'Mantenimiento de máquinas'). Cuando la persona la marca hecha, queda en el historial de la máquina y el contador vuelve a arrancar." },
          { type: "tip", text: "'Preparar tareas de mantenimiento' crea el grupo de trabajo Mantenimiento con sus tareas y se las da a la habilidad extra de mantenimiento. Después tildá esa habilidad en la ficha de quienes la tengan." },
        ],
      },
      {
        heading: "Mantenimiento · Herramientas para cada tarea",
        blocks: [
          { type: "p", text: "En la ficha de cada máquina se tilda en qué tareas se usa. Ahí mismo dice qué tareas no se pueden hacer hoy porque falta una herramienta, no hay unidades o no está operativa, y la organización diaria avisa si se le da a alguien una tarea así." },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Ya se usa esta solapa?",
                a: "Todavia no del todo; se empieza a usar con el año fiscal nuevo (noviembre). Es un area que aun tiene ajustes pendientes.",
              },
              {
                q: "¿Como se fija la fecha de entrega?",
                a: "Se fija con el cobro del anticipo: el anticipo marca el inicio del trabajo en fabrica, y de ahi sale la fecha de entrega real.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "stock",
    title: "Stock, agenda y analisis de costos",
    emoji: "📦",
    intro:
      "El stock de materiales (ligado por codigo), sus movimientos de entrada y salida, y el analisis de costos.",
    sections: [
      {
        heading: "Remitos: recepción, salida por trabajo y entrega",
        blocks: [
          { type: "p", text: "El material ENTRA al stock con el remito de recepción del proveedor (no con la factura). La factura de una compra de materiales se vincula a su remito y no vuelve a sumar; si no vino remito, desde la factura se cargan sus renglones como recepción. La SALIDA por trabajo descuenta el material imputado al trabajo. La ENTREGA al cliente es un documento: no mueve stock. Todos quedan en 'Remitos · historial'." },
          { type: "steps", items: ["'+ Recepción de proveedor': proveedor, número, fecha, factura (si ya está) y los renglones (cada uno vinculado a un ítem del stock o uno nuevo con su grupo).", "Guardar: el stock sube y queda el movimiento con el número de remito.", "Desde la ficha del trabajo: 'Salida de stock por trabajo' (Traer materiales del trabajo) o 'Entrega al cliente' (se imprime con firma de conformidad).", "Click derecho sobre un remito para abrirlo, imprimirlo o quitarlo: el stock se corrige solo."] }
        ],
      },
      {
        heading: "Stock por codigo",
        blocks: [
          {
            type: "p",
            text: "Cada material tiene un codigo que lo liga entre presupuesto, compras y stock. Asi el sistema sabe que hay, que falta y que se uso.",
          },
        ],
      },
      {
        heading: "Movimientos",
        blocks: [
          {
            type: "steps",
            items: [
              "Elegi el item de stock.",
              "Carga una entrada (compra/ingreso) o salida (consumo) con fecha y cantidad.",
              "El sistema actualiza la existencia y guarda el historial.",
            ],
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Ya se usa el stock?",
                a: "No todavia; se empieza a usar con el año fiscal nuevo, para arrancar en plena funcion. Por ahora es a futuro.",
              },
              {
                q: "¿Y el codigo de material?",
                a: "Hay que armarlo: hoy no existe. Ese codigo es el que va a ligar presupuesto, compras y stock.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "personal",
    title: "Personal",
    emoji: "👷",
    intro:
      "Los empleados, su liquidacion mensual, las escalas salariales y las provisiones (EPP, insumos, examenes, capacitaciones) con su vigencia. Aca tambien sale el costo hora hombre que se usa para cotizar.",
    sections: [
      {
        heading: "Anticipos y pagos a cuenta del mes",
        blocks: [
          { type: "p", text: "En la liquidación del mes de cada persona, un recuadro naranja muestra lo que ya se le pagó de ese período desde la ficha de pago de haberes (fecha, monto, blanco o negro y de qué cuenta o caja salió), lo que corresponde con premios y acuerdo, y cuánto le resta cobrar. Esos pagos ya se descuentan en la ficha de haberes: no se cargan de nuevo en el campo Anticipos." },
          { type: "p", text: "Desde la ficha de pago de haberes también se cargan: los anticipos ('+ Anticipo', del mes en curso), los premios y acuerdos puntuales ('+ Premio o acuerdo', que suman a lo que corresponde del período) y los pagos divididos en varios medios ('+ Dividir' dentro del pago: una parte por banco, otra en efectivo, otra desde una caja chica). Cada pago dice qué es y de qué cuenta salió." },
          { type: "p", text: "RECIBO DEL DÍA PAGADO: en el pago de uno o varios días trabajados pagados en mano, el botón «Exportar recibo PDF» arma el recibo con el monto de ese pago (parte blanco y parte negro), lo acumulado en días pagados del mes, el acuerdo con la persona (blanco y negro) y el lugar para la firma y la aclaración del empleado. Se guarda como PDF desde la ventana de impresión y, con la carpeta vinculada, queda también en Personal › Recibos. Una vez firmado, se sube en «Recibo firmado por el empleado» y se guarda el pago: queda guardado con él y se ve con «Ver»." },
          { type: "p", text: "DÍA TRABAJADO QUE SE PAGA EN MANO: el día que se acuerda pagar aparte (feriado, sábado, domingo o cualquier día de la semana) se paga desde el calendario de Presentismo de la ficha, con '💵 Pagar este día'. Para pagar varios días juntos en un solo pago: '💵 Pagar varios días', tildar los días y 'Pagar N días'. Se abre la ficha de pago con el monto calculado por las horas del día (el de convenio con los recargos de la liquidación: al 50%, al 100% y feriado doble; el que cobra por acuerdo, su valor hora por las horas) y se puede corregir. Al guardar, el día queda en verde '✓ Pagado' con el importe, la fecha y la cuenta de la que salió. Sus horas se siguen viendo pero NO se suman a la liquidación del mes. Si se quita ese pago, las horas vuelven a la liquidación." },
        ],
      },
      {
        heading: "Organigrama y equipos de trabajo",
        blocks: [
          { type: "p", text: "Muestra quién reporta a quién y los equipos. Tocá a una persona para cargar su puesto, a quién reporta y su equipo. No se puede elegir como jefe a alguien que depende de esa misma persona. Quien se da de baja sale del organigrama y su gente queda arriba hasta que se le asigne otro jefe." },
        ],
      },
      {
        heading: "Categorías internas (capacidades)",
        blocks: [
          { type: "p", text: "Además de la categoría del convenio (la que liquida), cada persona tiene categorías INTERNAS que dicen qué tareas de fabricación puede hacer. Son nueve de fabricación y nueve de instalación: Aprendiz, Ayudante, Ayudante especializado, Medio oficial, Medio oficial especializado, Oficial, Oficial especializado, Oficial múltiple y Encargado. Cada una incluye las tareas de las de abajo de su lado, y al organizar el día se priorizan las del escalón más alto." },
          { type: "steps", items: ["Personal → Categorías internas: click derecho sobre una categoría → 'Tareas…' para tildar las tareas que da (del catálogo de Fabricación).", "Click derecho → 'Qué categorías incluye…' si querés cambiar la escalera, o 'Convertir en habilidad extra'.", "Click derecho sobre el título de un escalón: subir, bajar, sumar uno nuevo encima o debajo, o quitarlo (si está vacío). El nombre se escribe en el título.", "En la ficha del empleado, 'Categorías internas y capacidades': elegí su categoría de fabricación, de instalación o las dos."] },
          { type: "tip", text: "Mientras una persona no tenga categorías cargadas, en la organización diaria se le puede dar cualquier tarea." }
        ],
      },
      {
        heading: "Viático fijo en el acuerdo",
        blocks: [
          { type: "steps", items: ["En la ficha del empleado, cargá 'Viático fijo mensual · blanco' y/o '· negro'.", "Elegí desde qué mes corre.", "Sale solo cada mes en el renglón 'Viáticos' del Calendario, hasta la baja del empleado."] }
        ],
      },
      {
        heading: "Alta de empleado (convenio o temporal)",
        blocks: [
          {
            type: "p",
            text: "Todo empleado nuevo entra como Temporal (negro, por acuerdo): cobra un sueldo acordado, sin escala ni cargas, y su pago sale de Caja chica (de ahi sale el recibo). Cuando se lo efectiviza pasa a Convenio y cobra por la escala salarial segun su categoria (blanco).",
          },
          {
            type: "steps",
            items: [
              "Para efectivizar, abri la ficha del empleado temporal.",
              "Toca 'Efectivizar (pasar a convenio)'.",
              "Elegi la categoria de la escala que le corresponde. Desde ahi cobra en blanco por convenio.",
            ],
          },
          {
            type: "tip",
            text: "El legajo se asigna solo (el ultimo numero + 1). No hace falta escribirlo.",
          },
        ],
      },
      {
        heading: "Liquidacion por mes",
        blocks: [
          {
            type: "p",
            text: "Arriba elegis el mes de liquidacion (con el selector o las flechas). Cargas las horas de cada empleado de ese mes; el sistema calcula el valor hora y el costo. Cargar cada mes arma el historico que usan los reportes.",
          },
          {
            type: "p",
            text: "Un banner arriba muestra la capacidad horaria: las horas nominales (las que se pagan) contra las productivas (descontando feriados y vacaciones). El costo hora se calcula sobre las horas productivas, que es lo que hay que cotizar.",
          },
          { type: "image", caption: "Liquidacion mensual de un empleado", svg: MANUAL_FIGURES.personal },
        ],
      },
      {
        heading: "Costo del empleado (blanco y negro)",
        blocks: [
          {
            type: "p",
            text: "El sistema separa el impacto a la empresa en blanco (sueldo de convenio con cargas, aguinaldo, antiguedad, presentismo) y negro (premios, acuerdos y el sueldo del temporal). Ambos se ven en la tabla y en la ficha del empleado.",
          },
          {
            type: "p",
            text: "Lo acordado en negro es neto: no lleva descuentos de ley, presentismo ni anticipos. En negro hay dos renglones distintos. Los administrativos y socios (fuera de convenio) cobran el valor acordado entero, sin horas ni horas extra; si es en blanco con descuentos, los descuentos se hacen sobre ese valor y el presentismo se elige en su ficha. El ACUERDO en negro se paga por DIA trabajado: el valor diario es el acuerdo del mes dividido 22 dias habiles, y se multiplica por los dias habiles (lunes a viernes, sin feriados) en que la persona estuvo presente. Las ausencias, aunque sean justificadas, las vacaciones y los feriados no trabajados no suman. Nunca supera el acuerdo del mes: si trabaja mas de 22 dias habiles cobra el acuerdo completo. La excepcion es quien tiene tildado en su liquidacion «Cobra el acuerdo entero (fijo)»: cobra el acuerdo completo sin importar la asistencia (los fuera de convenio vienen tildados). Un dia habil pagado aparte, en mano, no cuenta en el mes porque su parte del acuerdo (el valor diario) va en ese pago. El PREMIO es un monto fijo no remunerativo: sale entero, sin importar las horas trabajadas. Los dos salen en el recibo negro, cada uno en su renglon.",
          },
          {
            type: "warn",
            text: "El negro SI cuenta para el costo hora hombre que usas para cotizar. Aunque no se declare, es plata que la empresa paga; si no lo sumas, cotizas por debajo del costo real. El aguinaldo del negro suma solo como aguinaldo.",
          },
        ],
      },
      {
        heading: "Escalas salariales",
        blocks: [
          {
            type: "p",
            text: "Se cargan con el boton Subir escala (lee el PDF) o dejando el PDF en la carpeta (solapa Documentos). Vienen por trimestre; si un mes no tiene escala propia, el sistema usa la ultima cargada.",
          },
          {
            type: "warn",
            text: "El mes con el que cargas la escala es el mes DESDE el que rige. Cargala en el mes de inicio del trimestre.",
          },
        ],
      },
      {
        heading: "Documentacion y provisiones (vigencia)",
        blocks: [
          {
            type: "p",
            text: "Cada documento, EPP o insumo tiene una vigencia y un semaforo (verde vigente, amarillo vence pronto, rojo vencido). La vigencia sale de la entrega mas la periodicidad, o del vencimiento del documento. Se pueden cargar por la carpeta (Personal/<EMPRESA>/<empleado>/) con la fecha en el nombre del archivo.",
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Un empleado nuevo entra como convenio o temporal?",
                a: "Siempre entra como Temporal. Recien pasa a Convenio cuando se lo efectiviza (boton 'Efectivizar' en su ficha), y ahi se le asigna su categoria de escala.",
              },
              {
                q: "¿Un temporal puede pasar a convenio mas adelante?",
                a: "Si. En la ficha del empleado toca 'Efectivizar (pasar a convenio)' y elegi su categoria. Desde ese momento cobra por escala (blanco) en vez del sueldo acordado (negro).",
              },
              {
                q: "¿Por que el costo se separa en blanco y negro?",
                a: "Porque hay que ver clarisimo de donde sale la plata de cada cosa; el error mas comun es mezclar las administraciones. El blanco es el sueldo de convenio con sus cargas; el negro son premios, acuerdos y el sueldo del temporal (que se paga por Caja chica). Los dos suman al costo hora para cotizar, pero nunca se mezclan en los reportes.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "marcadores",
    title: "Marcadores",
    emoji: "⚙️",
    intro:
      "Los parametros economicos que usan Presupuesto y otras solapas: markup, desvio, IVA, comision.",
    sections: [
      {
        heading: "Que son",
        blocks: [
          {
            type: "p",
            text: "Son las 'perillas' del sistema. Cambiarlas afecta como se calculan los presupuestos NUEVOS (no los ya cerrados). Por eso conviene tocarlas con criterio.",
          },
          {
            type: "table",
            headers: ["Parametro", "Para que"],
            rows: [
              ["Markup", "El margen que se suma al costo."],
              ["Desvio", "Colchon sobre materiales / mano de obra."],
              ["IVA", "Alicuota por defecto."],
              ["Comision", "% de comision del vendedor."],
            ],
          },
        ],
      },
      {
        heading: "Costos empresariales",
        blocks: [
          {
            type: "p",
            text: "Lo que gastó cada empresa en Costos los últimos 3 meses cerrados (el mes en curso no entra), grupo por grupo, con su promedio. Siempre por empresa: se elige arriba a la derecha y los costos de una no se mezclan con los de la otra.",
          },
          {
            type: "p",
            text: "El promedio es la sugerencia de cuánto cargarle por mes a los presupuestos. Si te parece que tiene que ser más o menos, escribí el monto en 'A usar' y ese es el que va. Si lo borrás, vuelve al promedio. Si el grupo tenía varios marcadores (alquiler, expensas...), el monto se reparte entre ellos en proporción.",
          },
          {
            type: "p",
            text: "Con click derecho sobre un grupo se elige en qué presupuestos se cobra: solo en los de su empresa, en los de las dos empresas o en ninguno. Solo Marcadores puede hacer esto y es solo para presupuestar: el gasto sigue siendo únicamente de la empresa que lo paga (el alquiler lo paga De Raíz y se cobra también en los presupuestos de BGA). Por defecto impactan los grupos fijos cargados a mano; los variables y los automáticos (Personal) no, porque ya entran al presupuesto por materiales y mano de obra.",
          },
          { type: "tip", text: "Lo de la otra empresa marcado 'las dos' aparece abajo de todo, en violeta: se ve, pero se edita desde su empresa." },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Quien puede tocar los marcadores?",
                a: "Solo el administrador. Son definiciones de la direccion (markup, desvio, IVA, comision); no se cambian al operar el dia a dia.",
              },
              {
                q: "¿Cada cuanto se actualizan?",
                a: "Se evaluan mes a mes.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "agenda",
    title: "Agenda",
    emoji: "📌",
    intro: "Anotaciones y recordatorios con fecha. No mueven plata ni cambian nada del sistema. La ven solo las personas autorizadas.",
    sections: [
      {
        heading: "Anotar un recordatorio",
        blocks: [
          { type: "steps", items: ["Tocá el día en el calendario, o '+ Anotar'.", "Escribí qué hay que recordar, la fecha, de qué empresa es (o las dos) y, si hace falta, el motivo.", "Guardá. Lo que vence hoy o está atrasado aparece en el resumen del día.", "Cuando esté resuelto, tildalo: queda guardado en 'Ver las hechas'."] },
          { type: "p", text: "Una anotación se puede borrar dentro de la hora de cargada. Pasada la hora se marca como hecha; borrarla queda para el superadmin." },
        ],
      },
    ],
  },
  {
    tabKey: "documentos",
    title: "Documentos (carga por carpeta)",
    emoji: "📁",
    intro:
      "La carpeta funciona en dos direcciones. Entrada: cargas archivos desde una carpeta de tu computadora (Chrome o Edge) y el sistema los ordena, los guarda en la nube y, en algunos casos, los lee solo. Salida: el sistema escribe en esa misma carpeta los manuales, presupuestos, recibos, remitos y resumenes.",
    sections: [
      {
        heading: "Vincular y sincronizar",
        blocks: [
          {
            type: "steps",
            items: [
              "Toca Vincular carpeta y elegi la carpeta 'Sistema de Gestion' (la raiz, no una subcarpeta).",
              "Permiti el acceso en el navegador.",
              "Toca Sincronizar: sube los archivos nuevos y los ordena por tipo y mes.",
            ],
          },
          { type: "image", caption: "Solapa Documentos: vincular y bandeja", svg: MANUAL_FIGURES.documentos },
        ],
      },
      {
        heading: "Estructura de la carpeta",
        blocks: [
          {
            type: "p",
            text: "Adentro de 'Sistema de Gestion' van carpetas por tipo (Compras, Facturas emitidas, Remitos, Presupuestos, Recibos, Cobranzas, Banco, Caja chica, Escalas, Documentacion) y adentro subcarpetas por mes (AAAA-MM). Personal va por empleado.",
          },
        ],
      },
      {
        heading: "Lo que el sistema lee solo",
        blocks: [
          {
            type: "bullets",
            items: [
              "Escala salarial: lee el PDF y carga los valores por categoria y mes.",
              "Personal (documentacion/EPP/insumos): con la fecha en el nombre (AAAA-MM-DD Item.pdf), calcula la vigencia y prende el semaforo.",
              "Tickets de caja chica: los que dejes en la carpeta de cada caja se leen por OCR y crean el gasto.",
            ],
          },
        ],
      },
      {
        heading: "Exportar del sistema a la carpeta",
        blocks: [
          {
            type: "p",
            text: "En el panel 'Exportar a la carpeta' el sistema escribe archivos HTML (se abren e imprimen con Ctrl+P para pasarlos a PDF). Podes exportar por bloque o usar 'Guardar todo ahora'. Ademas se guarda solo cada 3 horas mientras el sistema esta abierto, siempre con las dos empresas. Si el navegador pide permiso, elegi 'Permitir en todas las visitas'. Si aparece abajo a la izquierda 'Carpetas sin guardar', tocalo.",
          },
          {
            type: "bullets",
            items: [
              "Manuales: uno por usuario, con solo sus solapas, en Manuales/<usuario>/.",
              "Presupuestos y Trabajos aprobados: ordenados por cliente y por estado (vigentes/vencidos, en curso/finalizados).",
              "Recibos, remitos y fichas de caja chica.",
              "Resumenes: balance, compras y vencimientos de personal, para leer desde la carpeta sin abrir el sistema.",
            ],
          },
          {
            type: "warn",
            text: "'Guardar todo ahora' reescribe lo del sistema y borra los HTML que ya no existen, pero NUNCA toca tus tickets, fotos o PDF. Si alguna parte falla, no borra nada y avisa. En Respaldos/ queda una copia completa del sistema: una por dia de la semana y una por mes (la guarda solo el superadmin).",
          },
        ],
      },
      {
        heading: "Preguntas frecuentes",
        blocks: [
          {
            type: "faq",
            items: [
              {
                q: "¿Quien sincroniza la carpeta?",
                a: "La sincronizacion total (todo el sistema) la hace solo el administrador. La sincronizacion parcial depende de cada usuario y de sus permisos.",
              },
              {
                q: "¿Que conviene tener listo antes de empezar?",
                a: "La carpeta de OneDrive con su estructura (Compras, Facturas emitidas, Personal/, etc.). La idea es migrar al sistema lo necesario y arrancar el año fiscal (noviembre) sin errores.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    tabKey: "calendarioAnual",
    title: "Calendario anual · cash flow",
    emoji: "📅",
    intro:
      "La planilla de cash flow del sistema: cada renglón está vinculado con su solapa, y lo que se carga en un lado aparece en el otro.",
    sections: [
      {
        heading: "Empresa y cuenta de cada movimiento",
        blocks: [
          { type: "p", text: "Regla del sistema: toda plata es de UNA empresa (BGA o De Raíz, nunca 'Ambas') y dice de qué cuenta sale o a cuál entra. No hay cuenta por defecto: hasta que la elegís queda en rojo y en el Calendario no se puede guardar." },
          { type: "bullets", items: ["La cuenta tiene que ser de la empresa del movimiento. Si es de la otra, el movimiento no suma en ninguna cuenta y aparece en rojo en Bancos y tarjetas → Cuentas hasta corregirlo.", "Cambiar la empresa de un movimiento borra la cuenta: elegí una de la empresa nueva.", "Un pase entre empresas es la única excepción: sale de una cuenta de una empresa y entra a una de la otra (queda como deuda entre ellas)."] },
        ],
      },
      {
        heading: "Responsable / firmante de cada movimiento",
        blocks: [
          { type: "p", text: "Regla del sistema: cada movimiento de plata tiene a alguien que responde por él, y ese alguien es SIEMPRE el usuario que lo carga o lo corrige (no se puede elegir a otro). Al guardar, el sistema graba el usuario con la sesión iniciada y la fecha y hora: queda el último responsable del movimiento. Vale acá y en cada solapa (gastos, pagos de facturas, pagos sin factura, cobros, comisiones, caja chica, pases, aportes, cuenta con la gente, retiros, VEP, cuotas)." },
          { type: "bullets", items: ["En la ventana de carga se ve 'Responsable / firmante: ✍ tu nombre'; click derecho sobre un número muestra quién firmó.", "En las planillas que se editan en el lugar, cada cambio en una fila la vuelve a firmar con el usuario que la tocó.", "Lo cargado antes de la regla no se borra ni se bloquea: aparece en ámbar ('✍ sin firmante') hasta que alguien lo edite.", "El extracto del banco no lleva firmante: lo trae el banco."] },
        ],
      },
      {
        heading: "Proveedores y grupos de costos",
        blocks: [
          { type: "p", text: "Los pagos a proveedores van a EGRESOS · CUENTAS CORRIENTES · PROVEEDORES HABITUALES (si el proveedor tiene cuenta corriente) o a EGRESOS · PROVEEDORES. Los renglones son los grupos de costos (con su F o V) y debajo va cada proveedor. Bancos, tarjetas, seguros y caja chica también son proveedores." },
          { type: "steps", items: ["El grupo de un pago sale de su factura; si la factura no tiene, de la ficha del proveedor.", "Para cargar un pago desde acá, tocá la celda del grupo: pide el proveedor y cómo se pagó, y queda en Pago a proveedores.", "Click derecho en el nombre del grupo: renombrarlo (se renombra también en Grupos de costos)."] },
        ],
      },
      {
        heading: "Cargar desde la planilla",
        blocks: [
          { type: "p", text: "Tocá el día en un renglón para cargar. Lo cargado va a la solapa que corresponde: un cobro al trabajo, un pago a Pago a proveedores, un pase o préstamo a Movimientos internos, una colocación o un rescate a Inversiones, un retiro a Retiros societarios." },
          { type: "tip", text: "Click derecho sobre un número: editar, borrar o mover. Lo que vive en otra solapa se edita allá (te avisa)." }
        ],
      },
      {
        heading: "Secciones de ingresos y egresos",
        blocks: [
          { type: "bullets", items: ["TRABAJOS APROBADOS · COBRANZAS: una fila por trabajo; los cobros estimados (violeta) e inamovibles (rojo) se ven con '≈' y no suman.", "MOVIMIENTOS INTERNOS (ingreso y egreso): préstamos, aportes y pases entre cuentas. Un pase aparece en las dos puntas.", "INVERSIONES (ingreso y egreso): colocación y rescate.", "RETIROS SOCIETARIOS (egreso).", "OTROS INGRESOS: reintegro de ART."] }
        ],
      },
      {
        heading: "Pagos programados",
        blocks: [
          { type: "p", text: "Arriba de la planilla: el calendario de lo que se viene (tarjetas, cuotas, seguros, sueldos, facturas de proveedores, vencimientos)." },
          { type: "steps", items: ["Click derecho sobre un pago → elegí su estado: programado (verde agua), estimado (violeta) o inamovible (rojo).", "Cuando se paga, marcalo pagado o subí el comprobante."] },
          { type: "p", text: "Resumen del día: al entrar aparece una vez por día una ventana arriba a la derecha con lo que hay para mirar (cobros para confirmar, pagos que vencen, cuentas sin extracto, datos por corregir); cada renglón lleva a su solapa y 'Seguir trabajando' la cierra hasta mañana. Validación: la ficha de compras no deja guardar un comprobante que ese proveedor ya tiene cargado ni una fecha imposible, y dice qué corregir. Las fichas que guardan solas (retiros, inversiones, seguros, movimientos internos, facturas emitidas, marcadores, stock y tarjetas; en stock el código repetido figura como dato a corregir) marcan en rojo lo que falta o está mal y lo listan arriba; el botón de salir dice cuántos datos faltan. Precios del stock desde la planilla de costos: Stock → «Leer planilla y actualizar precios» lee la planilla vinculada, muestra qué sube, qué baja y qué queda igual (cruce por código) y actualiza solo lo tildado; las bajas no vienen tildadas. Cantidades entre la planilla y el stock: Stock → «Sincronizar cantidades con la planilla» muestra lo que se corrigió en el Excel (columna Cantidad) y por cada renglón se elige si vale la planilla, vale el sistema o se deja para después; lo que entra queda como movimiento del artículo. El sistema escribe en la planilla la ubicación, la cantidad, la columna «Cantidad sistema» (no se toca a mano) y los artículos que le falten; no toca precios, descripciones ni unidades. La planilla tiene que estar cerrada en Excel. Historial de cambios (Acceso → Datos y guardado, solo administradores): quién cargó, cambió o borró cada dato, con el antes y el después." },
          { type: "p", text: "Más barato (Stock): las columnas 'Más barato' y 'Proveedor más barato' muestran el precio más bajo visto en el mercado (sin IVA) y quién lo vende. Es una referencia: se cotiza siempre con '$ Unit.'. Salen de las dos columnas del mismo nombre de la planilla de costos: en 'Leer planilla y actualizar precios' el botón 'Anotar las referencias' las copia sin tocar precios. También se editan en la ficha del artículo." },
          { type: "p", text: "Impuestos, tasas e intereses del banco: se cargan el día que se cobran desde la ficha del proveedor → 'Pago sin factura' → 'Impuestos, tasas e intereses (sin factura)'. No piden factura y la descripción es obligatoria. Desde la ficha de un banco el proveedor es el banco de la cuenta; desde la de otro proveedor (los intereses de un plan de pago de ARCA) queda en ese proveedor. Los de la cuenta bajan la cuenta ese día; los de la tarjeta van aparte y se pagan al vencimiento del resumen. Al subir el extracto (aunque sea parcial) o el resumen, cada cargo ya cargado aparece como 'Sugerido': al aceptarlo queda linkeado y no se suma dos veces a 'Comisiones, tasas e intereses'." },
          { type: "p", text: "Conciliación a fin de mes: tercera opción de 'Pago sin factura', para lo que no lleva factura y se corrobora con el extracto o el resumen (un débito automático, el pago de la tarjeta). Baja la cuenta al cargarlo, no figura como falta de factura y el resumen del día avisa cuántos pagos esperan el extracto o el resumen. Al linkearlo con su movimiento deja de avisar." },
          { type: "p", text: "Constatación contra VEP: cuarta opción de 'Pago sin factura', para un pago a ARCA del que todavía no está cargado el VEP. Baja la cuenta y avisa 'falta cargar el VEP' en la ficha del proveedor y en el resumen del día, hasta que el VEP se cargue en Compras y se le vincule el pago." },
          { type: "p", text: "Control de comisiones: en la ficha de cada cuenta (Bancos y tarjetas), cada mes muestra el total que cobró el banco en impuestos, comisiones e intereses y lo separa en tres: cargado y linkeado, cargado pero sin linkear, y falta cargar. 'Linkear' une el cargo del extracto con el que ya se cargó a mano; 'Cargar y linkear' crea el que falta con los datos del extracto. Cuando no queda nada por linkear ni cargar, el control dice 'coincide con el banco'. El tilde de pagado del mes no se puede usar mientras haya cargos ya cargados sin linkear." },
          { type: "p", text: "Cerrar sin link (solo el administrador): si un movimiento del banco o un consumo de la tarjeta no se va a poder linkear, el administrador lo cierra con click derecho. Tiene que escribir el motivo; queda guardado con su firma y la fecha y deja de contarse como pendiente. Con click derecho se puede reabrir. En las tarjetas, el administrador también puede marcar un consumo como desconocido: ese sigue contando como pendiente hasta que se resuelva." },
          { type: "p", text: "Comisiones de la tarjeta y pago parcial: las comisiones, tasas e impuestos del resumen se muestran aparte con su total, pero no generan un pago propio porque ya salen con el pago de la tarjeta. El resumen se marca pagado con su tilde; si se pagó menos que el total, se escribe lo pagado en 'Monto pagado' y de la cuenta sale solo ese importe (el resto queda financiado y viene en el resumen siguiente). 'Queda por pagar' muestra ese resto, y el cash flow del día del vencimiento baja lo pagado, no el total de las compras." },
          { type: "p", text: "Cargas sociales y Sindicato: en Pago a proveedores hay un bloque de Cargas sociales, separado del de IVA aunque las dos se paguen a ARCA. En la ficha de cada comprobante, 'Qué paga este comprobante' (IVA, Cargas sociales o Sindicato) decide en qué bloque figura. En Sindicato y Cargas sociales el pago se comprueba de dos formas: con el VEP o con el comprobante de pago (transferencia o cheque); la ficha del mes tiene un botón para cada una. Linkear un movimiento del banco no cambia ningún saldo: es solo un control. Un pase entre cuentas se linkea con la operación exacta de Movimientos internos; si lo marca alguien que no ve esa solapa, queda el recordatorio para que el administrador lo una. Cada cuenta muestra su empresa y el extracto solo ofrece los pagos que salieron de esa misma cuenta. Una transferencia que cancela varias facturas, o que junta todos los sueldos, se linkea con varios pagos a la vez: click derecho, 'Linkear con VARIOS pagos que suman este importe', se tildan y se confirma cuando la suma coincide. Los créditos se linkean igual con el cobro o los cobros cargados en los trabajos ('Linkear con el cobro cargado'). Pago en conjunto: en la ficha del proveedor, '+ Pago en conjunto' permite elegir varias facturas y cargar uno o varios pagos que descuentan del total; las facturas se cancelan de a una, de la más vieja a la más nueva, y lo que no se llegó a pagar queda como saldo de la factura que sigue. Si el conjunto se pagó con tarjeta de crédito en cuotas, el pago lleva medio 'Tarjeta de crédito', la tarjeta, las cuotas y el total de la compra: para la tarjeta es una sola compra y cada resumen espera una cuota del paquete entero. Con el resumen ya cargado se puede empezar desde el renglón (click derecho, 'Pagar varias facturas con este consumo'): la ventana llega con la tarjeta, las cuotas, el total y la fecha, y al guardar el renglón queda linkeado con su cuota. Al linkear a mano ('Linkear con un pago con esta tarjeta') se ven todas las cuotas de cada compra; las ya linkeadas en otro resumen aparecen pero no se pueden elegir. Subir un extracto no carga pagos: agrega los movimientos nuevos en orden, saltea los repetidos (se puede subir a diario), marca los impuestos y comisiones y abre la ficha de la cuenta para linkear lo que falta." },
          { type: "p", text: "Factura con información faltante: si el gasto tiene factura pero todavía no está en mano, se carga igual con proveedor, fecha y total, y en la ficha (debajo de Notas) se tilda 'Falta información de esta factura' aclarando qué falta. Queda con la marca '⚠ falta información' en Compras y en el resumen del día. Al completarla se destilda." },
          { type: "p", text: "Cobros programados: un cobro estimado o inamovible de un trabajo avisa en el encabezado cinco días antes, el día que entra y después. Tocalo para resolverlo: 'Se cobró' (fecha real y cuenta donde entró: recién ahí suma) o 'Todavía no entró' (nueva fecha). Nunca pasa a cobrado solo, y un cobro con fecha futura es siempre estimado (aunque sea un cheque, un echeq o una transferencia programada). Si hay cobros que ya tendrían que haber entrado, aparece una ventana abajo a la derecha que no traba el trabajo. Al lado se listan los cobros realizados con la fecha vacía, mal tipeada o futura; un cobro con la fecha rota no mueve ninguna cuenta hasta corregirlo." },
          { type: "p", text: "IVA y Sindicato (Pago a proveedores): cada sección es una tabla de números mes a mes por empresa. El sistema calcula lo que hay que pagar; el VEP o la boleta real es una factura del proveedor (ARCA, el sindicato) cargada en Compras con el período que paga. Tocá un mes para ver su ficha: el detalle, la diferencia contra lo calculado y si se pagó o fue a un plan de pago (la deuda de Desendeudamiento que incluye esa factura), con sus cuotas e intereses. 'Por pagar sin VEP' suma solo los meses sin boleta cargada. El porcentaje del sindicato se edita arriba de su sección. En la ficha del mes, 'Leer el PDF del pago' abre la ficha con lo leído del VEP o del comprobante (importe, período, fecha y el pago armado); si el mes ya está cargado, 'Controlar con el PDF' compara y avisa si no coincide, sin cambiar nada. La edición a mano siempre gana." },
          { type: "p", text: "Resumen de tarjeta pagado: desde los resúmenes que cierran el 1/11/2026, marcarlo pagado descuenta su TOTAL de la cuenta del banco el día del vencimiento. El linkeo es control: lo que no se linkeó figura en el cash flow como 'sin linkear del resumen' (Financieros)." },
          { type: "p", text: "Cuentas sin control: si un banco tiene movimientos cargados y pasaron más de 35 días sin subirle un extracto, el tablero de plata disponible y Bancos y tarjetas lo avisan ('sin extracto desde…'). Se va al importar el extracto. Y Compras lista arriba los pagos sin grupo de costo, que en la planilla caen en el renglón 'Sin grupo'." },
          { type: "p", text: "Resumen de tarjeta: cinco días antes del vencimiento el aviso del encabezado dice también cuántos renglones siguen sin linkear ('N renglones sin linkear · conciliar'). Tocalo y se abre la ficha de ese resumen, para conciliarlo antes de pagarlo. Solo para los resúmenes desde el 1/11/2026." }
        ],
      },
      {
        heading: "Salto de año",
        blocks: [
          { type: "p", text: "Una línea violeta (◆) marca el 1 de noviembre: ahí empieza el ejercicio nuevo. En Pagos programados, un separador marca el cambio de ejercicio." }
        ],
      },
    ],
  },
  {
    tabKey: "movimientosInternos",
    title: "Movimientos internos",
    emoji: "↔️",
    intro:
      "La plata que se mueve entre cuentas propias o entre las empresas del grupo, y la que ponen o prestan los socios.",
    sections: [
      {
        heading: "Pases entre cuentas",
        blocks: [
          { type: "steps", items: ["Agregá un pase y elegí el tipo: efectivo al banco, banco al efectivo, banco a banco o entre cajas.", "Elegí las dos cuentas y el monto.", "En el Calendario sale de una cuenta (egreso) y entra en la otra (ingreso): el neto de la empresa no cambia."] },
          { type: "p", text: "Permiso de solo ver: quien lo tiene ve la solapa entera y abre las fichas, pero no puede cargar, corregir ni borrar. Arriba dice «Solo para ver»." }
        ],
      },
      {
        heading: "Préstamos y aportes",
        blocks: [
          { type: "p", text: "Cada aporte o préstamo cae en el renglón de quien puso la plata (Nicolás, Gustavo, banco, la otra empresa del grupo). Las devoluciones van a egresos." },
          { type: "tip", text: "También se cargan desde el Calendario, en los renglones de MOVIMIENTOS INTERNOS (te pide las cuentas o quién puso la plata)." }
        ],
      },
    ],
  },
  {
    tabKey: "bancos",
    title: "Bancos y tarjetas",
    emoji: "🏦",
    intro:
      "El extracto del banco, las tarjetas y el costo real de cada cuenta y tarjeta.",
    sections: [
      {
        heading: "Un movimiento del banco se linkea en la ficha de la cuenta",
        blocks: [
          { type: "p", text: "Desde el 1/11/2026, los movimientos del banco se linkean en un solo lugar: la ficha de la cuenta. Se abre desde el bloque 'Bancos y tarjetas', en la cuenta. Ahí se linkea con el pago cargado y su factura, con el resumen de una tarjeta o con el cobro de un trabajo, se marca interno o aporte, o se desconoce." },
          { type: "p", text: "DESDE EL 18/11/2026 el bloque 'Movimientos bancarios · el banco real' ya no se ve: todo lo que tenía está en la ficha. La columna 'Dónde va' muestra el renglón del Calendario anual y el circuito blanco/negro, y el click derecho del movimiento tiene: el renglón (buscador), el circuito (elegir el mismo dos veces lo saca), la nota, 'Limpiar la asignación' y 'Borrar el movimiento'. El 📎 adjunta el comprobante. 'Agregar movimiento' a mano está arriba, al lado de Cerrar, y 'Clasificar N sugeridos' aplica de una las clasificaciones que el sistema saca del concepto del banco (impuestos, IVA, comisiones, sellos, intereses, tarjeta)." },
        ],
      },
      {
        heading: "Costo real de bancos y tarjetas",
        blocks: [
          { type: "p", text: "Arriba de la solapa está la ficha 'Cuentas y costos de bancos y tarjetas' (18/11/2026), con tres bloques plegables adentro: 'Cuentas · de dónde sale y a dónde entra la plata', 'Costo real de bancos y tarjetas · por empresa' y 'Costos de tarjeta para cotización · fijo / variable' (este último estaba en la solapa Tarjetas). El costo real es, por empresa, cada cuenta y cada tarjeta con sus comisiones, impuestos, intereses y consumos, en el mes o en el ejercicio." },
          { type: "bullets", items: ["Cuentas: salen de los débitos del extracto según su renglón (el pago de la tarjeta y las cuotas de créditos no cuentan como costo bancario).", "Tarjetas: por cierre de resumen, con sus cargos y sus consumos por tipo de gasto; avisa si lo cargado no coincide con el total del resumen.", "'⚠ revisar': el texto del banco no parece de ese renglón (por ejemplo, sueldos cargados como impuesto). Corregí el renglón del movimiento."] },
          { type: "p", text: "IMPUESTOS Y COMISIONES, EN LA FICHA DONDE SALIERON (19/11/2026). El bloque 'Impuestos y comisiones del extracto y la tarjeta' era una lista de todos los meses de todos los bancos y dejó de verse. Ahora cada ficha muestra el suyo: la ficha de la CUENTA, el del mes que estás mirando; la de la TARJETA, el del resumen. Con el detalle de cada débito, de qué cuenta sale y el tilde de 'pagado', que asienta el pago desde la cuenta de ese banco y baja su saldo (destildarlo lo borra). Si falta la cuenta de ese banco, el tilde no se puede usar y la ficha te lo dice." },
          { type: "tip", text: "Arriba, en el bloque 'Bancos y tarjetas', queda el aviso de cuántos grupos hay sin pagar y por cuánto, para no tener que abrir cada ficha a buscarlos." }
        ],
      },
      {
        heading: "Ficha de la tarjeta y lector de resúmenes",
        blocks: [
          { type: "steps", items: ["Fichas de tarjetas y extractos → 📄 Leer resumen de tarjeta (PDF). Sirve para Patagonia (Visa Business y Corporate) y Santander.", "Revisá lo leído: la empresa (BGA o De Raíz), la tarjeta, las tarjetas físicas con su responsable y si el resumen cierra al centavo. Guardar abre la ficha.", "En la ficha, cada renglón del resumen se linkea con el pago cargado con esa tarjeta (en la factura, el pago a cuenta o la cuota de una deuda) y con su cuota. Lo sugerido viene en amarillo: click derecho → Aceptar, o 'Aceptar las sugerencias' de una.", "Lo que no es una compra (sellos, intereses, IVA, percepciones) va solo a 'Comisiones, tasas e intereses (tarjeta)', una deuda con el banco pagada con la misma tarjeta."] },
          { type: "p", text: "El renglón del resumen es control, no gasto: el gasto es el pago cargado. Todos los pagos con la tarjeta se pagan el día del vencimiento del resumen; recién ese día bajan de la cuenta del banco y figuran en el cash flow." },
          { type: "p", text: "LA SUGERENCIA DEL LINKEO (18/11/2026): primero busca un pago cargado CON esta tarjeta (medio «tarjeta de crédito» y la tarjeta elegida), con el mismo monto de cuota y la compra a 10 días o menos. Si no encuentra ninguno, busca un pago cargado con OTRO medio (transferencia, efectivo): misma empresa, mismo monto y fecha cerca. Ese se marca «al aceptar se pasa a la tarjeta», porque aceptarlo cambia el pago a tarjeta de crédito: deja de bajar la cuenta el día de la compra y baja el día del vencimiento del resumen. El sistema pregunta antes de hacerlo. NO se sugieren: los pagos ya conciliados contra un movimiento del banco (esa plata salió del banco de verdad), los renglones en dólares y las cuotas de varias (el renglón es una cuota y el pago está por el total)." },
          { type: "bullets", items: ["✓ verde: revisado y linkeado. 'N sin linkear': falta. 'histórico': resumen anterior al 1/11/2026, no es obligatorio.", "Si el banco cambia el plástico, el lector lo reconoce por el responsable: queda el número nuevo y el viejo en 'Números anteriores'.", "'Cargadas con esta tarjeta que no aparecen': un pago con la tarjeta que debería estar en el resumen. Revisá la tarjeta, el monto o la fecha (o va en el siguiente)."] },
          { type: "p", text: "Los datos del resumen (cierre, vencimiento, total a pagar, total U$S, pago mínimo, saldo anterior, pagado y notas) se corrigen EN ESTA FICHA, en «Datos del resumen». Desde el 18/11/2026 también se carga y se quita el resumen desde acá: 'Agregar resumen' y 'Quitar este resumen', arriba, al lado de Cerrar. Los bloques 'Resúmenes · cierres y vencimientos' y 'Consumos · planilla por cierre' de la solapa Tarjetas ya no se ven, porque la ficha tiene todo." },
          { type: "p", text: "LOS DATOS DE LA TARJETA TAMBIÉN (19/11/2026). Arriba de la ficha, plegado, está «Datos de la tarjeta»: empresa titular, nombre, banco, últimos dígitos, n.º de cuenta, responsable, números anteriores, activa y notas. Antes eso vivía en el bloque 'Tarjetas' de la solapa, con una SEGUNDA ficha aparte; ahora es una sola ficha por tarjeta. En 'Tarjetas físicas y responsables' se corrigen el número y el nombre de cada plástico, se lo marca activo o inactivo y se lo quita. 'Quitar la tarjeta', arriba al lado de Cerrar, borra la tarjeta entera con sus resúmenes." },
          { type: "p", text: "La lista de tarjetas del bloque 'Bancos y tarjetas' muestra TODAS, aunque no tengan ningún resumen cargado: es la única puerta a la ficha, así que una tarjeta nueva tiene que poder abrirse para cargarle el primer resumen." },
          { type: "tip", text: "La ficha compara el total a pagar con lo que suman los renglones. Si difiere lo avisa en rojo: cuando el resumen se leyó del PDF, los renglones son los del resumen de verdad; cuando se cargó a mano, el total manda y lo que falta es algún renglón." },
          { type: "tip", text: "Desde Compras y desde la ficha del proveedor, la factura pagada con tarjeta muestra 💳 con el resumen y el día de pago. Click para abrir la ficha." }
        ],
      },
      {
        heading: "Reintegros del banco y de la tarjeta",
        blocks: [
          { type: "p", text: "Un reintegro es plata que el banco o la tarjeta devuelven: una promoción, una comisión mal cobrada, una compra anulada. Se carga con '+ Cargar reintegro', en el bloque 'Bancos y tarjetas', en la ficha de la cuenta o en la de la tarjeta. Pide fecha, monto, dónde lo devolvieron y el motivo." },
          { type: "bullets", items: ["En la cuenta: sube el saldo de esa cuenta el día que se acreditó.", "En la tarjeta (pesos): descuenta del resumen donde aparece. No entra en la cuenta, porque el total del resumen ya lo trae restado.", "En el Calendario anual los dos figuran en Otros ingresos → Reintegros de bancos y tarjetas. El de la tarjeta, el día que vence el resumen."] },
          { type: "p", text: "Desde el extracto o el resumen: click derecho en el crédito, o en el renglón en negativo → '↩ Es un reintegro: cargarlo y linkearlo'. Si ya estaba cargado por el mismo monto, aparece sugerido en amarillo para aceptarlo y no repetirlo." },
          { type: "tip", text: "Para borrar un reintegro linkeado con un renglón de la tarjeta, primero soltá el link en la ficha de la tarjeta." },
        ],
      },
      {
        heading: "Ficha del extracto (por cuenta y mes)",
        blocks: [
          { type: "p", text: "El extracto constata, no carga. Cada movimiento se linkea con lo que ya está en el sistema: click derecho → pago cargado (con su factura), pago del resumen de una tarjeta, cobro de un trabajo, movimiento interno o aporte." },
          { type: "bullets", items: ["Los impuestos, comisiones e intereses van solos a 'Comisiones, tasas e intereses (cuenta)' y se tildan pagados en Impuestos y comisiones.", "'! Desconocer': lo que no reconocés queda marcado para reclamarlo al banco, y el mes no tiene tilde.", "El tilde verde 'revisado y linkeado' pide todo linkeado, nada desconocido y la cadena de saldos cerrada."] },
          { type: "p", text: "LA VERIFICACIÓN TAMBIÉN ESTÁ ACÁ (18/11/2026). Los bloques 'Resúmenes cargados · verificación' y 'Resúmenes de tarjeta · verificación' se escondieron: la cadena de saldos la verifica la ficha de la cuenta mes por mes (lo dice en el encabezado del mes y el saldo que rompe sale en rojo), y 'falta itemizar' lo dice la ficha de la tarjeta en cada resumen, comparando el total a pagar con lo que suman los renglones. No se borró ningún dato: los movimientos, los resúmenes y los consumos son los mismos, solo se ven desde la ficha." }
        ],
      },
    ],
  },
  {
    tabKey: "inversiones",
    title: "Inversiones",
    emoji: "📈",
    intro:
      "Donde se pone plata a trabajar (plazo fijo, FCI, cauciones...), con su crecimiento y su vínculo con el cash flow.",
    sections: [
      {
        heading: "Colocación y rescate",
        blocks: [
          { type: "steps", items: ["Agregá la inversión con fecha de inicio, capital, moneda, blanco o negro y de qué cuenta sale: la plata sale de esa cuenta (EGRESOS · INVERSIONES).", "Actualizá el valor actual cuando quieras.", "Al rescatarla, pasala a Cerrada con la fecha de fin y lo que volvió: entra en INGRESOS · INVERSIONES, en el renglón de su tipo."] },
          { type: "p", text: "Una inversión activa en pesos con fecha de fin se ve en la planilla como '≈' el día que vence, en su renglón de rescate, por la última valuación (o el capital). No suma: cuando se rescata, la reemplaza el número real." },
          { type: "tip", text: "Desde el Calendario: cargar en 'Colocación en inversiones' crea la inversión; cargar en un renglón de rescate te pide cuál se rescata y la cierra." }
        ],
      },
    ],
  },
];
