"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recordado, recordar } from "@/lib/recuerdo";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Lang } from "@/lib/i18n/translations";
import { parisParts, parisToIso } from "@/lib/availability";
import { Retrato } from "@/components/member/retrato";
import { Button } from "@/components/member/button";
import { StateMark } from "@/components/member/state-mark";
import { Rise } from "@/components/member/motion";
import { ArrowLeft, CalendarCheck, Check, X } from "@/components/member/iconos";

type Como = "casa" | "creador";
type Autor = "casa" | "creador" | "curato";

type Otro = { nombre: string; foto: string | null; detalle: string | null } | null;

type Resumen = {
  id: string;
  comercioId: string;
  cerrada: boolean;
  otro: Otro;
  ultimo: { autor: Autor; texto: string; propuesta: boolean; at: string } | null;
  noLeidos: number;
  propuestaPendiente: boolean;
};

type Mensaje = {
  id: string;
  autor: Autor;
  cuerpo: string;
  slot_start: string | null;
  party_size: number | null;
  nights: number | null;
  propuesta_estado: "pendiente" | "aceptada" | "rechazada" | "anulada" | null;
  created_at: string;
};

type Hilo = {
  conversacion: {
    id: string;
    cerrada: boolean;
    esHotel: boolean;
    otro: Otro;
    comercioId: string;
    visita: { id: string; status: string; slotStart: string } | null;
    otroLeidoAt: string | null;
  };
  mensajes: Mensaje[];
};

const TEXTOS = {
  fr: {
    titulo: "Messages",
    leadCasa: "Vos conversations avec les storytellers que vous avez réinvités. Proposez-leur une date ici.",
    leadCreador: "Les maisons qui vous réinvitent vous écrivent ici pour convenir d'une date.",
    vacioCasa: "Aucune conversation pour l'instant. Depuis Vos visiteurs, « Inviter à nouveau » en ouvre une avec le storyteller.",
    vacioCreador: "Aucun message pour l'instant. Quand une maison vous réinvite, la conversation s'ouvre ici.",
    cerrada: "Close",
    propuesta: "Proposition de date",
    vos: "Vous",
    sinMensajes: "Conversation ouverte",
    volver: "Messages",
    escribir: "Votre message…",
    enviar: "Envoyer",
    proponer: "Proposer une date",
    fecha: "Date",
    hora: "Heure",
    llegada: "Arrivée",
    noches: "Nuits",
    personas: "Personnes",
    enviarPropuesta: "Envoyer la proposition",
    cancelar: "Annuler",
    aceptar: "Accepter",
    rechazar: "Décliner",
    esperando: "En attente de sa réponse",
    aceptada: "Acceptée · visite confirmée",
    rechazada: "Déclinée",
    anulada: "Remplacée par une autre proposition",
    personasN: (n: number) => (n > 1 ? `${n} personnes` : "1 personne"),
    nochesN: (n: number) => (n > 1 ? `${n} nuits` : "1 nuit"),
    cerradaVisita: "La visite a eu lieu : cette conversation est close.",
    cerradaInactiva: "Close après 14 jours sans message. Pour reprendre contact, la maison peut vous réinviter.",
    cerradaInactivaCasa: "Close après 14 jours sans message. « Inviter à nouveau » en ouvre une nouvelle.",
    visitaConfirmada: "Visite confirmée",
    verVisita: "Voir la visite",
    leido: "Lu",
    error: "Le message n'est pas parti. Réessayez.",
    cargaFallida: "La conversation ne s'est pas chargée. Réessayez dans un instant.",
    reintentar: "Réessayer",
    hoy: "Aujourd'hui",
    ayer: "Hier",
    faltaFecha: "Choisissez une date et une heure.",
    empiezaCasa: (n: string) => `Écrivez à ${n} ou proposez-lui directement une date avec le calendrier, à gauche.`,
    empiezaCreador: "La maison va vous écrire ici pour convenir d'une date. Vous pouvez aussi lui écrire.",
  },
  en: {
    titulo: "Messages",
    leadCasa: "Your conversations with the storytellers you invited back. Propose a date here.",
    leadCreador: "Houses that invite you back write to you here to agree on a date.",
    vacioCasa: "No conversations yet. From Your visitors, “Invite again” opens one with the storyteller.",
    vacioCreador: "No messages yet. When a house invites you back, the conversation opens here.",
    cerrada: "Closed",
    propuesta: "Proposed date",
    vos: "You",
    sinMensajes: "Conversation open",
    volver: "Messages",
    escribir: "Your message…",
    enviar: "Send",
    proponer: "Propose a date",
    fecha: "Date",
    hora: "Time",
    llegada: "Arrival",
    noches: "Nights",
    personas: "People",
    enviarPropuesta: "Send the proposal",
    cancelar: "Cancel",
    aceptar: "Accept",
    rechazar: "Decline",
    esperando: "Waiting for their answer",
    aceptada: "Accepted · visit confirmed",
    rechazada: "Declined",
    anulada: "Replaced by another proposal",
    personasN: (n: number) => (n > 1 ? `${n} people` : "1 person"),
    nochesN: (n: number) => (n > 1 ? `${n} nights` : "1 night"),
    cerradaVisita: "The visit took place: this conversation is closed.",
    cerradaInactiva: "Closed after 14 days without messages. The house can invite you back to start again.",
    cerradaInactivaCasa: "Closed after 14 days without messages. “Invite again” opens a new one.",
    visitaConfirmada: "Visit confirmed",
    verVisita: "See the visit",
    leido: "Read",
    error: "The message wasn't sent. Try again.",
    cargaFallida: "The conversation didn't load. Try again in a moment.",
    reintentar: "Try again",
    hoy: "Today",
    ayer: "Yesterday",
    faltaFecha: "Choose a date and a time.",
    empiezaCasa: (n: string) => `Write to ${n}, or propose a date straight away with the calendar on the left.`,
    empiezaCreador: "The house will write to you here to agree on a date. You can write to them too.",
  },
  es: {
    titulo: "Mensajes",
    leadCasa: "Tus conversaciones con los storytellers que has vuelto a invitar. Proponles una fecha aquí.",
    leadCreador: "Las maisons que te vuelven a invitar te escriben aquí para cuadrar una fecha.",
    vacioCasa: "Todavía no hay conversaciones. Desde Tus visitantes, «Volver a invitar» abre una con el storyteller.",
    vacioCreador: "Todavía no hay mensajes. Cuando una maison te vuelva a invitar, la conversación se abre aquí.",
    cerrada: "Cerrada",
    propuesta: "Propuesta de fecha",
    vos: "Tú",
    sinMensajes: "Conversación abierta",
    volver: "Mensajes",
    escribir: "Tu mensaje…",
    enviar: "Enviar",
    proponer: "Proponer una fecha",
    fecha: "Fecha",
    hora: "Hora",
    llegada: "Llegada",
    noches: "Noches",
    personas: "Personas",
    enviarPropuesta: "Enviar la propuesta",
    cancelar: "Cancelar",
    aceptar: "Aceptar",
    rechazar: "Rechazar",
    esperando: "Esperando su respuesta",
    aceptada: "Aceptada · visita confirmada",
    rechazada: "Rechazada",
    anulada: "Sustituida por otra propuesta",
    personasN: (n: number) => (n > 1 ? `${n} personas` : "1 persona"),
    nochesN: (n: number) => (n > 1 ? `${n} noches` : "1 noche"),
    cerradaVisita: "La visita ya se hizo: esta conversación está cerrada.",
    cerradaInactiva: "Cerrada tras 14 días sin mensajes. La maison puede volver a invitarte para retomarla.",
    cerradaInactivaCasa: "Cerrada tras 14 días sin mensajes. «Volver a invitar» abre una nueva.",
    visitaConfirmada: "Visita confirmada",
    verVisita: "Ver la visita",
    leido: "Leído",
    error: "El mensaje no se envió. Vuelve a intentarlo.",
    cargaFallida: "La conversación no se cargó. Vuelve a intentarlo en un momento.",
    reintentar: "Reintentar",
    hoy: "Hoy",
    ayer: "Ayer",
    faltaFecha: "Elige una fecha y una hora.",
    empiezaCasa: (n: string) => `Escribe a ${n} o proponle directamente una fecha con el calendario de la izquierda.`,
    empiezaCreador: "La maison te escribirá aquí para cuadrar una fecha. También puedes escribirle tú.",
  },
};
type Textos = (typeof TEXTOS)["fr"];

// Los errores que devuelve el servidor, en el idioma de la pantalla.
const ERRORES: Record<string, Record<Lang, string>> = {
  credit: {
    fr: "Le storyteller n'a plus assez de crédit ce mois-là.",
    en: "The storyteller doesn't have enough credit left that month.",
    es: "Al storyteller no le queda crédito suficiente ese mes.",
  },
  taken: {
    fr: "Ce créneau est déjà pris par une autre visite.",
    en: "That slot is already taken by another visit.",
    es: "Esa franja ya la ocupa otra visita.",
  },
  unavailable: {
    fr: "Cette date est passée ou indisponible.",
    en: "That date has passed or isn't available.",
    es: "Esa fecha ya pasó o no está disponible.",
  },
  pendiente: {
    fr: "Le storyteller doit d'abord terminer sa visite précédente (photos et chiffres).",
    en: "The storyteller must first complete their previous visit (photos and figures).",
    es: "El storyteller tiene que completar antes su visita anterior (fotos y cifras).",
  },
  cerrada: {
    fr: "Cette conversation est close.",
    en: "This conversation is closed.",
    es: "Esta conversación está cerrada.",
  },
  tratada: {
    fr: "Cette proposition n'est plus valable.",
    en: "This proposal is no longer valid.",
    es: "Esta propuesta ya no es válida.",
  },
};

const RUTA: Record<Como, string> = {
  casa: "/dashboard/business/mensajes",
  creador: "/dashboard/storyteller/mensajes",
};

function avisarLeidos() {
  window.dispatchEvent(new Event("curato:mensajes-leidos"));
}

function fechaLarga(iso: string, lang: Lang, conHora: boolean) {
  const d = new Date(iso);
  const s = d.toLocaleDateString(lang, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function horaCorta(iso: string, lang: Lang) {
  return new Date(iso).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
}

function cuandoCorto(iso: string, lang: Lang, t: Textos) {
  const hoy = parisParts(new Date()).ymd;
  const ayer = parisParts(new Date(Date.now() - 86400000)).ymd;
  const dia = parisParts(iso).ymd;
  if (dia === hoy) return horaCorta(iso, lang);
  if (dia === ayer) return t.ayer;
  return new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "short", timeZone: "Europe/Paris" });
}

/**
 * La mensajería entre una casa y un storyteller (migración 059), la misma
 * pieza para los dos lados. Sin ?c= enseña la lista; con ?c=<id>, la
 * conversación. La casa puede proponer una fecha; el storyteller la acepta o
 * la rechaza, y al aceptarla la visita queda confirmada.
 */
export function Mensajeria({ como, lang }: { como: Como; lang: Lang }) {
  const t = TEXTOS[lang] ?? TEXTOS.fr;
  const params = useSearchParams();
  const abierta = params.get("c");
  return abierta ? <Conversacion key={abierta} id={abierta} como={como} lang={lang} t={t} /> : <Lista como={como} lang={lang} t={t} />;
}

function Lista({ como, lang, t }: { como: Como; lang: Lang; t: Textos }) {
  const [lista, setLista] = useState<Resumen[] | null>(() => recordado<Resumen[]>(`mensajes-${como}`) ?? null);
  const [fallo, setFallo] = useState(false);

  const cargar = useCallback(async () => {
    setFallo(false);
    try {
      const r = await fetch(`/api/mensajes?como=${como}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      setLista(recordar(`mensajes-${como}`, ((await r.json()) as { conversaciones: Resumen[] }).conversaciones ?? []));
    } catch {
      setFallo(true);
    }
  }, [como]);

  useEffect(() => {
    void cargar();
    const alVolver = () => document.visibilityState === "visible" && void cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [cargar]);

  return (
    <div>
      <header className="mb-seccion">
        <h1 className="mb-fila text-titre uppercase tracking-titre text-text-primary md:text-grande">{t.titulo}</h1>
        <p className="max-w-[46ch] text-corps text-text-secondary">{como === "casa" ? t.leadCasa : t.leadCreador}</p>
      </header>

      {fallo ? (
        <StateMark tono="caido" capital={t.cargaFallida} accion={<Button onClick={() => cargar()}>{t.reintentar}</Button>}>
          {""}
        </StateMark>
      ) : lista === null ? (
        <div aria-hidden className="space-y-bloque">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[76px] animate-pulse rounded-[20px] bg-[rgba(245,239,228,0.05)] [animation-duration:1.6s]" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <p className="max-w-[46ch] text-corps text-text-secondary">{como === "casa" ? t.vacioCasa : t.vacioCreador}</p>
      ) : (
        <div className="space-y-bloque">
          {lista.map((c, i) => {
            const nombre = c.otro?.nombre ?? "·";
            const ultimo = c.ultimo
              ? c.ultimo.propuesta
                ? `${c.ultimo.autor === como ? `${t.vos} : ` : ""}${t.propuesta}`
                : `${c.ultimo.autor === como ? `${t.vos} : ` : ""}${c.ultimo.texto}`
              : t.sinMensajes;
            return (
              <Rise key={c.id} index={i}>
                <Link
                  href={`${RUTA[como]}?c=${c.id}`}
                  className={`caja-cristal flex items-center gap-fila p-fila transition-opacity ${c.cerrada ? "opacity-60" : ""}`}
                >
                  <Retrato src={c.otro?.foto} nombre={nombre} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-bloque">
                      <p className={`truncate font-titulo text-sous-titre ${c.noLeidos ? "text-text-primary" : "text-text-primary/90"}`}>
                        {nombre}
                      </p>
                      <span className="shrink-0 text-legende text-text-muted">
                        {c.cerrada ? t.cerrada : c.ultimo ? cuandoCorto(c.ultimo.at, lang, t) : ""}
                      </span>
                    </div>
                    <div className="mt-[2px] flex items-center justify-between gap-bloque">
                      <p className={`truncate text-legende ${c.noLeidos ? "text-text-primary" : "text-text-secondary"}`}>{ultimo}</p>
                      {c.noLeidos > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-medium text-charcoal-deep">
                          {c.noLeidos}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </Rise>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Conversacion({ id, como, lang, t }: { id: string; como: Como; lang: Lang; t: Textos }) {
  const router = useRouter();
  const [hilo, setHilo] = useState<Hilo | null>(null);
  const [fallo, setFallo] = useState(false);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proponiendo, setProponiendo] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const cuantos = useRef(0);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch(`/api/mensajes/${id}?como=${como}`, { cache: "no-store" });
      if (r.status === 404) return router.replace(RUTA[como]);
      if (!r.ok) throw new Error();
      setHilo((await r.json()) as Hilo);
      setFallo(false);
      avisarLeidos();
    } catch {
      setFallo(true);
    }
  }, [id, como, router]);

  // Se vuelve a pedir cada pocos segundos mientras se mira: no hay tiempo
  // real, y una conversación para cuadrar una fecha no necesita más.
  useEffect(() => {
    void cargar();
    const cada = window.setInterval(() => document.visibilityState === "visible" && void cargar(), 6000);
    const alVolver = () => document.visibilityState === "visible" && void cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(cada);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cargar]);

  // Abajo del todo cuando llega algo nuevo.
  useEffect(() => {
    const n = hilo?.mensajes.length ?? 0;
    if (n !== cuantos.current) {
      fin.current?.scrollIntoView({ block: "end", behavior: cuantos.current === 0 ? "auto" : "smooth" });
      cuantos.current = n;
    }
  }, [hilo]);

  const textoError = (body: { code?: string; error?: string }) =>
    (body.code && ERRORES[body.code]?.[lang]) || t.error;

  async function enviar(extra?: { propuesta: { slotStart: string; partySize: number; nights: number | null } }) {
    const cuerpo = texto.trim();
    if (!cuerpo && !extra) return;
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch(`/api/mensajes/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ como, texto: cuerpo, ...extra }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(textoError(body));
        return false;
      }
      setTexto("");
      setProponiendo(false);
      await cargar();
      return true;
    } catch {
      setError(t.error);
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function responder(mensajeId: string, accion: "aceptar" | "rechazar") {
    setEnviando(true);
    setError(null);
    try {
      const r = await fetch(`/api/mensajes/${id}/propuesta`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensajeId, accion }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) setError(textoError(body));
      await cargar();
    } catch {
      setError(t.error);
    } finally {
      setEnviando(false);
    }
  }

  const c = hilo?.conversacion;
  const nombre = c?.otro?.nombre ?? "";
  const mios = (hilo?.mensajes ?? []).filter((m) => m.autor === como);
  const ultimoMio = mios[mios.length - 1];
  const leidoPorElOtro =
    ultimoMio && c?.otroLeidoAt && new Date(c.otroLeidoAt) >= new Date(ultimoMio.created_at) && hilo?.mensajes[hilo.mensajes.length - 1]?.id === ultimoMio.id;

  return (
    <div>
      {/* La cabecera se queda arriba: con quién se habla. */}
      <header className="sticky top-[calc(3.5rem+var(--safe-top,0px))] z-20 -mx-pagina mb-fila border-b border-[rgba(245,239,228,0.08)] bg-surface/80 px-pagina py-bloque backdrop-blur">
        <div className="flex items-center gap-fila">
          <Link
            href={RUTA[como]}
            aria-label={t.volver}
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center text-accent transition-colors hover:text-text-primary"
          >
            <ArrowLeft size={20} />
          </Link>
          <Retrato src={c?.otro?.foto} nombre={nombre || "·"} size={40} />
          <div className="min-w-0">
            <p className="truncate font-titulo text-sous-titre text-text-primary">{nombre}</p>
            {c?.otro?.detalle && <p className="truncate text-legende text-text-secondary">{c.otro.detalle}</p>}
          </div>
        </div>
      </header>

      {fallo && !hilo ? (
        <StateMark tono="caido" capital={t.cargaFallida} accion={<Button onClick={() => cargar()}>{t.reintentar}</Button>}>
          {""}
        </StateMark>
      ) : !hilo ? (
        <div aria-hidden className="space-y-bloque">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`h-12 w-2/3 animate-pulse rounded-[18px] bg-[rgba(245,239,228,0.05)] [animation-duration:1.6s] ${i % 2 ? "ml-auto" : ""}`}
            />
          ))}
        </div>
      ) : (
        <div className={`space-y-bloque ${proponiendo ? "pb-[300px]" : "pb-[120px]"}`}>
          {hilo.mensajes.length === 0 && (
            <p className="mx-auto max-w-[36ch] py-seccion text-center text-legende text-text-secondary">
              {como === "casa" ? t.empiezaCasa(nombre) : t.empiezaCreador}
            </p>
          )}
          {hilo.mensajes.map((m, i) => {
            const anterior = hilo.mensajes[i - 1];
            const nuevoDia = !anterior || parisParts(anterior.created_at).ymd !== parisParts(m.created_at).ymd;
            return (
              <div key={m.id}>
                {nuevoDia && (
                  <p className="my-fila text-center text-capitale uppercase tracking-capitale text-text-muted">
                    {parisParts(m.created_at).ymd === parisParts(new Date()).ymd ? t.hoy : fechaLarga(m.created_at, lang, false)}
                  </p>
                )}
                <Burbuja m={m} como={como} lang={lang} t={t} enviando={enviando} onResponder={responder} cerrada={c!.cerrada} />
              </div>
            );
          })}
          {leidoPorElOtro && <p className="text-right text-legende text-text-muted">{t.leido}</p>}
          <div ref={fin} />
        </div>
      )}

      {c && (
        <div
          className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-30 border-t border-[rgba(245,239,228,0.08)] bg-surface/90 backdrop-blur sm:bottom-0"
        >
          <div className="mx-auto max-w-[720px] px-pagina py-bloque">
          {c.cerrada ? (
            <p className="py-bloque text-legende text-text-secondary">
              {c.visita?.status === "completed" || c.visita?.status === "no_show" || c.visita?.status === "confirmed"
                ? t.cerradaVisita
                : como === "casa"
                  ? t.cerradaInactivaCasa
                  : t.cerradaInactiva}
            </p>
          ) : (
            <>
              {error && (
                <p role="alert" className="mb-bloque border-l-2 border-burgundy-vif pl-fila text-legende text-text-primary">
                  {error}
                </p>
              )}
              {proponiendo && como === "casa" ? (
                <Proponer
                  esHotel={c.esHotel}
                  t={t}
                  enviando={enviando}
                  onCancelar={() => setProponiendo(false)}
                  onEnviar={(p) => enviar({ propuesta: p })}
                  onFalta={() => setError(t.faltaFecha)}
                />
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void enviar();
                  }}
                  className="flex items-end gap-bloque"
                >
                  {como === "casa" && (
                    <button
                      type="button"
                      onClick={() => {
                        setProponiendo(true);
                        setError(null);
                      }}
                      aria-label={t.proponer}
                      title={t.proponer}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-accent/45 text-accent transition-colors hover:bg-accent/10"
                    >
                      <CalendarCheck size={20} />
                    </button>
                  )}
                  <textarea
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) {
                        e.preventDefault();
                        void enviar();
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder={t.escribir}
                    className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-[rgba(245,239,228,0.18)] bg-transparent px-4 py-[10px] text-corps text-text-primary outline-none [field-sizing:content] placeholder:text-text-muted focus:border-accent"
                  />
                  <button
                    type="submit"
                    disabled={enviando || !texto.trim()}
                    className="flex h-11 shrink-0 items-center rounded-full bg-accent px-4 text-legende text-charcoal-deep transition-[transform,opacity] duration-150 active:scale-[0.96] disabled:opacity-40"
                  >
                    {t.enviar}
                  </button>
                </form>
              )}
            </>
          )}
          </div>
        </div>
      )}
    </div>
  );
}

function Burbuja({
  m,
  como,
  lang,
  t,
  enviando,
  onResponder,
  cerrada,
}: {
  m: Mensaje;
  como: Como;
  lang: Lang;
  t: Textos;
  enviando: boolean;
  onResponder: (id: string, accion: "aceptar" | "rechazar") => void;
  cerrada: boolean;
}) {
  if (m.autor === "curato") {
    return (
      <p className="mx-auto max-w-[36ch] py-bloque text-center text-legende text-sauge-vif">{m.cuerpo}</p>
    );
  }
  const mio = m.autor === como;

  if (m.slot_start) {
    const estado = m.propuesta_estado;
    return (
      <div className={`flex ${mio ? "justify-end" : "justify-start"}`}>
        <div
          className={`w-[min(100%,340px)] rounded-[20px] border p-fila ${
            estado === "pendiente" ? "border-accent/60 bg-accent/[0.08]" : "border-[rgba(245,239,228,0.12)] bg-[rgba(245,239,228,0.04)]"
          }`}
        >
          <p className="text-capitale uppercase tracking-capitale text-accent">{t.propuesta}</p>
          <p className={`mt-bloque font-titulo text-sous-titre ${estado === "anulada" ? "text-text-muted line-through" : "text-text-primary"}`}>
            {fechaLarga(m.slot_start, lang, !m.nights)}
          </p>
          <p className="mt-[2px] text-legende text-text-secondary">
            {[m.nights ? t.nochesN(m.nights) : null, m.party_size ? t.personasN(m.party_size) : null].filter(Boolean).join(" · ")}
          </p>
          {m.cuerpo && <p className="mt-bloque whitespace-pre-line text-corps text-text-primary">{m.cuerpo}</p>}

          {estado === "pendiente" && como === "creador" && !cerrada ? (
            <div className="mt-fila flex gap-bloque">
              <button
                type="button"
                disabled={enviando}
                onClick={() => onResponder(m.id, "aceptar")}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-4 text-legende text-charcoal-deep transition-transform active:scale-[0.97] disabled:opacity-50"
              >
                <Check size={16} /> {t.aceptar}
              </button>
              <button
                type="button"
                disabled={enviando}
                onClick={() => onResponder(m.id, "rechazar")}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[rgba(245,239,228,0.25)] px-4 text-legende text-text-primary transition-transform active:scale-[0.97] disabled:opacity-50"
              >
                <X size={16} /> {t.rechazar}
              </button>
            </div>
          ) : (
            <p
              className={`mt-fila text-legende ${
                estado === "aceptada" ? "text-sauge-vif" : estado === "pendiente" ? "text-accent" : "text-text-muted"
              }`}
            >
              {estado === "aceptada"
                ? t.aceptada
                : estado === "rechazada"
                  ? t.rechazada
                  : estado === "anulada"
                    ? t.anulada
                    : t.esperando}
            </p>
          )}
          <p className="mt-bloque text-right text-[11px] text-text-muted">{horaCorta(m.created_at, lang)}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${mio ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-[20px] px-4 py-[10px] ${
          mio ? "rounded-br-[6px] bg-accent text-charcoal-deep" : "rounded-bl-[6px] bg-[rgba(245,239,228,0.08)] text-text-primary"
        }`}
      >
        <p className="whitespace-pre-line break-words text-corps">{m.cuerpo}</p>
        <p className={`mt-[2px] text-right text-[11px] ${mio ? "text-charcoal-deep/60" : "text-text-muted"}`}>{horaCorta(m.created_at, lang)}</p>
      </div>
    </div>
  );
}

/** La casa elige el día, la hora (o las noches, si es un hotel) y cuántos vienen. */
function Proponer({
  esHotel,
  t,
  enviando,
  onCancelar,
  onEnviar,
  onFalta,
}: {
  esHotel: boolean;
  t: Textos;
  enviando: boolean;
  onCancelar: () => void;
  onEnviar: (p: { slotStart: string; partySize: number; nights: number | null }) => void;
  onFalta: () => void;
}) {
  const [manana] = useState(() => parisParts(new Date(Date.now() + 86400000)).ymd);
  const [dia, setDia] = useState("");
  const [hora, setHora] = useState(esHotel ? "15:00" : "");
  const [noches, setNoches] = useState(1);
  const [personas, setPersonas] = useState(esHotel ? 2 : 1);
  const campo =
    "min-h-11 w-full rounded-[14px] border border-[rgba(245,239,228,0.18)] bg-transparent px-3 text-corps text-text-primary outline-none [color-scheme:dark] focus:border-accent";
  const etiqueta = "mb-1 block text-capitale uppercase tracking-capitale text-text-secondary";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!dia || !hora) return onFalta();
        onEnviar({ slotStart: parisToIso(dia, hora), partySize: personas, nights: esHotel ? noches : null });
      }}
      className="space-y-bloque"
    >
      <p className="text-capitale uppercase tracking-capitale text-accent">{t.proponer}</p>
      <div className="grid grid-cols-2 gap-bloque">
        <label className="col-span-2 sm:col-span-1">
          <span className={etiqueta}>{esHotel ? t.llegada : t.fecha}</span>
          <input type="date" min={manana} value={dia} onChange={(e) => setDia(e.target.value)} className={campo} required />
        </label>
        {esHotel ? (
          <label>
            <span className={etiqueta}>{t.noches}</span>
            <input
              type="number"
              min={1}
              max={30}
              value={noches}
              onChange={(e) => setNoches(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
              className={campo}
            />
          </label>
        ) : (
          <label>
            <span className={etiqueta}>{t.hora}</span>
            <input type="time" step={900} value={hora} onChange={(e) => setHora(e.target.value)} className={campo} required />
          </label>
        )}
        <label>
          <span className={etiqueta}>{t.personas}</span>
          <input
            type="number"
            min={1}
            max={10}
            value={personas}
            onChange={(e) => setPersonas(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
            className={campo}
          />
        </label>
      </div>
      <div className="flex items-center justify-end gap-fila">
        <button type="button" onClick={onCancelar} className="min-h-11 px-2 text-legende text-text-secondary hover:text-text-primary">
          {t.cancelar}
        </button>
        <button
          type="submit"
          disabled={enviando}
          className="flex min-h-11 items-center rounded-full bg-accent px-4 text-legende text-charcoal-deep transition-transform active:scale-[0.97] disabled:opacity-50"
        >
          {t.enviarPropuesta}
        </button>
      </div>
    </form>
  );
}
