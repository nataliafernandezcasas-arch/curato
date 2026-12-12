"use client";

import { useState } from "react";
import ComingSoonToggle from "./coming-soon-toggle";
import MaisonActions from "./maison-actions";
import { CaretRight, MagnifyingGlass } from "@/components/member/iconos";

export type MaisonItem = {
  id: string;
  name: string;
  email: string;
  place: string; // "Paris 8e" etc.
  planLabel: string;
  isSigned: boolean;
  signatory: string;
  signedDate: string;
  comingSoon: boolean;
  /** La firma trazada a mano (migración 060), PNG en data URL. */
  firma?: string;
  account: "connected" | "never" | "none";
  lastSignIn: string;
  // Raw fields for the edit form.
  arrondissement: string;
  address: string;
  description: string;
  websiteUrl: string;
  categoryId: string;
  subscriptionPlan: string;
};

/**
 * Las casas firmadas, con un buscador (Natalia, 2026-12-12). Las no firmadas
 * no forman parte de Curato y salen del admin. Tarjetas redondeadas y dos
 * columnas que envuelven, para que nada se salga de un teléfono.
 */
export default function MaisonsList({ maisons }: { maisons: MaisonItem[] }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const list = query ? maisons.filter((m) => `${m.name} ${m.email} ${m.place}`.toLowerCase().includes(query)) : maisons;

  return (
    <div>
      <label className="caja-cristal mb-rango flex min-h-12 items-center gap-bloque px-fila">
        <MagnifyingGlass size={18} className="shrink-0 text-text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher une maison"
          aria-label="Rechercher une maison"
          className="min-w-0 flex-1 bg-transparent py-bloque text-corps text-text-primary outline-none placeholder:text-text-muted"
        />
      </label>

      {list.length === 0 ? (
        <p className="caja-cristal p-rango text-center text-corps text-text-secondary">
          {query ? "Aucune maison trouvée." : "Aucune maison signée pour le moment."}
        </p>
      ) : (
        <ul className="space-y-bloque">
          {list.map((m) => (
            <li key={m.id} className="caja-cristal rounded-[20px] p-fila">
              <a href={`/admin/maisons/${m.id}`} className="flex items-center gap-fila">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-sous-titre text-text-primary">{m.name || "—"}</span>
                  <span className="block truncate text-legende text-text-secondary">
                    {[m.place, m.email].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <CaretRight size={18} className="shrink-0 text-text-muted" />
              </a>

              <dl className="mt-fila grid grid-cols-2 gap-x-fila gap-y-bloque border-t border-[rgba(245,239,228,0.1)] pt-fila">
                <div>
                  <dt className="text-capitale uppercase tracking-capitale text-text-muted">Formule</dt>
                  <dd className="text-corps text-accent">{m.planLabel}</dd>
                </div>
                <div>
                  <dt className="text-capitale uppercase tracking-capitale text-text-muted">Compte</dt>
                  <dd
                    className={`text-corps ${
                      m.account === "connected" ? "text-sauge-vif" : m.account === "never" ? "text-copper-vif" : "text-text-secondary"
                    }`}
                  >
                    {m.account === "connected" ? "Connectée" : m.account === "never" ? "Jamais entrée" : "Pas de compte"}
                  </dd>
                  {m.account === "connected" && m.lastSignIn && <dd className="text-legende text-text-muted">{m.lastSignIn}</dd>}
                </div>
                <div>
                  <dt className="text-capitale uppercase tracking-capitale text-text-muted">Signé par</dt>
                  <dd className="text-corps text-text-primary">{m.signatory || "—"}</dd>
                </div>
                <div>
                  <dt className="text-capitale uppercase tracking-capitale text-text-muted">Date</dt>
                  <dd className="text-corps text-text-primary">{m.signedDate}</dd>
                </div>
              </dl>

              {m.firma && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.firma} alt={`Signature de ${m.signatory || m.name}`} className="mt-fila h-12 w-auto opacity-90" />
              )}

              <div className="mt-fila">
                <ComingSoonToggle id={m.id} initial={m.comingSoon} />
              </div>

              <MaisonActions m={m} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
