"use client";

import { usePathname } from "next/navigation";
import { TabBar } from "@/components/member/tab-bar";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";

/**
 * La barra de abajo del admin en el teléfono, como en la app (Natalia,
 * 2026-12-12): Members, Activity y Tools, cada una abre su lista. Va fuera de
 * la cabecera: su desenfoque encerraría un `fixed` dentro de ella.
 */
export default function BarraAdmin() {
  const pathname = usePathname() ?? "";
  const { lang } = useLang();
  const t = translations[lang].admin;
  const en = (rutas: string[]) => rutas.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  return (
    <TabBar
      links={[
        {
          href: "/admin/membres",
          label: t.navMembers,
          icono: "miembros",
          active: en(["/admin/membres", "/admin/creators", "/admin/maisons", "/admin/recruiters"]),
          barra: true,
        },
        {
          href: "/admin/overview",
          label: t.navActivity,
          icono: "actividad",
          active: pathname === "/admin" || en(["/admin/overview", "/admin/applications", "/admin/suggestions"]),
          barra: true,
        },
        {
          href: "/admin/outils",
          label: t.navTools,
          icono: "herramientas",
          active: en(["/admin/outils", "/admin/nuevo", "/admin/qr", "/admin/administradores", "/admin/lanzamiento"]),
          barra: true,
        },
      ]}
    />
  );
}
