import type { createAdminClient } from "@/lib/supabase/admin";
import { filtroDeUsuario } from "@/lib/identidad";
import { filtroDeCasa } from "@/lib/casa";
import { avisar, type Destinatario } from "@/lib/push/avisos";
import type { Aviso } from "@/lib/push/apns";
import { cerrada, type VisitaDelChat } from "@/lib/mensajeria";

type Admin = ReturnType<typeof createAdminClient>;

export type Lado = "casa" | "creador";

export type CasaYo = { id: string; name: string; email: string | null; owner_id: string | null };
export type CreadorYo = { id: string; full_name: string | null; handle: string | null; email: string | null; owner_id: string | null };
export type Yo = { lado: "casa"; casa: CasaYo } | { lado: "creador"; creator: CreadorYo };

export function ladoDe(v: unknown): Lado | null {
  return v === "casa" || v === "creador" ? v : null;
}

/** Quién escribe, desde el lado que dice la pantalla. Una cuenta puede ser los dos. */
export async function yoEn(admin: Admin, user: { id: string; email?: string | null }, lado: Lado): Promise<Yo | null> {
  if (lado === "casa") {
    const { data } = await admin
      .from("comercios")
      .select("id, name, email, owner_id")
      .or(await filtroDeCasa(admin, user))
      .eq("stage", "activo")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data ? { lado: "casa", casa: data as CasaYo } : null;
  }
  const { data } = await admin
    .from("creators")
    .select("id, full_name, handle, email, owner_id")
    .or(filtroDeUsuario(user))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { lado: "creador", creator: data as CreadorYo } : null;
}

export type ConversacionFila = {
  id: string;
  comercio_id: string;
  creator_id: string;
  created_at: string;
  last_message_at: string;
  reservation_id: string | null;
  closed_at: string | null;
  casa_leido_at: string | null;
  creador_leido_at: string | null;
};

const COLUMNAS = "id, comercio_id, creator_id, created_at, last_message_at, reservation_id, closed_at, casa_leido_at, creador_leido_at";

/** La conversación, solo si es de quien pregunta. */
export async function conversacionDe(admin: Admin, id: string, yo: Yo): Promise<ConversacionFila | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const q = admin.from("conversaciones").select(COLUMNAS).eq("id", id);
  const { data } = await (yo.lado === "casa" ? q.eq("comercio_id", yo.casa.id) : q.eq("creator_id", yo.creator.id)).maybeSingle();
  return (data as ConversacionFila | null) ?? null;
}

export async function conversacionesDe(admin: Admin, yo: Yo): Promise<ConversacionFila[]> {
  const q = admin.from("conversaciones").select(COLUMNAS).order("last_message_at", { ascending: false }).limit(100);
  const { data } = await (yo.lado === "casa" ? q.eq("comercio_id", yo.casa.id) : q.eq("creator_id", yo.creator.id));
  return (data as ConversacionFila[] | null) ?? [];
}

/** Las visitas que salieron de estas conversaciones, para saber si están cerradas. */
export async function visitasDe(admin: Admin, filas: ConversacionFila[]): Promise<Map<string, VisitaDelChat>> {
  const ids = filas.map((c) => c.reservation_id).filter((x): x is string => Boolean(x));
  const out = new Map<string, VisitaDelChat>();
  if (!ids.length) return out;
  const { data } = await admin.from("reservations").select("id, status, slot_start, nights").in("id", ids);
  for (const r of data ?? []) {
    out.set(r.id as string, { status: r.status as string, slotStart: r.slot_start as string, nights: (r.nights as number | null) ?? null });
  }
  return out;
}

export function estaCerrada(c: ConversacionFila, visitas: Map<string, VisitaDelChat>): boolean {
  return cerrada(
    { lastMessageAt: c.last_message_at, closedAt: c.closed_at },
    c.reservation_id ? (visitas.get(c.reservation_id) ?? null) : null
  );
}

/** La cuenta de la casa y cada persona de su equipo (migración 055). */
export async function destinosDeCasa(
  admin: Admin,
  casa: { id: string; email: string | null; owner_id: string | null }
): Promise<Destinatario[]> {
  const { data: equipo } = await admin.from("maison_equipo").select("user_id, email").eq("comercio_id", casa.id);
  return [
    { ownerId: casa.owner_id, email: casa.email },
    ...(equipo ?? []).map((m) => ({ ownerId: (m.user_id as string | null) ?? null, email: (m.email as string | null) ?? null })),
  ];
}

export const RUTA_CHAT = {
  casa: (id: string) => `/dashboard/business/mensajes?c=${id}`,
  creador: (id: string) => `/dashboard/storyteller/mensajes?c=${id}`,
};

/** El aviso al teléfono del otro lado. Nunca lanza. */
export async function avisarAlOtro(
  admin: Admin,
  c: ConversacionFila,
  para: Lado,
  aviso: Omit<Aviso, "ruta" | "agrupar">
): Promise<void> {
  try {
    const completo: Aviso = { ...aviso, ruta: RUTA_CHAT[para](c.id), agrupar: `chat-${c.id}` };
    if (para === "casa") {
      const { data: casa } = await admin.from("comercios").select("id, email, owner_id").eq("id", c.comercio_id).maybeSingle();
      if (!casa) return;
      for (const d of await destinosDeCasa(admin, casa as { id: string; email: string | null; owner_id: string | null })) {
        await avisar(d, completo);
      }
    } else {
      const { data: cr } = await admin.from("creators").select("email, owner_id").eq("id", c.creator_id).maybeSingle();
      if (cr) await avisar({ ownerId: (cr.owner_id as string | null) ?? null, email: (cr.email as string | null) ?? null }, completo);
    }
  } catch (e) {
    console.error("[curato] aviso de mensaje no enviado:", e);
  }
}

/** Una línea del sistema en la conversación (« Visite confirmée… »). */
export async function lineaDeCurato(admin: Admin, conversacionId: string, cuerpo: string): Promise<void> {
  const ahora = new Date().toISOString();
  await admin.from("mensajes").insert({ conversacion_id: conversacionId, autor: "curato", cuerpo, correo_at: ahora });
  await admin.from("conversaciones").update({ last_message_at: ahora }).eq("id", conversacionId);
}
