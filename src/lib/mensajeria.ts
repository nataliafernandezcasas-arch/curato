/**
 * Las reglas de la mensajería entre una casa y un storyteller (migración 059).
 *
 * Una conversación nace de « Inviter à nouveau » y sirve para cuadrar la
 * siguiente visita. Se cierra:
 * - después de esa visita (un día después de que acabe, para el « merci »);
 * - o tras 14 días sin mensajes, si no hay ninguna visita confirmada por
 *   delante (Natalia, 2026-12-03).
 * Una visita rechazada o cancelada no la cierra: pueden proponer otra fecha.
 */
export const INACTIVIDAD_DIAS = 14;
/** Un mensaje sin leer durante este tiempo manda un correo, uno solo. */
export const CORREO_TRAS_H = 3;
export const MAX_CARACTERES = 2000;

const DIA = 24 * 3600 * 1000;

export type Autor = "casa" | "creador" | "curato";

export type VisitaDelChat = { status: string; slotStart: string; nights: number | null } | null;

export function cerrada(
  c: { lastMessageAt: string; closedAt: string | null },
  visita: VisitaDelChat,
  ahora = Date.now()
): boolean {
  if (c.closedAt) return true;
  if (visita) {
    if (visita.status === "completed" || visita.status === "no_show") return true;
    if (visita.status === "confirmed") {
      const fin = new Date(visita.slotStart).getTime() + (visita.nights ?? 0) * DIA;
      return ahora > fin + DIA;
    }
  }
  return ahora - new Date(c.lastMessageAt).getTime() > INACTIVIDAD_DIAS * DIA;
}

/** Los mensajes del otro lado (o de Curato) que llegaron después de lo leído. */
export function noLeidos(
  mensajes: { autor: Autor; created_at: string }[],
  yo: "casa" | "creador",
  leidoAt: string | null
): number {
  const desde = leidoAt ? new Date(leidoAt).getTime() : 0;
  return mensajes.filter((m) => m.autor !== yo && new Date(m.created_at).getTime() > desde).length;
}

/** El texto de un mensaje, limpio: sin espacios sobrantes y con tope. */
export function textoLimpio(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_CARACTERES);
}
