"use client";

import { Suspense } from "react";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";
import DashboardNav from "../../dashboard-nav";
import { STORYTELLER_LINKS } from "../nav-links";
import { Mensajeria } from "@/components/member/mensajeria";

/** Las conversaciones del storyteller con las casas que lo vuelven a invitar. */
export default function MensajesStoryteller() {
  const { lang } = useLang();
  const td = translations[lang].dashboard;
  return (
    <div className="min-h-[100dvh]">
      <DashboardNav
        links={STORYTELLER_LINKS(td, "mensajes")}
        settingsHref="/dashboard/storyteller/reglages"
        settingsLabel={td.navSettings}
      />
      <div className="mx-auto max-w-[720px] px-pagina py-seccion">
        <Suspense>
          <Mensajeria como="creador" lang={lang} />
        </Suspense>
      </div>
    </div>
  );
}
