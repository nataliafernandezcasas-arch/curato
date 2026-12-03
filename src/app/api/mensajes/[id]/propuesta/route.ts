import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { comprobarReserva } from "@/lib/reservar";
import { avisarVisitaConfirmada, cuandoEnParis } from "@/lib/confirmada";
import { avisarAlOtro, conversacionDe, estaCerrada, lineaDeCurato, visitasDe, yoEn } from "@/lib/mensajeria-server";

/**
 * El storyteller acepta o rechaza la fecha que la casa le propuso en la
 * mensajería (migración 059). Aceptar crea la visita ya confirmada: la casa la
 * propuso, así que no hace falta que la vuelva a aprobar en Demandes.
 *
 * Pasa por las mismas reglas que una demanda normal (src/lib/reservar.ts),
 * salvo las franjas y la antelación, que eligió la casa.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { mensajeId, accion } = (await request.json().catch(() => ({}))) as { mensajeId?: string; accion?: string };
    if (typeof mensajeId !== "string" || (accion !== "aceptar" && accion !== "rechazar")) {
      return NextResponse.json({ error: "Paramètres manquants." }, { status: 400 });
    }
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const admin = createAdminClient();
    const yo = await yoEn(admin, user, "creador");
    const c = yo ? await conversacionDe(admin, id, yo) : null;
    if (!c || !yo || yo.lado !== "creador") return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
    if (estaCerrada(c, await visitasDe(admin, [c]))) {
      return NextResponse.json({ code: "cerrada", error: "Cette conversation est close." }, { status: 409 });
    }

    // Se reclama la propuesta antes de nada: dos toques seguidos no crean dos visitas.
    const { data: propuesta } = await admin
      .from("mensajes")
      .update({ propuesta_estado: accion === "aceptar" ? "aceptada" : "rechazada" })
      .eq("id", mensajeId)
      .eq("conversacion_id", c.id)
      .eq("propuesta_estado", "pendiente")
      .select("id, slot_start, party_size, nights")
      .maybeSingle();
    if (!propuesta?.slot_start) {
      return NextResponse.json({ code: "tratada", error: "Cette proposition n'est plus valable." }, { status: 409 });
    }
    const devolver = () => admin.from("mensajes").update({ propuesta_estado: "pendiente" }).eq("id", propuesta.id);
    const nombre = yo.creator.full_name?.trim() || (yo.creator.handle ? `@${yo.creator.handle}` : "Le storyteller");
    const cuando = cuandoEnParis(new Date(propuesta.slot_start as string));

    if (accion === "rechazar") {
      await lineaDeCurato(admin, c.id, `${nombre} a décliné la date du ${cuando}.`);
      void avisarAlOtro(admin, c, "casa", { titulo: nombre, cuerpo: `A décliné la date du ${cuando}.` });
      return NextResponse.json({ ok: true, estado: "rechazada" });
    }

    const comprobada = await comprobarReserva(admin, {
      creatorId: c.creator_id,
      venueId: c.comercio_id,
      slotStart: propuesta.slot_start as string,
      nights: (propuesta.nights as number | null) ?? null,
      porLaCasa: true,
    });
    if (!comprobada.ok) {
      await devolver();
      return NextResponse.json(comprobada.body, { status: comprobada.status });
    }

    const ahora = new Date().toISOString();
    const { data: reserva, error } = await admin
      .from("reservations")
      .insert({
        creator_id: c.creator_id,
        venue_id: c.comercio_id,
        slot_start: propuesta.slot_start,
        party_size: (propuesta.party_size as number | null) ?? 1,
        nights: (propuesta.nights as number | null) ?? null,
        status: "confirmed",
        confirmed_at: ahora,
        credits_cost: comprobada.creditsCost,
        special_requests: null,
      })
      .select("id")
      .single();
    if (error || !reserva) {
      console.error("propuesta: visita no creada", error);
      await devolver();
      return NextResponse.json({ error: "La visite n'a pas pu être créée. Réessayez." }, { status: 500 });
    }

    await admin.from("conversaciones").update({ reservation_id: reserva.id }).eq("id", c.id);
    await lineaDeCurato(admin, c.id, `Visite confirmée : ${cuando}.`);

    // Al storyteller, lo mismo que cuando la casa confirma desde Demandes; a
    // la casa, que se aceptó su fecha.
    const { data: casa } = await admin.from("comercios").select("name, address, photos").eq("id", c.comercio_id).maybeSingle();
    await avisarVisitaConfirmada({
      reservationId: reserva.id as string,
      maison: {
        name: (casa?.name as string) ?? "la maison",
        address: (casa?.address as string | null) ?? null,
        photos: (casa?.photos as string[] | null) ?? null,
      },
      creator: yo.creator,
      slotStart: propuesta.slot_start as string,
      nights: (propuesta.nights as number | null) ?? null,
      partySize: (propuesta.party_size as number | null) ?? null,
    });
    void avisarAlOtro(admin, c, "casa", { titulo: nombre, cuerpo: `A accepté votre date : ${cuando}.` });

    return NextResponse.json({ ok: true, estado: "aceptada", reservationId: reserva.id });
  } catch (e) {
    console.error("mensajes/propuesta:", e);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}
