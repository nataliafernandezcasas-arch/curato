"use client";

import { Suspense } from "react";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";
import DashboardNav from "../../dashboard-nav";
import { MAISON_LINKS } from "../nav-links";
import { Mensajeria } from "@/components/member/mensajeria";

/** Las conversaciones de la casa con los storytellers que ha vuelto a invitar. */
export default function MensajesMaison() {
  const { lang } = useLang();
  const tb = translations[lang].business;
  const td = translations[lang].dashboard;
  return (
    <div className="min-h-[100dvh]">
      <DashboardNav
        eyebrow="Maison"
        links={MAISON_LINKS(tb, "mensajes")}
        settingsHref="/dashboard/business/reglages"
        settingsLabel={td.navSettings}
        maxWidth="1100px"
      />
      <div className="mx-auto max-w-[720px] px-pagina py-seccion">
        <Suspense>
          <Mensajeria como="casa" lang={lang} />
        </Suspense>
      </div>
    </div>
  );
}
