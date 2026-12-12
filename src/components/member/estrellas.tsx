import { Star } from "@/components/member/iconos";
import type { Puntuacion } from "@/lib/puntuacion";

/**
 * La media de estrellas, de 1 a 5, y de cuántas valoraciones sale: una
 * estrella dorada, la cifra y el número entre paréntesis. Sin valoraciones,
 * no se pinta nada.
 */
export function Estrellas({ p, lang, className = "" }: { p: Puntuacion | null | undefined; lang: string; className?: string }) {
  if (!p || p.n === 0) return null;
  const media = p.media.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-legende tabular-nums ${className}`} aria-label={`${media} / 5 (${p.n})`}>
      <Star size={12} weight="fill" className="text-accent" aria-hidden />
      <span className="text-text-primary">{media}</span>
      <span className="text-text-muted">({p.n})</span>
    </span>
  );
}
