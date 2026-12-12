import type { createAdminClient } from "@/lib/supabase/admin";
import { creditoDelMes, mesDeParis } from "@/lib/credito";
import { buildInformePdf } from "@/lib/informe-pdf";
import type { Lang } from "@/lib/i18n/translations";

type Admin = ReturnType<typeof createAdminClient>;

/**
 * El informe del mes de un storyteller (Natalia, 2026-12-12): las casas que
 * visitó, las stories que publicó y a cuánta gente llegaron. Es el mismo PDF
 * que el de las casas (src/lib/informe-pdf.ts), con sus palabras. Se descarga
 * desde Mes visites y llega por correo el día 1 de cada mes.
 *
 * Como el de las casas, se calcula al vuelo desde las reservas.
 */
export type InformeCreador = {
  nombre: string;
  email: string | null;
  mes: string;
  visitas: {
    maison: string;
    fecha: string;
    stories: number;
    cuentas: number | null;
    vistas: number | null;
  }[];
  totales: { visitas: number; casas: number; stories: number; cuentas: number; vistas: number; credito: number };
};

export async function informeCreador(admin: Admin, creatorId: string, mes: string): Promise<InformeCreador | null> {
  const [anio, m] = mes.split("-").map(Number);
  if (!anio || !m || m < 1 || m > 12) return null;
  // Un día de margen a cada lado: el mes se decide con la hora de París.
  const desde = new Date(Date.UTC(anio, m - 1, 1) - 86400000).toISOString();
  const hasta = new Date(Date.UTC(anio, m, 1) + 86400000).toISOString();

  const [{ data: creador }, { data: reservas }, credito] = await Promise.all([
    admin.from("creators").select("full_name, handle, email").eq("id", creatorId).maybeSingle(),
    admin
      .from("reservations")
      .select("venue_id, slot_start, content_photo_paths, reach_views, reach_accounts")
      .eq("creator_id", creatorId)
      .eq("status", "completed")
      .gte("slot_start", desde)
      .lt("slot_start", hasta)
      .order("slot_start", { ascending: true }),
    creditoDelMes(admin, creatorId, mes),
  ]);
  if (!creador) return null;

  const filas = (reservas ?? []).filter((r) => mesDeParis(r.slot_start as string) === mes);
  const casaIds = [...new Set(filas.map((r) => r.venue_id as string))];
  const { data: casas } = casaIds.length
    ? await admin.from("comercios").select("id, name").in("id", casaIds)
    : { data: [] as { id: string; name: string }[] };
  const nombreDe = new Map((casas ?? []).map((c) => [c.id as string, c.name as string]));

  const visitas = filas.map((r) => ({
    maison: nombreDe.get(r.venue_id as string) ?? "",
    fecha: r.slot_start as string,
    // Cada captura subida es una story publicada, como en Mon profil.
    stories: ((r.content_photo_paths as string[] | null) ?? []).length,
    cuentas: (r.reach_accounts as number | null) ?? null,
    vistas: (r.reach_views as number | null) ?? null,
  }));

  return {
    nombre: (creador.full_name as string | null) || (creador.handle ? `@${creador.handle}` : ""),
    email: (creador.email as string | null) ?? null,
    mes,
    visitas,
    totales: {
      visitas: visitas.length,
      casas: casaIds.length,
      stories: visitas.reduce((n, v) => n + v.stories, 0),
      cuentas: visitas.reduce((n, v) => n + (v.cuentas ?? 0), 0),
      vistas: visitas.reduce((n, v) => n + (v.vistas ?? 0), 0),
      credito: credito.usado,
    },
  };
}

const T: Record<Lang, {
  eyebrow: string;
  visitas: (n: number) => string;
  casas: string;
  stories: string;
  cuentas: string;
  vistas: string;
  lista: string;
  detalle: (fecha: string, stories: number) => string;
  cifras: (c: string, v: string) => string;
  pie: string;
  archivo: string;
}> = {
  fr: {
    eyebrow: "Votre mois",
    visitas: (n) => (n === 1 ? "visite ce mois-ci" : "visites ce mois-ci"),
    casas: "Maisons",
    stories: "Stories publiées",
    cuentas: "Comptes atteints",
    vistas: "Vues",
    lista: "Les maisons visitées",
    detalle: (f, n) => `${f} · ${n} ${n === 1 ? "story" : "stories"}`,
    cifras: (c, v) => `${c} comptes atteints · ${v} vues`,
    pie: "Curato · Jamais une campagne, toujours une histoire",
    archivo: "mon-mois",
  },
  en: {
    eyebrow: "Your month",
    visitas: (n) => (n === 1 ? "visit this month" : "visits this month"),
    casas: "Houses",
    stories: "Stories published",
    cuentas: "Accounts reached",
    vistas: "Views",
    lista: "Houses visited",
    detalle: (f, n) => `${f} · ${n} ${n === 1 ? "story" : "stories"}`,
    cifras: (c, v) => `${c} accounts reached · ${v} views`,
    pie: "Curato · Never a campaign, always a story",
    archivo: "my-month",
  },
  es: {
    eyebrow: "Tu mes",
    visitas: (n) => (n === 1 ? "visita este mes" : "visitas este mes"),
    casas: "Maisons",
    stories: "Stories publicadas",
    cuentas: "Cuentas alcanzadas",
    vistas: "Vistas",
    lista: "Las maisons visitadas",
    detalle: (f, n) => `${f} · ${n} ${n === 1 ? "story" : "stories"}`,
    cifras: (c, v) => `${c} cuentas alcanzadas · ${v} vistas`,
    pie: "Curato · Nunca una campaña, siempre una historia",
    archivo: "mi-mes",
  },
};

export function nombreDelMes(mes: string, lang: Lang): string {
  const [anio, num] = mes.split("-").map(Number);
  return new Date(Date.UTC(anio, num - 1, 15)).toLocaleDateString(lang, { month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

/** El PDF del mes y su nombre de archivo. */
export async function pdfInformeCreador(d: InformeCreador, lang: Lang): Promise<{ bytes: Uint8Array; archivo: string }> {
  const t = T[lang] ?? T.fr;
  const n = (v: number | null) => (v == null ? "-" : v.toLocaleString(lang));
  const bytes = await buildInformePdf({
    maison: d.nombre,
    mes: nombreDelMes(d.mes, lang),
    visitas: d.totales.visitas,
    garantizadas: 0,
    debajo: false,
    cifras:
      d.totales.visitas > 0
        ? [
            { etiqueta: t.casas, valor: n(d.totales.casas) },
            { etiqueta: t.stories, valor: n(d.totales.stories) },
            { etiqueta: t.cuentas, valor: n(d.totales.cuentas) },
            { etiqueta: t.vistas, valor: n(d.totales.vistas) },
          ]
        : [],
    storytellers: d.visitas.map((v) => ({
      nombre: v.maison,
      detalle: t.detalle(
        new Date(v.fecha).toLocaleDateString(lang, { day: "numeric", month: "long", timeZone: "Europe/Paris" }),
        v.stories
      ),
      cifras: v.cuentas != null || v.vistas != null ? t.cifras(n(v.cuentas), n(v.vistas)) : "",
    })),
    fotos: [],
    textos: {
      eyebrow: t.eyebrow,
      visitasDe: t.visitas(d.totales.visitas),
      debajo: "",
      storytellers: t.lista,
      fotos: "",
      fotosNota: "",
      pie: t.pie,
    },
  });
  const slug = d.nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "storyteller";
  return { bytes, archivo: `curato-${t.archivo}-${d.mes}-${slug}.pdf` };
}
