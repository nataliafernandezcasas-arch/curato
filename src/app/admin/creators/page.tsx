import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { retratoDeCada } from "@/lib/creator-portrait";
import { SUBJECT_QUESTION, SUBJECTS, esPropia, subjectLabel } from "@/lib/photo-subjects";
import { CreatorsList, type CreadorFila } from "./creators-list";

export const dynamic = "force-dynamic";

export default async function AdminCreatorsPage() {
  const admin = createAdminClient();

  const [{ data: creators }, { data: reservations }, { data: temas }] = await Promise.all([
    admin
      .from("creators")
      .select("id, full_name, handle, email, followers, monthly_credit_cop, instagram_connected, engagement_rate, cities, portrait_urls")
      // Solo los miembros aceptados, nunca prospectos ni importaciones vacías.
      .in("stage", ["active", "activo"])
      .order("full_name", { ascending: true }),
    admin.from("reservations").select("creator_id"),
    admin.from("creator_survey_responses").select("creator_id, answer").eq("question_slug", SUBJECT_QUESTION),
  ]);

  // Solo perfiles reales: con nombre o con @.
  const base = (creators ?? []).filter((c) => (c.full_name && c.full_name.trim()) || (c.handle && c.handle.trim()));
  const retratos = await retratoDeCada(admin, base).catch(() => new Map<string, string>());

  const visitas = new Map<string, number>();
  for (const r of reservations ?? []) visitas.set(r.creator_id, (visitas.get(r.creator_id) ?? 0) + 1);

  const temasDe = new Map<string, string[]>();
  for (const t of temas ?? []) {
    const a = Array.isArray(t.answer) ? (t.answer as string[]) : typeof t.answer === "string" ? [t.answer] : [];
    temasDe.set(t.creator_id, a);
  }

  const lista: CreadorFila[] = base.map((c) => ({
    id: c.id,
    nombre: c.full_name?.trim() || (c.handle ? `@${c.handle}` : ""),
    handle: c.handle,
    email: c.email,
    retrato: retratos.get(c.id) ?? null,
    seguidores: c.followers,
    engagement: typeof c.engagement_rate === "number" ? c.engagement_rate : null,
    credito: c.monthly_credit_cop ?? 0,
    instagram: Boolean(c.instagram_connected),
    visitas: visitas.get(c.id) ?? 0,
    temas: (temasDe.get(c.id) ?? []).map((slug) => ({ slug, label: subjectLabel(slug, "fr") })),
    ciudades: Array.isArray(c.cities) ? (c.cities as string[]).filter(Boolean) : [],
  }));

  const ciudades = [...new Set(lista.flatMap((c) => c.ciudades))].sort((a, b) => a.localeCompare(b, "fr"));

  // Las de la lista y, detrás, las que crearon los propios storytellers.
  const propias = [...new Set([...temasDe.values()].flat().filter(esPropia))].sort((a, b) => a.localeCompare(b));
  const filtros = [...SUBJECTS.map((s) => ({ slug: s.slug as string, label: s.fr })), ...propias.map((p) => ({ slug: p, label: p }))];

  return (
    <main className="mx-auto max-w-[720px] px-pagina py-seccion">
      <p className="mb-bloque text-capitale uppercase tracking-capitale text-accent">{lista.length} storytellers</p>
      <div className="mb-rango flex flex-wrap items-center justify-between gap-fila">
        <h1 className="text-titre uppercase tracking-titre text-text-primary">Storytellers</h1>
        {/* Crear un perfil: el formulario de «Nouveau membre». */}
        <Link href="/admin/nuevo" className="boton-cristal text-capitale uppercase tracking-capitale">
          + Nouveau
        </Link>
      </div>
      <CreatorsList creadores={lista} temas={filtros} ciudades={ciudades} />
    </main>
  );
}
