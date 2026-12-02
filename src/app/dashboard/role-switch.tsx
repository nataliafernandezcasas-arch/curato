"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n/LanguageContext";
import type { Lang } from "@/lib/i18n/translations";

type Role = "storyteller" | "maison" | "recruiter";
type Roles = { storyteller: boolean; maison: boolean; recruiter: boolean };

const SPACES: { role: Role; href: string; label: string }[] = [
  { role: "storyteller", href: "/dashboard/storyteller", label: "Storyteller" },
  { role: "maison", href: "/dashboard/business", label: "Maison" },
  { role: "recruiter", href: "/dashboard/recruiter", label: "Recruiter" },
];

// "Espaces · Recruiter" se leía como un solo rótulo y no decía que era un
// enlace para cambiar de espacio. Ahora lo dice.
const ESPACIOS: Record<Lang, string> = { fr: "Passer à", en: "Switch to", es: "Cambiar a" };

// Cross-links to the other Curato spaces this account holds. Renders nothing if
// the person has only the current role (the common case).
export default function RoleSwitch({ current }: { current: Role }) {
  const [roles, setRoles] = useState<Roles | null>(null);
  const { lang } = useLang();

  useEffect(() => {
    fetch("/api/me/roles", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setRoles(d))
      .catch(() => {});
  }, []);

  if (!roles) return null;
  const others = SPACES.filter((s) => s.role !== current && roles[s.role]);
  if (others.length === 0) return null;

  return (
    <div className="inline-flex items-center gap-3">
      <span className="font-serif text-capitale tracking-[0.25em] uppercase text-text-muted">{ESPACIOS[lang]}</span>
      {others.map((s, i) => (
        <span key={s.role} className="inline-flex items-center gap-3">
        {i > 0 && <span aria-hidden className="text-text-muted">·</span>}
        <Link
          href={s.href}
          className="font-serif text-capitale tracking-[0.15em] uppercase text-accent hover:text-text-primary transition-colors"
        >
          {s.label} →
        </Link>
        </span>
      ))}
    </div>
  );
}
