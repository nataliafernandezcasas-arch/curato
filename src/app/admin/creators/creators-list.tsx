"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Tabs } from "@/components/member/tabs";
import { CaretRight, MagnifyingGlass } from "@/components/member/iconos";

export type CreadorFila = {
  id: string;
  nombre: string;
  handle: string | null;
  email: string | null;
  retrato: string | null;
  seguidores: number | null;
  engagement: number | null;
  credito: number;
  instagram: boolean;
  visitas: number;
  temas: { slug: string; label: string }[];
  ciudades: string[];
};

function compacto(n: number | null): string {
  if (!n) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)} K`;
  return String(n);
}

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Los storytellers del admin (Natalia, 2026-12-12): buscador, filtro por lo que
 * fotografían y por ciudad, y una tarjeta por persona que no se sale de la
 * pantalla. Cada tarjeta abre su ficha completa.
 */
export function CreatorsList({
  creadores,
  temas,
  ciudades,
}: {
  creadores: CreadorFila[];
  temas: { slug: string; label: string }[];
  ciudades: string[];
}) {
  const [q, setQ] = useState("");
  const [tema, setTema] = useState<string | null>(null);
  const [ciudad, setCiudad] = useState<string | null>(null);

  const lista = useMemo(() => {
    const b = sinAcentos(q.trim());
    return creadores.filter(
      (c) =>
        (!b || sinAcentos(`${c.nombre} ${c.handle ?? ""} ${c.email ?? ""}`).includes(b)) &&
        (!tema || c.temas.some((t) => t.slug === tema)) &&
        (!ciudad || c.ciudades.includes(ciudad))
    );
  }, [creadores, q, tema, ciudad]);

  return (
    <>
      <label className="caja-cristal flex min-h-12 items-center gap-bloque px-fila">
        <MagnifyingGlass size={18} className="shrink-0 text-text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom, @ ou email"
          aria-label="Rechercher un storyteller"
          className="min-w-0 flex-1 bg-transparent py-bloque text-corps text-text-primary outline-none placeholder:text-text-muted"
        />
      </label>

      <p className="mb-bloque mt-rango text-capitale uppercase tracking-capitale text-text-secondary">Ce qu&apos;ils photographient</p>
      <Tabs
        tabs={[
          { label: "Tous", active: !tema, onClick: () => setTema(null) },
          ...temas.map((t) => ({ label: t.label, active: tema === t.slug, onClick: () => setTema(tema === t.slug ? null : t.slug) })),
        ]}
      />

      {ciudades.length > 1 && (
        <>
          <p className="mb-bloque mt-fila text-capitale uppercase tracking-capitale text-text-secondary">Ville</p>
          <Tabs
            tabs={[
              { label: "Toutes", active: !ciudad, onClick: () => setCiudad(null) },
              ...ciudades.map((c) => ({ label: c, active: ciudad === c, onClick: () => setCiudad(ciudad === c ? null : c) })),
            ]}
          />
        </>
      )}

      <p className="mb-fila mt-rango text-legende text-text-secondary">
        {lista.length} {lista.length === 1 ? "storyteller" : "storytellers"}
      </p>

      {lista.length === 0 ? (
        <p className="caja-cristal p-rango text-center text-corps text-text-secondary">Personne ne correspond à cette recherche.</p>
      ) : (
        <ul className="space-y-bloque">
          {lista.map((c) => {
            const dentro = (
              <>
                <div className="flex items-center gap-fila">
                  {c.retrato ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.retrato} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-accent/40 font-serif text-sous-titre text-accent">
                      {(c.nombre || "?").replace(/^@/, "").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-sous-titre text-text-primary">{c.nombre || "—"}</p>
                    <p className="truncate text-legende text-text-secondary">{c.handle ? `@${c.handle}` : c.email}</p>
                  </div>
                  <CaretRight size={18} className="shrink-0 text-text-muted" />
                </div>

                {c.temas.length > 0 && (
                  <p className="mt-bloque text-legende text-accent">{c.temas.map((t) => t.label).join(" · ")}</p>
                )}

                {/* Dos columnas que envuelven: en un teléfono nada se sale. */}
                <dl className="mt-fila grid grid-cols-2 gap-x-fila gap-y-bloque border-t border-[rgba(245,239,228,0.1)] pt-fila">
                  <div>
                    <dt className="text-capitale uppercase tracking-capitale text-text-muted">Abonnés</dt>
                    <dd className="text-corps tabular-nums text-text-primary">{compacto(c.seguidores)}</dd>
                  </div>
                  <div>
                    <dt className="text-capitale uppercase tracking-capitale text-text-muted">Engagement</dt>
                    <dd className="text-corps tabular-nums text-text-primary">
                      {typeof c.engagement === "number" ? `${(c.engagement * 100).toFixed(1)} %` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-capitale uppercase tracking-capitale text-text-muted">Budget</dt>
                    <dd className="text-corps tabular-nums text-accent">{c.credito} €</dd>
                  </div>
                  <div>
                    <dt className="text-capitale uppercase tracking-capitale text-text-muted">Instagram</dt>
                    <dd className={`text-corps ${c.instagram ? "text-sauge-vif" : "text-text-secondary"}`}>
                      {c.instagram ? "Connecté" : "Non connecté"}
                    </dd>
                  </div>
                </dl>
                {c.visitas > 0 && (
                  <p className="mt-bloque text-legende text-text-secondary">
                    {c.visitas} {c.visitas === 1 ? "visite" : "visites"}
                  </p>
                )}
              </>
            );
            const clase = "caja-cristal block rounded-[20px] p-fila transition-colors duration-200 ease-curato hover:border-accent/45";
            return (
              <li key={c.id}>
                {c.email ? (
                  <Link href={`/admin/creators/${encodeURIComponent(c.email)}`} className={clase}>
                    {dentro}
                  </Link>
                ) : (
                  <div className={clase}>{dentro}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
