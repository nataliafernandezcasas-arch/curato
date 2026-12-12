"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { olvidarTodo, recordado, recordar } from "@/lib/recuerdo";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations, type Lang } from "@/lib/i18n/translations";
import { createClient } from "@/lib/supabase/client";
import { olvidarEsteAparato } from "@/lib/native/push";
import DashboardNav from "../../dashboard-nav";
import { STORYTELLER_LINKS } from "../nav-links";
import { Rise } from "@/components/member/motion";
import {
  CaretRight,
  EnvelopeSimple,
  GlobeSimple,
  ICONOS_NAV,
  SignOut,
  Gear,
  ArrowsSwap,
} from "@/components/member/iconos";
import { ShieldCheck } from "iconoir-react";
import type { Dossier } from "@/lib/storyteller-dossier";

/**
 * Mon profil, como la pestaña de perfil de una app (Natalia, 2026-12-12): arriba
 * la persona, con su foto, y debajo todo lo que antes vivía en el menú de arriba
 * a la derecha, en filas que se recorren con el pulgar. El perfil tal como lo
 * ven las casas, y su edición, viven en /profil/apercu.
 */

const T: Record<
  Lang,
  {
    seeEdit: string;
    credit: string;
    creditOf: (n: string) => string;
    activity: string;
    account: string;
    language: string;
    help: string;
    helpDetail: string;
    switchTo: (s: string) => string;
  }
> = {
  fr: {
    seeEdit: "Voir et modifier mon profil",
    credit: "Crédit disponible",
    creditOf: (n) => `sur ${n} ce mois-ci`,
    activity: "Au quotidien",
    account: "Compte",
    language: "Langue",
    help: "Écrire à Curato",
    helpDetail: "Une question, un souci : on vous répond.",
    switchTo: (s) => `Passer à l'espace ${s}`,
  },
  en: {
    seeEdit: "See and edit my profile",
    credit: "Available credit",
    creditOf: (n) => `of ${n} this month`,
    activity: "Day to day",
    account: "Account",
    language: "Language",
    help: "Write to Curato",
    helpDetail: "A question, a problem: we'll answer.",
    switchTo: (s) => `Switch to the ${s} space`,
  },
  es: {
    seeEdit: "Ver y editar mi perfil",
    credit: "Crédito disponible",
    creditOf: (n) => `de ${n} este mes`,
    activity: "Día a día",
    account: "Cuenta",
    language: "Idioma",
    help: "Escribir a Curato",
    helpDetail: "Una pregunta, un problema: te respondemos.",
    switchTo: (s) => `Cambiar al espacio ${s}`,
  },
};

const IDIOMA: Record<Lang, string> = { fr: "Français", en: "English", es: "Español" };

type Roles = { storyteller?: boolean; maison?: boolean; recruiter?: boolean; admin?: boolean };

function euros(n: number, lang: Lang) {
  return `${Math.max(0, Math.round(n)).toLocaleString(lang)} €`;
}

/** Una fila: icono, texto, lo que vale a la derecha y la flecha. */
function Fila({
  href,
  onClick,
  icono,
  label,
  detalle,
  valor,
  cifra,
}: {
  href?: string;
  onClick?: () => void;
  icono: React.ReactNode;
  label: string;
  detalle?: string;
  valor?: string;
  cifra?: number;
}) {
  const dentro = (
    <>
      <span className="flex h-6 w-6 shrink-0 items-center justify-center text-accent/80">{icono}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-corps text-text-primary">{label}</span>
        {detalle && <span className="block text-legende text-text-secondary">{detalle}</span>}
      </span>
      {!!cifra && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-medium text-charcoal-deep">
          {cifra}
        </span>
      )}
      {valor && <span className="shrink-0 text-legende text-text-secondary">{valor}</span>}
      <CaretRight size={16} className="shrink-0 text-text-muted" />
    </>
  );
  const clase =
    "flex min-h-14 w-full items-center gap-fila py-bloque text-left transition-colors duration-200 ease-curato hover:text-accent";
  return href ? (
    <Link href={href} className={clase}>
      {dentro}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={clase}>
      {dentro}
    </button>
  );
}

/** Un grupo de filas, con su rótulo y filetes entre ellas. */
function Grupo({ titulo, children }: { titulo?: string; children: React.ReactNode }) {
  return (
    <section className="mt-seccion">
      {titulo && <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">{titulo}</p>}
      <div className="divide-y divide-[rgba(245,239,228,0.1)] border-y border-[rgba(245,239,228,0.1)]">{children}</div>
    </section>
  );
}

export default function ProfilPage() {
  const { lang } = useLang();
  const t = translations[lang].dashboard;
  const tx = T[lang] ?? T.fr;
  const router = useRouter();
  const [dossier, setDossier] = useState<Dossier | null>(() => recordado<Dossier>("perfil-dossier") ?? null);
  const [credito, setCredito] = useState<{ mensual: number; usado: number } | null>(() => recordado("perfil-credito") ?? null);
  const [roles, setRoles] = useState<Roles | null>(() => recordado<Roles>("perfil-roles") ?? null);
  const [mensajes, setMensajes] = useState(0);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    fetch("/api/storyteller/perfil", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { dossier: Dossier | null } | null) => setDossier(recordar("perfil-dossier", d?.dossier ?? null)))
      .catch(() => {});
    fetch("/api/storyteller/credito", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCredito(recordar("perfil-credito", { mensual: d.mensual ?? 0, usado: d.usado ?? 0 })))
      .catch(() => {});
    fetch("/api/me/roles", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Roles | null) => setRoles(recordar("perfil-roles", d)))
      .catch(() => {});
    fetch("/api/mensajes?como=creador&cifra=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { n: number } | null) => setMensajes(d?.n ?? 0))
      .catch(() => {});
  }, []);

  async function salir() {
    setSaliendo(true);
    await olvidarEsteAparato();
    olvidarTodo();
    await createClient().auth.signOut();
    router.push("/auth/sign-in");
  }

  const IconoVisitas = ICONOS_NAV.visites;
  const IconoMensajes = ICONOS_NAV.mensajes;
  const IconoPerfil = ICONOS_NAV.profil;
  const iniciales = (dossier?.name || "·")
    .replace(/^@/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="min-h-[100dvh]">
      <DashboardNav
        links={STORYTELLER_LINKS(t, "profile")}
        settingsHref="/dashboard/storyteller/reglages"
        settingsLabel={t.navSettings}
      />

      <div className="mx-auto max-w-[560px] px-pagina py-seccion">
        <Rise>
          {/* La persona, con su foto: se toca y se abre su perfil, para verlo
              como una casa y editarlo. */}
          <Link
            href="/dashboard/storyteller/profil/apercu"
            className="caja-cristal flex items-center gap-fila rounded-[20px] p-fila transition-colors duration-200 ease-curato hover:border-accent/45"
          >
            {dossier?.portrait ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={dossier.portrait} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-accent/45 font-serif text-sous-titre text-accent">
                {dossier ? iniciales : <IconoPerfil width={22} height={22} strokeWidth={1.15} />}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-serif text-sous-titre text-text-primary">
                {dossier?.name || " "}
              </span>
              <span className="block text-legende text-text-secondary">{tx.seeEdit}</span>
            </span>
            <CaretRight size={18} className="shrink-0 text-text-muted" />
          </Link>

          {credito && (
            // En tarjeta, el número arriba y lo que es debajo, como las cifras
            // del perfil (Natalia, 2026-12-12: nada de números flotando).
            <div className="mt-fila rounded-[16px] border border-[rgba(245,239,228,0.14)] bg-[rgba(245,239,228,0.05)] p-fila">
              <p className="font-titulo text-titre leading-none tabular-nums text-accent">
                {euros(credito.mensual - credito.usado, lang)}
              </p>
              <p className="mt-bloque text-legende text-text-secondary">
                {tx.credit} · {tx.creditOf(euros(credito.mensual, lang))}
              </p>
            </div>
          )}

          <Grupo titulo={tx.activity}>
            <Fila href="/dashboard/storyteller/visits" icono={<IconoVisitas width={18} height={18} strokeWidth={1.15} />} label={t.navVisits} />
            <Fila
              href="/dashboard/storyteller/mensajes"
              icono={<IconoMensajes width={18} height={18} strokeWidth={1.15} />}
              label={t.navMessages}
              cifra={mensajes}
            />
          </Grupo>

          <Grupo titulo={tx.account}>
            <Fila href="/dashboard/storyteller/reglages" icono={<Gear size={18} />} label={t.navSettings} />
            <Fila href="/dashboard/storyteller/reglages" icono={<GlobeSimple size={18} />} label={tx.language} valor={IDIOMA[lang]} />
            <Fila
              href="mailto:hello@curatocollective.com"
              icono={<EnvelopeSimple size={18} />}
              label={tx.help}
              detalle={tx.helpDetail}
            />
            {roles?.maison && (
              <Fila href="/dashboard/business" icono={<ArrowsSwap size={18} />} label={tx.switchTo("Maison")} />
            )}
            {roles?.recruiter && (
              <Fila href="/dashboard/recruiter" icono={<ArrowsSwap size={18} />} label={tx.switchTo("Recruiter")} />
            )}
            {roles?.admin && <Fila href="/admin" icono={<ShieldCheck width={18} height={18} strokeWidth={1.15} />} label="Admin" />}
          </Grupo>

          <Grupo>
            <Fila onClick={saliendo ? undefined : salir} icono={<SignOut size={18} />} label={t.signOut} />
          </Grupo>
        </Rise>
      </div>
    </div>
  );
}
