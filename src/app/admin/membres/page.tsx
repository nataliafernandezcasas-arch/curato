import { createAdminClient } from "@/lib/supabase/admin";
import { Group, Shop, Suitcase } from "iconoir-react";
import { AdminFila, AdminGrupo, AdminTitulo } from "../fila";

export const dynamic = "force-dynamic";

const I = { width: 20, height: 20, strokeWidth: 1.15 };

/** La pestaña Members de la barra del admin (Natalia, 2026-12-12). */
export default async function AdminMembresPage() {
  const admin = createAdminClient();
  const contar = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? null;
  const [st, ma, rec] = await Promise.all([
    contar(admin.from("creators").select("id", { count: "exact", head: true }).in("stage", ["active", "activo"])),
    contar(
      admin.from("comercios").select("id", { count: "exact", head: true }).eq("stage", "activo").not("commitment_accepted_at", "is", null)
    ),
    contar(admin.from("recruiters").select("id", { count: "exact", head: true })),
  ]);

  return (
    <main className="mx-auto max-w-[560px] px-pagina py-seccion">
      <AdminTitulo kicker="Curato · Admin" titulo="Members" />
      <AdminGrupo>
        <AdminFila href="/admin/creators" icono={<Group {...I} />} label="Storytellers" cifra={st} />
        <AdminFila href="/admin/maisons" icono={<Shop {...I} />} label="Maisons" detalle="Celles qui ont signé" cifra={ma} />
        <AdminFila href="/admin/recruiters" icono={<Suitcase {...I} />} label="Recruiters" cifra={rec} />
      </AdminGrupo>
    </main>
  );
}
