"use client";

import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";
import DashboardNav from "../../dashboard-nav";
import { STORYTELLER_LINKS } from "../nav-links";
import { FaqApp } from "@/components/member/faq-app";

/** Las preguntas frecuentes del storyteller, desde su Perfil. */
export default function FaqStoryteller() {
  const { lang } = useLang();
  const td = translations[lang].dashboard;
  return (
    <div className="min-h-[100dvh]">
      <DashboardNav
        links={STORYTELLER_LINKS(td, "profile")}
        settingsHref="/dashboard/storyteller/reglages"
        settingsLabel={td.navSettings}
      />
      <FaqApp audiencia="storytellers" volver="/dashboard/storyteller/profil" />
    </div>
  );
}
