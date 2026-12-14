"use client";

import type { Lang } from "@/lib/i18n/translations";
import { CATEGORIA } from "@/lib/oferta";
import { COCINAS, MAX_COCINAS, MICHELIN, serviciosDe, type Detalle } from "@/lib/subcategoria";
import { EstrellaFina } from "@/components/member/estrellas";

const TEXTOS: Record<Lang, { estrellas: string; cocinas: string; michelin: string; servicios: string }> = {
  fr: {
    estrellas: "Classement de l'hôtel",
    cocinas: `Type de cuisine, jusqu'à ${MAX_COCINAS}`,
    michelin: "Guide Michelin",
    servicios: "Les services que vous proposez",
  },
  en: {
    estrellas: "Hotel rating",
    cocinas: `Type of cuisine, up to ${MAX_COCINAS}`,
    michelin: "Michelin Guide",
    servicios: "The services you offer",
  },
  es: {
    estrellas: "Clasificación del hotel",
    cocinas: `Tipo de cocina, hasta ${MAX_COCINAS}`,
    michelin: "Guía Michelin",
    servicios: "Los servicios que ofreces",
  },
};

const chip = (si: boolean) =>
  `inline-flex min-h-10 items-center gap-1 rounded-full border px-4 text-legende transition-colors duration-200 ease-curato ${
    si ? "border-accent bg-accent/10 text-accent" : "border-border text-text-secondary hover:text-accent"
  }`;

/**
 * Lo que es la casa dentro de su categoría (Natalia, 2026-12-14): las
 * estrellas de un hotel, la cocina y la guía Michelin de un restaurante, los
 * servicios de un spa o de un salón. Se toca para marcar y otra vez para quitar.
 */
export function Subcategorias({
  categoria,
  detalle,
  onChange,
  lang,
  labelCls,
}: {
  categoria: string | null;
  detalle: Detalle;
  onChange: (d: Detalle) => void;
  lang: Lang;
  labelCls: string;
}) {
  const t = TEXTOS[lang] ?? TEXTOS.fr;
  const servicios = serviciosDe(categoria);

  function alternar(campo: "cocinas" | "servicios", clave: string, max?: number) {
    const actual = detalle[campo] ?? [];
    const nueva = actual.includes(clave) ? actual.filter((c) => c !== clave) : max && actual.length >= max ? actual : [...actual, clave];
    onChange({ ...detalle, [campo]: nueva });
  }

  if (categoria === CATEGORIA.hotel) {
    return (
      <div className="mb-fila">
        <p className={`${labelCls} mb-bloque`}>{t.estrellas}</p>
        <div className="flex flex-wrap gap-bloque">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={detalle.estrellas === n}
              aria-label={`${n}`}
              onClick={() => onChange({ ...detalle, estrellas: detalle.estrellas === n ? undefined : n })}
              className={chip(detalle.estrellas === n)}
            >
              <span className="tabular-nums">{n}</span>
              <EstrellaFina size={13} llena={detalle.estrellas === n} />
            </button>
          ))}
          <button
            type="button"
            aria-pressed={detalle.estrellas === "palace"}
            onClick={() => onChange({ ...detalle, estrellas: detalle.estrellas === "palace" ? undefined : "palace" })}
            className={chip(detalle.estrellas === "palace")}
          >
            Palace
          </button>
        </div>
      </div>
    );
  }

  if (categoria === CATEGORIA.gastronomia) {
    const cocinas = detalle.cocinas ?? [];
    return (
      <div className="mb-fila space-y-fila">
        <div>
          <p className={`${labelCls} mb-bloque`}>{t.cocinas}</p>
          <div className="flex flex-wrap gap-bloque">
            {Object.entries(COCINAS).map(([clave, txt]) => (
              <button
                key={clave}
                type="button"
                aria-pressed={cocinas.includes(clave)}
                disabled={!cocinas.includes(clave) && cocinas.length >= MAX_COCINAS}
                onClick={() => alternar("cocinas", clave, MAX_COCINAS)}
                className={`${chip(cocinas.includes(clave))} disabled:opacity-40`}
              >
                {txt[lang]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className={`${labelCls} mb-bloque`}>{t.michelin}</p>
          <div className="flex flex-wrap gap-bloque">
            {(Object.keys(MICHELIN) as NonNullable<Detalle["michelin"]>[]).map((clave) => (
              <button
                key={clave}
                type="button"
                aria-pressed={detalle.michelin === clave}
                onClick={() => onChange({ ...detalle, michelin: detalle.michelin === clave ? undefined : clave })}
                className={chip(detalle.michelin === clave)}
              >
                {MICHELIN[clave][lang]}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (servicios) {
    const elegidos = detalle.servicios ?? [];
    return (
      <div className="mb-fila">
        <p className={`${labelCls} mb-bloque`}>{t.servicios}</p>
        <div className="flex flex-wrap gap-bloque">
          {Object.entries(servicios).map(([clave, txt]) => (
            <button
              key={clave}
              type="button"
              aria-pressed={elegidos.includes(clave)}
              onClick={() => alternar("servicios", clave)}
              className={chip(elegidos.includes(clave))}
            >
              {txt[lang]}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
