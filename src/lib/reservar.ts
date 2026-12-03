import type { createAdminClient } from "@/lib/supabase/admin";
import { agendaDe, estanciaImposibleDesde, estanciaSeSolapa, nochesOcupadas } from "@/lib/agenda";
import { demasiadoPronto, isOpenSlot, parisParts } from "@/lib/availability";
import { creditoDelMes, mesDeParis } from "@/lib/credito";
import { rangoDe } from "@/lib/oferta";
import { bloqueaReservas, VALIDACION_DESDE, type CifrasStory } from "@/lib/validacion";

type Admin = ReturnType<typeof createAdminClient>;

export type CasaReservable = {
  id: string;
  name: string;
  email: string | null;
  owner_id: string | null;
  category_id: string | null;
};

export type Comprobacion =
  | { ok: true; creditsCost: number; venue: CasaReservable }
  | { ok: false; status: number; body: { code?: string; error: string; restante?: number } };

/**
 * Lo que tiene que cumplir una visita antes de existir. Lo usan la demanda
 * normal (/api/reservations/request) y la propuesta que una casa hace en la
 * mensajería y el storyteller acepta (migración 059), para que las dos sigan
 * las mismas reglas.
 *
 * `porLaCasa`: la fecha la eligió la propia casa, así que no se mira si cae en
 * sus franjas ni la antelación mínima (solo que no haya pasado). Todo lo demás
 * vale igual: que no pise otra visita, que al storyteller le quede crédito y
 * que no tenga una visita anterior sin entregar.
 */
export async function comprobarReserva(
  admin: Admin,
  o: { creatorId: string; venueId: string; slotStart: string; nights?: number | null; porLaCasa?: boolean }
): Promise<Comprobacion> {
  const { creatorId, venueId, slotStart } = o;
  const nights = Number(o.nights) || 0;

  // Una visita pasada sin todas sus stories y sus cifras bloquea la siguiente
  // (src/lib/validacion.ts): así las cifras llegan siempre. Sin la migración
  // 048 no se puede saber y no se bloquea.
  const { data: entregas, error: sinEntregas } = await admin
    .from("reservations")
    .select("id, status, slot_start, content_photo_paths, reach_stories")
    .eq("creator_id", creatorId)
    .in("status", ["confirmed", "completed"])
    .gte("slot_start", VALIDACION_DESDE)
    .lte("slot_start", new Date().toISOString());
  const sinEntregar = sinEntregas
    ? undefined
    : (entregas ?? []).find((r) =>
        bloqueaReservas({
          status: r.status as string,
          slot_start: r.slot_start as string,
          content_photo_paths: (r.content_photo_paths as string[] | null) ?? [],
          reach_stories: (r.reach_stories as CifrasStory[] | null) ?? null,
        })
      );
  if (sinEntregar) {
    return { ok: false, status: 409, body: { code: "pendiente", error: "Complétez d'abord votre dernière visite." } };
  }

  const { data: venue } = await admin
    .from("comercios")
    .select("id, name, email, owner_id, category_id, is_reservable, availability, blocked_slots")
    .eq("id", venueId)
    .maybeSingle();
  if (!venue || !venue.is_reservable) {
    return { ok: false, status: 404, body: { error: "Maison indisponible." } };
  }

  // Un hotel no tiene franjas de llegada: su agenda semanal describe cuándo
  // atiende, no a qué hora se puede llegar. Por fechas se mira el día de
  // llegada, las noches y que ninguna esté cerrada; por horas, la franja
  // (migración 044).
  const { data: conAgenda, error: sinAgenda } = await admin.from("comercios").select("agenda").eq("id", venue.id).maybeSingle();
  const agenda = agendaDe(sinAgenda ? null : (conAgenda as { agenda?: unknown } | null)?.agenda, venue.category_id);
  if (o.porLaCasa) {
    if (new Date(slotStart).getTime() <= Date.now()) {
      return { ok: false, status: 409, body: { code: "unavailable", error: "Cette date est passée." } };
    }
  } else {
    const abierta =
      agenda.modo === "dates"
        ? !estanciaImposibleDesde(slotStart, nights, agenda, venue.blocked_slots ?? [])
        : isOpenSlot(slotStart, venue.availability ?? [], venue.blocked_slots ?? []);
    if (!abierta) return { ok: false, status: 409, body: { code: "unavailable", error: "Créneau indisponible." } };
    if (demasiadoPronto(slotStart)) {
      return { ok: false, status: 409, body: { code: "unavailable", error: "Créneau trop proche." } };
    }
  }

  const { data: clash } = await admin
    .from("reservations")
    .select("id")
    .eq("venue_id", venue.id)
    .eq("slot_start", slotStart)
    .in("status", ["pending_review", "confirmed"])
    .limit(1)
    .maybeSingle();
  if (clash) return { ok: false, status: 409, body: { code: "taken", error: "Créneau déjà réservé." } };

  // Un hotel: que ninguna noche de la estancia pise otra ya pedida o confirmada.
  if (agenda.modo === "dates") {
    const { data: estancias } = await admin
      .from("reservations")
      .select("slot_start, nights")
      .eq("venue_id", venue.id)
      .in("status", ["pending_review", "confirmed"]);
    const ocupadas = nochesOcupadas(
      (estancias ?? [])
        .filter((r) => r.slot_start)
        .map((r) => ({ ymd: parisParts(r.slot_start as string).ymd, nights: Number(r.nights) || 1 }))
    );
    if (estanciaSeSolapa(parisParts(slotStart).ymd, nights || 1, ocupadas)) {
      return { ok: false, status: 409, body: { code: "taken", error: "Ces dates sont déjà demandées." } };
    }
  }

  // Lo que cuesta: la oferta de la casa en euros (migración 043) o, sin ella,
  // lo mínimo de su categoría.
  const { data: conOferta, error: sinOferta } = await admin.from("comercios").select("offer_eur").eq("id", venue.id).maybeSingle();
  const ofertaEur = !sinOferta ? ((conOferta as { offer_eur?: number | null } | null)?.offer_eur ?? null) : null;
  const creditsCost = ofertaEur || rangoDe(venue.category_id as string | null).min;

  // Que le quede crédito en el mes de la visita. Lo pedido y no decidido ya cuenta.
  if (creditsCost > 0) {
    const credito = await creditoDelMes(admin, creatorId, mesDeParis(slotStart));
    if (credito.mensual > 0 && creditsCost > credito.restante) {
      return {
        ok: false,
        status: 409,
        body: { code: "credit", restante: credito.restante, error: "Crédit insuffisant pour ce mois." },
      };
    }
  }

  return {
    ok: true,
    creditsCost,
    venue: {
      id: venue.id as string,
      name: venue.name as string,
      email: (venue.email as string | null) ?? null,
      owner_id: (venue.owner_id as string | null) ?? null,
      category_id: (venue.category_id as string | null) ?? null,
    },
  };
}
