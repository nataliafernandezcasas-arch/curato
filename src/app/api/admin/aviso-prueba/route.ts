import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { apnsConfigurado, enviarAPNs, type RespuestaApns } from "@/lib/push/apns";

/**
 * Un aviso de prueba al teléfono, desde Tools (Natalia, 2026-12-12: "a mí no
 * me llegan notificaciones"). Va a los aparatos de quien lo pulsa (o, si entró
 * solo con la clave del admin, a los de todos los administradores) y devuelve
 * lo que contestó Apple, para saber dónde se pierde.
 */
export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  if (!apnsConfigurado()) {
    return NextResponse.json({ configurado: false, aparatos: 0, respuestas: [] });
  }

  const admin = createAdminClient();
  const { data: { user } } = await (await createClient()).auth.getUser();
  const ids = user
    ? [user.id]
    : ((await admin.from("admin_users").select("user_id")).data ?? []).map((a) => a.user_id as string);
  const { data } = ids.length ? await admin.from("device_tokens").select("token").in("user_id", ids) : { data: [] };
  const tokens = (data ?? []).map((f) => f.token as string);

  const respuestas: RespuestaApns[] = [];
  if (tokens.length) {
    await enviarAPNs(
      tokens,
      { titulo: "Curato", cuerpo: "Notification de test : tout fonctionne.", ruta: "/admin/outils" },
      (r) => respuestas.push(r)
    );
  }
  return NextResponse.json({ configurado: true, aparatos: tokens.length, respuestas });
}
