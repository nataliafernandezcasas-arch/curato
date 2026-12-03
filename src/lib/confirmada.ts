import { googleCalendarUrl, buildIcs } from "@/lib/calendar";
import { sendReservationConfirmed } from "@/lib/emails";
import { avisar, AVISOS } from "@/lib/push/avisos";

export function cuandoEnParis(d: Date) {
  return d.toLocaleString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}

/**
 * Al storyteller, cuando su visita queda confirmada: el correo con la dirección
 * y el calendario, y el aviso en el teléfono. Lo mismo si la confirma la casa
 * desde Demandes que si el storyteller acepta la fecha que la casa le propuso
 * en la mensajería (migración 059). Nunca lanza.
 */
export async function avisarVisitaConfirmada(o: {
    reservationId: string;
    maison: { name: string; address?: string | null; photos?: string[] | null };
    creator: { full_name?: string | null; email?: string | null; owner_id?: string | null } | null;
    slotStart: string;
    nights: number | null;
  partySize: number | null;
}): Promise<void> {
  const { reservationId: id, maison, creator } = o;
  const firstName = (creator?.full_name || "").split(" ")[0] || "vous";
  const start = new Date(o.slotStart);
  const end = o.nights ? new Date(start.getTime() + o.nights * 86400000) : new Date(start.getTime() + 2 * 3600000);
  const event = {
    title: `Curato · ${maison.name}`,
    start,
    end,
    location: maison.address || "",
    description: `Réservation Curato chez ${maison.name}.`,
  };

  try {
    if (creator?.email) {
      await sendReservationConfirmed({
        to: creator.email,
        firstName,
        maisonName: maison.name,
        address: maison.address ?? null,
        whenLabel: cuandoEnParis(start),
        start,
        partySize: o.partySize ?? undefined,
        coverUrl: maison.photos?.[0] ?? null,
        googleUrl: googleCalendarUrl(event),
        ics: buildIcs(event, `curato-${id}@curatocollective.com`),
      });
    }
  } catch (mailErr) {
    console.error("Confirmation email failed:", mailErr);
  }

  // Y en el teléfono, si lo tiene. El correo llega igual.
  await avisar(
    { ownerId: creator?.owner_id ?? null, email: creator?.email ?? null },
    AVISOS.visitaConfirmada(maison.name, cuandoEnParis(start), id)
  );
}
