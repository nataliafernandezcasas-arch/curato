"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Ciudades } from "@/components/member/ciudades";
import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n/LanguageContext";
import { translations } from "@/lib/i18n/translations";
import { downscaleImage } from "@/lib/image-downscale";
import {
  PORTFOLIO_ACCEPT,
  PORTFOLIO_MIN,
  PORTFOLIO_MAX,
  STATS_MIN,
  STATS_MAX,
  STATS_MAX_EDGE,
  FOLLOWERS_MIN,
  isAllowedImage,
} from "@/lib/candidature-portfolio";

const fade = (d = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: d, duration: 0.7, ease: [0.16, 1, 0.3, 1] as const },
});

type Type = "creator" | "maison" | null;

// Los campos nuevos de la candidatura de un storyteller (2026-10-22).
const TB: Record<"fr" | "en" | "es", {
  followers: string; followersPlaceholder: string; followersHelp: string; followersMin: string;
  cities: string; citiesHelp: string;
  citiesPlaceholder: string; citiesRequired: string; add: string; remove: string;
}> = {
  fr: {
    followers: "Abonnés Instagram",
    followersPlaceholder: "12 500",
    followersHelp: "Curato est ouvert à partir de 5 000 abonnés.",
    followersMin: "Il faut au moins 5 000 abonnés Instagram pour candidater.",
    cities: "Où êtes-vous basé(e) ?",
    citiesHelp: "Une ville, ou plusieurs si vous vivez entre deux villes ou voyagez souvent.",
    citiesPlaceholder: "Paris",
    citiesRequired: "Indiquez au moins une ville où vous êtes basé(e).",
    add: "Ajouter",
    remove: "Retirer",
  },
  en: {
    followers: "Instagram followers",
    followersPlaceholder: "12,500",
    followersHelp: "Curato is open from 5,000 followers.",
    followersMin: "You need at least 5,000 Instagram followers to apply.",
    cities: "Where are you based?",
    citiesHelp: "One city, or several if you live between two cities or travel often.",
    citiesPlaceholder: "Paris",
    citiesRequired: "Add at least one city where you're based.",
    add: "Add",
    remove: "Remove",
  },
  es: {
    followers: "Seguidores de Instagram",
    followersPlaceholder: "12.500",
    followersHelp: "Curato está abierto a partir de 5.000 seguidores.",
    followersMin: "Hacen falta al menos 5.000 seguidores de Instagram para candidatar.",
    cities: "¿Dónde estás basado/a?",
    citiesHelp: "Una ciudad, o varias si vives entre dos ciudades o viajas a menudo.",
    citiesPlaceholder: "París",
    citiesRequired: "Indica al menos una ciudad donde estás basado/a.",
    add: "Añadir",
    remove: "Quitar",
  },
};

// Cómo se enteró de Curato (2026-12-02). Se guarda la etiqueta en francés
// para que el admin lea siempre lo mismo, sea cual sea el idioma del form.
const ORIGENES: { fr: string; en: string; es: string }[] = [
  { fr: "Instagram", en: "Instagram", es: "Instagram" },
  { fr: "Un ami, un proche", en: "A friend", es: "Un amigo, alguien cercano" },
  { fr: "Un créateur, une créatrice", en: "A creator", es: "Un creador, una creadora" },
  { fr: "Une maison du réseau", en: "A house in the network", es: "Una casa de la red" },
  { fr: "La presse", en: "The press", es: "La prensa" },
  { fr: "Une recherche en ligne", en: "An online search", es: "Una búsqueda en internet" },
  { fr: "Un événement", en: "An event", es: "Un evento" },
];
const OTRO = "Autre";

const TH: Record<"fr" | "en" | "es", { label: string; choose: string; other: string; otherPlaceholder: string }> = {
  fr: { label: "Comment avez-vous connu Curato ?", choose: "Choisir", other: "Autre", otherPlaceholder: "Dites-nous en quelques mots" },
  en: { label: "How did you hear about Curato?", choose: "Choose", other: "Other", otherPlaceholder: "Tell us in a few words" },
  es: { label: "¿Cómo conociste Curato?", choose: "Elegir", other: "Otro", otherPlaceholder: "Cuéntanos en pocas palabras" },
};

// Las capturas de sus estadísticas de Instagram (2026-12-02).
const TS: Record<"fr" | "en" | "es", { label: string; help: string; add: string; required: string }> = {
  fr: {
    label: "Vos statistiques Instagram",
    help: "Une à trois captures de vos statistiques des 30 derniers jours : votre audience (âge, genre), ses principales villes et pays, la portée moyenne de vos stories, les comptes atteints et le taux d'interaction.",
    add: "Ajouter des captures",
    required: "Joignez au moins une capture de vos statistiques Instagram.",
  },
  en: {
    label: "Your Instagram insights",
    help: "One to three screenshots of your insights for the last 30 days: your audience (age, gender), its top cities and countries, your average story reach, accounts reached and engagement rate.",
    add: "Add screenshots",
    required: "Attach at least one screenshot of your Instagram insights.",
  },
  es: {
    label: "Tus estadísticas de Instagram",
    help: "Entre una y tres capturas de tus estadísticas de los últimos 30 días: tu audiencia (edad, género), sus principales ciudades y países, el alcance medio de tus stories, las cuentas alcanzadas y la tasa de interacción.",
    add: "Añadir capturas",
    required: "Adjunta al menos una captura de tus estadísticas de Instagram.",
  },
};

const PESO: Record<string, string> = {
  fr: "Vos photos sont trop lourdes pour être envoyées ensemble. Retirez-en une ou choisissez des images plus légères.",
  en: "Your photos are too heavy to send together. Remove one or choose lighter images.",
  es: "Tus fotos pesan demasiado para enviarlas juntas. Quita una o elige imágenes más ligeras.",
};

export default function CandidaturePage() {
  const [type, setType] = useState<Type>(null);
  const [form, setForm] = useState({ name: "", email: "", instagram: "", website: "", message: "", photoStyle: "" });
  // Kept as previews so the applicant sees the edit they are making, and so a
  // second pick adds to the selection instead of silently replacing it.
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  // Sus seguidores y dónde está basado (una ciudad o varias).
  const [seguidores, setSeguidores] = useState("");
  const [ciudades, setCiudades] = useState<string[]>([]);
  const [stats, setStats] = useState<{ file: File; url: string }[]>([]);
  const [origen, setOrigen] = useState("");
  const [origenOtro, setOrigenOtro] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const { lang } = useLang();
  const t = translations[lang].candidature;

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);
  useEffect(() => () => stats.forEach((p) => URL.revokeObjectURL(p.url)), [stats]);

  function addStats(picked: FileList | null) {
    if (!picked) return;
    setError("");
    const room = STATS_MAX - stats.length;
    const accepted = Array.from(picked).filter((f) => isAllowedImage(f.type)).slice(0, room);
    if (accepted.length === 0) return;
    setStats((prev) => [...prev, ...accepted.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  function removeStat(index: number) {
    setStats((prev) => {
      URL.revokeObjectURL(prev[index].url);
      return prev.filter((_, i) => i !== index);
    });
  }

  function addPhotos(picked: FileList | null) {
    if (!picked) return;
    setError("");
    const room = PORTFOLIO_MAX - photos.length;
    const accepted = Array.from(picked).filter((f) => isAllowedImage(f.type)).slice(0, room);
    if (accepted.length === 0) return;
    setPhotos((prev) => [
      ...prev,
      ...accepted.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].url);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ageConfirmed) {
      setError(t.ageRequired);
      return;
    }
    if (!termsAccepted) {
      setError(t.termsRequired);
      return;
    }
    if (type === "creator") {
      if ((Number(seguidores) || 0) < FOLLOWERS_MIN) {
        setError(TB[lang].followersMin);
        return;
      }
      if (ciudades.length === 0) {
        setError(TB[lang].citiesRequired);
        return;
      }
      if (!form.photoStyle.trim()) {
        setError(t.styleRequired);
        return;
      }
      if (photos.length < PORTFOLIO_MIN) {
        setError(t.portfolioRequired.replace("{min}", String(PORTFOLIO_MIN)));
        return;
      }
      if (stats.length < STATS_MIN) {
        setError(TS[lang].required);
        return;
      }
    }
    setLoading(true);
    setError("");

    try {
      const body = new FormData();
      body.set("type", type ?? "");
      body.set("name", form.name);
      body.set("email", form.email.toLowerCase().trim());
      if (form.instagram) body.set("instagram", form.instagram);
      // «kalatra.com» o «www.kalatra.com» valen: se les pone https:// delante.
      const web = form.website.trim();
      if (web) body.set("website", /^https?:\/\//i.test(web) ? web : `https://${web}`);
      if (form.message) body.set("message", form.message);
      if (origen) {
        const otro = origenOtro.trim();
        body.set("heard_from", origen === OTRO ? (otro ? `${OTRO} : ${otro}` : OTRO) : origen);
      }
      if (type === "creator") {
        body.set("photo_style", form.photoStyle.trim());
        if (seguidores) body.set("followers", seguidores);
        body.set("cities", JSON.stringify(ciudades));
      }
      body.set("age_confirmed", "true");
      body.set("terms_accepted", "true");

      // Straight off a phone these are far too heavy to travel together, so each
      // one is resized in the browser before it joins the request.
      if (type === "creator") {
        for (const { file } of photos) {
          body.append("photos", await downscaleImage(file));
        }
        for (const { file } of stats) {
          body.append("stats", await downscaleImage(file, STATS_MAX_EDGE));
        }
      }

      const res = await fetch("/api/candidature", { method: "POST", body });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Un 400 dice qué corregir (la foto, el formato, la edad): se enseña
        // tal cual. Antes todo se convertía en el mismo error genérico.
        if (res.status === 413) setError(PESO[lang] ?? PESO.fr);
        else if (res.status === 400 && typeof data.error === "string") setError(data.error);
        else setError(t.error);
        return;
      }

      setSubmitted(true);
    } catch {
      setError(t.error);
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-[100dvh] relative flex items-center justify-center px-5">
        <div className="absolute inset-0">
          <img src="/hero-floral.jpeg" alt="" className="w-full h-full object-cover object-center" />
          <div className="absolute inset-0 bg-charcoal-deep/75 backdrop-blur-sm" />
        </div>
        <motion.div {...fade()} className="relative z-10 text-center max-w-md">
          <Link href="/" className="inline-block mb-12">
            <img src="/logo-curato-simple.png" alt="curato" style={{ height: "14px", width: "auto" }} />
          </Link>
          <p className="font-serif text-capitale tracking-[0.35em] uppercase text-champagne/60 mb-6">{t.successBadge}</p>
          <h1 className="font-serif text-cifra font-light tracking-[0.28em] uppercase text-text-primary mb-6">{t.successTitle}</h1>
          <p className="font-serif text-corps font-light text-text-secondary leading-relaxed mb-10">{t.successText}</p>
          <Link href="/" className="font-serif text-legende tracking-widest uppercase text-champagne/60 hover:text-champagne transition-colors">
            {t.successBack}
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] relative flex items-center justify-center px-5 py-20">
      <div className="absolute inset-0">
        <img src="/hero-floral.jpeg" alt="" className="w-full h-full object-cover object-center" />
        <div className="absolute inset-0 bg-charcoal-deep/75 backdrop-blur-sm" />
      </div>

      <div className="relative z-10 w-full max-w-[520px]">
        <div className="text-center mb-12">
          <Link href="/" className="inline-block mb-8">
            <img src="/logo-curato-simple.png" alt="curato" style={{ height: "14px", width: "auto" }} />
          </Link>
          <h1 className="font-serif text-grande font-light tracking-[0.35em] uppercase text-text-primary">{t.title}</h1>
          <p className="font-serif text-legende font-light text-text-muted mt-3 tracking-wide">{t.badge}</p>
        </div>

        {!type ? (
          <motion.div {...fade(0.1)} className="space-y-4">
            <p className="font-serif text-capitale tracking-[0.3em] uppercase text-champagne/50 text-center mb-8">{t.chooseLabel}</p>
            <button
              onClick={() => setType("creator")}
              className="w-full group border border-border bg-charcoal-mid/40 p-8 text-left hover:border-champagne/40 hover:bg-charcoal-mid transition-all duration-300"
            >
              <p className="font-serif text-capitale tracking-[0.3em] uppercase text-champagne/50 mb-3">{t.creatorLabel}</p>
              <p className="font-serif text-sous-titre font-light tracking-wider uppercase text-text-primary">{t.creatorTitle}</p>
              <p className="font-serif text-corps font-light text-text-muted mt-3 leading-relaxed">{t.creatorDesc}</p>
            </button>
            <button
              onClick={() => setType("maison")}
              className="w-full group border border-border bg-charcoal-mid/40 p-8 text-left hover:border-copper/40 hover:bg-charcoal-mid transition-all duration-300"
            >
              <p className="font-serif text-capitale tracking-[0.3em] uppercase text-copper/50 mb-3">{t.maisonLabel}</p>
              <p className="font-serif text-sous-titre font-light tracking-wider uppercase text-text-primary">{t.maisonTitle}</p>
              <p className="font-serif text-corps font-light text-text-muted mt-3 leading-relaxed">{t.maisonDesc}</p>
            </button>
          </motion.div>
        ) : (
          <motion.form {...fade(0.1)} onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center gap-4 mb-8">
              <button type="button" onClick={() => setType(null)} className="font-serif text-capitale tracking-[0.2em] uppercase text-text-muted/50 hover:text-text-muted transition-colors">
                {t.back}
              </button>
              <span className="font-serif text-capitale tracking-[0.3em] uppercase text-champagne/50">
                {type === "creator" ? t.creatorLabel : t.maisonLabel}
              </span>
            </div>

            <div>
              <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                {type === "creator" ? t.nameLabel : t.nameLabelMaison}
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} autoCapitalize="words"
                required
                className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                placeholder={type === "creator" ? t.namePlaceholder : t.namePlaceholderMaison}
              />
            </div>

            <div>
              <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">{t.emailLabel}</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                placeholder={t.emailPlaceholder}
              />
            </div>

            {type === "creator" && (
              <div>
                <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">{t.instagramLabel}</label>
                <input
                  type="text"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                  className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                  placeholder={t.instagramPlaceholder}
                />
              </div>
            )}

            {type === "creator" && (
              <>
                <div>
                  <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">{TB[lang].followers}
                    <span className="text-copper/70"> *</span>
                  </label>
                  <p className="font-serif text-legende font-light text-text-muted/60 leading-relaxed mb-3">{TB[lang].followersHelp}</p>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={seguidores}
                    onChange={(e) => setSeguidores(e.target.value.replace(/\D/g, "").slice(0, 9))}
                    className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                    placeholder={TB[lang].followersPlaceholder}
                    required
                  />
                  {seguidores !== "" && Number(seguidores) < FOLLOWERS_MIN && (
                    <p className="mt-2 font-serif text-legende font-light text-copper/80">{TB[lang].followersMin}</p>
                  )}
                </div>
                <div>
                  <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                    {TB[lang].cities}
                    <span className="text-copper/70"> *</span>
                  </label>
                  <p className="font-serif text-legende font-light text-text-muted/60 leading-relaxed mb-3">{TB[lang].citiesHelp}</p>
                  <Ciudades
                    valor={ciudades}
                    onChange={setCiudades}
                    placeholder={TB[lang].citiesPlaceholder}
                    anadir={TB[lang].add}
                    quitar={TB[lang].remove}
                    inputClassName="px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                  />
                </div>
              </>
            )}

            {/* A creator is chosen for their eye, so the eye has to be on the form.
                Both fields are required for creators and absent for maisons. */}
            {type === "creator" && (
              <>
                <div>
                  <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                    {t.styleLabel}
                    <span className="text-copper/70"> *</span>
                  </label>
                  <textarea
                    value={form.photoStyle}
                    onChange={(e) => setForm({ ...form, photoStyle: e.target.value })}
                    rows={3}
                    maxLength={400}
                    required
                    className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40 resize-none"
                    placeholder={t.stylePlaceholder}
                  />
                </div>

                <div>
                  <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                    {t.portfolioLabel}
                    <span className="text-copper/70"> *</span>
                  </label>
                  <p className="font-serif text-legende font-light text-text-muted/60 leading-relaxed mb-4">
                    {t.portfolioHelp
                      .replace("{min}", String(PORTFOLIO_MIN))
                      .replace("{max}", String(PORTFOLIO_MAX))}
                  </p>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 mb-4">
                      {photos.map((p, i) => (
                        <div key={p.url} className="relative aspect-square group">
                          <img src={p.url} alt="" className="w-full h-full object-cover border border-border" />
                          <button
                            type="button"
                            onClick={() => removePhoto(i)}
                            aria-label={t.portfolioRemove}
                            className="absolute top-1 right-1 w-7 h-7 flex items-center justify-center bg-charcoal-deep/80 border border-border text-text-secondary hover:text-text-primary hover:border-champagne/40 transition-colors font-serif text-corps leading-none"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {photos.length < PORTFOLIO_MAX && (
                    <label className="block w-full border border-dashed border-border hover:border-champagne/40 bg-charcoal-mid/40 hover:bg-charcoal-mid transition-all duration-300 py-7 text-center cursor-pointer">
                      <input
                        type="file"
                        accept={PORTFOLIO_ACCEPT}
                        multiple
                        onChange={(e) => {
                          addPhotos(e.target.files);
                          // Clear it so picking the same file twice still fires onChange.
                          e.target.value = "";
                        }}
                        className="sr-only"
                      />
                      <span className="font-serif text-legende tracking-[0.2em] uppercase text-champagne/60">
                        {t.portfolioAdd}
                      </span>
                    </label>
                  )}

                  <p className="font-serif text-legende font-light text-text-muted/40 mt-3 tracking-wide">
                    {t.portfolioCount
                      .replace("{n}", String(photos.length))
                      .replace("{min}", String(PORTFOLIO_MIN))}
                  </p>
                </div>

                <div>
                  <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                    {TS[lang].label}
                    <span className="text-copper/70"> *</span>
                  </label>
                  <p className="font-serif text-legende font-light text-text-muted/60 leading-relaxed mb-4">{TS[lang].help}</p>

                  {stats.length > 0 && (
                    <div className="grid grid-cols-3 gap-2 mb-4">
                      {stats.map((p, i) => (
                        <div key={p.url} className="relative aspect-[9/16]">
                          <img src={p.url} alt="" className="w-full h-full object-cover object-top border border-border" />
                          <button
                            type="button"
                            onClick={() => removeStat(i)}
                            aria-label={t.portfolioRemove}
                            className="absolute top-1 right-1 w-7 h-7 flex items-center justify-center bg-charcoal-deep/80 border border-border text-text-secondary hover:text-text-primary hover:border-champagne/40 transition-colors font-serif text-corps leading-none"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {stats.length < STATS_MAX && (
                    <label className="block w-full border border-dashed border-border hover:border-champagne/40 bg-charcoal-mid/40 hover:bg-charcoal-mid transition-all duration-300 py-7 text-center cursor-pointer">
                      <input
                        type="file"
                        accept={PORTFOLIO_ACCEPT}
                        multiple
                        onChange={(e) => {
                          addStats(e.target.files);
                          e.target.value = "";
                        }}
                        className="sr-only"
                      />
                      <span className="font-serif text-legende tracking-[0.2em] uppercase text-champagne/60">{TS[lang].add}</span>
                    </label>
                  )}
                </div>
              </>
            )}

            {type === "maison" && (
              <div>
                <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">{t.websiteLabel}</label>
                <input
                  // Texto y no "url": el navegador exige https:// y rechazaba
                  // «www.kalatra.com». El https:// lo pone el envío.
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                  placeholder={t.websitePlaceholder}
                />
              </div>
            )}

            <div>
              <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                {type === "creator" ? t.whyLabel : t.describeLabel}
                <span className="normal-case tracking-normal ml-2 text-text-muted/40">{t.optional}</span>
              </label>
              <textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                rows={4}
                className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40 resize-none"
                placeholder={type === "creator" ? t.whyPlaceholder : t.describePlaceholder}
              />
            </div>

            <div>
              <label className="block font-serif text-capitale tracking-[0.25em] uppercase text-champagne/60 mb-3">
                {TH[lang].label}
                <span className="normal-case tracking-normal ml-2 text-text-muted/40">{t.optional}</span>
              </label>
              <select
                value={origen}
                onChange={(e) => setOrigen(e.target.value)}
                className="w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors"
              >
                <option value="">{TH[lang].choose}</option>
                {ORIGENES.map((o) => (
                  <option key={o.fr} value={o.fr}>{o[lang]}</option>
                ))}
                <option value={OTRO}>{TH[lang].other}</option>
              </select>
              {origen === OTRO && (
                <input
                  type="text"
                  value={origenOtro}
                  onChange={(e) => setOrigenOtro(e.target.value)}
                  maxLength={120}
                  className="mt-3 w-full px-5 py-4 border border-border bg-charcoal-mid/60 text-text-primary font-serif text-corps font-light focus:outline-none focus:border-champagne/40 transition-colors placeholder:text-text-muted/40"
                  placeholder={TH[lang].otherPlaceholder}
                />
              )}
            </div>

            {/* Age 18+ attestation (RGPD) */}
            <label className="flex items-start gap-3 cursor-pointer group pt-2">
              <input
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => setAgeConfirmed(e.target.checked)}
                className="mt-1 w-4 h-4 accent-champagne cursor-pointer flex-shrink-0"
              />
              <span className="font-serif text-legende font-light text-text-secondary leading-relaxed tracking-wide group-hover:text-text-primary transition-colors">
                {t.ageLabel}
                <span className="text-copper/70"> *</span>
              </span>
            </label>

            {/* Terms & Conditions acceptance */}
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 w-4 h-4 accent-champagne cursor-pointer flex-shrink-0"
              />
              <span className="font-serif text-legende font-light text-text-secondary leading-relaxed tracking-wide group-hover:text-text-primary transition-colors">
                {t.termsLabel}{" "}
                <Link
                  href="/condiciones"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-champagne/80 hover:text-champagne underline underline-offset-2 transition-colors"
                  onClick={(e) => e.stopPropagation()}
                >
                  {t.termsLink}
                </Link>
                <span className="text-copper/70"> *</span>
              </span>
            </label>

            {error && (
              <p className="font-serif text-legende font-light text-copper/80 leading-relaxed border-l border-copper/40 pl-4">{error}</p>
            )}

            <button
              type="submit"
              disabled={
                loading ||
                !ageConfirmed ||
                !termsAccepted ||
                (type === "creator" && (photos.length < PORTFOLIO_MIN || stats.length < STATS_MIN || !form.photoStyle.trim()))
              }
              className="w-full font-serif text-legende tracking-widest uppercase text-charcoal-deep bg-champagne py-4 hover:bg-copper hover:text-white transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? t.submitting : t.submitBtn}
            </button>

            <p className="text-center font-serif text-legende font-light text-text-muted/50 tracking-wide">{t.note}</p>
          </motion.form>
        )}
      </div>
    </div>
  );
}
