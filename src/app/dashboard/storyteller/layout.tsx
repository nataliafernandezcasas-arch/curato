import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { filtroDeUsuario } from "@/lib/identidad";
import FloralBackdrop from "../floral-backdrop";

// The flower sits behind the whole storyteller dashboard, darkened enough that
// the text and cards stay readable. FloralBackdrop owns the motion.
//
// Y aquí se exigen la bienvenida (con la aceptación de las CGU) y la encuesta,
// como hace el layout de la casa con su firma. Antes solo las pedía /dashboard:
// escribir /dashboard/storyteller, o abrir una notificación que apuntara a Mes
// visites, se las saltaba, y un creador rechazado también entraba.
export default async function InfluencerLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const admin = createAdminClient();
  const { data: creator } = await admin
    .from("creators")
    .select("id, partnership_stage, welcome_completed_at, onboarding_survey_completed_at")
    .or(filtroDeUsuario(user))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Sin ficha de storyteller, o rechazada: /dashboard sabe adónde mandarla.
  if (!creator || creator.partnership_stage === "declined") redirect("/dashboard");
  if (!creator.welcome_completed_at) redirect("/onboarding/welcome");
  if (!creator.onboarding_survey_completed_at) redirect("/onboarding/survey");

  return (
    <div className="relative">
      <FloralBackdrop />
      {children}
    </div>
  );
}
