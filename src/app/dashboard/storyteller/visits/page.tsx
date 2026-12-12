"use client";

import { useEffect, useState } from "react";
import { recordado, recordar } from "@/lib/recuerdo";
import Link from "next/link";
import { CaretDown, CaretRight, DownloadSimple } from "@/components/member/iconos";
import { parisParts } from "@/lib/availability";
import DashboardNav from "../../dashboard-nav";
import { STORYTELLER_LINKS } from "../nav-links";
import { Rise } from "@/components/member/motion";
import { Section } from "@/components/member/section";
import { PullToRefresh } from "@/components/member/pull-to-refresh";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations, type Lang } from "@/lib/i18n/translations";
import { CALENDARIO, STATUS_TONE, VISITA, groupOf, statusKeyOf, type Credito, type Visit } from "./visita";

// Lo que toca hacer con cada visita, en una línea bajo su estado.
const PENDIENTE: Record<Lang, { fotos: string; cifras: string; confirmar: string }> = {
  fr: { fotos: "Ajoutez vos photos", cifras: "Ajoutez les chiffres de vos stories", confirmar: "Confirmez votre venue" },
  en: { fotos: "Add your photos", cifras: "Add your stories' figures", confirmar: "Confirm you're coming" },
  es: { fotos: "Añade tus fotos", cifras: "Añade las cifras de tus stories", confirmar: "Confirma que vas" },
};

/**
 * Una visita en la lista: la casa, cuándo, en qué punto está y qué falta. Se
 * toca para abrirla entera, como una casa en Adresses (Natalia, 2026-10-17:
 * antes cada visita era una burbuja con todo dentro).
 */
function ResumenVisita({ visit, t, lang }: { visit: Visit; t: Record<string, string>; lang: Lang }) {
  const statusKey = statusKeyOf(visit);
  const foto = visit.photos[0] ?? visit.casa?.photos?.[0] ?? null;
  const cuando = new Date(visit.slotStart);
  const fecha = cuando.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const hora = cuando.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const p = PENDIENTE[lang] ?? PENDIENTE.fr;
  const falta = visit.mustConfirm
    ? p.confirmar
    : visit.photos.length === 0 && groupOf(visit) === "todo"
      ? p.fotos
      : visit.photos.length > 0 && visit.pending
        ? p.cifras
        : null;

  return (
    <Link
      href={`/dashboard/storyteller/visits/${visit.id}`}
      className="caja-cristal flex items-center gap-fila p-bloque transition-colors hover:border-accent"
    >
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" className="h-20 w-20 shrink-0 rounded-[12px] object-cover" />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded-[12px] bg-surface-raised" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-titulo text-sous-titre leading-tight text-text-primary">{visit.maison}</p>
        <p className="mt-etiqueta truncate text-legende tabular-nums text-text-secondary first-letter:uppercase">
          {fecha} · {hora} · {CALENDARIO[lang].party(visit.partySize ?? 1)}
        </p>
        <p className={`mt-etiqueta text-capitale uppercase tracking-capitale ${STATUS_TONE[statusKey]}`}>{t[statusKey]}</p>
        {falta && <p className="mt-etiqueta text-legende text-copper-vif">{falta}</p>}
      </div>
      <CaretRight size={16} className="shrink-0 text-text-muted" aria-hidden />
    </Link>
  );
}

const MESES: Record<
  Lang,
  { descargar: string; resumen: (visitas: number, stories: number) => string; aFaire: (n: number) => string; sinHechas: string }
> = {
  fr: {
    aFaire: (n) => `${n} à faire`,
    sinHechas: "Aucune visite terminée",
    descargar: "Télécharger le mois",
    resumen: (v, s) => `${v} visite${v > 1 ? "s" : ""} · ${s} stor${s > 1 ? "ies" : "y"}`,
  },
  en: {
    aFaire: (n) => `${n} to do`,
    sinHechas: "No visit completed",
    descargar: "Download the month",
    resumen: (v, s) => `${v} visit${v === 1 ? "" : "s"} · ${s} stor${s === 1 ? "y" : "ies"}`,
  },
  es: {
    aFaire: (n) => `${n} por hacer`,
    sinHechas: "Ninguna visita terminada",
    descargar: "Descargar el mes",
    resumen: (v, s) => `${v} visita${v === 1 ? "" : "s"} · ${s} stor${s === 1 ? "y" : "ies"}`,
  },
};

/** Las visitas por mes de París, el más reciente primero. */
function porMes(lista: Visit[]): [string, Visit[]][] {
  const grupos = new Map<string, Visit[]>();
  for (const v of lista) {
    const mes = parisParts(v.slotStart).ymd.slice(0, 7);
    grupos.set(mes, [...(grupos.get(mes) ?? []), v]);
  }
  return [...grupos.entries()].sort(([a], [b]) => b.localeCompare(a));
}

function nombreMes(mes: string, lang: Lang): string {
  const [anio, num] = mes.split("-").map(Number);
  const texto = new Date(Date.UTC(anio, num - 1, 15)).toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "Europe/Paris" });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Un mes: su nombre, cuántas cosas faltan, y al abrirlo sus visitas. */
function MesPlegable({
  mes,
  visitas,
  informe,
  abierto: inicial,
  t,
  lang,
}: {
  mes: string;
  visitas: Visit[];
  informe?: string;
  abierto: boolean;
  t: Record<string, string>;
  lang: Lang;
}) {
  const [abierto, setAbierto] = useState(inicial);
  const tm = MESES[lang] ?? MESES.fr;
  const pendientes = visitas.filter((v) => groupOf(v) === "todo");
  const resto = visitas.filter((v) => groupOf(v) !== "todo");
  const hechas = visitas.filter((v) => v.status === "completed");
  const stories = hechas.reduce((n, v) => n + v.photos.length, 0);
  return (
    <section className="border-b border-[rgba(245,239,228,0.1)]">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="flex min-h-16 w-full items-center gap-fila text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-capitale uppercase tracking-capitale text-accent">{nombreMes(mes, lang)}</span>
          <span className="mt-1 block text-legende text-text-secondary">
            {hechas.length > 0 ? tm.resumen(hechas.length, stories) : tm.sinHechas}
          </span>
        </span>
        {pendientes.length > 0 && (
          <span className="shrink-0 rounded-full border border-copper-vif/50 px-3 py-1 text-legende text-copper-vif">
            {tm.aFaire(pendientes.length)}
          </span>
        )}
        <CaretDown
          size={14}
          className={`shrink-0 text-text-muted transition-transform duration-300 ease-curato ${abierto ? "rotate-180" : ""}`}
        />
      </button>
      {abierto && (
        <div className="pb-rango">
          {informe && (
            <a
              href={`/api/storyteller/informe?month=${mes}&lang=${lang}&t=${encodeURIComponent(informe)}`}
              target="_blank"
              rel="noopener"
              className="mb-fila inline-flex min-h-11 items-center gap-bloque rounded-full border border-accent/45 px-4 text-legende text-accent transition-[transform,background-color] duration-150 ease-out hover:bg-accent/10 active:scale-[0.97]"
            >
              <DownloadSimple size={16} />
              {tm.descargar}
            </a>
          )}
          <div className="space-y-fila">
            {[...pendientes, ...resto].map((v, i) => (
              <Rise key={v.id} index={i}>
                <ResumenVisita visit={v} t={t} lang={lang} />
              </Rise>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const CARGA_FALLIDA: Record<string, string> = {
  fr: "Vos visites n'ont pas pu être chargées. Réessayez dans un instant.",
  en: "Your visits couldn't be loaded. Try again in a moment.",
  es: "No se pudieron cargar tus visitas. Vuelve a intentarlo en un momento.",
};

export default function MesVisites() {
  const { lang } = useLang();
  const t = translations[lang].visits;
  const td = translations[lang].dashboard;

  // Lo de la última vez, al instante; se pone al día por detrás.
  const previo = recordado<{ visits: Visit[]; credito: Credito | null; informes: Record<string, string> }>("visitas");
  const [visits, setVisits] = useState<Visit[]>(previo?.visits ?? []);
  const [credito, setCredito] = useState<Credito | null>(previo?.credito ?? null);
  const [informes, setInformes] = useState<Record<string, string>>(previo?.informes ?? {});
  const [loading, setLoading] = useState(!previo);
  const [cargaFallida, setCargaFallida] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/reservations/visit");
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setVisits(data.visits ?? []);
      setCredito(data.credito ?? null);
      setInformes(data.informes ?? {});
      recordar("visitas", { visits: data.visits ?? [], credito: data.credito ?? null, informes: data.informes ?? {} });
      setCargaFallida(false);
    } catch {
      // Un fallo no es «aucune visite»: se dice, y las que ya había se quedan.
      setCargaFallida(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);


  return (
    <div className="min-h-[100dvh]">
      {/* Nav */}
      <DashboardNav
        links={STORYTELLER_LINKS(td, "visits")}
        settingsHref="/dashboard/storyteller/reglages"
        settingsLabel={td.navSettings}
      />

      <PullToRefresh onRefresh={load}>
      <div className="mx-auto max-w-[920px] px-pagina py-seccion">
        <Rise>
          <p className="text-capitale uppercase tracking-capitale text-accent">{t.kicker}</p>
          <h1 className="mt-bloque mb-seccion text-titre uppercase tracking-titre text-text-primary md:text-grande">
            {t.title}
          </h1>
        </Rise>

        {/* Solo lo que le queda este mes: es lo que decide la próxima visita. */}
        {credito && credito.mensual > 0 && (
          <Section title={(VISITA[lang] ?? VISITA.fr).credit}>
            <p className="text-cifra font-light leading-none tabular-nums text-accent">
              {(VISITA[lang] ?? VISITA.fr).left(credito.restante)}
            </p>
          </Section>
        )}

        {loading ? (
          <div className="space-y-fila">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 bg-border animate-pulse [animation-duration:1.6s]" />
            ))}
          </div>
        ) : cargaFallida && visits.length === 0 ? (
          <div className="py-respiro text-center">
            <p className="text-corps text-text-secondary">{CARGA_FALLIDA[lang] ?? CARGA_FALLIDA.fr}</p>
          </div>
        ) : visits.length === 0 ? (
          <div className="py-respiro text-center">
            <p className="text-corps text-text-secondary">{t.empty}</p>
          </div>
        ) : (
          <>
            {([["upcoming", t.groupUpcoming]] as const).map(([grupo, titulo]) => {
              const delGrupo = visits.filter((v) => groupOf(v) === grupo);
              if (delGrupo.length === 0) return null;
              return (
                <Section key={grupo} title={titulo}>
                  <div className="space-y-fila">
                    {delGrupo.map((v, i) => (
                      <Rise key={v.id} index={i}>
                        <ResumenVisita visit={v} t={t} lang={lang} />
                      </Rise>
                    ))}
                  </div>
                </Section>
              );
            })}

            {/* Mes a mes, cada mes desplegable (Natalia, 2026-12-12): dentro,
                primero lo que falta por hacer y luego lo hecho, con el informe
                del mes en PDF. Los meses con algo pendiente salen abiertos. */}
            {porMes(visits.filter((v) => groupOf(v) !== "upcoming")).map(([mes, delMes], n) => (
              <MesPlegable
                key={mes}
                mes={mes}
                visitas={delMes}
                informe={informes[mes]}
                abierto={n === 0 || delMes.some((v) => groupOf(v) === "todo")}
                t={t}
                lang={lang}
              />
            ))}
          </>
        )}
      </div>
      </PullToRefresh>
    </div>
  );
}
