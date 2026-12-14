// Las subcategorías de una casa (Natalia, 2026-12-14), en `comercios.detalle`
// (migración 062):
//
//   hotel        → estrellas: 1–5, o «palace» (la distinción francesa)
//   restaurante  → cocinas: hasta tres; michelin: guía, Bib Gourmand o 1–3 estrellas
//   wellness     → servicios
//   belleza      → servicios
//
// Lo que no corresponde a la categoría de la casa no se guarda: un hotel que
// pasa a restaurante no arrastra sus estrellas de hotel.

import { CATEGORIA } from "@/lib/oferta";

type Lang = "fr" | "en" | "es";
type Txt = Record<Lang, string>;

export type Detalle = {
  estrellas?: number | "palace";
  cocinas?: string[];
  michelin?: "guia" | "bib" | "1" | "2" | "3";
  servicios?: string[];
};

export const MAX_COCINAS = 3;

export const COCINAS: Record<string, Txt> = {
  francesa: { fr: "Française", en: "French", es: "Francesa" },
  bistronomia: { fr: "Bistronomie", en: "Bistronomy", es: "Bistronomía" },
  gastronomica: { fr: "Gastronomique", en: "Fine dining", es: "Gastronómica" },
  italiana: { fr: "Italienne", en: "Italian", es: "Italiana" },
  japonesa: { fr: "Japonaise", en: "Japanese", es: "Japonesa" },
  china: { fr: "Chinoise", en: "Chinese", es: "China" },
  coreana: { fr: "Coréenne", en: "Korean", es: "Coreana" },
  tailandesa: { fr: "Thaï", en: "Thai", es: "Tailandesa" },
  vietnamita: { fr: "Vietnamienne", en: "Vietnamese", es: "Vietnamita" },
  india: { fr: "Indienne", en: "Indian", es: "India" },
  libanesa: { fr: "Libanaise", en: "Lebanese", es: "Libanesa" },
  mediterranea: { fr: "Méditerranéenne", en: "Mediterranean", es: "Mediterránea" },
  espanola: { fr: "Espagnole", en: "Spanish", es: "Española" },
  latina: { fr: "Latino-américaine", en: "Latin American", es: "Latinoamericana" },
  mariscos: { fr: "Poissons et fruits de mer", en: "Seafood", es: "Pescados y mariscos" },
  vegetariana: { fr: "Végétarienne", en: "Vegetarian", es: "Vegetariana" },
  brunch: { fr: "Brunch", en: "Brunch", es: "Brunch" },
  pasteleria: { fr: "Pâtisserie et café", en: "Pastry and coffee", es: "Pastelería y café" },
  vinos: { fr: "Bar à vins", en: "Wine bar", es: "Bar de vinos" },
  cocteles: { fr: "Bar à cocktails", en: "Cocktail bar", es: "Coctelería" },
};

export const MICHELIN: Record<NonNullable<Detalle["michelin"]>, Txt> = {
  guia: { fr: "Guide Michelin", en: "Michelin Guide", es: "Guía Michelin" },
  bib: { fr: "Bib Gourmand", en: "Bib Gourmand", es: "Bib Gourmand" },
  "1": { fr: "1 étoile Michelin", en: "1 Michelin star", es: "1 estrella Michelin" },
  "2": { fr: "2 étoiles Michelin", en: "2 Michelin stars", es: "2 estrellas Michelin" },
  "3": { fr: "3 étoiles Michelin", en: "3 Michelin stars", es: "3 estrellas Michelin" },
};

export const SERVICIOS_WELLNESS: Record<string, Txt> = {
  spa: { fr: "Spa", en: "Spa", es: "Spa" },
  masaje: { fr: "Massage", en: "Massage", es: "Masaje" },
  hammam: { fr: "Hammam", en: "Hammam", es: "Hammam" },
  sauna: { fr: "Sauna", en: "Sauna", es: "Sauna" },
  piscina: { fr: "Piscine", en: "Pool", es: "Piscina" },
  facial: { fr: "Soin du visage", en: "Facial", es: "Tratamiento facial" },
  corporal: { fr: "Soin du corps", en: "Body treatment", es: "Tratamiento corporal" },
  yoga: { fr: "Yoga", en: "Yoga", es: "Yoga" },
  pilates: { fr: "Pilates", en: "Pilates", es: "Pilates" },
  meditacion: { fr: "Méditation", en: "Meditation", es: "Meditación" },
  fitness: { fr: "Fitness", en: "Fitness", es: "Fitness" },
  crio: { fr: "Cryothérapie", en: "Cryotherapy", es: "Crioterapia" },
};

export const SERVICIOS_BELLEZA: Record<string, Txt> = {
  peluqueria: { fr: "Coiffure", en: "Hair", es: "Peluquería" },
  color: { fr: "Coloration", en: "Colour", es: "Coloración" },
  barberia: { fr: "Barbier", en: "Barber", es: "Barbería" },
  manicura: { fr: "Manucure", en: "Manicure", es: "Manicura" },
  pedicura: { fr: "Pédicure", en: "Pedicure", es: "Pedicura" },
  maquillaje: { fr: "Maquillage", en: "Make-up", es: "Maquillaje" },
  facial: { fr: "Soin du visage", en: "Facial", es: "Tratamiento facial" },
  depilacion: { fr: "Épilation", en: "Hair removal", es: "Depilación" },
  cejas: { fr: "Cils et sourcils", en: "Lashes and brows", es: "Pestañas y cejas" },
};

/** Los servicios que se pueden elegir según la categoría, o null si no lleva. */
export function serviciosDe(categoria: string | null | undefined): Record<string, Txt> | null {
  if (categoria === CATEGORIA.wellness) return SERVICIOS_WELLNESS;
  if (categoria === CATEGORIA.belleza) return SERVICIOS_BELLEZA;
  return null;
}

/** Limpia lo que llega (de la base o del navegador) y deja solo lo de su categoría. */
export function detalleDe(raw: unknown, categoria: string | null | undefined): Detalle {
  const d = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Detalle = {};
  if (categoria === CATEGORIA.hotel) {
    if (d.estrellas === "palace") out.estrellas = "palace";
    else if (Number.isInteger(d.estrellas) && (d.estrellas as number) >= 1 && (d.estrellas as number) <= 5) out.estrellas = d.estrellas as number;
  } else if (categoria === CATEGORIA.gastronomia) {
    const cocinas = Array.isArray(d.cocinas) ? d.cocinas.filter((c): c is string => typeof c === "string" && c in COCINAS) : [];
    if (cocinas.length) out.cocinas = [...new Set(cocinas)].slice(0, MAX_COCINAS);
    if (typeof d.michelin === "string" && d.michelin in MICHELIN) out.michelin = d.michelin as Detalle["michelin"];
  } else {
    const lista = serviciosDe(categoria);
    if (lista) {
      const servicios = Array.isArray(d.servicios) ? d.servicios.filter((s): s is string => typeof s === "string" && s in lista) : [];
      if (servicios.length) out.servicios = [...new Set(servicios)];
    }
  }
  return out;
}

const ESTRELLAS_HOTEL: Record<Lang, (n: number) => string> = {
  fr: (n) => (n > 1 ? `${n} étoiles` : "1 étoile"),
  en: (n) => (n > 1 ? `${n} stars` : "1 star"),
  es: (n) => (n > 1 ? `${n} estrellas` : "1 estrella"),
};

/**
 * Lo que se enseña de una casa, en palabras: «5 étoiles», «Palace»,
 * «Japonaise», «1 étoile Michelin», «Spa», «Massage»…
 */
export function etiquetasDe(detalle: Detalle | null | undefined, categoria: string | null | undefined, lang: Lang): string[] {
  if (!detalle) return [];
  const d = detalleDe(detalle, categoria);
  const out: string[] = [];
  if (d.estrellas === "palace") out.push("Palace");
  else if (d.estrellas) out.push(ESTRELLAS_HOTEL[lang](d.estrellas));
  for (const c of d.cocinas ?? []) out.push(COCINAS[c][lang]);
  if (d.michelin) out.push(MICHELIN[d.michelin][lang]);
  const lista = serviciosDe(categoria);
  for (const s of d.servicios ?? []) if (lista) out.push(lista[s][lang]);
  return out;
}

/** Todas las palabras de una casa en los tres idiomas, para el buscador. */
export function palabrasDe(detalle: Detalle | null | undefined, categoria: string | null | undefined): string[] {
  return (["fr", "en", "es"] as Lang[]).flatMap((l) => etiquetasDe(detalle, categoria, l));
}
