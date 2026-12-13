"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle } from "@/components/member/iconos";

type MemberType = "creator" | "maison" | "recruiter";

export default function AdminNuevoPage() {
  const [type, setType] = useState<MemberType>("creator");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [handle, setHandle] = useState("");
  const [followers, setFollowers] = useState("");
  const [credit, setCredit] = useState("300");
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ tempPassword: string | null; email: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/create-member", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name: name.trim(),
          email: email.trim(),
          handle: handle.trim().replace("@", ""),
          followers: followers ? parseInt(followers) : 0,
          monthly_credit: credit ? parseInt(credit) : 300,
          lang,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al crear el miembro");
        return;
      }
      setSuccess({ tempPassword: data.tempPassword, email: email.trim() });
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setSuccess(null);
    setName("");
    setEmail("");
    setHandle("");
    setFollowers("");
    setCredit("300");
    setLang("fr");
    setError("");
  }

  // La misma línea que los campos de la app (src/components/member/field.tsx):
  // sin caja, una línea debajo que se enciende al escribir (Natalia, 2026-12-12).
  const inputClass = "w-full min-w-0 border-0 border-b border-[rgba(245,239,228,0.22)] bg-transparent py-bloque text-champ font-light text-text-primary transition-colors duration-200 ease-curato outline-none placeholder:text-text-muted focus:border-accent";
  const labelClass = "mb-bloque block text-capitale uppercase tracking-capitale text-accent";

  if (success) {
    return (
      <main className="mx-auto max-w-[560px] px-pagina py-seccion">
        <Link href="/admin/outils" className="inline-flex items-center gap-2 font-serif text-capitale tracking-[0.25em] uppercase text-white/30 hover:text-white transition-colors mb-10">
          ← Tools
        </Link>

        <div className="caja-cristal rounded-[20px] p-rango">
          <div className="flex items-center gap-3 mb-6">
            <CheckCircle size={20} weight="fill" className="text-emerald-400 shrink-0" />
            <p className="font-serif text-legende tracking-[0.2em] uppercase text-emerald-300">
              Membre créé
            </p>
          </div>

          <p className="font-serif text-corps font-light text-white/60 leading-relaxed mb-8">
            Un email de bienvenue avec les identifiants a été envoyé à{" "}
            <span className="text-champagne">{success.email}</span>.
          </p>

          {success.tempPassword ? (
            <div className="caja-cristal rounded-[20px] p-6 mb-8">
              <p className="font-serif text-capitale tracking-[0.3em] uppercase text-white/25 mb-4">
                Mot de passe temporaire
              </p>
              <p className="font-serif text-sous-titre font-light text-champagne tracking-widest">
                {success.tempPassword}
              </p>
              <p className="font-serif text-capitale text-white/25 mt-3">
                Le membre devra le changer à la première connexion.
              </p>
            </div>
          ) : (
            <div className="caja-cristal rounded-[20px] p-6 mb-8">
              <p className="font-serif text-legende font-light text-white/60 leading-relaxed">
                Ce compte existait déjà : le membre garde son mot de passe habituel et retrouve ses espaces via le lien « Espaces » de son tableau de bord.
              </p>
            </div>
          )}

          <div className="flex items-center gap-4">
            <button
              onClick={reset}
              className="boton-cristal text-capitale uppercase tracking-capitale"
            >
              Nouveau membre
            </button>
            <Link
              href="/admin/outils"
              className="font-serif text-legende tracking-widest uppercase text-white/40 hover:text-white transition-colors"
            >
              Retour
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[560px] px-pagina py-seccion">
      <Link href="/admin/outils" className="inline-flex items-center gap-2 font-serif text-capitale tracking-[0.25em] uppercase text-white/30 hover:text-white transition-colors mb-10">
        ← Tools
      </Link>

      <div className="mb-10">
        <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">
          Curato · Admin · Nouveau membre
        </p>
        <h1 className="text-titre uppercase tracking-titre text-text-primary">
          Créer un compte
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-rango">

        {/* Type selector */}
        <div>
          <p className={labelClass}>Type de membre</p>
          <div className="flex flex-wrap gap-bloque">
            {(["creator", "maison", "recruiter"] as MemberType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-current={type === t ? "true" : undefined}
                className="filtro-cristal text-capitale uppercase tracking-capitale"
              >
                {t === "creator" ? "Créateur" : t === "maison" ? "Maison" : "Recruiter"}
              </button>
            ))}
          </div>
        </div>

        <div className="h-px bg-[rgba(245,239,228,0.1)]" />

        {/* Common fields */}
        <div>
          <label className={labelClass}>
            {type === "maison" ? "Nom de la maison *" : "Nom complet *"}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)} autoCapitalize="words"
            className={inputClass}
            placeholder={type === "creator" ? "Prénom Nom" : "Le Comptoir du Marais"}
          />
        </div>

        <div>
          <label className={labelClass}>Email *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="contact@example.com"
          />
        </div>

        {/* Creator-only fields */}
        {type === "creator" && (
          <>
            <div>
              <label className={labelClass}>Handle Instagram *</label>
              <div className="relative">
                <span className="absolute left-0 top-1/2 -translate-y-1/2 text-champ text-text-muted">@</span>
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace("@", ""))}
                  className={`${inputClass} pl-6`}
                  placeholder="handle"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Abonnés</label>
                <input
                  type="number"
                  value={followers}
                  onChange={(e) => setFollowers(e.target.value)}
                  className={inputClass}
                  placeholder="45000"
                  min="0"
                />
              </div>
              <div>
                <label className={labelClass}>Crédit mensuel (€)</label>
                <div className="relative">
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 text-champ text-text-muted">€</span>
                  <input
                    type="number"
                    value={credit}
                    onChange={(e) => setCredit(e.target.value)}
                    className={`${inputClass} pl-6`}
                    placeholder="300"
                    min="0"
                  />
                </div>
              </div>
            </div>

            <div>
              <p className={labelClass}>Langue de l&apos;email &amp; du guide</p>
              <div className="flex flex-wrap gap-bloque">
                {(["fr", "en"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    aria-current={lang === l ? "true" : undefined}
                    className="filtro-cristal text-capitale uppercase tracking-capitale"
                  >
                    {l === "fr" ? "Français" : "English"}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="border-l-2 border-burgundy-vif pl-fila text-legende text-text-primary">
            {error}
          </p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="boton-cristal w-full text-capitale uppercase tracking-capitale disabled:opacity-40"
          >
            {loading ? "Création en cours…" : "Créer le compte et envoyer l'email"}
          </button>
          <p className="mt-fila text-center text-legende text-text-secondary">
            Un email avec les identifiants sera envoyé automatiquement.
          </p>
        </div>
      </form>
    </main>
  );
}
