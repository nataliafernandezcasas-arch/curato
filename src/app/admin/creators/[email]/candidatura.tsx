import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PORTFOLIO_BUCKET, PORTFOLIO_SIGNED_URL_SECONDS } from "@/lib/candidature-portfolio";

/**
 * Lo que la persona envió al candidatar, dentro de su ficha (Natalia,
 * 2026-12-12): antes había que buscar la candidatura aparte.
 */
export async function Candidatura({ supabase, email }: { supabase: SupabaseClient; email: string }) {
  const { data: app } = await supabase
    .from("applications")
    .select("id, created_at, message, website, instagram, followers, cities, heard_from, photo_style, portfolio_paths, stats_paths")
    .eq("type", "creator")
    .ilike("email", email)
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!app) return null;

  const firmar = async (paths: string[] | null) => {
    if (!paths?.length) return [] as string[];
    const { data } = await supabase.storage.from(PORTFOLIO_BUCKET).createSignedUrls(paths, PORTFOLIO_SIGNED_URL_SECONDS);
    return (data ?? []).map((e) => e.signedUrl).filter((u): u is string => Boolean(u));
  };
  const [portfolio, capturas] = await Promise.all([firmar(app.portfolio_paths), firmar(app.stats_paths)]);

  const datos: Array<[string, string | null]> = [
    ["Envoyée le", new Date(app.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })],
    ["Instagram", app.instagram ? `@${String(app.instagram).replace(/^@/, "")}` : null],
    ["Abonnés déclarés", app.followers != null ? Number(app.followers).toLocaleString("fr-FR") : null],
    ["Villes", Array.isArray(app.cities) && app.cities.length ? (app.cities as string[]).join(", ") : null],
    ["Site", app.website ? String(app.website).replace(/^https?:\/\//, "") : null],
    ["Nous a connus par", app.heard_from],
  ];

  return (
    <section className="caja-cristal mb-rango rounded-[20px] p-fila md:p-rango">
      <div className="mb-fila flex items-baseline justify-between gap-fila">
        <p className="text-capitale uppercase tracking-capitale text-accent">Sa candidature</p>
        <Link href={`/admin/applications/${app.id}`} className="text-legende text-text-secondary underline underline-offset-4 hover:text-accent">
          Ouvrir
        </Link>
      </div>

      <dl className="divide-y divide-[rgba(245,239,228,0.1)]">
        {datos
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-fila py-bloque">
              <dt className="shrink-0 text-legende text-text-secondary">{k}</dt>
              <dd className="min-w-0 break-words text-right text-corps text-text-primary">{v}</dd>
            </div>
          ))}
      </dl>

      {app.photo_style && (
        <div className="mt-fila">
          <p className="mb-bloque text-capitale uppercase tracking-capitale text-text-secondary">Sa façon de photographier</p>
          <p className="text-corps text-text-primary">{app.photo_style}</p>
        </div>
      )}

      {app.message && (
        <div className="mt-fila">
          <p className="mb-bloque text-capitale uppercase tracking-capitale text-text-secondary">Son message</p>
          <p className="text-corps italic text-text-primary">« {app.message} »</p>
        </div>
      )}

      {portfolio.length > 0 && (
        <div className="mt-fila">
          <p className="mb-bloque text-capitale uppercase tracking-capitale text-text-secondary">Portfolio · {portfolio.length}</p>
          <div className="grid grid-cols-3 gap-2">
            {portfolio.map((u) => (
              <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="aspect-[4/5] w-full rounded-[12px] object-cover" />
              </a>
            ))}
          </div>
        </div>
      )}

      {capturas.length > 0 && (
        <div className="mt-fila">
          <p className="mb-bloque text-capitale uppercase tracking-capitale text-text-secondary">Statistiques Instagram</p>
          <div className="grid grid-cols-3 gap-2">
            {capturas.map((u) => (
              <a key={u} href={u} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt="" className="aspect-[9/16] w-full rounded-[12px] object-cover" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
