import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendReservationRequested, sendMaisonNewRequest } from "@/lib/emails";
import { avisar, AVISOS } from "@/lib/push/avisos";
import { pendientesDe } from "@/lib/pendientes";
import { filtroDeUsuario } from "@/lib/identidad";
import { comprobarReserva } from "@/lib/reservar";


// Creates a reservation REQUEST (status = pending_review). Its credits_cost
// counts against the creator's month as soon as it exists (src/lib/credito.ts)
// and stops counting if the request is declined or cancelled. The insert
// runs through the service-role client because the RLS insert guard on
// `reservations` requires a signed creator + a sufficient monthly credit
// balance, neither of which a request needs to satisfy up front.
export async function POST(request: NextRequest) {
  try {
    // 1. Identify the caller from their session (never trust a client-sent id).
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    }

    const body = await request.json();
    const { venueId, slotStart, partySize, specialRequests, nights } = body as {
      venueId?: string;
      slotStart?: string;
      partySize?: number;
      specialRequests?: string;
      nights?: number;
    };

    if (!venueId || !slotStart) {
      return NextResponse.json({ error: "Données manquantes." }, { status: 400 });
    }

    const admin = createAdminClient();

    // 2. Resolve the creator behind this user (owner_id, then email fallback).
    const { data: creator } = await admin
      .from("creators")
      .select("id, full_name, handle, email")
      .or(filtroDeUsuario(user))
      .maybeSingle();
    if (!creator) {
      return NextResponse.json({ error: "Profil créateur introuvable." }, { status: 404 });
    }

    // 3. Las reglas de cualquier visita (src/lib/reservar.ts): entregas
    // pendientes, que la casa reciba, la franja, que no pise otra y el crédito.
    const comprobada = await comprobarReserva(admin, { creatorId: creator.id, venueId, slotStart, nights });
    if (!comprobada.ok) return NextResponse.json(comprobada.body, { status: comprobada.status });
    const { venue, creditsCost } = comprobada;

    // 5. Record the request. slot_end is filled by a DB trigger for hotel stays.
    const { data: reservation, error: insertErr } = await admin
      .from("reservations")
      .insert({
        creator_id: creator.id,
        venue_id: venue.id,
        slot_start: slotStart,
        // Entre 1 y 10, como el contador de la pantalla: antes se aceptaba cualquier cifra.
        party_size: Math.min(10, Math.max(1, Math.floor(Number(partySize) || 1))),
        nights: nights && nights > 0 ? nights : null,
        status: "pending_review",
        credits_cost: creditsCost,
        special_requests: specialRequests || null,
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Reservation insert error:", insertErr);
      return NextResponse.json({ error: "Erreur serveur. Réessayez." }, { status: 500 });
    }

    // 6. Notify the storyteller and the maison. Best-effort: a mail failure must never
    // fail the request — the reservation is already recorded.
    const whenLabel = new Date(slotStart).toLocaleString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Paris",
    });
    const firstName = (creator.full_name || "").split(" ")[0] || "vous";
    const ps = Math.min(10, Math.max(1, Math.floor(Number(partySize) || 1)));
    try {
      // Aparte: si falla el correo del storyteller, el de la casa sale igual.
      if (creator.email) {
        await sendReservationRequested({
          to: creator.email,
          firstName,
          maisonName: venue.name,
          whenLabel,
          partySize: ps,
        }).catch((e) => console.error("Reservation email to creator failed:", e));
      }
      // A la casa, que es quien decide. Antes solo se avisaba al creador y al
      // buzón de Curato, así que la casa se enteraba si abría la app mientras
      // su plazo de cuarenta y ocho horas corría igual.
      // Al correo de la casa y, si no es el mismo, al de la cuenta con la que
      // entra: una casa sin correo de contacto, o con otro distinto del de su
      // cuenta, no se enteraba de la demanda (Kalatra, 2026-10-17).
      const destinos = new Set<string>();
      if (venue.email) destinos.add((venue.email as string).trim().toLowerCase());
      if (venue.owner_id) {
        const { data: cuenta } = await admin.auth.admin.getUserById(venue.owner_id as string).catch(() => ({ data: null }));
        const suyo = cuenta?.user?.email?.trim().toLowerCase();
        if (suyo) destinos.add(suyo);
      }
      for (const to of destinos) {
        await sendMaisonNewRequest({
          to,
          creatorName: creator.full_name || creator.handle || "Un storyteller",
          creatorHandle: creator.handle,
          maisonName: venue.name,
          whenLabel,
          partySize: ps,
          note: specialRequests || null,
        });
      }
      // A Curato ya no le llega un correo por demanda: decide la casa, y el
      // panel de admin las enseña todas.
    } catch (mailErr) {
      console.error("Reservation emails failed:", mailErr);
    }

    // El plazo de la casa son cuarenta y ocho horas, así que el aviso en el
    // teléfono es lo que evita que se le vaya el tiempo sin abrir la app.
    // A la cuenta de la casa y a cada persona de su equipo (migración 055).
    const { data: equipo } = await admin.from("maison_equipo").select("user_id, email").eq("comercio_id", venue.id);
    const aviso = AVISOS.nuevaDemanda(
      creator.full_name || creator.handle || "Un storyteller",
      whenLabel,
      reservation.id,
      await pendientesDe(admin, venue.id)
    );
    for (const destino of [
      { ownerId: venue.owner_id ?? null, email: venue.email ?? null },
      ...(equipo ?? []).map((m) => ({ ownerId: (m.user_id as string | null) ?? null, email: (m.email as string | null) ?? null })),
    ]) {
      await avisar(destino, aviso);
    }

    return NextResponse.json({ ok: true, reservationId: reservation.id, creditsCost });
  } catch {
    return NextResponse.json({ error: "Erreur serveur. Réessayez." }, { status: 500 });
  }
}
