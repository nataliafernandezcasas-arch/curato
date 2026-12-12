import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import MaisonsList, { MaisonItem } from "./maisons-list";

export const dynamic = "force-dynamic";

const PLAN_LABEL: Record<string, string> = {
  monthly_299: "299 €/mois",
  yearly_2990: "2 990 €/an",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });
}

type Comercio = {
  id: string;
  name: string | null;
  email: string | null;
  arrondissement: string | null;
  address?: string | null;
  description?: string | null;
  website_url?: string | null;
  category_id?: string | null;
  subscription_plan: string | null;
  commitment_accepted_at?: string | null;
  commitment_signatory?: string | null;
  coming_soon?: boolean | null;
  commitment_signature?: string | null;
};

export default async function AdminMaisonsPage() {
  const admin = createAdminClient();

  // select("*") so the page keeps working even if newer columns don't exist yet.
  const { data } = await admin
    .from("comercios")
    .select("*")
    .eq("stage", "activo")
    // Solo las que forman parte de Curato (Natalia, 2026-12-12): una casa sin
    // firmar no sale en la app, así que tampoco aquí.
    .not("commitment_accepted_at", "is", null)
    .order("name", { ascending: true });

  const rows = (data ?? []) as Comercio[];

  // Account / connection status keyed by email.
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const lastSignInByEmail = new Map<string, string | null>();
  for (const u of users?.users ?? []) {
    if (u.email) lastSignInByEmail.set(u.email.toLowerCase(), u.last_sign_in_at ?? null);
  }

  const maisons: MaisonItem[] = rows.map((m) => {
    const email = (m.email || "").toLowerCase();
    const hasAccount = Boolean(m.email && lastSignInByEmail.has(email));
    const lastSignIn = m.email ? lastSignInByEmail.get(email) : null;
    return {
      id: m.id,
      name: m.name || "",
      email: m.email || "",
      place: m.arrondissement ? `Paris ${m.arrondissement}` : "",
      planLabel: m.subscription_plan ? PLAN_LABEL[m.subscription_plan] ?? m.subscription_plan : "—",
      isSigned: Boolean(m.commitment_accepted_at),
      signatory: m.commitment_signatory || "",
      signedDate: fmtDate(m.commitment_accepted_at ?? null),
      comingSoon: Boolean(m.coming_soon),
      firma: m.commitment_signature || "",
      account: lastSignIn ? "connected" : hasAccount ? "never" : "none",
      lastSignIn: lastSignIn ? fmtDate(lastSignIn) : "",
      // Raw fields for the admin edit form.
      arrondissement: m.arrondissement || "",
      address: m.address || "",
      description: m.description || "",
      websiteUrl: m.website_url || "",
      categoryId: m.category_id || "",
      subscriptionPlan: m.subscription_plan || "",
    };
  });

  const connectedCount = maisons.filter((m) => m.account === "connected").length;

  return (
    <main className="mx-auto max-w-[720px] px-pagina py-seccion">
      <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">
        {maisons.length} {maisons.length === 1 ? "maison signée" : "maisons signées"} · {connectedCount} {connectedCount === 1 ? "connectée" : "connectées"}
      </p>
      <div className="mb-rango flex flex-wrap items-center justify-between gap-fila">
        <h1 className="text-titre uppercase tracking-titre text-text-primary">Maisons</h1>
        {/* Crear un perfil: el formulario de «Nouveau membre». */}
        <Link href="/admin/nuevo" className="boton-cristal text-capitale uppercase tracking-capitale">
          + Nouveau
        </Link>
      </div>

      <MaisonsList maisons={maisons} />
    </main>
  );
}
