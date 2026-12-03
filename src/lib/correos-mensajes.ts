import type { createAdminClient } from "@/lib/supabase/admin";
import { sendMensajeSinLeer } from "@/lib/emails";
import { esCorreoDePrueba } from "@/lib/recordatorios";
import { CORREO_TRAS_H } from "@/lib/mensajeria";
import { destinosDeCasa, RUTA_CHAT } from "@/lib/mensajeria-server";

type Admin = ReturnType<typeof createAdminClient>;

const SITE = "https://www.curatocollective.com";
// Más allá de esto, un mensaje sin leer ya no manda correo: llegaría tarde.
const VENTANA_H = 72;

/**
 * Un correo por los mensajes que llevan CORREO_TRAS_H horas sin leer
 * (Natalia, 2026-12-03: aviso al teléfono siempre, correo solo si no se lee).
 * Uno por conversación y tanda: cada mensaje se marca al enviarlo, así que el
 * siguiente correo solo sale si llegan mensajes nuevos. Lo llama la tarea de
 * cada hora (/api/cron/recordatorios). Devuelve cuántos correos salieron.
 */
export async function correosDeMensajes(admin: Admin, ahora: Date): Promise<number> {
  const { data: pendientes, error } = await admin
    .from("mensajes")
    .select("id, conversacion_id, autor, cuerpo, slot_start, created_at")
    .is("correo_at", null)
    .in("autor", ["casa", "creador"])
    .lte("created_at", new Date(ahora.getTime() - CORREO_TRAS_H * 3600000).toISOString())
    .gte("created_at", new Date(ahora.getTime() - VENTANA_H * 3600000).toISOString())
    .order("created_at", { ascending: true })
    .limit(500);
  // Sin la migración 059 no hay nada que mandar.
  if (error || !pendientes?.length) return 0;

  const convIds = [...new Set(pendientes.map((m) => m.conversacion_id as string))];
  const { data: convs } = await admin
    .from("conversaciones")
    .select("id, comercio_id, creator_id, casa_leido_at, creador_leido_at")
    .in("id", convIds);
  const porId = new Map((convs ?? []).map((c) => [c.id as string, c]));

  let enviados = 0;
  const marcar: string[] = [];
  for (const convId of convIds) {
    const c = porId.get(convId);
    const ms = pendientes.filter((m) => m.conversacion_id === convId);
    marcar.push(...ms.map((m) => m.id as string));
    if (!c) continue;

    // Para cada lado, lo que le escribió el otro y aún no ha leído.
    for (const para of ["casa", "creador"] as const) {
      const leido = para === "casa" ? c.casa_leido_at : c.creador_leido_at;
      const suyos = ms.filter(
        (m) => m.autor !== para && (!leido || new Date(m.created_at as string) > new Date(leido as string))
      );
      if (!suyos.length) continue;
      const ultimo = suyos[suyos.length - 1];
      const extracto = ((ultimo.cuerpo as string) || (ultimo.slot_start ? "Une proposition de date." : "")).slice(0, 180);

      try {
        if (para === "creador") {
          const [{ data: cr }, { data: casa }] = await Promise.all([
            admin.from("creators").select("full_name, email, is_test").eq("id", c.creator_id).maybeSingle(),
            admin.from("comercios").select("name").eq("id", c.comercio_id).maybeSingle(),
          ]);
          if (!cr?.email || cr.is_test || esCorreoDePrueba(cr.email as string)) continue;
          await sendMensajeSinLeer(cr.email as string, {
            nombre: (cr.full_name as string | null) ?? "",
            de: (casa?.name as string) ?? "La maison",
            extracto,
            cuantos: suyos.length,
            url: `${SITE}${RUTA_CHAT.creador(convId)}`,
          });
          enviados++;
        } else {
          const [{ data: casa }, { data: cr }] = await Promise.all([
            admin.from("comercios").select("id, name, email, owner_id").eq("id", c.comercio_id).maybeSingle(),
            admin.from("creators").select("full_name, handle").eq("id", c.creator_id).maybeSingle(),
          ]);
          if (!casa) continue;
          // Al correo de la casa y a los de su equipo que tengan correo.
          const correos = new Set<string>();
          for (const d of await destinosDeCasa(admin, casa as { id: string; email: string | null; owner_id: string | null })) {
            if (d.email && !esCorreoDePrueba(d.email)) correos.add(d.email.trim().toLowerCase());
          }
          for (const to of correos) {
            await sendMensajeSinLeer(to, {
              nombre: "",
              de: (cr?.full_name as string | null)?.trim() || (cr?.handle ? `@${cr.handle}` : "Un storyteller"),
              extracto,
              cuantos: suyos.length,
              url: `${SITE}${RUTA_CHAT.casa(convId)}`,
            });
            enviados++;
          }
        }
      } catch (e) {
        console.error("[curato] correo de mensaje no enviado:", e);
      }
    }
  }

  if (marcar.length) await admin.from("mensajes").update({ correo_at: ahora.toISOString() }).in("id", marcar);
  return enviados;
}
