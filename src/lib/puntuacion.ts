import type { SupabaseClient } from "@supabase/supabase-js";

/** La media de estrellas (1 a 5) y de cuántas valoraciones sale. */
export type Puntuacion = { media: number; n: number };

/**
 * Las medias de estrellas por casa o por storyteller (Natalia, 2026-12-12).
 *
 * - `casas`: lo que los storytellers dieron a cada casa (columna `rating`,
 *   migración 049). Solo lo ven los storytellers.
 * - `storytellers`: lo que las casas dieron a cada storyteller (columna
 *   `maison_rating`, migración 054). Solo lo ven las casas.
 *
 * Tolerante: si la columna aún no está, devuelve un mapa vacío y la tarjeta
 * sale sin estrellas, como antes.
 */
export async function puntuaciones(
  admin: SupabaseClient,
  de: "casas" | "storytellers",
  ids?: string[]
): Promise<Map<string, Puntuacion>> {
  const columna = de === "casas" ? "rating" : "maison_rating";
  const clave = de === "casas" ? "venue_id" : "creator_id";
  if (ids && ids.length === 0) return new Map();
  let q = admin.from("reservations").select(`${clave}, ${columna}`).not(columna, "is", null);
  if (ids) q = q.in(clave, ids);
  const { data, error } = await q;
  if (error || !data) return new Map();
  const suma = new Map<string, { s: number; n: number }>();
  for (const fila of data as unknown as Record<string, unknown>[]) {
    const id = fila[clave] as string | null;
    const v = Number(fila[columna]);
    if (!id || !Number.isFinite(v) || v < 1 || v > 5) continue;
    const a = suma.get(id) ?? { s: 0, n: 0 };
    a.s += v;
    a.n += 1;
    suma.set(id, a);
  }
  return new Map([...suma].map(([id, { s, n }]) => [id, { media: Math.round((s / n) * 10) / 10, n }]));
}
