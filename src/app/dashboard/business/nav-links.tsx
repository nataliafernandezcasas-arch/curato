import type { NavLink } from "../dashboard-nav";

export type MaisonSection = "profile" | "demandes" | "roster" | "visitors" | "library" | "directory" | "billing";

type T = {
  tabProfile: string;
  tabDemandes: string;
  tabRoster: string;
  tabVisitors: string;
  tabLibrary: string;
  tabDirectory: string;
  navQrScan: string;
  navBilling: string;
  navCalendar: string;
  navMessages: string;
};

const SECTIONS: string[] = ["profile", "demandes", "roster", "visitors", "library", "directory", "billing"];

export function isMaisonSection(value: string | null): value is MaisonSection {
  return !!value && SECTIONS.includes(value);
}

/**
 * The maison's sections.
 *
 * They used to be a row of buttons inside the page. Five of them never fit
 * across a phone, so the row ran off the right edge and took the page with it.
 * They are links now: the top bar on a laptop, the menu on a phone, and each
 * one carries its own address, so the back button and a shared link both work.
 *
 * Las marcadas con `barra` van abajo (Demandes, Scanner, Messages, Ma maison)
 * y el resto al menú. Demandes va primera porque es lo único del tablero con
 * plazo y con alguien esperando al otro lado (entrega 4, 10 duodecies). El
 * carnet de casas baja al menú: es pertenencia y se visita una vez al mes. La
 * oferta vive dentro de Ma maison, así que esa es la tercera.
 */
export function MAISON_LINKS(t: T, current: MaisonSection | "reglages" | "qr" | "calendrier" | "mensajes"): NavLink[] {
  const at = (section: MaisonSection) =>
    section === "profile" ? "/dashboard/business" : `/dashboard/business?section=${section}`;

  return [
    // Lleva la cifra de demandas por responder (src/lib/pendientes.ts).
    { href: at("demandes"), label: t.tabDemandes, active: current === "demandes", contador: "demandes", icono: "demandes", barra: true },
    // El escáner en la barra: es lo que la sala usa cada día, cuando llega el
    // storyteller. En el teléfono quedaba escondido (Natalia, 2026-12-02).
    { href: "/dashboard/business/qr", label: t.navQrScan, active: current === "qr", icono: "scanner", barra: true },
    // La mensajería con los storytellers (migración 059), con su cifra. En la
    // barra, como para el storyteller (Natalia, 2026-12-12).
    {
      href: "/dashboard/business/mensajes",
      label: t.navMessages,
      active: current === "mensajes",
      icono: "mensajes",
      contador: "mensajes-casa",
      barra: true,
    },
    { href: at("profile"), label: t.tabProfile, active: current === "profile", icono: "maison", barra: true },
    // Calendar sale del menú (Natalia, 2026-12-12): las visitas confirmadas ya
    // se ven en Demandes. La página sigue, para el escáner y los enlaces.
    // El informe del mes baja al menú: se mira una vez al mes, no cada día.
    { href: at("visitors"), label: t.tabVisitors, active: current === "visitors", icono: "visiteurs" },
    // Todas las fotos de las visitas, con su exclusividad.
    { href: at("library"), label: t.tabLibrary, active: current === "library" },
    { href: at("roster"), label: t.tabRoster, active: current === "roster" },
    { href: at("directory"), label: t.tabDirectory, active: current === "directory" },
    { href: at("billing"), label: t.navBilling, active: current === "billing" },
  ];
}
