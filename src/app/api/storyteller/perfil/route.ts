import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildDossiers } from "@/lib/storyteller-dossier";
import {
  BIO_MAX,
  CANDIDATURA,
  ESTILO_MAX,
  firmarFotos,
  fotosElegidas,
  PORTRAIT_BUCKET,
  PORTRAIT_MAX,
  PORTRAIT_MAX_BYTES,
  isAllowedImage,
  signPortraits,
} from "@/lib/creator-portrait";
import { SUBJECT_MAX, SUBJECT_QUESTION, esPropia, esTema, limpiarPropia, mismaPropia } from "@/lib/photo-subjects";
import { filtroDeUsuario } from "@/lib/identidad";

/**
 * El retrato y la frase que el storyteller elige enseñar a las casas (16b).
 *
 * GET devuelve lo guardado y, además, su dossier tal como lo ve una maison,
 * para que pueda mirarse desde fuera antes de decidir qué cambiar.
 * POST sube una foto y devuelve su ruta, sin guardarla todavía en el perfil:
 * eso lo hace PATCH, con el botón Enregistrer, porque la pantalla deja editar
 * sin guardar.
 */

async function elCreador() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Non authentifié." }, { status: 401 }) } as const;

  const admin = createAdminClient();
  const filtro = filtroDeUsuario(user);
  // style_paths llega con la migración 036: si aún no está aplicada, se sigue
  // con las fotos de la candidatura en vez de dejar a la persona sin perfil.
  const conEstilo = await admin.from("creators").select("id, email, portrait_urls, own_bio, style_paths").or(filtro).maybeSingle();
  const { data: creator } = conEstilo.error
    ? await admin.from("creators").select("id, email, portrait_urls, own_bio").or(filtro).maybeSingle()
    : conEstilo;
  if (!creator) return { error: NextResponse.json({ error: "Accès réservé aux storytellers." }, { status: 403 }) } as const;

  return { admin, creator } as const;
}

type Admin = ReturnType<typeof createAdminClient>;

// Las fotos de su candidatura más reciente. Se enlaza por el correo, como en
// el dossier; el ilike solo acerca, la comparación exacta es la que decide.
async function laCandidatura(admin: Admin, email: string | null): Promise<string[]> {
  const correo = (email || "").trim().toLowerCase();
  if (!correo) return [];
  const { data } = await admin
    .from("applications")
    .select("email, portfolio_paths, created_at")
    .ilike("email", `%${correo}%`)
    .not("portfolio_paths", "is", null)
    .order("created_at", { ascending: false });
  const app = (data ?? []).find((a) => (a.email || "").trim().toLowerCase() === correo);
  return (app?.portfolio_paths as string[] | null) ?? [];
}

// Una ruta vale solo si está dentro de la carpeta de este creador. Sin esto,
// alguien podría poner en su perfil la foto de otra persona.
function esSuya(path: unknown, creatorId: string): path is string {
  return typeof path === "string" && path.startsWith(`${creatorId}/`) && !path.includes("..");
}

function estiloDe(creator: unknown): string[] | null | undefined {
  return (creator as { style_paths?: string[] | null }).style_paths;
}

export async function GET() {
  try {
    const r = await elCreador();
    if ("error" in r) return r.error;
    const { admin, creator } = r;

    const paths = ((creator.portrait_urls as string[] | null) ?? []).slice(0, PORTRAIT_MAX);
    // Sus fotos, tal como las ve la casa: si nunca las tocó, las de la candidatura.
    const claves = fotosElegidas(estiloDe(creator), await laCandidatura(admin, creator.email as string | null));
    const [urls, fotoUrls, dossiers, respuesta] = await Promise.all([
      signPortraits(admin, paths),
      firmarFotos(admin, claves),
      buildDossiers(admin, [creator.id]),
      admin
        .from("creator_survey_responses")
        .select("answer")
        .eq("creator_id", creator.id)
        .eq("question_slug", SUBJECT_QUESTION)
        .maybeSingle(),
    ]);
    const dossier = dossiers.get(creator.id) ?? null;
    const elegidas = Array.isArray(respuesta.data?.answer) ? (respuesta.data.answer as unknown[]) : [];

    // Las categorías que ya crearon otros storytellers, para elegirlas sin
    // volver a escribirlas.
    const { data: todas } = await admin.from("creator_survey_responses").select("answer").eq("question_slug", SUBJECT_QUESTION);
    const propias: string[] = [];
    for (const fila of todas ?? []) {
      for (const v of Array.isArray(fila.answer) ? (fila.answer as unknown[]) : []) {
        if (esPropia(v) && !propias.some((p) => mismaPropia(p, v))) propias.push(limpiarPropia(v));
      }
    }
    propias.sort((x, y) => x.localeCompare(y));

    return NextResponse.json({
      portraits: paths.map((path, i) => ({ path, url: urls[i] })).filter((p) => p.url),
      bio: (creator.own_bio as string | null) ?? "",
      estilo: claves.map((path, i) => ({ path, url: fotoUrls[i] })).filter((p) => p.url),
      subjects: elegidas.filter(esTema),
      propias,
      // Sin retrato propio, la casa ve la foto de Instagram: se enseña como tal.
      inherited: paths.length === 0 ? dossier?.portrait ?? null : null,
      dossier,
    });
  } catch (err) {
    console.error("Perfil GET error:", err);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const r = await elCreador();
    if ("error" in r) return r.error;
    const { admin, creator } = r;

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Aucune photo." }, { status: 400 });
    if (!isAllowedImage(file.type)) return NextResponse.json({ error: "format" }, { status: 415 });
    if (file.size > PORTRAIT_MAX_BYTES) return NextResponse.json({ error: "size" }, { status: 413 });

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type.startsWith("image/hei") ? "heic" : "jpg";
    // Un retrato va a la carpeta del creador; una foto de estilo, a su
    // subcarpeta estilo/.
    const carpeta = form.get("tipo") === "estilo" ? `${creator.id}/estilo` : creator.id;
    const path = `${carpeta}/${randomUUID()}.${ext}`;
    const { error } = await admin.storage
      .from(PORTRAIT_BUCKET)
      .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
    if (error) {
      console.error("Portrait upload error:", error);
      return NextResponse.json({ error: "upload" }, { status: 500 });
    }

    const [url] = await signPortraits(admin, [path]);
    return NextResponse.json({ path, url });
  } catch (err) {
    console.error("Perfil POST error:", err);
    return NextResponse.json({ error: "upload" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const r = await elCreador();
    if ("error" in r) return r.error;
    const { admin, creator } = r;

    const body = (await request.json()) as { portraits?: unknown; bio?: unknown; subjects?: unknown; estilo?: unknown };

    // Sus fotos, solo si la pantalla las cambió. Cada una tiene que ser suya:
    // de su candidatura, o subida a su carpeta estilo/.
    if (body.estilo !== undefined) {
      const lista = Array.isArray(body.estilo) ? [...new Set(body.estilo)] : null;
      const candidatura = lista?.some((p) => typeof p === "string" && p.startsWith(CANDIDATURA))
        ? await laCandidatura(admin, creator.email as string | null)
        : [];
      const valida = (p: unknown) =>
        typeof p === "string" &&
        (p.startsWith(CANDIDATURA)
          ? candidatura.includes(p.slice(CANDIDATURA.length))
          : esSuya(p, creator.id) && p.startsWith(`${creator.id}/estilo/`));
      if (!lista || lista.length > ESTILO_MAX || !lista.every(valida)) {
        return NextResponse.json({ error: "Photos invalides." }, { status: 400 });
      }
      const elegidas = lista as string[];
      const { error: e } = await admin.from("creators").update({ style_paths: elegidas }).eq("id", creator.id);
      if (e) return NextResponse.json({ error: "Migración 036 pendiente." }, { status: 500 });
      // Solo se borra lo subido al perfil. Una foto de la candidatura sale del
      // perfil, pero sigue en su candidatura.
      const antes = (estiloDe(creator) ?? []).filter((p) => !p.startsWith(CANDIDATURA) && esSuya(p, creator.id));
      const quitadas = antes.filter((p) => !elegidas.includes(p));
      if (quitadas.length) await admin.storage.from(PORTRAIT_BUCKET).remove(quitadas);
    }
    const portraits = Array.isArray(body.portraits) ? body.portraits : [];
    if (portraits.length > PORTRAIT_MAX || !portraits.every((p) => esSuya(p, creator.id))) {
      return NextResponse.json({ error: "Portraits invalides." }, { status: 400 });
    }
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    if (bio.length > BIO_MAX) return NextResponse.json({ error: "Phrase trop longue." }, { status: 400 });

    // Qué fotografía: solo si la pantalla lo cambió. Quien trae más de dos de
    // antes de la migración 033 puede guardar su frase sin tocarlas.
    if (body.subjects !== undefined) {
      const crudas = Array.isArray(body.subjects) ? (body.subjects as unknown[]) : null;
      const subjects = crudas
        ? crudas
            .map((v) => (typeof v === "string" && esPropia(v) ? limpiarPropia(v) : v))
            .filter((v, i, arr) => arr.findIndex((w) => typeof w === "string" && typeof v === "string" && mismaPropia(w, v)) === i)
        : null;
      if (!subjects || subjects.length > SUBJECT_MAX || !subjects.every(esTema)) {
        return NextResponse.json({ error: "Catégories invalides." }, { status: 400 });
      }
      const { error: e } =
        subjects.length === 0
          ? await admin.from("creator_survey_responses").delete().eq("creator_id", creator.id).eq("question_slug", SUBJECT_QUESTION)
          : await admin
              .from("creator_survey_responses")
              .upsert(
                { creator_id: creator.id, question_slug: SUBJECT_QUESTION, answer: subjects, answered_at: new Date().toISOString() },
                { onConflict: "creator_id,question_slug" }
              );
      if (e) return NextResponse.json({ error: e.message }, { status: 500 });
    }

    const { error } = await admin
      .from("creators")
      .update({ portrait_urls: portraits, own_bio: bio || null })
      .eq("id", creator.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Lo que ya no está en el perfil se borra del bucket: una cara que la
    // persona ha quitado no se queda guardada por si acaso.
    const antes = ((creator.portrait_urls as string[] | null) ?? []).filter((p) => esSuya(p, creator.id));
    const quitadas = antes.filter((p) => !portraits.includes(p));
    if (quitadas.length) await admin.storage.from(PORTRAIT_BUCKET).remove(quitadas);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Perfil PATCH error:", err);
    return NextResponse.json({ error: "Erreur." }, { status: 500 });
  }
}
