import { parisParts, type BlockedDate } from "./availability";

/**
 * Cómo se reserva una casa (migración 044).
 *
 * - `horaires`: por horas. Restaurantes, spas y salones. Cada día puede tener
 *   varias franjas (un primer y un segundo servicio) y el storyteller elige su
 *   hora de llegada dentro de una, cada cuarto de hora.
 * - `dates`: por fechas. Hoteles. Sin horas: los días en que se puede llegar,
 *   cuántas noches como mínimo y como máximo, y las fechas cerradas.
 */
export type Modo = "horaires" | "dates";
export type Agenda = {
  modo: Modo;
  llegadas: number[];
  minNoches: number;
  maxNoches: number;
  /**
   * Un hotel: lo que cuesta una noche, en euros (Natalia, 2026-12-13). Si la
   * estancia cuesta más que la oferta, el storyteller ve lo que paga al llegar.
   */
  precioNoche: number | null;
};

export const HOTEL = "00000000-0000-0000-0000-0000000ca701";
// Cada cuánto se ofrece una hora de llegada dentro de una franja.
export const PASO_MINUTOS = 15;
export const MAX_NOCHES = 14;
const TODOS_LOS_DIAS = [0, 1, 2, 3, 4, 5, 6];

/** La agenda guardada, completada con lo de su categoría si falta algo. */
export function agendaDe(guardada: unknown, categoria: string | null): Agenda {
  const g = (guardada && typeof guardada === "object" ? guardada : {}) as Partial<Agenda>;
  // La categoría manda (Natalia, 2026-12-12): un hotel se reserva por días y
  // un restaurante, un spa o un salón, por horas. Sin categoría, lo guardado.
  const modo: Modo = categoria
    ? categoria === HOTEL
      ? "dates"
      : "horaires"
    : g.modo === "dates" || g.modo === "horaires"
      ? g.modo
      : "horaires";
  const llegadas = Array.isArray(g.llegadas)
    ? [...new Set(g.llegadas.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : TODOS_LOS_DIAS;
  const minNoches = entero(g.minNoches, 1, MAX_NOCHES, 1);
  const maxNoches = Math.max(minNoches, entero(g.maxNoches, 1, MAX_NOCHES, 3));
  const p = Number(g.precioNoche);
  const precioNoche = Number.isInteger(p) && p >= 1 && p <= 20000 ? p : null;
  return { modo, llegadas, minNoches, maxNoches, precioNoche };
}

function entero(v: unknown, min: number, max: number, defecto: number): number {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : defecto;
}

/** "2026-10-22" más n días, sin pasar por la zona horaria del aparato. */
export function sumarDias(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const f = new Date(Date.UTC(y, m - 1, d + n));
  return f.toISOString().slice(0, 10);
}

/**
 * Por qué no se puede llegar un día a un hotel, o null si se puede: el día de
 * la semana no admite llegadas, las noches no están entre el mínimo y el
 * máximo, o alguna de las noches de la estancia está cerrada.
 */
export function estanciaImposible(
  llegadaYmd: string,
  noches: number,
  agenda: Agenda,
  cerradas: BlockedDate[]
): "dia" | "noches" | "cerrada" | null {
  const dow = new Date(`${llegadaYmd}T12:00:00Z`).getUTCDay();
  if (!agenda.llegadas.includes(dow)) return "dia";
  if (!Number.isInteger(noches) || noches < agenda.minNoches || noches > agenda.maxNoches) return "noches";
  const cerrado = new Set((cerradas ?? []).map((b) => b.date));
  for (let i = 0; i < noches; i++) if (cerrado.has(sumarDias(llegadaYmd, i))) return "cerrada";
  return null;
}

/** Una estancia ya pedida o confirmada: el día de llegada y sus noches. */
export type EstanciaOcupada = { ymd: string; nights: number };

/** Las noches que ocupan las estancias ya pedidas, como fechas "YYYY-MM-DD". */
export function nochesOcupadas(estancias: EstanciaOcupada[]): Set<string> {
  const out = new Set<string>();
  for (const e of estancias) {
    const n = Math.max(1, Number(e.nights) || 1);
    for (let i = 0; i < n; i++) out.add(sumarDias(e.ymd, i));
  }
  return out;
}

/**
 * ¿Pisa esta estancia alguna noche ya pedida? Antes solo se comparaba el día
 * de llegada exacto: dos estancias del 10 al 13 y del 11 al 12 pasaban las dos,
 * y en la pantalla una llegada ya pedida salía libre hasta el último paso.
 */
export function estanciaSeSolapa(llegadaYmd: string, noches: number, ocupadas: Set<string>): boolean {
  const n = Math.max(1, Number(noches) || 1);
  for (let i = 0; i < n; i++) if (ocupadas.has(sumarDias(llegadaYmd, i))) return true;
  return false;
}

/** La estancia de un hotel a partir del instante de llegada que se guarda. */
export function estanciaImposibleDesde(slotStart: string, noches: number, agenda: Agenda, cerradas: BlockedDate[]) {
  return estanciaImposible(parisParts(slotStart).ymd, noches, agenda, cerradas);
}

/**
 * Lo que cuesta una estancia y lo que el storyteller paga al llegar: las noches
 * por el precio de una, menos la oferta de la casa. Sin precio por noche no se
 * sabe: null.
 */
export function costeEstancia(noches: number, precioNoche: number | null, ofertaEur: number | null) {
  if (!precioNoche || !Number.isInteger(noches) || noches < 1) return null;
  const total = noches * precioNoche;
  const oferta = Math.max(0, ofertaEur ?? 0);
  return { total, oferta: Math.min(oferta, total), aPagar: Math.max(0, total - oferta) };
}
