import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { filtroDeUsuario } from "@/lib/identidad";
import { firmarInforme, leerInforme } from "@/lib/enlace-informe";
import { informeCreador, pdfInformeCreador } from "@/lib/informe-creador";
import type { Lang } from "@/lib/i18n/translations";

/**
 * El informe de un mes del storyteller, en PDF (Natalia, 2026-12-12).
 *
 * Dos formas de entrar, como el de las casas: la sesión, o el enlace firmado
 * (?t=), porque en la app el PDF se abre en Safari, que no tiene la sesión.
 * Con ?enlace=1 y sesión devuelve ese enlace firmado en vez del PDF.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const mes = q.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(mes)) return NextResponse.json({ error: "Mois invalide." }, { status: 400 });
  const lang = (["fr", "en", "es"].includes(q.get("lang") ?? "") ? q.get("lang") : "fr") as Lang;
  const admin = createAdminClient();

  let creatorId: string | null = null;
  const token = q.get("t");
  if (token) {
    const id = leerInforme(token, mes);
    creatorId = id?.startsWith("creador:") ? id.slice("creador:".length) : null;
    if (!creatorId) return NextResponse.json({ error: "Lien expiré." }, { status: 401 });
  } else {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    const { data } = await admin
      .from("creators")
      .select("id")
      .or(filtroDeUsuario(user))
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    creatorId = (data?.id as string | undefined) ?? null;
    if (!creatorId) return NextResponse.json({ error: "Accès réservé aux storytellers." }, { status: 403 });
    if (q.get("enlace") === "1") {
      const url = new URL("/api/storyteller/informe", request.url);
      url.searchParams.set("month", mes);
      url.searchParams.set("lang", lang);
      url.searchParams.set("t", firmarInforme(`creador:${creatorId}`, mes));
      return NextResponse.json({ url: url.pathname + url.search });
    }
  }

  const d = await informeCreador(admin, creatorId, mes);
  if (!d) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const { bytes, archivo } = await pdfInformeCreador(d, lang);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${archivo}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
