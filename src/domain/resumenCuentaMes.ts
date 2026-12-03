// LOS MOVIMIENTOS DE UNA CUENTA, MES POR MES (Nicolas, 03/12/2026: "en el dashboard, cuando clickeo una de las
// cuentas me muestra los movimientos del mes en curso; me gustaria poder seleccionar los meses anteriores tambien
// para revision"). El saldo de la cuenta se conoce HOY; el de cualquier mes anterior se reconstruye para atras:
// saldo al empezar el mes = saldo de hoy - todo lo que se movio desde el 1ro de ese mes hasta hoy. Puro y testeable.

export type MovCuenta = { date: string; amount: number; noSuma?: boolean };

const finDeMes = (mes: string): string => {
  const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0);
  return `${mes}-${String(d.getDate()).padStart(2, "0")}`;
};

// El rango que se mira: del 1ro del mes a su ultimo dia (el mes en curso, hasta hoy).
export function ventanaDelMes(mes: string, hoy: string): { desde: string; hasta: string } {
  const fin = finDeMes(mes);
  return { desde: `${mes}-01`, hasta: fin < hoy ? fin : hoy };
}

export function saldoAlEmpezarElMes(saldoHoy: number, movs: MovCuenta[], mes: string, hoy: string): number {
  const desde = `${mes}-01`;
  const movido = movs.filter((m) => !m.noSuma && m.date >= desde && m.date <= hoy).reduce((a, m) => a + Number(m.amount || 0), 0);
  return Math.round((saldoHoy - movido) * 100) / 100;
}

// Los meses que se pueden elegir, del mas nuevo al mas viejo: desde el mes en curso para atras, sin pasar el mes de
// apertura de la cuenta (antes no hay saldo que reconstruir) y como mucho `tope` meses.
export function mesesParaRevisar(hoy: string, aperturaIso: string, tope = 24): string[] {
  const out: string[] = [];
  let y = Number(hoy.slice(0, 4));
  let m = Number(hoy.slice(5, 7));
  const piso = /^\d{4}-\d{2}/.test(aperturaIso || "") ? aperturaIso.slice(0, 7) : "";
  for (let i = 0; i < tope; i++) {
    const mes = `${y}-${String(m).padStart(2, "0")}`;
    if (piso && mes < piso) break;
    out.push(mes);
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}

const NOMBRES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreDelMes = (mes: string): string => `${NOMBRES[Number(mes.slice(5, 7)) - 1] || mes} ${mes.slice(0, 4)}`;
