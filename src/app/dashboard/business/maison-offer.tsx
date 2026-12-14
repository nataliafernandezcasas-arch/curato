"use client";

import { useEffect, useState } from "react";
import { FilePicker } from "@/components/member/file-picker";
import { Check, Plus } from "@/components/member/iconos";
import { Carta } from "@/components/member/carta";
import { Button } from "@/components/member/button";
import { Toast, useToast } from "@/components/member/toast";
import { Lang } from "@/lib/i18n/translations";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIA, rangoDe } from "@/lib/oferta";
import type { Detalle } from "@/lib/subcategoria";
import { Subcategorias } from "./subcategorias";

type T = Record<string, string>;
type Window = { day: number; start: string; end: string };
type Block = { date: string };
type Service = { name: string; description: string; price: string };

const DAY_LABELS: Record<Lang, string[]> = {
  fr: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  es: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"],
};
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // JS getDay(): Mon..Sun

// Por qué falló una subida de la carta. Antes no se decía nada.
const ERROR_MENU: Record<Lang, Record<"format" | "size" | "upload", string>> = {
  fr: {
    format: "Ce format n'est pas accepté : PDF, JPEG, PNG ou WEBP.",
    size: "Ce fichier dépasse 50 Mo.",
    upload: "L'envoi n'a pas abouti. Réessayez dans un instant.",
  },
  en: {
    format: "This format isn't accepted: PDF, JPEG, PNG or WEBP.",
    size: "This file is over 50 MB.",
    upload: "The upload didn't go through. Try again in a moment.",
  },
  es: {
    format: "Este formato no se acepta: PDF, JPEG, PNG o WEBP.",
    size: "Este archivo pasa de 50 MB.",
    upload: "No se pudo subir. Vuelve a intentarlo en un momento.",
  },
};

// La oferta es un importe: lo que la casa ofrece por visita, y el storyteller
// lo gasta como quiera en la carta (migración 043).
const OFERTA: Record<Lang, {
  title: string;
  hint: string;
  placeholder: string;
  perVisit: string;
  /** Lo que la casa recibe a cambio: el importe asusta si va solo. */
  getsTitle: string;
  gets: string[];
  range: (min: number, max: number) => string;
  outOfRange: (min: number, max: number) => string;
}> = {
  fr: {
    title: "Votre offre",
    hint: "Le montant que vous offrez à chaque storyteller, par visite. Il le dépense librement sur votre carte.",
    placeholder: "200",
    perVisit: "€ par visite",
    getsTitle: "Ce que vous recevez à chaque visite",
    gets: [
      "Un storyteller sélectionné par Curato, qui vient chez vous.",
      "Deux stories Instagram dans les 24 heures, qui mentionnent votre maison.",
      "Ses photos en haute définition, en exclusivité pendant 90 jours pour vos propres réseaux.",
      "Les chiffres de ces stories (vues, comptes atteints, interactions) dans « Vos visiteurs ».",
    ],
    range: (min, max) => `Entre ${min} € et ${max} € pour votre catégorie.`,
    outOfRange: (min, max) => `Choisissez un montant entre ${min} € et ${max} €.`,
  },
  en: {
    title: "Your offer",
    hint: "The amount you offer each storyteller, per visit. They spend it freely on your menu.",
    placeholder: "200",
    perVisit: "€ per visit",
    getsTitle: "What you get from each visit",
    gets: [
      "A storyteller selected by Curato, who comes to you.",
      "Two Instagram stories within 24 hours, mentioning your house.",
      "Their photos in high definition, exclusive to you for 90 days for your own channels.",
      "The figures of those stories (views, accounts reached, interactions) in “Your visitors”.",
    ],
    range: (min, max) => `Between ${min} € and ${max} € for your category.`,
    outOfRange: (min, max) => `Choose an amount between ${min} € and ${max} €.`,
  },
  es: {
    title: "Tu oferta",
    hint: "El importe que ofreces a cada storyteller, por visita. Lo gasta como quiera en tu carta.",
    placeholder: "200",
    perVisit: "€ por visita",
    getsTitle: "Lo que recibes en cada visita",
    gets: [
      "Un storyteller seleccionado por Curato, que viene a tu casa.",
      "Dos stories de Instagram en las 24 horas siguientes, que mencionan tu casa.",
      "Sus fotos en alta definición, en exclusiva durante 90 días para tus propias redes.",
      "Las cifras de esas stories (vistas, cuentas alcanzadas, interacciones) en «Tus visitantes».",
    ],
    range: (min, max) => `Entre ${min} € y ${max} € para tu categoría.`,
    outOfRange: (min, max) => `Elige un importe entre ${min} € y ${max} €.`,
  },
};

// Cómo se reserva la casa (migración 044): por horas, con una o varias
// franjas por día, o por fechas, como un hotel.
type Agenda = { modo: "horaires" | "dates"; llegadas: number[]; minNoches: number; maxNoches: number; precioNoche: number | null };
const AGENDA: Record<Lang, {
  categoria: string;
  categorias: Record<string, string>;
  horairesHint: string;
  datesHint: string;
  addService: string;
  removeService: string;
  arrivals: string;
  arrivalsHint: string;
  minNights: string;
  maxNights: string;
  precioNoche: string;
  precioNocheHint: string;
  short: string[];
  notSaved: string;
}> = {
  fr: {
    categoria: "Votre catégorie",
    categorias: { [CATEGORIA.gastronomia]: "Restaurant", [CATEGORIA.hotel]: "Hôtel", [CATEGORIA.wellness]: "Bien-être", [CATEGORIA.belleza]: "Beauté" },
    horairesHint: "Par horaires : une ou plusieurs plages par jour, par exemple deux services. Une plage, c'est le moment où un storyteller peut arriver : il choisit son heure d'arrivée entre le début et la fin. La fin est la dernière heure d'arrivée possible, pas l'heure à laquelle il doit partir : il reste le temps d'un repas ou d'un soin, comme n'importe quel client.",
    datesHint: "Par jours, sans horaires. Les jours où l'on peut arriver et le nombre de nuits ; fermez les dates complètes plus bas.",
    addService: "Ajouter une plage",
    removeService: "Retirer cette plage",
    arrivals: "Jours d'arrivée",
    arrivalsHint: "Les jours où un storyteller peut commencer son séjour.",
    minNights: "Nuits minimum",
    precioNoche: "Prix d'une nuit",
    precioNocheHint: "Si le séjour coûte plus que votre offre, le storyteller voit avant de réserver ce qu'il réglera à son arrivée.",
    maxNights: "Nuits maximum",
    short: ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"],
    notSaved: "Le type d'agenda n'a pas été enregistré. Le reste, si.",
  },
  en: {
    categoria: "Your category",
    categorias: { [CATEGORIA.gastronomia]: "Restaurant", [CATEGORIA.hotel]: "Hotel", [CATEGORIA.wellness]: "Wellness", [CATEGORIA.belleza]: "Beauty" },
    horairesHint: "By time: one or more windows a day, for example two services. A window is when a storyteller can arrive: they pick their arrival time between its start and its end. The end is the latest possible arrival, not the time they have to leave: they stay for a meal or a treatment, like any guest.",
    datesHint: "By day, no times. The days guests can arrive and the number of nights; close full dates below.",
    addService: "Add a window",
    removeService: "Remove this window",
    arrivals: "Arrival days",
    arrivalsHint: "The days a storyteller can start their stay.",
    minNights: "Minimum nights",
    precioNoche: "Price per night",
    precioNocheHint: "If the stay costs more than your offer, the storyteller sees before booking what they'll pay on arrival.",
    maxNights: "Maximum nights",
    short: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    notSaved: "The type of schedule wasn't saved. Everything else was.",
  },
  es: {
    categoria: "Tu categoría",
    categorias: { [CATEGORIA.gastronomia]: "Restaurante", [CATEGORIA.hotel]: "Hotel", [CATEGORIA.wellness]: "Bienestar", [CATEGORIA.belleza]: "Belleza" },
    horairesHint: "Por horas: una o varias franjas por día, por ejemplo dos servicios. Una franja es el momento en que un storyteller puede llegar: elige su hora de llegada entre el inicio y el final. El final es la última hora de llegada posible, no la hora a la que tiene que irse: se queda lo que dura una comida o un tratamiento, como cualquier cliente.",
    datesHint: "Por días, sin horas. Los días en que se puede llegar y el número de noches; cierra las fechas completas más abajo.",
    addService: "Añadir una franja",
    removeService: "Quitar esta franja",
    arrivals: "Días de llegada",
    arrivalsHint: "Los días en que un storyteller puede empezar su estancia.",
    minNights: "Noches mínimas",
    precioNoche: "Precio por noche",
    precioNocheHint: "Si la estancia cuesta más que tu oferta, el storyteller ve antes de reservar lo que pagará al llegar.",
    maxNights: "Noches máximas",
    short: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"],
    notSaved: "El tipo de agenda no se guardó. Lo demás, sí.",
  },
};

// Lo que la casa quiere que el storyteller sepa antes de venir (migración 053).
const NOTA: Record<Lang, { title: string; hint: string; placeholder: string }> = {
  fr: {
    title: "Infos pratiques pour les storytellers",
    hint: "Tout ce qui l'aide à bien venir : par où entrer, à qui se présenter, une tenue, un code de porte, ce qu'il doit absolument goûter… Il le lit sur votre fiche avant de réserver.",
    placeholder: "Présentez-vous à l'accueil en donnant votre nom. Entrée par la cour.",
  },
  en: {
    title: "Practical info for storytellers",
    hint: "Anything that helps them arrive well: which entrance, who to ask for, a dress code, a door code, what they mustn't miss… They read it on your page before booking.",
    placeholder: "Give your name at the front desk. Entrance through the courtyard.",
  },
  es: {
    title: "Información práctica para los storytellers",
    hint: "Todo lo que le ayuda a venir bien: por dónde entrar, por quién preguntar, un código de vestimenta, el código de la puerta, lo que no puede dejar de probar… Lo lee en tu ficha antes de reservar.",
    placeholder: "Preséntate en recepción con tu nombre. Entrada por el patio.",
  },
};

const NO_GUARDADO: Record<Lang, { offer: string; otro: string; carga: string }> = {
  fr: {
    offer: "Votre offre n'a pas été enregistrée. Réessayez dans un instant.",
    otro: "Tout n'a pas été enregistré. Réessayez dans un instant.",
    carga: "Votre offre n'a pas pu être chargée. Rechargez la page avant de modifier quoi que ce soit.",
  },
  en: {
    offer: "Your offer wasn't saved. Try again in a moment.",
    otro: "Not everything was saved. Try again in a moment.",
    carga: "Your offer couldn't be loaded. Reload the page before changing anything.",
  },
  es: {
    offer: "Tu oferta no se guardó. Vuelve a intentarlo en un momento.",
    otro: "No se guardó todo. Vuelve a intentarlo en un momento.",
    carga: "No se pudo cargar tu oferta. Recarga la página antes de cambiar nada.",
  },
};

export default function MaisonOffer({ t, lang }: { t: T; lang: Lang }) {
  const [availability, setAvailability] = useState<Window[]>([]);
  const [agenda, setAgenda] = useState<Agenda>({ modo: "horaires", llegadas: [0, 1, 2, 3, 4, 5, 6], minNoches: 1, maxNoches: 3, precioNoche: null });
  const [blocked, setBlocked] = useState<Block[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [oferta, setOferta] = useState("");
  const [rango, setRango] = useState<{ min: number; max: number } | null>(null);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<Detalle>({});
  const [menuUrls, setMenuUrls] = useState<string[]>([]);
  const [nota, setNota] = useState("");
  const [loading, setLoading] = useState(true);
  // Si la carga falla, el editor sale vacío: guardar entonces borraría la
  // agenda y la oferta de verdad. Se avisa y se bloquea el botón.
  const [cargaFallida, setCargaFallida] = useState(false);
  const [saving, setSaving] = useState(false);
  const { aviso, mostrar, cerrar } = useToast();
  const [uploading, setUploading] = useState(false);
  const [menuError, setMenuError] = useState<"format" | "size" | "upload" | null>(null);
  const [newBlock, setNewBlock] = useState("");

  useEffect(() => {
    fetch("/api/maison/offer")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d) => {
        setAvailability(d.availability ?? []);
        if (d.agenda) setAgenda(d.agenda);
        setBlocked(d.blockedSlots ?? []);
        setServices(d.services ?? []);
        setOferta(d.offerEur ? String(d.offerEur) : "");
        setRango(d.offerRange ?? null);
        setCategoria(d.categoryId ?? null);
        setDetalle(d.detalle ?? {});
        setMenuUrls(d.menuUrls ?? []);
        setNota(d.note ?? "");
      })
      .catch(() => setCargaFallida(true))
      .finally(() => setLoading(false));
  }, []);

  // Las franjas se editan por su posición en la lista: un día puede tener
  // varias (un primer y un segundo servicio).
  function toggleDay(day: number, on: boolean) {
    setAvailability((prev) =>
      on ? [...prev, { day, start: "18:00", end: "22:00" }] : prev.filter((w) => w.day !== day)
    );
  }
  function addWindow(day: number) {
    setAvailability((prev) => {
      const delDia = prev.filter((w) => w.day === day);
      const ultima = delDia[delDia.length - 1];
      // La nueva empieza donde acaba la anterior, para no partir de cero.
      const start = ultima?.end ?? "18:00";
      const [h, m] = start.split(":").map(Number);
      const end = `${String(Math.min(h + 2, 23)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      return [...prev, { day, start, end }];
    });
  }
  function setTime(index: number, field: "start" | "end", val: string) {
    setAvailability((prev) => prev.map((w, i) => (i === index ? { ...w, [field]: val } : w)));
  }
  function removeWindow(index: number) {
    setAvailability((prev) => prev.filter((_, i) => i !== index));
  }
  function toggleLlegada(day: number) {
    setAgenda((a) => ({
      ...a,
      llegadas: a.llegadas.includes(day) ? a.llegadas.filter((d) => d !== day) : [...a.llegadas, day].sort(),
    }));
  }
  function setNoches(campo: "minNoches" | "maxNoches", n: number) {
    setAgenda((a) => {
      const v = Math.min(14, Math.max(1, n));
      return campo === "minNoches"
        ? { ...a, minNoches: v, maxNoches: Math.max(a.maxNoches, v) }
        : { ...a, maxNoches: v, minNoches: Math.min(a.minNoches, v) };
    });
  }

  function addBlock() {
    if (!newBlock || blocked.some((b) => b.date === newBlock)) { setNewBlock(""); return; }
    setBlocked((prev) => [...prev, { date: newBlock }].sort((a, b) => a.date.localeCompare(b.date)));
    setNewBlock("");
  }
  function removeBlock(date: string) {
    setBlocked((prev) => prev.filter((b) => b.date !== date));
  }


  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/maison/offer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          availability,
          agenda,
          ...(categoria ? { categoryId: categoria, detalle } : {}),
          blockedSlots: blocked,
          services: services.filter((s) => s.name.trim()),
          offerEur: oferta ? Number(oferta) : null,
          note: nota,
        }),
      });
      // La confirmación llega como aviso, encima de la barra, y se va sola en 4 s.
      // Si algo no se guardó, se dice qué: antes una oferta rechazada pasaba en
      // silencio y la casa creía tenerla puesta.
      if (res.ok) mostrar(t.offerSaved, "cumplido", false, VISTO[lang]);
      else {
        const d = (await res.json().catch(() => ({}))) as { errores?: string[]; min?: number; max?: number };
        const errores = d.errores ?? ["offer"];
        if (errores.includes("range") && d.min != null && d.max != null) mostrar(OFERTA[lang].outOfRange(d.min, d.max), "caido");
        else if (errores.includes("offer")) mostrar(NO_GUARDADO[lang].offer, "caido");
        else if (errores.includes("agenda")) mostrar(AGENDA[lang].notSaved, "caido");
        else mostrar(NO_GUARDADO[lang].otro, "caido");
      }
    } catch {
      // Sin red: antes no salía nada y la casa creía haber guardado.
      mostrar(NO_GUARDADO[lang].otro, "caido");
    } finally {
      setSaving(false);
    }
  }

  // Directo al almacenamiento, con un permiso firmado por archivo: por el
  // servidor, Vercel cortaba todo lo que pasara de 4,5 MB (/api/maison/offer).
  async function uploadMenu(files: FileList | null) {
    if (!files || files.length === 0) return;
    const lista = Array.from(files);
    setUploading(true);
    setMenuError(null);
    try {
      const res = await fetch("/api/maison/offer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subir: lista.map((f) => ({ type: f.type, size: f.size })) }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(d.permisos)) {
        setMenuError(d.error === "format" ? "format" : d.error === "size" ? "size" : "upload");
        return;
      }
      const almacen = createClient().storage.from("maison-menus");
      const subidas: string[] = [];
      for (let i = 0; i < lista.length; i++) {
        const { path, token } = d.permisos[i] as { path: string; token: string };
        const { error } = await almacen.uploadToSignedUrl(path, token, lista[i], { contentType: lista[i].type });
        if (error) setMenuError("upload");
        else subidas.push(path);
      }
      if (subidas.length === 0) return;
      const fin = await fetch("/api/maison/offer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: subidas }),
      });
      const hecho = await fin.json().catch(() => ({}));
      if (fin.ok) setMenuUrls(hecho.menuUrls ?? []);
      else setMenuError("upload");
    } catch {
      setMenuError("upload");
    } finally {
      setUploading(false);
    }
  }
  async function removeMenu(url: string) {
    const res = await fetch("/api/maison/offer", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    // Si la respuesta no es JSON (un 500 de la plataforma), no se rompe.
    const d = await res.json().catch(() => ({}));
    if (res.ok) setMenuUrls(d.menuUrls ?? []);
  }

  if (loading) return <div className="h-64 rounded-2xl bg-border animate-pulse [animation-duration:1.6s]" />;

  const inputCls =
    "min-w-0 border-0 border-b border-transparent bg-transparent py-bloque text-champ font-light text-text-primary transition-colors duration-200 ease-curato outline-none placeholder:text-text-muted focus:border-accent";
  const labelCls = "text-capitale uppercase tracking-capitale text-accent";
  // Un importe escrito fuera del rango de su categoría no se puede guardar.
  const fueraDeRango = Boolean(oferta && rango && (Number(oferta) < rango.min || Number(oferta) > rango.max));
  const days = DAY_LABELS[lang];
  const ta = AGENDA[lang] ?? AGENDA.fr;
  const fmtDate = (d: string) => new Date(d + "T00:00:00").toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="max-w-[820px] mx-auto space-y-6 pb-8">
      {cargaFallida && (
        <p role="alert" className="border-l-2 border-burgundy-vif pl-fila text-legende text-text-primary">
          {NO_GUARDADO[lang].carga}
        </p>
      )}
      {/* La oferta, primero y distinta de los demás bloques: es lo que la
          casa da, y al lado va lo que recibe a cambio. Solo el importe, sin
          más, asustaba (revisión de diseño, 2026-10-20). */}
      <section className="rounded-[20px] border border-accent/45 bg-accent/[0.07] p-5 sm:p-6">
        <label htmlFor="oferta-eur" className={`${labelCls} mb-1 block`}>{OFERTA[lang].title}</label>
        <p className="mb-fila text-legende text-text-secondary">{OFERTA[lang].hint}</p>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <input
            id="oferta-eur"
            inputMode="numeric"
            value={oferta}
            onChange={(e) => setOferta(e.target.value.replace(/\D/g, "").slice(0, 5))}
            placeholder={OFERTA[lang].placeholder}
            // Tan ancho como la cifra, para que el «€ par visite» vaya pegado.
            style={{ width: `${Math.max(oferta.length || OFERTA[lang].placeholder.length, 2) + 0.15}ch` }}
            className={`${inputCls} text-cifra tabular-nums text-accent`}
          />
          <span className="text-corps text-text-primary">{OFERTA[lang].perVisit}</span>
        </div>
        {rango && <p className="mt-bloque text-legende text-accent">{OFERTA[lang].range(rango.min, rango.max)}</p>}
        {fueraDeRango && rango && (
          <p className="mt-bloque text-legende text-copper-vif">{OFERTA[lang].outOfRange(rango.min, rango.max)}</p>
        )}
        <div className="mt-rango border-t border-accent/25 pt-fila">
          <p className={labelCls}>{OFERTA[lang].getsTitle}</p>
          <ul className="mt-bloque space-y-bloque">
            {OFERTA[lang].gets.map((g) => (
              <li key={g} className="flex gap-bloque text-legende text-text-primary">
                <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                {g}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Cada bloque de la oferta, en su burbuja de cristal: se lee como una
          tarjeta de la app sobre la flor del fondo, y no como texto suelto. */}
      {/* Availability: por horas (una o varias franjas por día) o, un hotel,
          por fechas (días de llegada y noches). */}
      <section className="caja-cristal p-5 sm:p-6">
        <p className={`${labelCls} mb-1`}>{t.offerAvailability}</p>
        <p className="font-serif text-legende font-light text-text-secondary mb-5">{t.offerAvailabilityHint}</p>

        {/* La casa elige su categoría y eso decide cómo se reserva (Natalia,
            2026-12-12): un hotel por días; un restaurante, un spa o un salón,
            por horas. Y el rango de la oferta. */}
        <p className={`${labelCls} mb-bloque`}>{ta.categoria}</p>
        <div role="radiogroup" aria-label={ta.categoria} className="mb-fila grid grid-cols-2 gap-bloque">
          {[CATEGORIA.gastronomia, CATEGORIA.hotel, CATEGORIA.wellness, CATEGORIA.belleza].map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={categoria === id}
              onClick={() => {
                setCategoria(id);
                setRango(rangoDe(id));
                setAgenda((a) => ({ ...a, modo: id === CATEGORIA.hotel ? "dates" : "horaires" }));
              }}
              className={`min-h-11 rounded-full border text-capitale uppercase tracking-capitale transition-colors duration-200 ease-curato ${
                categoria === id ? "border-accent bg-accent text-surface" : "border-border text-text-secondary hover:text-accent"
              }`}
            >
              {ta.categorias[id]}
            </button>
          ))}
        </div>
        <Subcategorias categoria={categoria} detalle={detalle} onChange={setDetalle} lang={lang} labelCls={labelCls} />
        <p className="mb-5 font-serif text-legende font-light text-text-secondary">
          {agenda.modo === "dates" ? ta.datesHint : ta.horairesHint}
        </p>

        {agenda.modo === "horaires" ? (
          <div className="divide-y divide-border">
            {DAY_ORDER.map((day, i) => {
              const franjas = availability.map((w, idx) => ({ w, idx })).filter(({ w }) => w.day === day);
              const abierto = franjas.length > 0;
              return (
                <div key={day} className="py-bloque">
                  <div className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-fila">
                    <button
                      type="button"
                      onClick={() => toggleDay(day, !abierto)}
                      aria-pressed={abierto}
                      className="group flex min-w-0 items-center gap-fila text-left"
                    >
                      <span
                        aria-hidden
                        className={`block h-2.5 w-2.5 shrink-0 rounded-full border transition-colors duration-200 ease-curato ${
                          abierto ? "border-accent bg-accent" : "border-text-muted group-hover:border-accent"
                        }`}
                      />
                      <span className={`text-corps ${abierto ? "text-text-primary" : "text-text-muted"}`}>{days[i]}</span>
                    </button>
                    {!abierto && <span className="shrink-0 text-legende text-text-muted">{t.offerClosed}</span>}
                  </div>
                  {abierto && (
                    <div className="pl-[26px]">
                      {franjas.map(({ w, idx }) => (
                        <div key={idx} className="flex items-center gap-bloque">
                          <input type="time" value={w.start} onChange={(e) => setTime(idx, "start", e.target.value)} className={`${inputCls} w-[104px] text-center`} />
                          <span className="shrink-0 text-text-muted">→</span>
                          <input type="time" value={w.end} onChange={(e) => setTime(idx, "end", e.target.value)} className={`${inputCls} w-[104px] text-center`} />
                          <button
                            type="button"
                            onClick={() => removeWindow(idx)}
                            aria-label={ta.removeService}
                            className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center text-text-muted transition-colors hover:text-copper-vif"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addWindow(day)}
                        className="inline-flex min-h-11 items-center gap-1.5 text-capitale uppercase tracking-capitale text-text-muted transition-colors hover:text-accent"
                      >
                        <Plus size={12} /> {ta.addService}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <p className="text-corps text-text-primary">{ta.arrivals}</p>
            <p className="mb-fila font-serif text-legende font-light text-text-secondary">{ta.arrivalsHint}</p>
            <div className="mb-rango grid grid-cols-7 gap-1.5">
              {DAY_ORDER.map((day, i) => {
                const si = agenda.llegadas.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleLlegada(day)}
                    aria-pressed={si}
                    aria-label={days[i]}
                    className={`min-h-11 rounded-full border text-legende transition-colors duration-200 ease-curato ${
                      si ? "border-accent bg-accent text-surface" : "border-border text-text-muted hover:border-accent hover:text-accent"
                    }`}
                  >
                    {ta.short[i]}
                  </button>
                );
              })}
            </div>
            {(["minNoches", "maxNoches"] as const).map((campo) => (
              <div key={campo} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-fila">
                <span className="text-corps text-text-primary">{campo === "minNoches" ? ta.minNights : ta.maxNights}</span>
                <span className="flex items-center">
                  <button type="button" aria-label="−" onClick={() => setNoches(campo, agenda[campo] - 1)} className="flex min-h-11 w-11 items-center justify-center text-sous-titre text-text-secondary transition-colors hover:text-accent">−</button>
                  <span className="w-8 text-center text-sous-titre tabular-nums text-text-primary">{agenda[campo]}</span>
                  <button type="button" aria-label="+" onClick={() => setNoches(campo, agenda[campo] + 1)} className="flex min-h-11 w-11 items-center justify-center text-sous-titre text-text-secondary transition-colors hover:text-accent">+</button>
                </span>
              </div>
            ))}
            {/* El precio de una noche: con él, el storyteller sabe lo que paga
                al llegar si se queda más de lo que cubre la oferta. */}
            <div className="mt-fila grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-fila">
              <label htmlFor="precio-noche" className="text-corps text-text-primary">{ta.precioNoche}</label>
              <span className="flex items-baseline gap-1">
                <input
                  id="precio-noche"
                  inputMode="numeric"
                  value={agenda.precioNoche ?? ""}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "").slice(0, 5);
                    setAgenda((a) => ({ ...a, precioNoche: v ? Number(v) : null }));
                  }}
                  placeholder="0"
                  className="w-20 border-b border-border bg-transparent text-right text-sous-titre tabular-nums text-text-primary outline-none focus:border-accent"
                />
                <span className="text-corps text-text-secondary">€</span>
              </span>
            </div>
            <p className="mt-bloque text-legende text-text-secondary">{ta.precioNocheHint}</p>
          </>
        )}
      </section>

      {/* Blocked dates */}
      <section className="caja-cristal p-5 sm:p-6">
        <p className={`${labelCls} mb-1`}>{t.offerBlocked}</p>
        <p className="font-serif text-legende font-light text-text-secondary mb-5">{t.offerBlockedHint}</p>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {/* Con borde y ancho propios: vacío, el campo de fecha de iOS se
              quedaba sin ancho y no había dónde tocar. */}
          <input
            type="date"
            value={newBlock}
            onChange={(e) => setNewBlock(e.target.value)}
            aria-label={t.offerBlocked}
            className="min-h-11 min-w-[11rem] flex-1 rounded-full border border-border-hover bg-transparent px-fila text-corps text-text-primary outline-none transition-colors focus:border-accent"
          />
          <button onClick={addBlock} disabled={!newBlock} className="inline-flex items-center gap-1.5 rounded-full border border-border-hover text-text-secondary hover:border-accent hover:text-accent px-4 py-2.5 font-serif text-legende tracking-wider uppercase transition-colors disabled:opacity-40">
            <Plus size={14} /> {t.offerAdd}
          </button>
        </div>
        {blocked.length > 0 && (
          <div>
            {blocked.map((b) => (
              <div key={b.date} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-fila">
                <span className="truncate text-corps text-text-primary">{fmtDate(b.date)}</span>
                <button
                  onClick={() => removeBlock(b.date)}
                  className="shrink-0 text-capitale uppercase tracking-capitale text-text-muted transition-colors duration-200 ease-curato hover:text-copper-vif"
                >
                  {t.offerRemove}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Menu / brochure */}
      <section className="caja-cristal p-5 sm:p-6">
        <p className={`${labelCls} mb-1`}>{t.offerMenu}</p>
        <p className="font-serif text-legende font-light text-text-secondary mb-5">{t.offerMenuHint}</p>
        <Carta urls={menuUrls} lang={lang} onRemove={removeMenu} removeLabel={t.offerRemove} />
        <div className={`flex flex-wrap gap-3 items-center${menuUrls.length > 0 ? " mt-fila" : ""}`}>
          <FilePicker
            onFiles={uploadMenu}
            accept="application/pdf,image/*"
            multiple
            disabled={uploading}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-border-hover px-fila text-capitale uppercase tracking-capitale text-text-muted transition-colors hover:border-accent hover:text-accent"
          >
            <Plus size={14} /> {t.offerAdd}
          </FilePicker>
        </div>
        {menuError && <p className="mt-fila font-serif text-legende text-copper-vif">{ERROR_MENU[lang][menuError]}</p>}
      </section>

      <section className="caja-cristal p-5 sm:p-6">
        <label htmlFor="nota-storytellers" className={`${labelCls} mb-1 block`}>{NOTA[lang].title}</label>
        <p className="mb-fila text-legende text-text-secondary">{NOTA[lang].hint}</p>
        <textarea
          id="nota-storytellers"
          value={nota}
          onChange={(e) => setNota(e.target.value.slice(0, 1000))}
          rows={4}
          placeholder={NOTA[lang].placeholder}
          className="campo-cristal resize-none"
        />
      </section>

      {/* Guardar. Era el último botón relleno de champagne de la oferta, y
          cambiaba de texto dos segundos y medio para decir que había guardado.
          Ahora es el botón de siempre, y la confirmación llega como aviso. */}
      <div className="flex items-center gap-4">
        <Button onClick={save} disabled={saving || fueraDeRango || cargaFallida}>{t.offerSave}</Button>
      </div>
      <Toast aviso={aviso} onClose={cerrar} />
    </div>
  );
}

// La línea de debajo del «Enregistré»: qué significa haber guardado.
const VISTO: Record<Lang, string> = {
  fr: "Les storytellers voient déjà vos changements.",
  en: "Storytellers already see your changes.",
  es: "Los storytellers ya ven tus cambios.",
};
