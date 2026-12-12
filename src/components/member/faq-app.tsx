"use client";

import { useState } from "react";
import Link from "next/link";
import { CaretDown, CaretLeft } from "@/components/member/iconos";
import { useLang } from "@/lib/i18n/LanguageContext";
import { faqContent } from "@/lib/i18n/faq";
import { CORREO_DE_AYUDA } from "./ayuda";

const VOLVER = { fr: "Profil", en: "Profile", es: "Perfil" } as const;
const ESCRIBIR = {
  fr: "Pas de réponse ici ? Écrivez-nous :",
  en: "No answer here? Write to us:",
  es: "¿No está aquí la respuesta? Escríbenos:",
} as const;

/** Una pregunta que se abre al tocarla. */
function Pregunta({ q, a }: { q: string; a: string }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <li>
      <button
        type="button"
        onClick={() => setAbierta((v) => !v)}
        aria-expanded={abierta}
        className="flex min-h-14 w-full items-center justify-between gap-fila py-bloque text-left"
      >
        <span className="text-corps text-text-primary">{q}</span>
        <CaretDown
          size={14}
          className={`shrink-0 text-text-muted transition-transform duration-300 ease-curato ${abierta ? "rotate-180" : ""}`}
        />
      </button>
      {abierta && <p className="max-w-[60ch] pb-fila text-legende leading-relaxed text-text-secondary">{a}</p>}
    </li>
  );
}

/**
 * Las preguntas frecuentes dentro de la app (Natalia, 2026-12-12), las mismas
 * que la página pública /faq, sin salir de la app: cada tema con sus preguntas
 * plegadas.
 */
export function FaqApp({ audiencia, volver }: { audiencia: "storytellers" | "maisons"; volver: string }) {
  const { lang } = useLang();
  const c = faqContent[lang] ?? faqContent.fr;
  const a = c[audiencia];
  return (
    <div className="mx-auto max-w-[560px] px-pagina py-seccion">
      <Link
        href={volver}
        className="-ml-1 mb-fila inline-flex min-h-11 items-center gap-1 text-legende text-text-secondary transition-colors hover:text-accent"
      >
        <CaretLeft size={16} />
        {VOLVER[lang] ?? VOLVER.fr}
      </Link>
      <h1 className="mb-seccion text-titre uppercase tracking-titre text-text-primary">{c.pageTitle}</h1>
      {a.sections.map((s) => (
        <section key={s.id} className="mb-seccion">
          <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">{s.title}</p>
          <ul className="divide-y divide-[rgba(245,239,228,0.1)] border-y border-[rgba(245,239,228,0.1)]">
            {s.items.map((it) => (
              <Pregunta key={it.q} q={it.q} a={it.a} />
            ))}
          </ul>
        </section>
      ))}
      <p className="text-legende text-text-secondary">
        {ESCRIBIR[lang] ?? ESCRIBIR.fr}{" "}
        <a href={`mailto:${CORREO_DE_AYUDA}`} className="text-accent underline-offset-4 hover:underline">
          {CORREO_DE_AYUDA}
        </a>
      </p>
    </div>
  );
}
