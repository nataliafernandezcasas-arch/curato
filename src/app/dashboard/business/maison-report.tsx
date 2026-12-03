"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n/LanguageContext";
import type { Lang } from "@/lib/i18n/translations";
import { Row } from "@/components/member/row";
import { Section } from "@/components/member/section";
import { Rise, Photo } from "@/components/member/motion";
import { Viewer } from "@/components/member/viewer";
import { Retrato } from "@/components/member/retrato";
import { CaretLeft, CaretRight, DownloadSimple } from "@/components/member/iconos";

type Foto = { url: string; download: string };
type Storyteller = {
  id: string;
  creatorId: string;
  name: string;
  handle: string | null;
  portrait: string | null;
  followers: number | null;
  date: string;
  accounts: number | null;
  views: number | null;
  interactions: number | null;
  engagement: number | null;
  rightsExpiresAt: string | null;
  photos: Foto[];
};
type Informe = {
  month: string;
  pdfToken?: string;
  visits: number;
  guaranteed: number;
  belowMinimum: boolean;
  reach: { accounts: number; views: number; interactions: number; engagement: number | null; declared: number };
  evolution: { month: string; visits: number; accounts: number; views: number }[];
  storytellers: Storyteller[];
  gallery: (Foto & { name: string; until: string | null })[];
};

const TEXTOS: Record<
  Lang,
  {
    kicker: string;
    visitsOf: (n: number) => string;
    below: (n: number) => string;
    belowSoFar: (n: number) => string;
    loadFail: string;
    pending: (n: number) => string;
    empty: string;
    previous: string;
    next: string;
    accounts: string;
    views: string;
    interactions: string;
    engagement: string;
    evolution: string;
    evolutionHint: string;
    monthLabel: (m: string, n: number) => string;
    storytellers: string;
    followers: (x: string) => string;
    exclusiveUntil: (d: string) => string;
    photos: string;
    photosHint: string;
    download: string;
    rate: string;
    share: string;
    shareHint: string;
    invite: string;
    inviting: string;
    invited: string;
    inviteHint: string;
  }
> = {
  fr: {
    kicker: "Rapport mensuel",
    visitsOf: (n) => `visites sur les ${n} garanties`,
    below: (n) => `Ce mois-ci est en dessous des ${n} visites garanties : le mois suivant vous est offert.`,
    belowSoFar: (n) => `Le mois est en cours. S'il se termine en dessous des ${n} visites garanties, le mois suivant vous est offert.`,
    loadFail: "Le rapport n'a pas pu être chargé. Réessayez dans un instant.",
    pending: (n) => (n > 1 ? `${n} visites n'ont pas encore déclaré leurs chiffres.` : "Une visite n'a pas encore déclaré ses chiffres."),
    empty: "Aucune visite ce mois-ci.",
    previous: "Mois précédent",
    next: "Mois suivant",
    accounts: "Comptes atteints",
    views: "Vues",
    interactions: "Interactions",
    engagement: "Taux d'interaction",
    evolution: "Les six derniers mois",
    evolutionHint: "Comptes atteints chaque mois, et le nombre de visites. Touchez un mois pour voir qui est venu.",
    monthLabel: (m, n) => `${m} : ${n} ${n === 1 ? "visite" : "visites"}`,
    storytellers: "Les storytellers reçus",
    followers: (x) => `${x} abonnés`,
    exclusiveUntil: (d) => `Photos en exclusivité jusqu'au ${d}`,
    photos: "Vos photos",
    photosHint: "En haute définition, pour vos réseaux, votre site ou votre presse. Elles restent exclusives 90 jours après la visite.",
    download: "Télécharger",
    rate: "Voir la visite et donner votre avis",
    share: "Partager le rapport (PDF)",
    shareHint: "Pour l'envoyer à votre équipe ou à la direction.",
    invite: "Inviter à nouveau",
    inviting: "Ouverture…",
    invited: "Ouvrir la conversation",
    inviteHint: "Ouvre une conversation avec le storyteller pour convenir d'une date ensemble.",
  },
  en: {
    kicker: "Monthly report",
    visitsOf: (n) => `visits of the ${n} guaranteed`,
    below: (n) => `This month is below the ${n} guaranteed visits: the next one is on us.`,
    belowSoFar: (n) => `The month is still running. If it ends below the ${n} guaranteed visits, the next one is on us.`,
    loadFail: "The report couldn't be loaded. Try again in a moment.",
    pending: (n) => (n > 1 ? `${n} visits haven't declared their figures yet.` : "One visit hasn't declared its figures yet."),
    empty: "No visits this month.",
    previous: "Previous month",
    next: "Next month",
    accounts: "Accounts reached",
    views: "Views",
    interactions: "Interactions",
    engagement: "Engagement rate",
    evolution: "The last six months",
    evolutionHint: "Accounts reached each month, and the number of visits. Tap a month to see who came.",
    monthLabel: (m, n) => `${m}: ${n} ${n === 1 ? "visit" : "visits"}`,
    storytellers: "Storytellers you hosted",
    followers: (x) => `${x} followers`,
    exclusiveUntil: (d) => `Photos exclusive until ${d}`,
    photos: "Your photos",
    photosHint: "In high definition, for your social media, website or press. They stay exclusive for 90 days after the visit.",
    download: "Download",
    rate: "See the visit and leave a review",
    share: "Share the report (PDF)",
    shareHint: "To send it to your team or management.",
    invite: "Invite again",
    inviting: "Opening…",
    invited: "Open the conversation",
    inviteHint: "Opens a conversation with the storyteller to agree on a date together.",
  },
  es: {
    kicker: "Informe mensual",
    visitsOf: (n) => `visitas de las ${n} garantizadas`,
    below: (n) => `Este mes está por debajo de las ${n} visitas garantizadas: el siguiente es gratis.`,
    belowSoFar: (n) => `El mes sigue en curso. Si termina por debajo de las ${n} visitas garantizadas, el siguiente es gratis.`,
    loadFail: "No se pudo cargar el informe. Vuelve a intentarlo en un momento.",
    pending: (n) => (n > 1 ? `${n} visitas todavía no han declarado sus cifras.` : "Una visita todavía no ha declarado sus cifras."),
    empty: "Ninguna visita este mes.",
    previous: "Mes anterior",
    next: "Mes siguiente",
    accounts: "Cuentas alcanzadas",
    views: "Vistas",
    interactions: "Interacciones",
    engagement: "Tasa de interacción",
    evolution: "Los últimos seis meses",
    evolutionHint: "Cuentas alcanzadas cada mes, y el número de visitas. Toca un mes para ver quién vino.",
    monthLabel: (m, n) => `${m}: ${n} ${n === 1 ? "visita" : "visitas"}`,
    storytellers: "Los storytellers recibidos",
    followers: (x) => `${x} seguidores`,
    exclusiveUntil: (d) => `Fotos en exclusiva hasta el ${d}`,
    photos: "Tus fotos",
    photosHint: "En alta definición, para tus redes, tu web o tu prensa. Son exclusivas durante 90 días tras la visita.",
    download: "Descargar",
    rate: "Ver la visita y dar tu opinión",
    share: "Compartir el informe (PDF)",
    shareHint: "Para enviarlo a tu equipo o a la dirección.",
    invite: "Volver a invitar",
    inviting: "Abriendo…",
    invited: "Abrir la conversación",
    inviteHint: "Abre una conversación con el storyteller para cuadrar juntos una fecha.",
  },
};

const etiqueta = "text-capitale uppercase tracking-capitale text-text-secondary";

/**
 * El informe mensual de la maison.
 *
 * Arriba, las visitas contra el mínimo garantizado; después, lo que dieron de
 * sí las stories del mes; la evolución de seis meses; cada storyteller con
 * sus cifras, y las fotos para descargar en alta definición. Sin cálculos en
 * euros: se entendían mal (Natalia, 2026-10-20).
 */
export default function MaisonReport() {
  const { lang } = useLang();
  const t = TEXTOS[lang] ?? TEXTOS.fr;

  const [mes, setMes] = useState<string | null>(null);
  const [informe, setInforme] = useState<Informe | null>(null);
  const [cargando, setCargando] = useState(true);
  const [visor, setVisor] = useState<number | null>(null);
  // Los seis meses del gráfico se quedan fijos al tocar una barra: si no,
  // el mes elegido pasaría a ser el último y las barras se moverían.
  const [ventana, setVentana] = useState<Informe["evolution"] | null>(null);
  // Al tocar un mes, bajar hasta los storytellers de ese mes cuando lleguen.
  const irALista = useRef(false);
  const lista = useRef<HTMLDivElement>(null);
  // « Inviter à nouveau » abre una conversación con el storyteller en
  // Messages (migración 059), donde la casa le propone una fecha. Si ya hay
  // una abierta, el botón lleva a ella.
  const router = useRouter();
  const [abiertas, setAbiertas] = useState<Record<string, string>>({});
  const [invitando, setInvitando] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/maison/invitar")
      .then((r) => r.json())
      .then((d) => setAbiertas(d.abiertas ?? {}))
      .catch(() => {});
  }, []);

  async function invitar(s: Storyteller) {
    const ya = abiertas[s.creatorId];
    if (ya) return router.push(`/dashboard/business/mensajes?c=${ya}`);
    setInvitando(s.creatorId);
    try {
      const r = await fetch("/api/maison/invitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reservationId: s.id }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.conversacionId) {
        router.push(`/dashboard/business/mensajes?c=${d.conversacionId}`);
        return;
      }
    } catch {}
    setInvitando(null);
  }

  useEffect(() => {
    fetch(`/api/maison/report${mes ? `?month=${mes}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) return setInforme(null);
        setInforme(d);
        setVentana((v) => (v && v.some((e) => e.month === d.month) ? v : d.evolution));
        if (irALista.current) {
          irALista.current = false;
          // Después de pintar el mes nuevo.
          setTimeout(() => lista.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
        }
      })
      .catch(() => setInforme(null))
      .finally(() => setCargando(false));
  }, [mes]);

  if (cargando) return <div className="h-64 animate-pulse bg-border [animation-duration:1.6s]" />;
  // Antes un fallo dejaba la pestaña en blanco, sin cabecera ni explicación.
  if (!informe) return <p className="py-respiro text-center text-corps text-text-secondary">{t.loadFail}</p>;

  const cifra = (n: number | null) => (n == null ? "—" : n.toLocaleString(lang));
  const fecha = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const [anio, num] = informe.month.split("-").map(Number);
  const nombreMes = new Date(anio, num - 1, 1).toLocaleDateString(lang, { month: "long", year: "numeric" });
  const mover = (delta: number) => {
    const d = new Date(Date.UTC(anio, num - 1 + delta, 1));
    setCargando(true);
    setMes(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const esEsteMes = informe.month === new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }).slice(0, 7);
  const pendientes = informe.visits - informe.reach.declared;
  const barras = ventana ?? informe.evolution;
  const maxCuentas = Math.max(1, ...barras.map((e) => e.accounts));
  const elegirMes = (m: string) => {
    if (m === informe.month) {
      lista.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    irALista.current = true;
    setMes(m);
  };

  return (
    <div>
      <Rise>
        <p className="text-capitale uppercase tracking-capitale text-accent">{t.kicker}</p>
        <div className="mt-bloque flex items-center gap-bloque">
          <button type="button" onClick={() => mover(-1)} aria-label={t.previous} className="-ml-3 flex h-11 w-11 items-center justify-center text-text-secondary hover:text-accent">
            <CaretLeft size={18} />
          </button>
          <p className="text-corps text-text-primary first-letter:uppercase">{nombreMes}</p>
          {!esEsteMes && (
            <button type="button" onClick={() => mover(1)} aria-label={t.next} className="flex h-11 w-11 items-center justify-center text-text-secondary hover:text-accent">
              <CaretRight size={18} />
            </button>
          )}
        </div>

        {/* La cifra que justifica la suscripción. */}
        <p className="mt-fila flex items-baseline gap-bloque">
          <span className={`text-cifra font-light leading-none tabular-nums ${informe.belowMinimum && !esEsteMes ? "text-copper-vif" : "text-accent"}`}>
            {informe.visits}
          </span>
          <span className="text-legende text-text-secondary">{t.visitsOf(informe.guaranteed)}</span>
        </p>
        {/* En el mes en curso no está «por debajo» todavía: el día 2 eso
            asustaba. Se dice qué pasa si termina así. */}
        {informe.belowMinimum &&
          (esEsteMes ? (
            <p className="mt-fila max-w-[46ch] text-legende text-text-secondary">{t.belowSoFar(informe.guaranteed)}</p>
          ) : (
            <p className="mt-fila max-w-[46ch] text-corps text-copper-vif">{t.below(informe.guaranteed)}</p>
          ))}

        {/* El informe en PDF, para reenviarlo. Un enlace de verdad: en la app
            abre Safari con la vista del PDF y su botón de compartir. Lleva la
            firma del informe porque Safari no tiene la sesión de la app. */}
        <a
          href={`/api/maison/report/pdf?month=${informe.month}&lang=${lang}${informe.pdfToken ? `&t=${encodeURIComponent(informe.pdfToken)}` : ""}`}
          target="_blank"
          rel="noopener"
          title={t.shareHint}
          className="mt-fila inline-flex min-h-11 items-center gap-bloque rounded-full border border-accent/45 px-4 text-legende text-accent transition-[transform,background-color] duration-150 ease-out hover:bg-accent/10 active:scale-[0.97]"
        >
          <DownloadSimple size={16} />
          {t.share}
        </a>
      </Rise>

      {informe.visits === 0 ? (
        <p className="py-respiro text-center text-corps text-text-secondary">{t.empty}</p>
      ) : (
        <>
          {/* Lo que dieron de sí las stories del mes, en su propio marco. */}
          <Rise index={1} className="mt-seccion">
            <section className="rounded-[20px] border border-accent/45 bg-accent/[0.07] p-5 sm:p-6">
              <Row label={<span className={etiqueta}>{t.accounts}</span>} value={<span className="text-sous-titre tabular-nums text-text-primary">{cifra(informe.reach.accounts)}</span>} />
              <Row label={<span className={etiqueta}>{t.views}</span>} value={<span className="text-sous-titre tabular-nums text-text-primary">{cifra(informe.reach.views)}</span>} />
              <Row label={<span className={etiqueta}>{t.interactions}</span>} value={<span className="text-sous-titre tabular-nums text-text-primary">{cifra(informe.reach.interactions)}</span>} />
              <Row
                label={<span className={etiqueta}>{t.engagement}</span>}
                value={<span className="text-sous-titre tabular-nums text-text-primary">{informe.reach.engagement == null ? "—" : `${informe.reach.engagement.toLocaleString(lang)} %`}</span>}
              />
              {pendientes > 0 && <p className="mt-bloque text-legende text-copper-vif">{t.pending(pendientes)}</p>}
            </section>
          </Rise>
        </>
      )}

      {/* La evolución: barras de cuentas alcanzadas, con las visitas encima. */}
      <Section title={t.evolution} hint={t.evolutionHint} className="mt-seccion">
        <div className="flex h-40 items-end gap-bloque">
          {barras.map((e) => {
            const actual = e.month === informe.month;
            const corto = new Date(`${e.month}-01T12:00:00Z`).toLocaleDateString(lang, { month: "short" }).replace(".", "");
            const largo = new Date(`${e.month}-01T12:00:00Z`).toLocaleDateString(lang, { month: "long", year: "numeric" });
            return (
              <button
                key={e.month}
                type="button"
                onClick={() => elegirMes(e.month)}
                aria-pressed={actual}
                aria-label={t.monthLabel(largo, e.visits)}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-etiqueta transition-transform duration-150 ease-out active:scale-[0.97]"
              >
                <span className={`text-legende tabular-nums ${actual ? "text-text-primary" : "text-text-secondary"}`}>{e.visits}</span>
                <div
                  className={`w-full rounded-t-[6px] transition-colors duration-200 ${actual ? "bg-accent" : "bg-accent/35 group-hover:bg-accent/55"}`}
                  style={{ height: `${Math.max(4, (e.accounts / maxCuentas) * 100)}%` }}
                />
                <span className={`text-capitale uppercase ${actual ? "text-accent" : "text-text-muted"}`}>{corto}</span>
              </button>
            );
          })}
        </div>
      </Section>

      {/* Ancla: al tocar un mes del gráfico, se baja hasta aquí. */}
      <div ref={lista} className="scroll-mt-24" />
      {informe.storytellers.length > 0 && (
        <Section title={t.storytellers} className="mt-seccion">
          <div className="space-y-fila">
            {informe.storytellers.map((s) => (
              <div key={s.id} className="caja-cristal p-fila">
                <div className="flex items-center gap-fila">
                  <Retrato src={s.portrait} nombre={s.name} size={44} />
                  <div className="min-w-0">
                    <p className="truncate font-titulo text-sous-titre text-text-primary">{s.name}</p>
                    <p className="truncate text-legende text-text-secondary">
                      {[s.handle ? `@${s.handle}` : null, s.followers != null ? t.followers(s.followers.toLocaleString(lang)) : null, fecha(s.date)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="mt-fila grid grid-cols-2 gap-x-fila gap-y-bloque">
                  {[
                    [t.accounts, cifra(s.accounts)],
                    [t.views, cifra(s.views)],
                    [t.interactions, cifra(s.interactions)],
                    [t.engagement, s.engagement == null ? "—" : `${s.engagement.toLocaleString(lang)} %`],
                  ].map(([k, val]) => (
                    <div key={k} className="min-w-0">
                      <p className="text-sous-titre tabular-nums text-text-primary">{val}</p>
                      <p className="mt-etiqueta break-words text-capitale uppercase leading-tight tracking-[0.1em] text-text-muted">{k}</p>
                    </div>
                  ))}
                </div>
                {s.rightsExpiresAt && s.photos.length > 0 && (
                  <p className="mt-fila text-legende text-sauge-vif">{t.exclusiveUntil(fecha(s.rightsExpiresAt))}</p>
                )}
                <div className="mt-bloque flex flex-wrap items-center gap-x-fila">
                  <Link
                    href={`/dashboard/business/calendrier/${s.id}`}
                    className="inline-flex min-h-11 items-center text-legende text-accent underline underline-offset-4"
                  >
                    {t.rate}
                  </Link>
                  <button
                      type="button"
                      onClick={() => invitar(s)}
                      disabled={invitando === s.creatorId}
                      title={t.inviteHint}
                      className="inline-flex min-h-11 items-center rounded-full border border-accent/45 px-4 text-legende text-accent transition-[transform,background-color] duration-150 ease-out hover:bg-accent/10 active:scale-[0.97] disabled:opacity-60"
                    >
                      {invitando === s.creatorId ? t.inviting : abiertas[s.creatorId] ? t.invited : t.invite}
                    </button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {informe.gallery.length > 0 && (
        <Section title={t.photos} hint={t.photosHint} className="mt-seccion">
          <div className="grid grid-cols-2 gap-bloque sm:grid-cols-3">
            {informe.gallery.map((f, i) => (
              <div key={f.url} className="relative">
                <button type="button" onClick={() => setVisor(i)} className="block w-full">
                  <Photo src={f.url} className="aspect-square" />
                </button>
                {/* Un enlace de verdad: en la app abre la foto original para
                    guardarla en el teléfono. */}
                <a
                  href={f.download}
                  target="_blank"
                  rel="noopener"
                  aria-label={`${t.download} · ${f.name}`}
                  className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur"
                >
                  <DownloadSimple size={18} />
                </a>
              </div>
            ))}
          </div>
          <Viewer photos={informe.gallery.map((f) => f.url)} index={visor} onClose={() => setVisor(null)} />
        </Section>
      )}
    </div>
  );
}
