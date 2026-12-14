"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Ciudades } from "@/components/member/ciudades";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/member/button";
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

// La candidatura, paso a paso (Natalia, 2026-12-14): un tema por pantalla,
// sobre la espiral azul, con los recuadros de cristal de la app.
type Paso = "toi" | "instagram" | "regard" | "fin";
const PASOS_CREADOR: Paso[] = ["toi", "instagram", "regard", "fin"];
const PASOS_CASA: Paso[] = ["toi", "fin"];

const TP: Record<"fr" | "en" | "es", {
  titulos: Record<Paso, string>;
  paso: (n: number, total: number) => string;
  seguir: string;
  atras: string;
  nombre: string;
  email: string;
}> = {
  fr: {
    titulos: { toi: "Vous", instagram: "Votre Instagram", regard: "Votre travail", fin: "Pour finir" },
    paso: (n, total) => `Étape ${n} sur ${total}`,
    seguir: "Continuer",
    atras: "Retour",
    nombre: "Indiquez votre nom.",
    email: "Indiquez une adresse email valide.",
  },
  en: {
    titulos: { toi: "You", instagram: "Your Instagram", regard: "Your work", fin: "To finish" },
    paso: (n, total) => `Step ${n} of ${total}`,
    seguir: "Continue",
    atras: "Back",
    nombre: "Enter your name.",
    email: "Enter a valid email address.",
  },
  es: {
    titulos: { toi: "Tú", instagram: "Tu Instagram", regard: "Tu trabajo", fin: "Para terminar" },
    paso: (n, total) => `Paso ${n} de ${total}`,
    seguir: "Continuar",
    atras: "Atrás",
    nombre: "Indica tu nombre.",
    email: "Indica un email válido.",
  },
};

// Las clases de la app: la etiqueta en champagne, el campo de cristal.
const LABEL = "mb-bloque block text-capitale uppercase tracking-capitale text-accent";
const AYUDA = "mb-bloque text-legende text-text-secondary";
const CAMPO = "campo-cristal text-corps text-text-primary";
const ESTRELLA = <span className="text-copper-vif"> *</span>;

/** La espiral azul detrás, con un velo para que el texto se lea. */
function Espiral() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/Background2.jpg" alt="" className="h-full w-full object-cover" />
      <div className="fondo-flor-velo absolute inset-0" style={{ "--velo": 0.62 } as React.CSSProperties} />
    </div>
  );
}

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
  const [paso, setPaso] = useState(0);
  const { lang } = useLang();
  const t = translations[lang].candidature;
  const tp = TP[lang] ?? TP.fr;
  const pasos = type === "maison" ? PASOS_CASA : PASOS_CREADOR;
  const actual = pasos[Math.min(paso, pasos.length - 1)];
  const ultimo = paso >= pasos.length - 1;

  // Lo que falta en un paso, o null si se puede seguir.
  function faltaEn(p: Paso): string | null {
    if (p === "toi") {
      if (!form.name.trim()) return tp.nombre;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return tp.email;
    }
    if (p === "instagram") {
      if ((Number(seguidores) || 0) < FOLLOWERS_MIN) return TB[lang].followersMin;
      if (ciudades.length === 0) return TB[lang].citiesRequired;
    }
    if (p === "regard") {
      if (!form.photoStyle.trim()) return t.styleRequired;
      if (photos.length < PORTFOLIO_MIN) return t.portfolioRequired.replace("{min}", String(PORTFOLIO_MIN));
      if (stats.length < STATS_MIN) return TS[lang].required;
    }
    return null;
  }

  function irA(n: number) {
    setError("");
    setPaso(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function elegirTipo(tipo: Type) {
    setType(tipo);
    setPaso(0);
    setError("");
  }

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
    // En los pasos de antes, Intro o Continuar llevan al siguiente.
    if (!ultimo) {
      const falta = faltaEn(actual);
      if (falta) setError(falta);
      else irA(paso + 1);
      return;
    }
    // Lo de los pasos anteriores se vuelve a mirar antes de enviar.
    for (let i = 0; i < pasos.length - 1; i++) {
      const falta = faltaEn(pasos[i]);
      if (falta) {
        irA(i);
        setError(falta);
        return;
      }
    }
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

  const cabecera = (
    <div className="mb-rango text-center">
      <Link href="/" className="mb-rango inline-block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-curato-simple.png" alt="curato" style={{ height: "22px", width: "auto" }} />
      </Link>
      <h1 className="font-titulo text-sous-titre uppercase tracking-titre text-text-primary">{t.title}</h1>
      <p className="mt-bloque text-legende text-text-secondary">{t.badge}</p>
    </div>
  );

  // La tarjeta oscura de cristal: protege el texto de la espiral.
  const TARJETA = "caja-cristal !bg-[rgba(20,16,14,0.62)] p-5 sm:p-6";

  if (submitted) {
    return (
      <div className="relative flex min-h-[100dvh] items-center justify-center px-pagina py-respiro">
        <Espiral />
        <motion.div {...fade()} className="relative z-10 w-full max-w-[440px]">
          {cabecera}
          <div className={`${TARJETA} text-center`}>
            <p className="mb-fila text-capitale uppercase tracking-capitale text-accent">{t.successBadge}</p>
            <h2 className="mb-fila font-titulo text-cifra font-light text-text-primary">{t.successTitle}</h2>
            <p className="mb-rango text-corps text-text-secondary">{t.successText}</p>
            <Link href="/" className="text-capitale uppercase tracking-capitale text-accent">
              {t.successBack}
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const quitarFoto = (onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={t.portfolioRemove}
      className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-[rgba(20,16,14,0.8)] text-corps leading-none text-text-primary"
    >
      ×
    </button>
  );
  const subir = (texto: string, onFiles: (f: FileList | null) => void) => (
    <label className="campo-cristal block cursor-pointer !border-dashed py-6 text-center">
      <input
        type="file"
        accept={PORTFOLIO_ACCEPT}
        multiple
        onChange={(e) => {
          onFiles(e.target.files);
          // Se vacía para que elegir dos veces el mismo archivo funcione.
          e.target.value = "";
        }}
        className="sr-only"
      />
      <span className="text-capitale uppercase tracking-capitale text-accent">{texto}</span>
    </label>
  );

  return (
    <div className="relative flex min-h-[100dvh] justify-center px-pagina py-respiro">
      <Espiral />

      <div className="relative z-10 w-full max-w-[480px]">
        {cabecera}

        {!type ? (
          <motion.div {...fade(0.1)} className="space-y-fila">
            <p className="mb-fila text-center text-capitale uppercase tracking-capitale text-accent">{t.chooseLabel}</p>
            {(["creator", "maison"] as const).map((tipo) => (
              <button
                key={tipo}
                onClick={() => elegirTipo(tipo)}
                className={`${TARJETA} block w-full text-left transition-colors duration-200 ease-curato hover:!border-[rgba(203,183,143,0.5)]`}
              >
                <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">
                  {tipo === "creator" ? t.creatorLabel : t.maisonLabel}
                </p>
                <p className="font-titulo text-sous-titre text-text-primary">{tipo === "creator" ? t.creatorTitle : t.maisonTitle}</p>
                <p className="mt-bloque text-corps text-text-secondary">{tipo === "creator" ? t.creatorDesc : t.maisonDesc}</p>
              </button>
            ))}
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {/* El progreso: una raya por paso, dorada hasta el actual. */}
            <div className="mb-fila flex gap-1" aria-hidden>
              {pasos.map((p, i) => (
                <div key={p} className={`h-0.5 flex-1 rounded-full transition-colors duration-300 ${i <= paso ? "bg-accent" : "bg-[rgba(245,239,228,0.2)]"}`} />
              ))}
            </div>
            <div className="mb-fila flex items-baseline justify-between gap-fila">
              <p className="text-capitale uppercase tracking-capitale text-text-secondary">{tp.paso(paso + 1, pasos.length)}</p>
              <p className="text-capitale uppercase tracking-capitale text-accent">{type === "creator" ? t.creatorLabel : t.maisonLabel}</p>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={actual}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <h2 className="mb-fila font-titulo text-cifra font-light text-text-primary">{tp.titulos[actual]}</h2>

                <div className={`${TARJETA} space-y-rango`}>
                  {actual === "toi" && (
                    <>
                      <div>
                        <label className={LABEL}>{type === "creator" ? t.nameLabel : t.nameLabelMaison}{ESTRELLA}</label>
                        <input
                          type="text"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          autoCapitalize="words"
                          autoComplete="name"
                          className={CAMPO}
                          placeholder={type === "creator" ? t.namePlaceholder : t.namePlaceholderMaison}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>{t.emailLabel}{ESTRELLA}</label>
                        <input
                          type="email"
                          inputMode="email"
                          autoCapitalize="none"
                          autoComplete="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          className={CAMPO}
                          placeholder={t.emailPlaceholder}
                        />
                      </div>
                    </>
                  )}

                  {actual === "instagram" && (
                    <>
                      <div>
                        <label className={LABEL}>{t.instagramLabel}</label>
                        <input
                          type="text"
                          autoCapitalize="none"
                          autoCorrect="off"
                          value={form.instagram}
                          onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                          className={CAMPO}
                          placeholder={t.instagramPlaceholder}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>{TB[lang].followers}{ESTRELLA}</label>
                        <p className={AYUDA}>{TB[lang].followersHelp}</p>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={seguidores}
                          onChange={(e) => setSeguidores(e.target.value.replace(/\D/g, "").slice(0, 9))}
                          className={`${CAMPO} tabular-nums`}
                          placeholder={TB[lang].followersPlaceholder}
                        />
                        {seguidores !== "" && Number(seguidores) < FOLLOWERS_MIN && (
                          <p className="mt-bloque text-legende text-copper-vif">{TB[lang].followersMin}</p>
                        )}
                      </div>
                      <div>
                        <label className={LABEL}>{TB[lang].cities}{ESTRELLA}</label>
                        <p className={AYUDA}>{TB[lang].citiesHelp}</p>
                        <Ciudades
                          valor={ciudades}
                          onChange={setCiudades}
                          placeholder={TB[lang].citiesPlaceholder}
                          anadir={TB[lang].add}
                          quitar={TB[lang].remove}
                          inputClassName={CAMPO}
                        />
                      </div>
                    </>
                  )}

                  {/* A un storyteller se le elige por su mirada: tiene que estar en la candidatura. */}
                  {actual === "regard" && (
                    <>
                      <div>
                        <label className={LABEL}>{t.styleLabel}{ESTRELLA}</label>
                        <textarea
                          value={form.photoStyle}
                          onChange={(e) => setForm({ ...form, photoStyle: e.target.value })}
                          rows={3}
                          maxLength={400}
                          className={`${CAMPO} resize-none`}
                          placeholder={t.stylePlaceholder}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>{t.portfolioLabel}{ESTRELLA}</label>
                        <p className={AYUDA}>
                          {t.portfolioHelp.replace("{min}", String(PORTFOLIO_MIN)).replace("{max}", String(PORTFOLIO_MAX))}
                        </p>
                        {photos.length > 0 && (
                          <div className="mb-bloque grid grid-cols-3 gap-2">
                            {photos.map((p, i) => (
                              <div key={p.url} className="relative aspect-square">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={p.url} alt="" className="h-full w-full rounded-xl object-cover" />
                                {quitarFoto(() => removePhoto(i))}
                              </div>
                            ))}
                          </div>
                        )}
                        {photos.length < PORTFOLIO_MAX && subir(t.portfolioAdd, addPhotos)}
                        <p className="mt-bloque text-legende text-text-muted">
                          {t.portfolioCount.replace("{n}", String(photos.length)).replace("{min}", String(PORTFOLIO_MIN))}
                        </p>
                      </div>
                      <div>
                        <label className={LABEL}>{TS[lang].label}{ESTRELLA}</label>
                        <p className={AYUDA}>{TS[lang].help}</p>
                        {stats.length > 0 && (
                          <div className="mb-bloque grid grid-cols-3 gap-2">
                            {stats.map((p, i) => (
                              <div key={p.url} className="relative aspect-[9/16]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={p.url} alt="" className="h-full w-full rounded-xl object-cover object-top" />
                                {quitarFoto(() => removeStat(i))}
                              </div>
                            ))}
                          </div>
                        )}
                        {stats.length < STATS_MAX && subir(TS[lang].add, addStats)}
                      </div>
                    </>
                  )}

                  {actual === "fin" && (
                    <>
                      {type === "maison" && (
                        <div>
                          <label className={LABEL}>{t.websiteLabel}</label>
                          <input
                            // Texto y no "url": el navegador exige https:// y rechazaba
                            // «www.kalatra.com». El https:// lo pone el envío.
                            type="text"
                            inputMode="url"
                            autoCapitalize="none"
                            autoCorrect="off"
                            value={form.website}
                            onChange={(e) => setForm({ ...form, website: e.target.value })}
                            className={CAMPO}
                            placeholder={t.websitePlaceholder}
                          />
                        </div>
                      )}
                      <div>
                        <label className={LABEL}>
                          {type === "creator" ? t.whyLabel : t.describeLabel}
                          <span className="ml-2 normal-case tracking-normal text-text-muted">{t.optional}</span>
                        </label>
                        <textarea
                          value={form.message}
                          onChange={(e) => setForm({ ...form, message: e.target.value })}
                          rows={4}
                          className={`${CAMPO} resize-none`}
                          placeholder={type === "creator" ? t.whyPlaceholder : t.describePlaceholder}
                        />
                      </div>
                      <div>
                        <label className={LABEL}>
                          {TH[lang].label}
                          <span className="ml-2 normal-case tracking-normal text-text-muted">{t.optional}</span>
                        </label>
                        <select value={origen} onChange={(e) => setOrigen(e.target.value)} className={CAMPO}>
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
                            className={`${CAMPO} mt-bloque`}
                            placeholder={TH[lang].otherPlaceholder}
                          />
                        )}
                      </div>

                      {/* Mayor de edad (RGPD) y condiciones. */}
                      <div className="space-y-fila">
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={ageConfirmed}
                            onChange={(e) => setAgeConfirmed(e.target.checked)}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-champagne"
                          />
                          <span className="text-legende text-text-secondary">{t.ageLabel}{ESTRELLA}</span>
                        </label>
                        <label className="flex cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={(e) => setTermsAccepted(e.target.checked)}
                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-champagne"
                          />
                          <span className="text-legende text-text-secondary">
                            {t.termsLabel}{" "}
                            <Link
                              href="/condiciones"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-accent underline underline-offset-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {t.termsLink}
                            </Link>
                            {ESTRELLA}
                          </span>
                        </label>
                      </div>
                    </>
                  )}

                  {error && <p role="alert" className="text-legende text-copper-vif">{error}</p>}
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="mt-rango flex items-center justify-between gap-fila">
              <button
                type="button"
                onClick={() => (paso === 0 ? elegirTipo(null) : irA(paso - 1))}
                className="min-h-11 text-capitale uppercase tracking-capitale text-text-secondary transition-colors hover:text-accent"
              >
                ← {tp.atras}
              </button>
              <Button type="submit" disabled={loading || (ultimo && (!ageConfirmed || !termsAccepted))}>
                {ultimo ? (loading ? t.submitting : t.submitBtn) : tp.seguir}
              </Button>
            </div>

            {ultimo && <p className="mt-fila text-center text-legende text-text-muted">{t.note}</p>}
          </form>
        )}
      </div>
    </div>
  );
}
