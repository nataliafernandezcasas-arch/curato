"use client";

import { useEffect } from "react";
import { useLang } from "./LanguageContext";
import type { Lang } from "./translations";

// Los avisos nativos de los formularios ("Please fill out this field") salen en
// el idioma del navegador, no en el que la persona eligió en Curato: un
// formulario en francés con un globo en inglés. Aquí se reescriben todos de una
// vez, sin tocar cada formulario, escuchando el evento `invalid` en el
// documento. El mensaje se borra en cuanto la persona escribe.
const TEXTOS: Record<Lang, {
  vacio: string;
  correo: string;
  url: string;
  formato: string;
  corto: (n: number) => string;
  largo: (n: number) => string;
  min: (v: string) => string;
  max: (v: string) => string;
  otro: string;
}> = {
  fr: {
    vacio: "Veuillez remplir ce champ.",
    correo: "Veuillez saisir une adresse e-mail valide.",
    url: "Veuillez saisir une adresse web valide.",
    formato: "Le format n'est pas valide.",
    corto: (n) => `Au moins ${n} caractères.`,
    largo: (n) => `Au plus ${n} caractères.`,
    min: (v) => `La valeur doit être au moins ${v}.`,
    max: (v) => `La valeur doit être au plus ${v}.`,
    otro: "Cette valeur n'est pas valide.",
  },
  en: {
    vacio: "Please fill in this field.",
    correo: "Please enter a valid email address.",
    url: "Please enter a valid web address.",
    formato: "This format is not valid.",
    corto: (n) => `At least ${n} characters.`,
    largo: (n) => `At most ${n} characters.`,
    min: (v) => `The value must be at least ${v}.`,
    max: (v) => `The value must be at most ${v}.`,
    otro: "This value is not valid.",
  },
  es: {
    vacio: "Rellena este campo.",
    correo: "Escribe un correo electrónico válido.",
    url: "Escribe una dirección web válida.",
    formato: "El formato no es válido.",
    corto: (n) => `Al menos ${n} caracteres.`,
    largo: (n) => `Como mucho ${n} caracteres.`,
    min: (v) => `El valor debe ser al menos ${v}.`,
    max: (v) => `El valor debe ser como mucho ${v}.`,
    otro: "Este valor no es válido.",
  },
};

type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function esCampo(el: EventTarget | null): el is Campo {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

export function mensajeDe(campo: Campo, t: (typeof TEXTOS)[Lang]): string {
  const v = campo.validity;
  if (v.valueMissing) return t.vacio;
  if (v.typeMismatch) return campo.type === "email" ? t.correo : campo.type === "url" ? t.url : t.formato;
  if (v.patternMismatch) return campo.title || t.formato;
  if (v.tooShort && "minLength" in campo) return t.corto(campo.minLength);
  if (v.tooLong && "maxLength" in campo) return t.largo(campo.maxLength);
  if (v.rangeUnderflow && "min" in campo) return t.min(campo.min);
  if (v.rangeOverflow && "max" in campo) return t.max(campo.max);
  return t.otro;
}

export default function ValidacionEnIdioma() {
  const { lang } = useLang();

  useEffect(() => {
    const t = TEXTOS[lang] ?? TEXTOS.fr;
    // Solo se tocan los campos que esta pieza marcó: un formulario que ya pone
    // su propio setCustomValidity sigue mandando.
    const marcados = new WeakSet<Campo>();

    function alInvalidar(e: Event) {
      const campo = e.target;
      if (!esCampo(campo)) return;
      if (campo.validity.customError && !marcados.has(campo)) return;
      campo.setCustomValidity("");
      if (campo.validity.valid) return;
      marcados.add(campo);
      campo.setCustomValidity(mensajeDe(campo, t));
    }

    function alEscribir(e: Event) {
      const campo = e.target;
      if (esCampo(campo) && marcados.has(campo)) {
        campo.setCustomValidity("");
        marcados.delete(campo);
      }
    }

    document.addEventListener("invalid", alInvalidar, true);
    document.addEventListener("input", alEscribir, true);
    document.addEventListener("change", alEscribir, true);
    return () => {
      document.removeEventListener("invalid", alInvalidar, true);
      document.removeEventListener("input", alEscribir, true);
      document.removeEventListener("change", alEscribir, true);
    };
  }, [lang]);

  return null;
}
