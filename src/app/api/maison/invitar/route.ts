import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { filtroDeCasa } from "@/lib/casa";
import { avisar, AVISOS } from "@/lib/push/avisos";
import { sendInvitacionCasa } from "@/lib/emails";
import { estaCerrada, visitasDe, type ConversacionFila } from "@/lib/mensajeria-server";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * La conversación abierta entre la casa y el storyteller, o una nueva
 * (migración 059). Devuelve también si es nueva, para avisar solo entonces.
 */
async function conversacionAbierta(admin: Admin, comercioId: string, creatorId: string): Promise<{ id: string; nueva: boolean } | null> {
  const { data: filas, error } = await admin
    .from("conversaciones")
    .select("id, comercio_id, creator_id, created_at, last_message_at, reservation_id, closed_at, casa_leido_at, creador_leido_at")
    .eq("comercio_id", comercioId)
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) {
    console.error("[curato] mensajería sin tabla (migración 059):", error.message);
    return null;
  }
  const ultima = (filas?.[0] as ConversacionFila | undefined) ?? null;
  if (ultima && !estaCerrada(ultima, await visitasDe(admin, [ultima]))) return { id: ultima.id, nueva: false };
  const { data: nueva } = await admin
    .from("conversaciones")
    .insert({ comercio_id: comercioId, creator_id: creatorId, casa_leido_at: new Date().toISOString() })
    .select("id")
    .single();
  return nueva ? { id: nueva.id as string, nueva: true } : null;
}

// Una invitación por casa y storyteller cada 30 días: más sería insistir.
const ESPERA_DIAS = 30;

/**
 * « Inviter à nouveau » (migraciones 057 y 059).
 *
 * La casa invita otra vez a un storyteller que ya la visitó. Se identifica por
 * una de sus visitas completadas, para que una casa solo pueda invitar a quien
 * de verdad recibió. Abre la conversación entre los dos (o la que ya esté
 * abierta) y devuelve su id: la pantalla va directa al chat.
 *
 * El aviso al teléfono y el correo salen solo con una conversación nueva, y
 * como mucho una vez cada 30 días: más sería insistir.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const { reservationId } = await request.json().catch(() => ({}));
    if (typeof reservationId !== "string" || !/^[0-9a-f-]{36}$/i.test(reservationId)) {
      return NextResponse.json({ error: "Visite inconnue." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: maison } = await admin
      .from("comercios")
      .select("id, name")
      .or(await filtroDeCasa(admin, user))
      .eq("stage", "activo")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!maison) return NextResponse.json({ error: "Accès réservé aux maisons." }, { status: 403 });

    const { data: visita } = await admin
      .from("reservations")
      .select("creator_id")
      .eq("id", reservationId)
      .eq("venue_id", maison.id)
      .eq("status", "completed")
      .maybeSingle();
    if (!visita) return NextResponse.json({ error: "Visite introuvable." }, { status: 404 });

    const conversacion = await conversacionAbierta(admin, maison.id as string, visita.creator_id as string);
    if (!conversacion) return NextResponse.json({ error: "Indisponible pour le moment." }, { status: 503 });
    if (!conversacion.nueva) return NextResponse.json({ ok: true, conversacionId: conversacion.id });

    const desde = new Date(Date.now() - ESPERA_DIAS * 24 * 3600 * 1000).toISOString();
    const { data: reciente } = await admin
      .from("maison_invitaciones")
      .select("created_at")
      .eq("comercio_id", maison.id)
      .eq("creator_id", visita.creator_id)
      .gte("created_at", desde)
      .limit(1)
      .maybeSingle();
    if (reciente) return NextResponse.json({ ok: true, conversacionId: conversacion.id });

    await admin.from("maison_invitaciones").insert({ comercio_id: maison.id, creator_id: visita.creator_id });

    const { data: creator } = await admin
      .from("creators")
      .select("owner_id, email, full_name")
      .eq("id", visita.creator_id)
      .maybeSingle();

    if (creator) {
      void avisar(
        { ownerId: creator.owner_id, email: creator.email },
        AVISOS.invitacionCasa(maison.name as string, conversacion.id)
      );
      if (creator.email) {
        sendInvitacionCasa(creator.email as string, {
          nombre: (creator.full_name as string | null) ?? "",
          maison: maison.name as string,
          conversacionId: conversacion.id,
        }).catch((e) => console.error("[curato] correo de invitación no enviado:", e));
      }
    }

    return NextResponse.json({ ok: true, conversacionId: conversacion.id });
  } catch (err) {
    console.error("maison/invitar:", err);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}

/** Las conversaciones abiertas de esta casa, por storyteller: el botón va directo a ellas. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ abiertas: {} }, { status: 401 });

  const admin = createAdminClient();
  const { data: maison } = await admin
    .from("comercios")
    .select("id")
    .or(await filtroDeCasa(admin, user))
    .eq("stage", "activo")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!maison) return NextResponse.json({ abiertas: {} });

  const { data, error } = await admin
    .from("conversaciones")
    .select("id, comercio_id, creator_id, created_at, last_message_at, reservation_id, closed_at, casa_leido_at, creador_leido_at")
    .eq("comercio_id", maison.id)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ abiertas: {} });
  const filas = (data ?? []) as ConversacionFila[];
  const visitas = await visitasDe(admin, filas);
  const abiertas: Record<string, string> = {};
  for (const c of filas) if (!abiertas[c.creator_id] && !estaCerrada(c, visitas)) abiertas[c.creator_id] = c.id;
  return NextResponse.json({ abiertas });
}
