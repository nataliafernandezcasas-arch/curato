import type { NavLink } from "../dashboard-nav";

type T = { navAddresses: string; navVisits: string; navProfile: string; navMessages: string };

/**
 * Los cuatro sitios del storyteller, los cuatro en la barra de abajo: Mensajes
 * es el cuarto desde la mensajería con las casas (migración 059), con su cifra
 * de mensajes sin leer.
 */
export function STORYTELLER_LINKS(
  t: T,
  current: "addresses" | "visits" | "profile" | "reglages" | "mensajes"
): NavLink[] {
  return [
    { href: "/dashboard/storyteller", label: t.navAddresses, active: current === "addresses", icono: "adresses", barra: true },
    { href: "/dashboard/storyteller/visits", label: t.navVisits, active: current === "visits", icono: "visites", barra: true },
    {
      href: "/dashboard/storyteller/mensajes",
      label: t.navMessages,
      active: current === "mensajes",
      icono: "mensajes",
      contador: "mensajes-creador",
      barra: true,
    },
    { href: "/dashboard/storyteller/profil", label: t.navProfile, active: current === "profile" || current === "reglages", icono: "profil", barra: true },
  ];
}
