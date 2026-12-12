import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPhylloAccounts, getPhylloProfile, getPhylloFeedContents, summarizeMetrics } from "@/lib/phyllo/client";
import { signPortraits } from "@/lib/creator-portrait";
import { subjectLabel } from "@/lib/photo-subjects";
import { filtroDeUsuario } from "@/lib/identidad";
import { filtroDeCasa } from "@/lib/casa";
import { puntuaciones } from "@/lib/puntuacion";
import { phylloDePrueba, seguidoresCreibles } from "@/lib/storyteller-dossier";


// Roster of signed storytellers, visible to a logged-in maison: name, handle,
// follower count, and the kind of content they make (from the onboarding survey).
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });

    const admin = createAdminClient();

    // Only a maison (active comercio) may see the roster.
    const { data: maison } = await admin
      .from("comercios")
      .select("id, name")
      .or(await filtroDeCasa(admin, user))
      .eq("stage", "activo")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!maison) return NextResponse.json({ error: "Accès réservé aux maisons." }, { status: 403 });

    // Signed / accepted creators. Prefer the roster-hidden-aware query; fall
    // back to the old shape if the column isn't there yet (migration 026 pending).
    const primary = await admin
      .from("creators")
      .select("id, full_name, handle, followers, followers_count, engagement_rate, instagram_connected, phyllo_account_id, hidden_from_roster, portrait_urls, own_bio")
      .eq("stage", "active")
      .eq("hidden_from_roster", false)
      .order("followers", { ascending: false, nullsFirst: false });
    let creators = primary.data;
    if (primary.error) {
      const fb = await admin
        .from("creators")
        .select("id, full_name, handle, followers, followers_count, engagement_rate, instagram_connected, phyllo_account_id")
        .eq("stage", "active")
        .order("followers", { ascending: false, nullsFirst: false });
      creators = fb.data as typeof primary.data;
    }

    // Only real signed creators: must have a name or an Instagram handle
    // (filters out empty/incomplete creator rows).
    const rows = (creators ?? []).filter(
      (c) => (c.full_name && c.full_name.trim()) || (c.handle && c.handle.trim())
    );
    const ids = rows.map((c) => c.id);

    // Content type from the onboarding survey (answer is a JSONB array of slugs).
    const { data: responses } = await admin
      .from("creator_survey_responses")
      .select("creator_id, answer")
      .eq("question_slug", "content_type")
      .in("creator_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

    const contentByCreator = new Map<string, string[]>();
    for (const r of responses ?? []) {
      const slugs = Array.isArray(r.answer) ? (r.answer as string[]) : [];
      contentByCreator.set(
        r.creator_id,
        slugs.map((s) => subjectLabel(s)).filter(Boolean)
      );
    }

    // Photo, bio, reach and latest posts live in Phyllo, not our DB. Fetch them
    // for connected creators in parallel; best-effort, so a slow/absent Phyllo
    // just yields no extras (the UI falls back to an initials monogram). The
    // non-connected demo creators have no Phyllo source.
    type Extra = { avatar: string | null; bio: string | null; avgReach: number | null; posts3: { url: string | null; thumbnail: string | null }[] };
    const extraById = new Map<string, Extra>();
    await Promise.all(
      rows
        .filter((c) => c.instagram_connected && c.phyllo_account_id)
        .map(async (c) => {
          try {
            const accounts = await getPhylloAccounts(c.phyllo_account_id as string);
            const account = accounts?.data?.[0];
            if (!account?.id) return;
            const [profileRes, contentsRes] = await Promise.all([
              getPhylloProfile(account.id),
              getPhylloFeedContents(account.id, 3),
            ]);
            const { metrics } = summarizeMetrics(profileRes?.data?.[0], contentsRes?.data ?? [], "");
            extraById.set(c.id as string, {
              avatar: metrics.imageUrl,
              bio: metrics.bio,
              avgReach: metrics.avgReach,
              posts3: metrics.recentPosts.slice(0, 3).map((p) => ({ url: p.url, thumbnail: p.thumbnail })),
            });
          } catch {
            /* leave extras empty */
          }
        })
    );

    // El retrato y la frase que el creador eligió (16b) mandan sobre los de
    // Instagram. El retrato vive en un bucket privado: se firman todos de una vez.
    const primerRetrato = (c: (typeof rows)[number]) => ((c.portrait_urls as string[] | null | undefined) ?? [])[0];
    const conRetrato = rows.filter((c) => primerRetrato(c));
    const firmados = await signPortraits(admin, conRetrato.map((c) => primerRetrato(c) as string));
    const retratoById = new Map(conRetrato.map((c, i) => [c.id as string, firmados[i]]));

    // Los seguidores que la tarea de cada hora lee de Instagram (migración 045).
    const { data: deInstagram, error: sinInstagram } = await admin
      .from("creators")
      .select("id, instagram_followers")
      .in("id", rows.map((c) => c.id as string));
    const igById = new Map(
      sinInstagram ? [] : (deInstagram ?? []).map((r) => [r.id as string, (r.instagram_followers as number | null) ?? null])
    );

    // La media de estrellas que las casas dieron a cada storyteller: solo la
    // ven las casas (Natalia, 2026-12-12).
    const estrellas = await puntuaciones(admin, "storytellers", rows.map((c) => c.id as string));

    const roster = rows.map((c) => {
      const er = c.engagement_rate as number | null;
      const x = extraById.get(c.id as string);
      return {
        id: c.id as string,
        name: (c.full_name as string | null) || (c.handle ? `@${c.handle}` : "—"),
        handle: (c.handle as string | null) ?? null,
        // La misma regla que el dossier: Instagram, luego Phyllo, luego el admin.
        followers: seguidoresCreibles(
          (c.followers_count as number | null) ?? null,
          (c.followers as number | null) ?? null,
          phylloDePrueba(),
          igById.get(c.id as string) ?? null
        ),
        content: contentByCreator.get(c.id) ?? [],
        igConnected: Boolean(c.instagram_connected),
        // engagement_rate is stored as a fraction (0.05 = 5%); expose the %.
        engagement: er != null ? Math.round(er * 1000) / 10 : null,
        avatar: retratoById.get(c.id as string) ?? x?.avatar ?? null,
        bio: ((c.own_bio as string | null | undefined) ?? "").trim() || x?.bio || null,
        avgReach: x?.avgReach ?? null,
        posts3: x?.posts3 ?? [],
        puntuacion: estrellas.get(c.id as string) ?? null,
      };
    });

    return NextResponse.json({ maison: maison.name, roster });
  } catch (err) {
    console.error("Maison roster error:", err);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}
