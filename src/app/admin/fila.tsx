import Link from "next/link";
import { CaretRight } from "@/components/member/iconos";

/**
 * Las filas de las páginas-lista del admin (Members, Tools, el resumen): las
 * mismas que en el Perfil del storyteller. Icono, texto, la cifra si la hay y
 * la flecha.
 */
export function AdminFila({
  href,
  icono,
  label,
  detalle,
  cifra,
  valor,
  urgente = false,
}: {
  href: string;
  icono: React.ReactNode;
  label: string;
  detalle?: string;
  cifra?: number | null;
  valor?: string;
  /** La cifra en champán lleno: hay algo esperando. */
  urgente?: boolean;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 w-full items-center gap-fila py-bloque transition-colors duration-200 ease-curato hover:text-accent"
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center text-accent">{icono}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-corps text-text-primary">{label}</span>
        {detalle && <span className="block text-legende text-text-secondary">{detalle}</span>}
      </span>
      {cifra != null &&
        (urgente && cifra > 0 ? (
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-2 text-legende font-medium text-charcoal-deep">
            {cifra}
          </span>
        ) : (
          <span className="text-legende tabular-nums text-text-secondary">{cifra}</span>
        ))}
      {valor && <span className="shrink-0 text-legende text-text-secondary">{valor}</span>}
      <CaretRight size={16} className="shrink-0 text-text-muted" />
    </Link>
  );
}

/** Un grupo de filas, con su rótulo y filetes entre ellas. */
export function AdminGrupo({ titulo, children }: { titulo?: string; children: React.ReactNode }) {
  return (
    <section className="mt-rango">
      {titulo && <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">{titulo}</p>}
      <div className="divide-y divide-[rgba(245,239,228,0.1)] border-y border-[rgba(245,239,228,0.1)]">{children}</div>
    </section>
  );
}

/** La cabecera de una página del admin, como en el resto de la app. */
export function AdminTitulo({ kicker, titulo, children }: { kicker?: string; titulo: string; children?: React.ReactNode }) {
  return (
    <div className="mb-rango">
      {kicker && <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">{kicker}</p>}
      <div className="flex flex-wrap items-center justify-between gap-fila">
        <h1 className="text-titre uppercase tracking-titre text-text-primary">{titulo}</h1>
        {children}
      </div>
    </div>
  );
}
