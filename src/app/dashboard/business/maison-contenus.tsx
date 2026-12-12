"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n/LanguageContext";
import type { Lang } from "@/lib/i18n/translations";
import { Section } from "@/components/member/section";
import { Rise, Photo } from "@/components/member/motion";
import { Viewer } from "@/components/member/viewer";
import { Medio } from "@/components/member/medio";
import { esVideo } from "@/lib/medio";
import { CaretRight, DownloadSimple } from "@/components/member/iconos";

type Visita = {
  id: string;
  creatorId: string;
  name: string;
  handle: string | null;
  date: string;
  rightsExpiresAt: string | null;
  vigente: boolean;
  diasQuedan: number;
  total: number;
  fotos: { url: string; download: string; cifras: { views: number | null; accounts: number | null; interactions: number | null } | null }[];
};

const num = (n: number | null, lang: Lang) => (n == null ? "–" : new Intl.NumberFormat(lang, { notation: "compact", maximumFractionDigits: 1 }).format(n));

const T: Record<Lang, {
  titulo: string;
  hint: string;
  todos: string;
  cifras: (c: { views: number | null; accounts: number | null; interactions: number | null }, lang: Lang) => string;
  sinCifras: string;
  vacio: string;
  quedan: (d: number) => string;
  hasta: (f: string) => string;
  terminada: (n: number) => string;
  descargar: string;
}> = {
  fr: {
    titulo: "Vos contenus",
    hint: "Toutes les photos de vos visites, en haute définition. Elles sont exclusives 90 jours après chaque visite ; ensuite, elles restent au storyteller.",
    todos: "Tous les storytellers",
    cifras: (c, l) => `${num(c.views, l)} vues · ${num(c.accounts, l)} comptes atteints · ${num(c.interactions, l)} interactions`,
    sinCifras: "Les chiffres de cette story arrivent bientôt.",
    vacio: "Aucune photo pour l'instant. Elles arrivent après chaque visite.",
    quedan: (d) => (d <= 1 ? "Exclusivité : dernier jour" : `Exclusivité : encore ${d} jours`),
    hasta: (f) => `Exclusives jusqu'au ${f}`,
    terminada: (n) => `Exclusivité terminée · ${n} ${n > 1 ? "photos" : "photo"}`,
    descargar: "Télécharger",
  },
  en: {
    titulo: "Your content",
    hint: "All the photos from your visits, in high definition. They're exclusive for 90 days after each visit; after that, they stay with the storyteller.",
    todos: "All storytellers",
    cifras: (c, l) => `${num(c.views, l)} views · ${num(c.accounts, l)} accounts reached · ${num(c.interactions, l)} interactions`,
    sinCifras: "This story's figures are on their way.",
    vacio: "No photos yet. They arrive after each visit.",
    quedan: (d) => (d <= 1 ? "Exclusivity: last day" : `Exclusivity: ${d} days left`),
    hasta: (f) => `Exclusive until ${f}`,
    terminada: (n) => `Exclusivity ended · ${n} ${n > 1 ? "photos" : "photo"}`,
    descargar: "Download",
  },
  es: {
    titulo: "Tu contenido",
    hint: "Todas las fotos de tus visitas, en alta definición. Son exclusivas durante 90 días tras cada visita; después, quedan para el storyteller.",
    todos: "Todos los storytellers",
    cifras: (c, l) => `${num(c.views, l)} vistas · ${num(c.accounts, l)} cuentas alcanzadas · ${num(c.interactions, l)} interacciones`,
    sinCifras: "Las cifras de esta story llegan pronto.",
    vacio: "Todavía no hay fotos. Llegan después de cada visita.",
    quedan: (d) => (d <= 1 ? "Exclusividad: último día" : `Exclusividad: quedan ${d} días`),
    hasta: (f) => `Exclusivas hasta el ${f}`,
    terminada: (n) => `Exclusividad terminada · ${n} ${n > 1 ? "fotos" : "foto"}`,
    descargar: "Descargar",
  },
};

/**
 * La biblioteca de contenido de la casa: todas las fotos del último año, por
 * storyteller y por fecha, con cuánto les queda de exclusividad.
 */
export default function MaisonContenus() {
  const { lang } = useLang();
  const t = T[lang] ?? T.fr;
  const [visitas, setVisitas] = useState<Visita[] | null>(null);
  const [quien, setQuien] = useState<string>("todos");
  const [visor, setVisor] = useState<{ fotos: string[]; pies: string[]; i: number } | null>(null);

  useEffect(() => {
    fetch("/api/maison/contenus")
      .then((r) => r.json())
      .then((d) => setVisitas(d.visitas ?? []))
      .catch(() => setVisitas([]));
  }, []);

  const storytellers = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of visitas ?? []) if (!m.has(v.creatorId)) m.set(v.creatorId, v.name);
    return [...m.entries()];
  }, [visitas]);

  if (!visitas) return <div className="h-64 animate-pulse bg-border [animation-duration:1.6s]" />;

  const lista = visitas.filter((v) => quien === "todos" || v.creatorId === quien);
  // Un bloque por storyteller (Natalia, 2026-12-12), con sus visitas por fecha,
  // la más reciente primero: antes salía el mismo nombre una vez por visita.
  const porCreador: { id: string; name: string; handle: string | null; visitas: Visita[] }[] = [];
  for (const v of lista) {
    const g = porCreador.find((x) => x.id === v.creatorId);
    if (g) g.visitas.push(v);
    else porCreador.push({ id: v.creatorId, name: v.name, handle: v.handle, visitas: [v] });
  }
  const fecha = (iso: string, conAnio = false) =>
    new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long", ...(conAnio ? { year: "numeric" } : {}), timeZone: "Europe/Paris" });

  return (
    <Section title={t.titulo} hint={t.hint}>
      {visitas.length === 0 ? (
        <p className="py-respiro text-center text-corps text-text-secondary">{t.vacio}</p>
      ) : (
        <>
          <div className="mb-seccion flex flex-wrap items-center gap-bloque">
            <select
              value={quien}
              onChange={(e) => setQuien(e.target.value)}
              aria-label={t.todos}
              className="min-h-11 rounded-full border border-border bg-transparent px-4 text-champ text-text-primary"
            >
              <option value="todos">{t.todos}</option>
              {storytellers.map(([id, nombre]) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-seccion">
            {porCreador.map((g, k) => (
              <Rise key={g.id} index={Math.min(k, 6)}>
                <section>
                  <p className="truncate font-titulo text-sous-titre text-text-primary">{g.name}</p>
                  {g.handle && <p className="text-legende text-text-secondary">@{g.handle}</p>}
                  <div className="mt-fila space-y-rango">
                    {g.visitas.map((v) => {
                      const dias = v.diasQuedan;
                      return (
                        <div key={v.id}>
                          {/* La visita se abre entera: quién vino, su perfil y la valoración. */}
                          <Link
                            href={`/dashboard/business/calendrier/${v.id}`}
                            className="group flex min-h-11 items-center justify-between gap-fila"
                          >
                            <span className="text-corps text-text-primary group-hover:text-accent">{fecha(v.date, true)}</span>
                            <CaretRight size={16} className="shrink-0 text-accent" />
                          </Link>
                          {v.vigente && v.rightsExpiresAt ? (
                            <p className={`text-legende ${dias <= 14 ? "text-copper-vif" : "text-sauge-vif"}`}>
                              {dias <= 14 ? t.quedan(dias) : t.hasta(fecha(v.rightsExpiresAt))}
                            </p>
                          ) : (
                            <p className="text-legende text-text-muted">{t.terminada(v.total)}</p>
                          )}
                          {v.fotos.length > 0 && (
                            <div className="mt-fila grid grid-cols-3 gap-bloque sm:grid-cols-4">
                              {v.fotos.map((f, i) => (
                                <div key={f.url} className="relative">
                                  {/* Al tocarla se abre grande, con las cifras de esa story. */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVisor({
                                        fotos: v.fotos.map((x) => x.url),
                                        pies: v.fotos.map((x) => (x.cifras ? t.cifras(x.cifras, lang) : t.sinCifras)),
                                        i,
                                      })
                                    }
                                    className="block w-full"
                                  >
                                    {esVideo(f.url) ? <Medio url={f.url} className="aspect-square" /> : <Photo src={f.url} className="aspect-square" />}
                                  </button>
                                  <a
                                    href={f.download}
                                    target="_blank"
                                    rel="noopener"
                                    aria-label={`${t.descargar} · ${v.name}`}
                                    className="absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur"
                                  >
                                    <DownloadSimple size={16} />
                                  </a>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </Rise>
            ))}
          </div>
          <Viewer photos={visor?.fotos ?? []} captions={visor?.pies} index={visor?.i ?? null} onClose={() => setVisor(null)} />
        </>
      )}
    </Section>
  );
}
