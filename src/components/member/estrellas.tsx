import type { Puntuacion } from "@/lib/puntuacion";

const PUNTAS = "12,3.1 14.12,9.69 21.04,9.66 15.42,13.71 17.58,20.29 12,16.2 6.42,20.29 8.58,13.71 2.96,9.66 9.88,9.69";

/**
 * La estrella de Curato: cinco puntas largas y finas, en trazo de pluma.
 * Llena en dorado cuando cuenta; vacía, solo el contorno apagado.
 */
export function EstrellaFina({ size = 16, llena, className = "" }: { size?: number; llena: boolean; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 ${llena ? "text-accent" : "text-text-muted"} ${className}`}
    >
      <polygon
        points={PUNTAS}
        fill={llena ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={size > 20 ? 0.7 : 0.9}
        strokeLinejoin="round"
      />
    </svg>
  );
}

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
      <EstrellaFina size={13} llena />
      <span className="text-text-primary">{media}</span>
      <span className="text-text-muted">({p.n})</span>
    </span>
  );
}
