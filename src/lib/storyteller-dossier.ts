import type { createAdminClient } from "@/lib/supabase/admin";
import { getPhylloAccounts, getPhylloProfile, getPhylloFeedContents, summarizeMetrics } from "@/lib/phyllo/client";
import { firmarFotos, fotosElegidas, signPortraits } from "@/lib/creator-portrait";
import { SUBJECT_QUESTION } from "@/lib/photo-subjects";
import { firmarRecientes, type PublicacionGuardada } from "@/lib/instagram-recientes";
import { graphConfigurado } from "@/lib/instagram-graph";
import { PORTFOLIO_BUCKET, PORTFOLIO_SIGNED_URL_SECONDS } from "@/lib/candidature-portfolio";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Todo lo que una maison puede saber de un storyteller, en el orden en que lo
 * lee: quién es, cómo fotografía, qué hizo en otras casas del club y, al final,
 * sus cifras.
 *
 * Lo usan el dossier de una demanda y la ficha del roster, que son la misma
 * pieza (entrega 4, 10 duodecies): si cada una armara lo suyo, en seis meses
 * una tendría el portafolio y la otra no.
 */
export type Dossier = {
  id: string;
  name: string;
  handle: string | null;
  /**
   * Lo que fotografía, como claves (photo-subjects.ts) y no como etiquetas:
   * quien lo pinta las traduce al idioma de quien mira.
   */
  categories: string[];
  /** El retrato que eligió el creador; si no eligió ninguno, el de Instagram. */
  portrait: string | null;
  /** Su frase sobre cómo fotografía: la bio propia, o la de su candidatura. */
  phrase: string | null;
  /**
   * Sus fotografías, seis como máximo, firmadas por una hora: las que eligió en
   * su perfil (16b, migración 036) o, mientras no las toque, las de su
   * candidatura. La casa las mira, no las descarga.
   */
  portfolio: string[];
  /**
   * Su recorrido en el club, **agregado y sin nombres de casas**: las CGU
   * tratan como confidencial lo que pasa en otro miembro.
   */
  club: { visits: number; avgReach: number | null };
  /** null si no conectó Instagram: sin Phyllo no hay cifras que enseñar. */
  audience: { followers: number | null; avgReach: number | null; engagement: number | null } | null;
  recentPosts: { url: string | null; thumbnail: string | null }[];
  /** Lo que escribió en su perfil, entero (own_bio). */
  bio: string | null;
  /** Cómo describe su manera de fotografiar, en su candidatura (photo_style). */
  styleText: string | null;
  /** Las ciudades donde está basado: las de su ficha, o las de su candidatura. */
  cities: string[];
  website: string | null;
  /** Los seguidores que declaró (ficha del admin o candidatura), sin Instagram conectado. */
  declaredFollowers: number | null;
  /** Sus otros retratos, firmados, después del primero. */
  morePortraits: string[];
  /**
   * Las capturas de sus estadísticas de Instagram que mandó con la candidatura
   * (audiencia, ciudades, alcance de stories), firmadas por una hora. La casa
   * las ve para decidir (Natalia, 2026-12-02): antes eran solo para el admin.
   */
  stats: string[];
};

// Phyllo es lento a veces. Una lista de demandas no puede esperar a la cuenta
// más lenta de Instagram: pasado este tiempo, esa persona sale sin cifras.
const PHYLLO_TIMEOUT_MS = 6000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

type PhylloExtra = {
  imageUrl: string | null;
  followers: number | null;
  avgReach: number | null;
  engagement: number | null;
  recentPosts: { url: string | null; thumbnail: string | null }[];
};

async function phylloExtra(phylloAccountId: string): Promise<PhylloExtra | null> {
  try {
    const accounts = await getPhylloAccounts(phylloAccountId);
    const account = accounts?.data?.[0];
    if (!account?.id) return null;
    const [profileRes, contentsRes] = await Promise.all([
      getPhylloProfile(account.id),
      getPhylloFeedContents(account.id, 6),
    ]);
    const { metrics } = summarizeMetrics(profileRes?.data?.[0] ?? profileRes, contentsRes?.data ?? [], new Date().toISOString());
    return {
      imageUrl: metrics.imageUrl,
      followers: metrics.followers,
      avgReach: metrics.avgReach,
      engagement: metrics.engagementPct,
      recentPosts: metrics.recentPosts.slice(0, 6).map((p) => ({ url: p.url, thumbnail: p.thumbnail })),
    };
  } catch {
    return null;
  }
}

/**
 * Phyllo en pruebas (Staging): mientras Curato no tenga el plan de producción,
 * sus cifras no son las de la cuenta real (85 seguidores para una de 71 000).
 */
export function phylloDePrueba(url = process.env.PHYLLO_API_URL): boolean {
  return !url || /staging|sandbox/i.test(url);
}

/**
 * La cifra de seguidores que se enseña.
 *
 * Primero la de Instagram, que la tarea de cada hora lee con la API oficial.
 * Si no hay (cuenta personal, o la API sin configurar):
 * Con Phyllo en pruebas manda la del admin (la ficha del storyteller, campo
 * «Abonnés»). Con Phyllo de verdad, la suya, salvo que sea mucho menor que la
 * del admin: es la misma regla que aplica la sincronización al guardarla.
 */
export function seguidoresCreibles(
  dePhyllo: number | null,
  declarados: number | null,
  deprueba = phylloDePrueba(),
  deInstagram: number | null = null
): number | null {
  // La de Instagram, leída cada día por la API oficial, manda sobre todas.
  if (deInstagram != null) return deInstagram;
  if (deprueba && declarados) return declarados;
  if (dePhyllo == null) return declarados ?? null;
  if (declarados && dePhyllo < declarados * 0.3) return declarados;
  return dePhyllo;
}

/** Los dossiers de varios storytellers a la vez, para no hacer una ronda por persona. */
export async function buildDossiers(admin: Admin, creatorIds: string[]): Promise<Map<string, Dossier>> {
  const out = new Map<string, Dossier>();
  const ids = [...new Set(creatorIds)].filter(Boolean);
  if (ids.length === 0) return out;

  const COLUMNAS =
    "id, full_name, handle, email, followers, followers_count, engagement_rate, instagram_connected, phyllo_account_id, portrait_urls, own_bio, cities";
  // style_paths llega con la migración 036: sin ella, el dossier sigue con las
  // fotos de la candidatura en vez de romperse.
  const conEstilo = await admin.from("creators").select(`${COLUMNAS}, style_paths`).in("id", ids);
  const { data: creators } = conEstilo.error ? await admin.from("creators").select(COLUMNAS).in("id", ids) : conEstilo;
  const rows = (creators ?? []) as Array<Record<string, unknown> & { id: string }>;

  const [survey, visits, applications, phyllo] = await Promise.all([
    admin
      .from("creator_survey_responses")
      .select("creator_id, answer")
      .eq("question_slug", SUBJECT_QUESTION)
      .in("creator_id", ids),
    // Solo visitas terminadas, y solo la cifra: nada que diga en qué casa fue.
    admin.from("reservations").select("creator_id, reach_accounts").eq("status", "completed").in("creator_id", ids),
    // La candidatura se enlaza por el correo: es lo único que comparten. Solo
    // las de estas personas, y la más reciente primero.
    (async () => {
      const correos = [
        ...new Set(rows.map((c) => ((c.email as string | null) || "").trim().toLowerCase()).filter(Boolean)),
      ];
      if (correos.length === 0) return { data: [] as Record<string, unknown>[] };
      const base = "email, portfolio_paths, photo_style, website, followers, cities, created_at";
      // stats_paths llega con la migración 058: sin ella, sin capturas.
      const conStats = await admin
        .from("applications")
        .select(`${base}, stats_paths`)
        .in("email", correos)
        .order("created_at", { ascending: false });
      if (!conStats.error) return { data: (conStats.data ?? []) as Record<string, unknown>[] };
      const sin = await admin.from("applications").select(base).in("email", correos).order("created_at", { ascending: false });
      return { data: (sin.data ?? []) as Record<string, unknown>[] };
    })(),
    Promise.all(
      rows.map(async (c) => {
        if (!c.instagram_connected || !c.phyllo_account_id) return [c.id as string, null] as const;
        // Con la API de Instagram, las cifras y las fotos ya están guardadas:
        // no se espera a Phyllo al abrir un perfil.
        if (graphConfigurado()) return [c.id as string, null] as const;
        return [c.id as string, await withTimeout(phylloExtra(c.phyllo_account_id as string), PHYLLO_TIMEOUT_MS)] as const;
      })
    ),
  ]);

  // Lo que la tarea de cada hora guarda de Instagram (migración 045): las
  // últimas publicaciones y los seguidores. Aparte y tolerante: sin las
  // columnas, se usa lo que Phyllo devuelva en directo, si llega.
  const guardadas = new Map<string, { posts: PublicacionGuardada[]; followers: number | null }>();
  const conInstagram = await admin.from("creators").select("id, instagram_posts, instagram_followers").in("id", ids);
  if (!conInstagram.error) {
    for (const r of conInstagram.data ?? []) {
      guardadas.set(r.id as string, {
        posts: Array.isArray(r.instagram_posts) ? (r.instagram_posts as PublicacionGuardada[]) : [],
        followers: (r.instagram_followers as number | null) ?? null,
      });
    }
  }

  const categoriesById = new Map<string, string[]>();
  for (const r of survey.data ?? []) {
    const slugs = Array.isArray(r.answer) ? (r.answer as string[]) : [];
    categoriesById.set(r.creator_id, slugs.filter((s) => typeof s === "string" && s.length > 0));
  }

  const clubById = new Map<string, { visits: number; reachSum: number; reachCount: number }>();
  for (const v of visits.data ?? []) {
    const acc = clubById.get(v.creator_id) ?? { visits: 0, reachSum: 0, reachCount: 0 };
    acc.visits += 1;
    if (v.reach_accounts != null) {
      acc.reachSum += v.reach_accounts;
      acc.reachCount += 1;
    }
    clubById.set(v.creator_id, acc);
  }

  // De cada correo, el dato más reciente que haya de cada cosa: alguien puede
  // haber candidatado dos veces, una con fotos y otra sin ellas.
  type App = {
    paths: string[];
    style: string | null;
    website: string | null;
    followers: number | null;
    cities: string[];
    stats: string[];
  };
  const appByEmail = new Map<string, App>();
  for (const a of applications.data ?? []) {
    const key = ((a.email as string | null) || "").trim().toLowerCase();
    if (!key) continue;
    const prev = appByEmail.get(key) ?? { paths: [], style: null, website: null, followers: null, cities: [], stats: [] };
    const lista = (v: unknown) => (Array.isArray(v) ? (v as string[]).filter((x) => typeof x === "string" && x) : []);
    appByEmail.set(key, {
      paths: prev.paths.length ? prev.paths : lista(a.portfolio_paths),
      style: prev.style ?? ((a.photo_style as string | null)?.trim() || null),
      website: prev.website ?? ((a.website as string | null)?.trim() || null),
      followers: prev.followers ?? ((a.followers as number | null) ?? null),
      cities: prev.cities.length ? prev.cities : lista(a.cities),
      stats: prev.stats.length ? prev.stats : lista(a.stats_paths),
    });
  }

  const phylloById = new Map(phyllo);

  await Promise.all(
    rows.map(async (c) => {
      const id = c.id as string;
      const app = appByEmail.get(((c.email as string | null) || "").trim().toLowerCase());
      const claves = fotosElegidas(c.style_paths as string[] | null | undefined, app?.paths ?? []);
      const portfolio = (await firmarFotos(admin, claves)).filter((u): u is string => Boolean(u));

      const x = phylloById.get(id) ?? null;
      const connected = Boolean(c.instagram_connected && c.phyllo_account_id);
      const er = c.engagement_rate as number | null;
      const club = clubById.get(id);
      const portraits = (c.portrait_urls as string[] | null) ?? [];
      const ownBio = ((c.own_bio as string | null) ?? "").trim();
      // El retrato propio (16b) vive en un bucket privado: se firma cada vez
      // que se enseña. Si falla, la casa ve la foto de Instagram.
      const [[retrato, ...otrosRetratos], stats] = await Promise.all([
        portraits.length ? signPortraits(admin, portraits.slice(0, 4)) : Promise.resolve([null]),
        app?.stats.length
          ? admin.storage
              .from(PORTFOLIO_BUCKET)
              .createSignedUrls(app.stats, PORTFOLIO_SIGNED_URL_SECONDS)
              .then((r) => (r.data ?? []).map((x) => x.signedUrl).filter((u): u is string => Boolean(u)))
          : Promise.resolve([] as string[]),
      ]);
      const ciudadesFicha = Array.isArray(c.cities) ? (c.cities as string[]) : [];
      // Las guardadas primero: no caducan y no dependen de que Phyllo llegue a tiempo.
      const propias = guardadas.get(id)?.posts ?? [];
      const recientes = propias.length ? await firmarRecientes(admin, propias) : (x?.recentPosts ?? []);

      out.set(id, {
        id,
        name: (c.full_name as string | null)?.trim() || (c.handle ? `@${c.handle}` : ""),
        handle: (c.handle as string | null) ?? null,
        categories: categoriesById.get(id) ?? [],
        portrait: retrato ?? x?.imageUrl ?? null,
        phrase: ownBio || app?.style?.trim() || null,
        portfolio,
        club: {
          visits: club?.visits ?? 0,
          avgReach: club && club.reachCount > 0 ? Math.round(club.reachSum / club.reachCount) : null,
        },
        audience: connected || guardadas.get(id)?.followers != null
          ? {
              followers: seguidoresCreibles(
                x?.followers ?? (c.followers_count as number | null) ?? null,
                c.followers as number | null,
                phylloDePrueba(),
                guardadas.get(id)?.followers ?? null
              ),
              avgReach: x?.avgReach ?? null,
              // engagement_rate se guarda como fracción (0.05 = 5 %).
              engagement: x?.engagement ?? (er != null ? Math.round(er * 1000) / 10 : null),
            }
          : null,
        recentPosts: recientes,
        bio: ownBio || null,
        styleText: app?.style ?? null,
        cities: ciudadesFicha.length ? ciudadesFicha : (app?.cities ?? []),
        website: app?.website ?? null,
        declaredFollowers: (c.followers as number | null) ?? app?.followers ?? null,
        morePortraits: otrosRetratos.filter((u): u is string => Boolean(u)),
        stats,
      });
    })
  );

  return out;
}
