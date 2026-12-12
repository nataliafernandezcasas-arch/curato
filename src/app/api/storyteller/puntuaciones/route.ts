import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { puntuaciones } from "@/lib/puntuacion";
import { filtroDeUsuario } from "@/lib/identidad";

/**
 * La media de estrellas de cada casa, para el carnet del storyteller. Solo la
 * ven los storytellers: una casa no ve la suya ni la de las demás.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  const admin = createAdminClient();
  const { data: creador } = await admin
    .from("creators")
    .select("id")
    .or(filtroDeUsuario(user))
    .limit(1)
    .maybeSingle();
  if (!creador) return NextResponse.json({ error: "Réservé aux storytellers." }, { status: 403 });
  const mapa = await puntuaciones(admin, "casas");
  return NextResponse.json({ puntuaciones: Object.fromEntries(mapa) });
}
