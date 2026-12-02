"use client";

import { useCallback, useState } from "react";
import type { Dossier } from "@/lib/storyteller-dossier";
import type { Lang } from "@/lib/i18n/translations";
import { subjectLabel } from "@/lib/photo-subjects";
import { Viewer } from "@/components/member/viewer";
import { compacto, enLetra, nombrePila, porcentaje } from "./demandes-format";

const TEXTOS = {
  fr: {
    bio: "Sa biographie",
    style: "Sa façon de photographier",
    declared: "Abonnés déclarés",
    stats: "Ses statistiques Instagram",
    statsNote: "Captures envoyées avec sa candidature : audience, villes, portée des stories.",
    quote: (s: string) => `« ${s} »`,
    numbers: "En chiffres",
    followers: "Abonnés",
    avgReach: "Portée moyenne",
    engagement: "Engagement",
    noIg: "Instagram non relié : pas de chiffres pour l'instant.",
    club: "Dans le club",
    clubVisits: (n: number) => `${enLetra(n, "fr", true)} visite${n > 1 ? "s" : ""} réalisée${n > 1 ? "s" : ""}`,
    clubReach: (x: string) => `${x} de portée moyenne par visite`,
    first: (p: string) => `Ce serait la première visite de ${p} dans le club.`,
    note: "Son mot pour vous",
    recent: "Ses dernières publications",
    shown: "Ses photographies, montrées avec son accord. À regarder, pas à reprendre.",
    viewerCaption: "À regarder, pas à reprendre.",
    failed: "Ce profil ne s'est pas chargé. Vous pouvez quand même répondre.",
  },
  en: {
    bio: "Their bio",
    style: "How they photograph",
    declared: "Declared followers",
    stats: "Their Instagram statistics",
    statsNote: "Screenshots sent with their application: audience, cities, story reach.",
    quote: (s: string) => `“${s}”`,
    numbers: "In figures",
    followers: "Followers",
    avgReach: "Average reach",
    engagement: "Engagement",
    noIg: "Instagram not connected: no figures for now.",
    club: "In the club",
    clubVisits: (n: number) => `${enLetra(n, "en", true)} visit${n > 1 ? "s" : ""} made`,
    clubReach: (x: string) => `${x} average reach per visit`,
    first: (p: string) => `This would be ${p}'s first visit in the club.`,
    note: "Their note for you",
    recent: "Latest posts",
    shown: "Their photographs, shown with their agreement. To look at, not to take.",
    viewerCaption: "To look at, not to take.",
    failed: "This profile didn't load. You can still answer.",
  },
  es: {
    bio: "Su biografía",
    style: "Su manera de fotografiar",
    declared: "Seguidores declarados",
    stats: "Sus estadísticas de Instagram",
    statsNote: "Capturas enviadas con su candidatura: audiencia, ciudades, alcance de las stories.",
    quote: (s: string) => `«${s}»`,
    numbers: "En cifras",
    followers: "Seguidores",
    avgReach: "Alcance medio",
    engagement: "Engagement",
    noIg: "Instagram sin conectar: todavía no hay cifras.",
    club: "En el club",
    clubVisits: (n: number) => `${enLetra(n, "es", true)} visita${n > 1 ? "s" : ""} hecha${n > 1 ? "s" : ""}`,
    clubReach: (x: string) => `${x} de alcance medio por visita`,
    first: (p: string) => `Sería la primera visita de ${p} en el club.`,
    note: "Su nota para ti",
    recent: "Sus últimas publicaciones",
    shown: "Sus fotografías, mostradas con su acuerdo. Para mirar, no para llevárselas.",
    viewerCaption: "Para mirar, no para llevárselas.",
    failed: "Este perfil no se cargó. Puedes responder igualmente.",
  },
};

const tarjeta = "rounded-[20px] bg-[rgba(245,239,228,0.05)] p-5 shadow-[inset_0_1px_0_rgba(245,239,228,0.10)]";
const etiqueta = "text-capitale uppercase tracking-capitale text-text-secondary";
// Mirar, no guardar: sin el menú de "guardar imagen" al mantener pulsado.
const foto = "h-full w-full select-none object-cover [-webkit-touch-callout:none]";
const sinMenu = (e: React.MouseEvent) => e.preventDefault();

function Foto({ url, onOpen }: { url: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="block aspect-[4/5] w-full overflow-hidden rounded-[20px] bg-surface-raised"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" draggable={false} onContextMenu={sinMenu} className={foto} />
    </button>
  );
}

/**
 * El perfil de quien pide venir, a la manera de Hinge: una sola persona a la
 * vez, en una tira larga donde las fotos se alternan con lo que dice de sí
 * misma y con sus cifras. La casa baja, mira, y decide con los dos botones que
 * flotan abajo (los pone MaisonDemandes, no esta pieza).
 *
 * Se reparte así para que ninguna foto quede enterrada bajo un bloque de
 * texto: retrato con el nombre encima, su frase, una foto, las cifras, otra
 * foto, su nota, el resto de fotos y, al final, sus publicaciones.
 */
export function PerfilDemanda({
  dossier,
  note,
  lang,
}: {
  dossier: Dossier | null;
  note: string | null;
  lang: Lang;
}) {
  const t = TEXTOS[lang] ?? TEXTOS.fr;
  const [visor, setVisor] = useState<number | null>(null);
  const cerrarVisor = useCallback(() => setVisor(null), []);

  if (!dossier) {
    return (
      <div className={tarjeta}>
        <p className="text-corps text-text-secondary">{t.failed}</p>
        {note && <p className="mt-fila text-corps text-text-primary">{note}</p>}
      </div>
    );
  }

  const d = dossier;
  const p = nombrePila(d.name);
  // El retrato va arriba; sin retrato, la primera de sus fotos hace de portada.
  const portada = d.portrait ?? d.portfolio[0] ?? null;
  // Sus otros retratos van con el resto de fotos, después de las de su estilo.
  const fotos = [...d.portfolio, ...d.morePortraits].filter((u) => u !== portada);
  const todas = [...(portada ? [portada] : []), ...fotos, ...d.stats];
  const enVisorStats = (j: number) => (portada ? 1 : 0) + fotos.length + j;
  const estilo = d.styleText && d.styleText !== d.bio ? d.styleText : null;
  const posts = d.recentPosts.filter((x) => x.thumbnail);

  const cifras = d.audience
    ? [
        d.audience.followers != null && { label: t.followers, value: compacto(d.audience.followers, lang) },
        d.audience.avgReach != null && { label: t.avgReach, value: compacto(d.audience.avgReach, lang) },
        d.audience.engagement != null && { label: t.engagement, value: porcentaje(d.audience.engagement, lang) },
      ].filter((c): c is { label: string; value: string } => Boolean(c))
    : [];

  // Índice de cada foto en el visor: la portada es la 0.
  const enVisor = (j: number) => (portada ? j + 1 : j);

  return (
    <div className="space-y-fila">
      {/* El nombre encima de la portada, como en Hinge: así los botones que
          flotan abajo nunca lo tapan. */}
      <div className="px-1">
        <p className="break-words text-titre uppercase tracking-titre text-text-primary">{d.name}</p>
        {(d.handle || d.categories.length > 0) && (
          <p className="mt-etiqueta text-legende text-text-secondary">
            {d.handle && (
              <a
                href={`https://instagram.com/${d.handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent transition-colors duration-200 ease-curato hover:text-text-primary"
              >
                @{d.handle}
              </a>
            )}
            {d.handle && d.categories.length > 0 && " · "}
            {d.categories.map((s) => subjectLabel(s, lang)).join(", ")}
          </p>
        )}
        {(d.cities.length > 0 || d.website) && (
          <p className="mt-etiqueta text-legende text-text-secondary">
            {d.cities.join(" · ")}
            {d.cities.length > 0 && d.website && " · "}
            {d.website && (
              <a
                href={/^https?:\/\//.test(d.website) ? d.website : `https://${d.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent transition-colors duration-200 ease-curato hover:text-text-primary"
              >
                {d.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
              </a>
            )}
          </p>
        )}
      </div>

      {portada && <Foto url={portada} onOpen={() => setVisor(0)} />}

      {d.bio && (
        <div className={tarjeta}>
          <p className={etiqueta}>{t.bio}</p>
          <p className="mt-bloque whitespace-pre-line text-corps text-text-primary">{d.bio}</p>
        </div>
      )}

      {estilo && (
        <div className={tarjeta}>
          <p className={etiqueta}>{t.style}</p>
          <p className="mt-bloque text-champ italic text-text-primary">{t.quote(estilo)}</p>
        </div>
      )}

      {fotos[0] && <Foto url={fotos[0]} onOpen={() => setVisor(enVisor(0))} />}

      <div className={tarjeta}>
        <p className={etiqueta}>{t.numbers}</p>
        {cifras.length > 0 ? (
          <div className="mt-bloque grid grid-cols-3 gap-fila">
            {cifras.map((c) => (
              <div key={c.label}>
                <p className="text-sous-titre tabular-nums text-text-primary">{c.value}</p>
                <p className="mt-etiqueta text-legende text-text-secondary">{c.label}</p>
              </div>
            ))}
          </div>
        ) : d.declaredFollowers != null ? (
          <div className="mt-bloque">
            <p className="text-sous-titre tabular-nums text-text-primary">{compacto(d.declaredFollowers, lang)}</p>
            <p className="mt-etiqueta text-legende text-text-secondary">{t.declared}</p>
          </div>
        ) : (
          <p className="mt-bloque text-corps text-text-secondary">{t.noIg}</p>
        )}
        <p className="mt-fila text-legende text-sauge-vif">
          {d.club.visits > 0
            ? `${t.clubVisits(d.club.visits)}${d.club.avgReach != null ? ` · ${t.clubReach(compacto(d.club.avgReach, lang))}` : ""}`
            : t.first(p)}
        </p>
      </div>

      {d.stats.length > 0 && (
        <div className={tarjeta}>
          <p className={etiqueta}>{t.stats}</p>
          <div className="mt-bloque grid grid-cols-3 gap-1.5">
            {d.stats.map((url, j) => (
              <button
                key={url}
                type="button"
                onClick={() => setVisor(enVisorStats(j))}
                className="block aspect-[9/16] overflow-hidden rounded-lg bg-surface-raised"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" draggable={false} onContextMenu={sinMenu} className={foto} />
              </button>
            ))}
          </div>
          <p className="mt-bloque text-legende text-text-secondary">{t.statsNote}</p>
        </div>
      )}

      {fotos[1] && <Foto url={fotos[1]} onOpen={() => setVisor(enVisor(1))} />}

      {note && (
        <div className={tarjeta}>
          <p className={etiqueta}>{t.note}</p>
          <p className="mt-bloque text-corps text-text-primary">{note}</p>
        </div>
      )}

      {fotos.slice(2).map((url, j) => (
        <Foto key={url} url={url} onOpen={() => setVisor(enVisor(j + 2))} />
      ))}

      {posts.length > 0 && (
        <div className={tarjeta}>
          <p className={etiqueta}>{t.recent}</p>
          <div className="mt-bloque grid grid-cols-3 gap-1.5">
            {posts.slice(0, 6).map((post, i) => (
              <a
                key={i}
                href={post.url ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="block aspect-square overflow-hidden rounded-lg bg-surface-raised"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.thumbnail ?? ""} alt="" className="h-full w-full object-cover" />
              </a>
            ))}
          </div>
        </div>
      )}

      {todas.length > 0 && <p className="px-1 text-legende text-text-muted">{t.shown}</p>}

      <Viewer photos={todas} index={visor} onClose={cerrarVisor} caption={t.viewerCaption} protect />
    </div>
  );
}
