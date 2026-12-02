"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash, PencilSimple, Check, X } from "@/components/member/iconos";
import { useLang } from "@/lib/i18n/LanguageContext";

// En el idioma que se elige en el admin, como el resto. Antes esta ficha
// estaba en español junto a pantallas en francés.
const TEXTOS = {
  fr: {
    invalid: "Valeur invalide", saveError: "Erreur d'enregistrement", connError: "Erreur de connexion",
    credit: "Crédit mensuel", save: "Enregistrer", cancel: "Annuler", edit: "Modifier",
    unknown: "inconnue", connection: "connexion", deleted: "Cette candidature a été supprimée.",
    restore: "Restaurer", actions: "Actions", reject: "Refuser", del: "Supprimer",
    followers: "Nombre d'abonnés (pour accepter)", accept: "Accepter", waitlist: "Liste d'attente", pending: "Remettre en attente",
  },
  en: {
    invalid: "Invalid value", saveError: "Could not save", connError: "Connection error",
    credit: "Monthly credit", save: "Save", cancel: "Cancel", edit: "Edit",
    unknown: "unknown", connection: "connection", deleted: "This application has been deleted.",
    restore: "Restore", actions: "Actions", reject: "Reject", del: "Delete",
    followers: "Followers (to accept)", accept: "Accept", waitlist: "Waiting list", pending: "Mark as pending",
  },
  es: {
    invalid: "Valor inválido", saveError: "Error al guardar", connError: "Error de conexión",
    credit: "Crédito mensual", save: "Guardar", cancel: "Cancelar", edit: "Editar",
    unknown: "desconocido", connection: "conexión", deleted: "Esta candidatura ha sido borrada.",
    restore: "Restaurar", actions: "Acciones", reject: "Rechazar", del: "Borrar",
    followers: "Nº de seguidores (para aceptar)", accept: "Aceptar", waitlist: "Lista de espera", pending: "Marcar pendiente",
  },
};

type App = { id: string; type: string; status: string; name: string; followers?: number | null };

function CreditEditorInline({ email, initialCredit }: { email: string; initialCredit: number }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(initialCredit));
  const [current, setCurrent] = useState(initialCredit);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const { lang } = useLang();
  const tx = TEXTOS[lang] ?? TEXTOS.fr;

  async function save() {
    const n = parseInt(value);
    if (isNaN(n) || n < 0) { setErr(tx.invalid); return; }
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/creators", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, monthly_credit_cop: n }),
      });
      if (res.ok) { setCurrent(n); setEditing(false); }
      else { const d = await res.json().catch(() => ({})); setErr(d.error || tx.saveError); }
    } catch { setErr(tx.connError); }
    finally { setLoading(false); }
  }

  function cancel() { setValue(String(current)); setErr(""); setEditing(false); }

  return (
    <div>
      <p className="font-serif text-capitale tracking-[0.3em] uppercase text-white/30 mb-3">{tx.credit}</p>
      {editing ? (
        <div className="flex items-center gap-3">
          <span className="font-serif text-sous-titre text-white/40">€</span>
          <input
            type="number"
            value={value}
            onChange={e => setValue(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") save(); if (e.key === "Escape") cancel(); }}
            autoFocus
            className="w-28 font-serif text-sous-titre font-light text-white bg-white/10 border border-champagne/50 px-3 py-1.5 focus:outline-none focus:border-champagne"
          />
          <button onClick={save} disabled={loading} title={tx.save} className="text-emerald-400 hover:text-emerald-300 transition-colors disabled:opacity-40">
            <Check size={18} weight="bold" />
          </button>
          <button onClick={cancel} disabled={loading} title={tx.cancel} className="text-white/25 hover:text-white transition-colors">
            <X size={18} />
          </button>
          {err && <p className="font-serif text-capitale text-red-400">{err}</p>}
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <p className="font-serif text-grande font-light text-champagne">{current} €</p>
          <button onClick={() => setEditing(true)} title={tx.edit} className="text-white/20 hover:text-champagne transition-colors">
            <PencilSimple size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function ApplicationActions({ app, creatorEmail, initialCredit }: {
  app: App;
  creatorEmail?: string;
  initialCredit?: number;
}) {
  const [loading, setLoading] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Los seguidores que declaró en su candidatura, para no volver a escribirlos.
  const [followers, setFollowers] = useState(app.followers != null ? String(app.followers) : "");
  const [status, setStatus] = useState(app.status);
  const router = useRouter();
  const { lang } = useLang();
  const tx = TEXTOS[lang] ?? TEXTOS.fr;

  async function update(newStatus: string) {
    setLoading(newStatus);
    setErr(null);
    try {
      const res = await fetch("/api/admin/applications", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: app.id,
          status: newStatus,
          followers: newStatus === "approved" && app.type === "creator" ? parseInt(followers) || 0 : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { setStatus(newStatus); router.refresh(); }
      else setErr(`Error ${res.status}: ${data.error || tx.unknown}`);
    } catch (e) {
      setErr(`Error: ${e instanceof Error ? e.message : tx.connection}`);
    } finally { setLoading(null); }
  }

  if (status === "deleted") {
    return (
      <div className="border border-white/10 p-6 flex items-center gap-4">
        <p className="font-serif text-legende font-light text-white/40 flex-1">{tx.deleted}</p>
        <button onClick={() => update("pending")} disabled={!!loading} className="font-serif text-legende tracking-wider text-white/50 hover:text-white transition-colors disabled:opacity-40">
          {loading === "pending" ? "…" : tx.restore}
        </button>
        {err && <p className="font-serif text-capitale text-red-400">{err}</p>}
      </div>
    );
  }

  // Approved: show credit editor as the main action
  if (status === "approved" && app.type === "creator" && creatorEmail != null) {
    return (
      <div className="border border-white/10 p-6 space-y-6">
        <p className="font-serif text-capitale tracking-[0.3em] uppercase text-white/30">{tx.actions}</p>
        <CreditEditorInline email={creatorEmail} initialCredit={initialCredit ?? 0} />
        <div className="flex items-center gap-4 pt-2 border-t border-white/8">
          <button onClick={() => update("rejected")} disabled={!!loading}
            className="font-serif text-capitale tracking-wider text-white/30 hover:text-red-400 transition-colors disabled:opacity-40">
            {loading === "rejected" ? "…" : tx.reject}
          </button>
          <button onClick={() => update("deleted")} disabled={!!loading} title={tx.del}
            className="ml-auto text-white/15 hover:text-red-400 transition-colors disabled:opacity-40">
            {loading === "deleted" ? <span className="font-serif text-capitale">…</span> : <Trash size={15} />}
          </button>
        </div>
        {err && <p className="font-serif text-legende text-red-400">{err}</p>}
      </div>
    );
  }

  // Pending / rejected: standard actions
  return (
    <div className="border border-white/10 p-6 space-y-4">
      <p className="font-serif text-capitale tracking-[0.3em] uppercase text-white/30">{tx.actions}</p>

      {app.type === "creator" && status !== "approved" && (
        <input
          type="number"
          value={followers}
          onChange={(e) => setFollowers(e.target.value)}
          placeholder={tx.followers}
          className="w-full font-serif text-legende border border-white/20 bg-white/5 px-4 py-3 text-white placeholder:text-white/25 focus:outline-none focus:border-champagne/40"
        />
      )}

      <div className="flex items-center gap-4 flex-wrap">
        {status !== "approved" && (
          <button onClick={() => update("approved")} disabled={!!loading}
            className="font-serif text-legende tracking-widest uppercase text-charcoal-deep bg-champagne px-6 py-3 hover:bg-emerald-400 transition-all duration-200 disabled:opacity-40">
            {loading === "approved" ? "…" : tx.accept}
          </button>
        )}
        {status !== "rejected" && (
          <button onClick={() => update("rejected")} disabled={!!loading}
            className="font-serif text-legende tracking-widest uppercase text-white/50 border border-white/20 px-6 py-3 hover:border-red-400 hover:text-red-400 transition-all duration-200 disabled:opacity-40">
            {loading === "rejected" ? "…" : tx.reject}
          </button>
        )}
        {/* Ni sí ni no todavía: queda en la lista de espera para revisarla
            más tarde, sin correo a la persona (Natalia, 2026-10-22). */}
        {status !== "waitlist" && status !== "approved" && (
          <button onClick={() => update("waitlist")} disabled={!!loading}
            className="font-serif text-legende tracking-widest uppercase text-sky-300 border border-sky-400/40 px-6 py-3 hover:border-sky-300 transition-all duration-200 disabled:opacity-40">
            {loading === "waitlist" ? "…" : tx.waitlist}
          </button>
        )}
        {status !== "pending" && (
          <button onClick={() => update("pending")} disabled={!!loading}
            className="font-serif text-legende tracking-widest uppercase text-white/30 border border-white/10 px-6 py-3 hover:border-white/30 hover:text-white/60 transition-all duration-200 disabled:opacity-40">
            {loading === "pending" ? "…" : tx.pending}
          </button>
        )}
        <button onClick={() => update("deleted")} disabled={!!loading} title={tx.del}
          className="ml-auto text-white/20 hover:text-red-400 transition-colors disabled:opacity-40">
          {loading === "deleted" ? <span className="font-serif text-capitale">…</span> : <Trash size={16} />}
        </button>
      </div>
      {err && <p className="font-serif text-legende text-red-400">{err}</p>}
    </div>
  );
}
