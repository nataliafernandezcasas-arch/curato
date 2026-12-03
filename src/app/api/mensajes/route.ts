import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { retratoDeCada } from "@/lib/creator-portrait";
import { noLeidos, type Autor } from "@/lib/mensajeria";
import { conversacionesDe, estaCerrada, ladoDe, visitasDe, yoEn } from "@/lib/mensajeria-server";

/**
 * Las conversaciones de quien pregunta (migración 059), desde el lado que
 * diga la pantalla: ?como=casa o ?como=creador. Con ?cifra=1, solo cuántos
 * mensajes sin leer hay en las abiertas, para la barra.
 */
export async function GET(request: NextRequest) {
  try {
    const lado = ladoDe(request.nextUrl.searchParams.get("como"));
    if (!lado) return NextResponse.json({ error: "Paramètre manquant." }, { status: 400 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const admin = createAdminClient();
    const yo = await yoEn(admin, user, lado);
    if (!yo) return NextResponse.json({ conversaciones: [], n: 0 });

    const filas = await conversacionesDe(admin, yo);
    if (!filas.length) return NextResponse.json({ conversaciones: [], n: 0 });

    const ids = filas.map((c) => c.id);
    const [visitas, { data: mensajes }] = await Promise.all([
      visitasDe(admin, filas),
      admin
        .from("mensajes")
        .select("conversacion_id, autor, cuerpo, slot_start, propuesta_estado, created_at")
        .in("conversacion_id", ids)
        .order("created_at", { ascending: false })
        .limit(3000),
    ]);
    const porConv = new Map<string, { autor: Autor; cuerpo: string; slot_start: string | null; propuesta_estado: string | null; created_at: string }[]>();
    for (const m of mensajes ?? []) {
      const lista = porConv.get(m.conversacion_id as string) ?? [];
      lista.push(m as never);
      porConv.set(m.conversacion_id as string, lista);
    }

    const resumen = filas.map((c) => {
      const ms = porConv.get(c.id) ?? [];
      const leido = lado === "casa" ? c.casa_leido_at : c.creador_leido_at;
      const cerradaYa = estaCerrada(c, visitas);
      return {
        id: c.id,
        comercioId: c.comercio_id,
        creatorId: c.creator_id,
        cerrada: cerradaYa,
        ultimo: ms[0]
          ? { autor: ms[0].autor, texto: ms[0].cuerpo, propuesta: Boolean(ms[0].slot_start), at: ms[0].created_at }
          : null,
        noLeidos: noLeidos(ms, lado, leido),
        propuestaPendiente: ms.some((m) => m.propuesta_estado === "pendiente"),
      };
    });

    if (request.nextUrl.searchParams.get("cifra")) {
      return NextResponse.json({ n: resumen.filter((r) => !r.cerrada).reduce((n, r) => n + r.noLeidos, 0) });
    }

    // Quién está al otro lado: el storyteller para la casa, la casa para el storyteller.
    let otros = new Map<string, { nombre: string; foto: string | null; detalle: string | null }>();
    if (lado === "casa") {
      const { data: cs } = await admin
        .from("creators")
        .select("id, full_name, handle, portrait_urls")
        .in("id", [...new Set(filas.map((c) => c.creator_id))]);
      const retratos = await retratoDeCada(admin, (cs ?? []) as { id: string; portrait_urls: string[] | null }[]);
      otros = new Map(
        (cs ?? []).map((c) => [
          c.id as string,
          {
            nombre: (c.full_name as string | null)?.trim() || (c.handle ? `@${c.handle}` : "Storyteller"),
            foto: retratos.get(c.id as string) ?? null,
            detalle: c.handle ? `@${c.handle}` : null,
          },
        ])
      );
    } else {
      const { data: cs } = await admin
        .from("comercios")
        .select("id, name, photos, address")
        .in("id", [...new Set(filas.map((c) => c.comercio_id))]);
      otros = new Map(
        (cs ?? []).map((c) => [
          c.id as string,
          { nombre: c.name as string, foto: ((c.photos as string[] | null) ?? [])[0] ?? null, detalle: (c.address as string | null) ?? null },
        ])
      );
    }

    return NextResponse.json({
      conversaciones: resumen.map((r) => ({ ...r, otro: otros.get(lado === "casa" ? r.creatorId : r.comercioId) ?? null })),
      n: resumen.filter((r) => !r.cerrada).reduce((n, r) => n + r.noLeidos, 0),
    });
  } catch (e) {
    console.error("mensajes:", e);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}
