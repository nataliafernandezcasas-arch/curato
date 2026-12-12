/**
 * El fondo de cada página (Natalia, 2026-12-02): ya no es siempre la misma
 * flor. Cada página tiene el suyo y lo conserva, así que volver a una pantalla
 * es volver también a su foto.
 *
 * Las pestañas de cada espacio van en el orden de su menú y se reparten las
 * fotos por turno: dos pestañas seguidas nunca comparten fondo. Cualquier otra
 * página (una casa, reservar, ajustes, el acceso) sale de su dirección, siempre
 * la misma para la misma dirección.
 *
 * Los archivos están en public/ con los nombres que les puso Natalia.
 */
export const FONDOS = [
  "/background1.jpg",
  "/Background2.jpg",
  "/Background3.jpg",
  "/Background4.jpg",
  "/Background5.jpg",
  "/Background6.jpg",
] as const;

const PESTANAS: string[][] = [
  ["/dashboard/storyteller", "/dashboard/storyteller/visits", "/dashboard/storyteller/profil"],
  [
    "/dashboard/business?demandes",
    "/dashboard/business/qr",
    "/dashboard/business",
    "/dashboard/business/calendrier",
    "/dashboard/business?visitors",
    "/dashboard/business?library",
    "/dashboard/business?roster",
    "/dashboard/business?directory",
    "/dashboard/business?billing",
  ],
  ["/dashboard/recruiter", "/dashboard/recruiter/reglages"],
  // El admin, en el orden de su menú (Natalia, 2026-12-12).
  [
    "/admin/overview",
    "/admin",
    "/admin/suggestions",
    "/admin/membres",
    "/admin/creators",
    "/admin/maisons",
    "/admin/recruiters",
    "/admin/outils",
    "/admin/nuevo",
    "/admin/qr",
    "/admin/administradores",
  ],
];

/** La clave de una página: su ruta y, en la casa, la sección. */
export function claveDePagina(pathname: string, section: string | null): string {
  const ruta = pathname.replace(/\/+$/, "") || "/";
  return section && section !== "profile" ? `${ruta}?${section}` : ruta;
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function fondoDePagina(pathname: string, section: string | null = null): string {
  const clave = claveDePagina(pathname, section);
  for (const lista of PESTANAS) {
    const i = lista.indexOf(clave);
    if (i >= 0) return FONDOS[i % FONDOS.length];
  }
  // Las páginas de una casa concreta (/maison/<id>, /reserver) comparten la
  // foto de su casa: se quita el último tramo de reservar.
  const base = clave.replace(/\/reserver$/, "");
  return FONDOS[hash(base) % FONDOS.length];
}
