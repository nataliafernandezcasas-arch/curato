import { createAdminClient } from "@/lib/supabase/admin";
import { Group, Hourglass, Instagram, MapPin, Page, PeopleTag, Shop, Suitcase } from "iconoir-react";
import { AdminFila, AdminGrupo, AdminTitulo } from "../fila";

export const dynamic = "force-dynamic";

type Q = (q: any) => any; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * El resumen del admin como lista de lo que hay que hacer (Natalia, 2026-12-12,
 * opción 2): primero lo que espera, con su cifra, y cada fila abre su sitio.
 * Debajo, las cifras de cada área, también tocables. Las reservas ya no están:
 * las gestionan las casas.
 */
async function cifras() {
  const admin = createAdminClient();
  const count = async (table: string, filter?: Q): Promise<number | null> => {
    try {
      let q = admin.from(table).select("id", { count: "exact", head: true });
      if (filter) q = filter(q);
      const { count: c, error } = await q;
      return error ? null : c ?? 0;
    } catch {
      return null;
    }
  };

  const [stActive, stConnected, maSigned, maSoon, recCount, recPending, appPending, sugTotal] = await Promise.all([
    count("creators", (q) => q.eq("stage", "active")),
    count("creators", (q) => q.eq("stage", "active").eq("instagram_connected", true)),
    count("comercios", (q) => q.eq("stage", "activo").not("commitment_accepted_at", "is", null)),
    count("comercios", (q) => q.eq("stage", "activo").not("commitment_accepted_at", "is", null).eq("coming_soon", true)),
    count("recruiters"),
    count("recruiter_prospects", (q) => q.eq("status", "pending")),
    count("applications", (q) => q.eq("status", "pending")),
    count("venue_suggestions"),
  ]);
  const sinIg = stActive !== null && stConnected !== null ? stActive - stConnected : null;
  return { stActive, sinIg, maSigned, maSoon, recCount, recPending, appPending, sugTotal };
}

const I = { width: 20, height: 20, strokeWidth: 1.15 };

export default async function AdminOverviewPage() {
  const d = await cifras();

  return (
    <main className="mx-auto max-w-[560px] px-pagina py-seccion">
      <AdminTitulo kicker="Curato · Admin" titulo="À faire" />

      <AdminGrupo>
        <AdminFila href="/admin" icono={<Page {...I} />} label="Candidatures à traiter" cifra={d.appPending} urgente />
        <AdminFila href="/admin/recruiters" icono={<PeopleTag {...I} />} label="Prospects à valider" cifra={d.recPending} urgente />
        <AdminFila href="/admin/suggestions" icono={<MapPin {...I} />} label="Adresses suggérées" cifra={d.sugTotal} />
        <AdminFila
          href="/admin/creators"
          icono={<Instagram {...I} />}
          label="Storytellers sans Instagram"
          detalle="Leurs chiffres ne remontent pas tout seuls."
          cifra={d.sinIg}
        />
        <AdminFila href="/admin/maisons" icono={<Hourglass {...I} />} label="Maisons « bientôt »" cifra={d.maSoon} />
      </AdminGrupo>

      <AdminGrupo titulo="Le club">
        <AdminFila href="/admin/creators" icono={<Group {...I} />} label="Storytellers actifs" cifra={d.stActive} />
        <AdminFila href="/admin/maisons" icono={<Shop {...I} />} label="Maisons signées" cifra={d.maSigned} />
        <AdminFila href="/admin/recruiters" icono={<Suitcase {...I} />} label="Recruiters" cifra={d.recCount} />
      </AdminGrupo>
    </main>
  );
}
