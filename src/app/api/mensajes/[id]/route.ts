import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { agendaDe } from "@/lib/agenda";
import { comprobarReserva } from "@/lib/reservar";
import { cuandoEnParis } from "@/lib/confirmada";
import { retratoDeCada } from "@/lib/creator-portrait";
import { textoLimpio } from "@/lib/mensajeria";
import { avisarAlOtro, conversacionDe, estaCerrada, ladoDe, visitasDe, yoEn } from "@/lib/mensajeria-server";

const recorte = (s: string, n = 140) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * Una conversación: GET la lee (y la marca leída para quien la abre), POST
 * escribe. La casa puede además proponer una fecha (propuesta); el
 * storyteller la acepta o la rechaza en /propuesta.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const lado = ladoDe(request.nextUrl.searchParams.get("como"));
    if (!lado) return NextResponse.json({ error: "Paramètre manquant." }, { status: 400 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const admin = createAdminClient();
    const yo = await yoEn(admin, user, lado);
    const c = yo ? await conversacionDe(admin, id, yo) : null;
    if (!c) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });

    const [visitas, { data: mensajes }, { data: casa }, { data: creador }] = await Promise.all([
      visitasDe(admin, [c]),
      admin
        .from("mensajes")
        .select("id, autor, cuerpo, slot_start, party_size, nights, propuesta_estado, created_at")
        .eq("conversacion_id", c.id)
        .order("created_at", { ascending: true })
        .limit(500),
      admin.from("comercios").select("id, name, photos, address, category_id").eq("id", c.comercio_id).maybeSingle(),
      admin.from("creators").select("id, full_name, handle, portrait_urls").eq("id", c.creator_id).maybeSingle(),
    ]);
    const { data: conAgenda, error: sinAgenda } = await admin.from("comercios").select("agenda").eq("id", c.comercio_id).maybeSingle();
    const esHotel =
      agendaDe(sinAgenda ? null : (conAgenda as { agenda?: unknown } | null)?.agenda, (casa?.category_id as string | null) ?? null).modo ===
      "dates";

    // Leída hasta ahora por quien la abre.
    await admin
      .from("conversaciones")
      .update(lado === "casa" ? { casa_leido_at: new Date().toISOString() } : { creador_leido_at: new Date().toISOString() })
      .eq("id", c.id);

    const otro =
      lado === "casa"
        ? {
            nombre: (creador?.full_name as string | null)?.trim() || (creador?.handle ? `@${creador.handle}` : "Storyteller"),
            foto: creador
              ? ((await retratoDeCada(admin, [creador as { id: string; portrait_urls: string[] | null }])).get(creador.id as string) ?? null)
              : null,
            detalle: creador?.handle ? `@${creador.handle}` : null,
          }
        : {
            nombre: (casa?.name as string) ?? "Maison",
            foto: ((casa?.photos as string[] | null) ?? [])[0] ?? null,
            detalle: (casa?.address as string | null) ?? null,
          };
    const visita = c.reservation_id ? (visitas.get(c.reservation_id) ?? null) : null;

    return NextResponse.json({
      conversacion: {
        id: c.id,
        cerrada: estaCerrada(c, visitas),
        esHotel,
        otro,
        comercioId: c.comercio_id,
        creatorId: c.creator_id,
        visita: visita && c.reservation_id ? { id: c.reservation_id, ...visita } : null,
        // Hasta dónde leyó el otro lado: para el « Lu » bajo el último mensaje.
        otroLeidoAt: lado === "casa" ? c.creador_leido_at : c.casa_leido_at,
      },
      mensajes: mensajes ?? [],
    });
  } catch (e) {
    console.error("mensajes/[id] GET:", e);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      como?: string;
      texto?: string;
      propuesta?: { slotStart?: string; partySize?: number; nights?: number };
    };
    const lado = ladoDe(body.como);
    if (!lado) return NextResponse.json({ error: "Paramètre manquant." }, { status: 400 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const admin = createAdminClient();
    const yo = await yoEn(admin, user, lado);
    const c = yo ? await conversacionDe(admin, id, yo) : null;
    if (!c || !yo) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
    if (estaCerrada(c, await visitasDe(admin, [c]))) {
      return NextResponse.json({ code: "cerrada", error: "Cette conversation est close." }, { status: 409 });
    }

    const ahora = new Date().toISOString();
    const texto = textoLimpio(body.texto);
    let fila: Record<string, unknown>;

    if (body.propuesta) {
      // Solo la casa propone una fecha. Se comprueba ya, para que no proponga
      // algo que el storyteller no podría aceptar (otra visita a esa hora, o
      // sin crédito ese mes).
      if (yo.lado !== "casa") return NextResponse.json({ error: "Réservé à la maison." }, { status: 403 });
      const slotStart = body.propuesta.slotStart;
      if (!slotStart || Number.isNaN(new Date(slotStart).getTime())) {
        return NextResponse.json({ error: "Date invalide." }, { status: 400 });
      }
      const nights = Math.min(30, Math.max(0, Math.floor(Number(body.propuesta.nights) || 0))) || null;
      const partySize = Math.min(10, Math.max(1, Math.floor(Number(body.propuesta.partySize) || 1)));
      const comprobada = await comprobarReserva(admin, {
        creatorId: c.creator_id,
        venueId: c.comercio_id,
        slotStart,
        nights,
        porLaCasa: true,
      });
      if (!comprobada.ok) return NextResponse.json(comprobada.body, { status: comprobada.status });
      // Una propuesta nueva sustituye a la que siguiera sin respuesta.
      await admin
        .from("mensajes")
        .update({ propuesta_estado: "anulada" })
        .eq("conversacion_id", c.id)
        .eq("propuesta_estado", "pendiente");
      fila = {
        conversacion_id: c.id,
        autor: "casa",
        cuerpo: texto,
        slot_start: slotStart,
        party_size: partySize,
        nights,
        propuesta_estado: "pendiente",
      };
    } else {
      if (!texto) return NextResponse.json({ error: "Message vide." }, { status: 400 });
      fila = { conversacion_id: c.id, autor: yo.lado, cuerpo: texto };
    }

    const { data: nuevo, error } = await admin
      .from("mensajes")
      .insert(fila)
      .select("id, autor, cuerpo, slot_start, party_size, nights, propuesta_estado, created_at")
      .single();
    if (error || !nuevo) return NextResponse.json({ error: "Message non envoyé." }, { status: 500 });
    await admin
      .from("conversaciones")
      .update(lado === "casa" ? { last_message_at: ahora, casa_leido_at: ahora } : { last_message_at: ahora, creador_leido_at: ahora })
      .eq("id", c.id);

    // Al teléfono del otro lado, con lo que dice.
    const quien = yo.lado === "casa" ? yo.casa.name : yo.creator.full_name?.trim() || (yo.creator.handle ? `@${yo.creator.handle}` : "Un storyteller");
    void avisarAlOtro(admin, c, yo.lado === "casa" ? "creador" : "casa", {
      titulo: quien,
      cuerpo: body.propuesta
        ? `Vous propose une date : ${cuandoEnParis(new Date(fila.slot_start as string))}.`
        : recorte(texto),
    });

    return NextResponse.json({ ok: true, mensaje: nuevo });
  } catch (e) {
    console.error("mensajes/[id] POST:", e);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}
