import type { Lang } from "@/lib/i18n/translations";

/**
 * Qué fotografía cada storyteller.
 *
 * Sustituye a la pregunta "Quel type de contenu créez-vous ?" del cuestionario
 * de bienvenida (decisión de Natalia, 2026-09-11): la lista de la 16b dice cómo
 * mira una persona, no de qué habla. Se guarda en el mismo sitio que antes,
 * creator_survey_responses con question_slug "content_type", así que el
 * cuestionario, la 16b, el roster y el dossier leen y escriben lo mismo.
 *
 * Sin máximo (Natalia, 2026-12-12: "los creadores pueden poner todos los que
 * quieran"). El tope de 30 solo frena un envío absurdo, nadie lo ve.
 */
export const SUBJECT_QUESTION = "content_type";
export const SUBJECT_MAX = 30;

export const SUBJECTS = [
  { slug: "tables", fr: "Tables et cuisines", en: "Tables and kitchens", es: "Mesas y cocinas" },
  { slug: "interieurs", fr: "Intérieurs et matières", en: "Interiors and materials", es: "Interiores y materias" },
  { slug: "portraits", fr: "Portraits et gestes", en: "Portraits and gestures", es: "Retratos y gestos" },
  { slug: "soins", fr: "Soins et bien-être", en: "Care and wellness", es: "Cuidados y bienestar" },
] as const;

export type SubjectSlug = (typeof SUBJECTS)[number]["slug"];

// Las respuestas de antes de la migración 033, por si se lee alguna sin
// traducir: se enseñan con la etiqueta que tenían, en el idioma de quien mira.
const ANTIGUAS: Record<string, Record<Lang, string>> = {
  food: { fr: "Food", en: "Food", es: "Food" },
  hotel_reviews: { fr: "Hôtels", en: "Hotels", es: "Hoteles" },
  wellness: { fr: "Bien-être", en: "Wellness", es: "Bienestar" },
  fashion_adjacent: { fr: "Mode", en: "Fashion", es: "Moda" },
  lifestyle: { fr: "Lifestyle", en: "Lifestyle", es: "Lifestyle" },
  travel: { fr: "Voyage", en: "Travel", es: "Viajes" },
};

export function subjectLabel(slug: string, lang: Lang = "fr"): string {
  const s = SUBJECTS.find((x) => x.slug === slug);
  return s ? s[lang] : ANTIGUAS[slug]?.[lang] ?? slug;
}

export function isSubject(value: unknown): value is SubjectSlug {
  return SUBJECTS.some((s) => s.slug === value);
}

/**
 * Las categorías que crea el propio storyteller cuando la suya no está
 * (Natalia, 2026-12-12: "si no existe, ellos la crean"). Se guardan tal cual,
 * en el mismo array que las de la lista, con su texto: "Lifestyle", "Sport".
 * Las respuestas antiguas (food, travel…) no cuentan como propias: siguen
 * fuera, como decidió la migración 033.
 */
export const PROPIA_MAX = 32;

const plano = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** El texto limpio: sin espacios de más y con la primera en mayúscula. */
export function limpiarPropia(texto: string): string {
  const t = texto.replace(/\s+/g, " ").trim().slice(0, PROPIA_MAX);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function esPropia(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const t = value.trim();
  if (t.length < 2 || t.length > PROPIA_MAX) return false;
  if (isSubject(t) || t in ANTIGUAS) return false;
  // Que no repita una de la lista con otras palabras exactas.
  return !SUBJECTS.some((s) => [s.fr, s.en, s.es].some((l) => plano(l) === plano(t)));
}

/** Una de la lista o una propia: lo que se puede guardar. */
export function esTema(value: unknown): value is string {
  return isSubject(value) || esPropia(value);
}

/** La misma categoría escrita de dos maneras cuenta una vez ("sport" y "Sport"). */
export function mismaPropia(a: string, b: string): boolean {
  return plano(a) === plano(b);
}
