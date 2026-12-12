"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCommitmentLabels } from "@/lib/i18n/commitment";
import type { Lang } from "@/lib/i18n/translations";
import { buildCommitmentPdf } from "@/lib/commitment-pdf";
import {
  sendMaisonCommitment,
  sendMaisonJoinedAdminAlert,
  sendRecruiterMaisonSigned,
  sendAdminRecruiterMaisonSigned,
} from "@/lib/emails";

// Where new-maison alerts are sent (the Curato inbox Natalia manages).
const ADMIN_INBOX = "hello@curatocollective.com";

// Closes the maison commitment step:
//   - Verifies the current user is an active maison (comercio)
//   - Verifies the terms were accepted and a signature name was typed
//   - Records the acceptance timestamp, the typed signatory, and the plan
//   - Emails the maison a branded PDF record of the signed agreement (best-effort)
//
// Returns { ok } or { ok:false, error } so the client can surface a code without
// leaking internals.
export async function signCommitment(input: {
  accepted: boolean;
  signatory: string;
  /** La firma trazada con el dedo, PNG en data URL. */
  signature?: string | null;
  lang?: Lang;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const signatory = (input.signatory || "").trim();
  if (!input.accepted) return { ok: false, error: "must_accept" };
  if (signatory.length < 2) return { ok: false, error: "must_sign" };
  const signature = input.signature ?? "";
  if (!signature.startsWith("data:image/png;base64,") || signature.length > 600_000) {
    return { ok: false, error: "must_draw" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "not_authenticated" };

  const admin = createAdminClient();
  const emailLc = user.email.toLowerCase();

  const { data: comercio } = await admin
    .from("comercios")
    .select("id, name, email")
    .eq("email", emailLc)
    .eq("stage", "activo")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!comercio) return { ok: false, error: "maison_not_found" };

  const acceptedAt = new Date().toISOString();
  const { error: updateErr } = await admin
    .from("comercios")
    .update({
      commitment_accepted_at: acceptedAt,
      commitment_signatory: signatory,
      subscription_plan: "monthly_299",
      // Firmar es lo que abre la casa. `is_reservable` se calcula de esta
      // etapa (migración 009), así que sin esto una casa firmaba, completaba
      // su ficha y seguía invisible hasta que alguien la activaba a mano
      // desde el admin, sin que nada se lo dijera.
      partnership_stage: "signed",
    })
    .eq("id", comercio.id);

  if (updateErr) {
    // eslint-disable-next-line no-console
    console.error("signCommitment update error", updateErr);
    return { ok: false, error: "db_update_failed" };
  }

  // La firma dibujada va aparte y sin bloquear: si la columna (migración 060)
  // aún no existe, la casa firma igual y la firma sigue en el PDF del correo.
  const { error: firmaErr } = await admin
    .from("comercios")
    .update({ commitment_signature: signature })
    .eq("id", comercio.id);
  if (firmaErr) console.error("signCommitment signature save failed", firmaErr.message);

  // Email a signed PDF record. Best-effort: a mail/PDF failure must not undo a
  // signature that is already recorded.
  try {
    const lang: Lang = input.lang ?? "fr";
    const l = getCommitmentLabels(lang);
    const maisonName = comercio.name || "Maison";
    const to = comercio.email || user.email;

    const pdfBase64 = await buildCommitmentPdf({
      maisonName,
      signatory,
      signaturePng: signature,
      acceptedAtIso: acceptedAt,
      eyebrow: l.pdfEyebrow,
      title: l.pdfTitle,
      intro: l.intro,
      terms: l.terms,
      termLabels: l.termLabels,
      acceptance: l.pdfAcceptance.replace("{maison}", maisonName),
      labels: { signedBy: l.signedBy, date: l.dateWord, footer: l.pdfFooter },
      lang,
    });

    const whenLabel = new Date(acceptedAt).toLocaleDateString(lang, {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Paris",
    });

    await sendMaisonCommitment({
      to,
      subject: l.emailSubject,
      heading: l.emailHeading,
      intro: l.emailIntro,
      maisonName,
      terms: l.terms,
      signatory,
      signedByLabel: l.signedBy,
      whenLabel,
      dateLabel: l.dateWord,
      confirmNote: l.emailConfirmNote,
      pdfBase64,
      pdfFilename: "curato-engagement.pdf",
    });

    // Notify the Curato inbox that a maison just opened its account.
    await sendMaisonJoinedAdminAlert({
      to: ADMIN_INBOX,
      maisonName,
      signatory,
      whenLabel,
      planLabel: "299 €/mois",
    });
  } catch (mailErr) {
    // eslint-disable-next-line no-console
    console.error("signCommitment email/pdf failed:", mailErr);
  }

  // If a recruiter brought this maison, mark the prospect signed and notify the
  // recruiter (commission) and the admin. Best-effort.
  try {
    const maisonEmails = [comercio.email, user.email]
      .filter(Boolean)
      .map((e) => (e as string).toLowerCase());
    const { data: prospect } = await admin
      .from("recruiter_prospects")
      .select("id, maison_name, recruiter_id")
      .in("maison_email", maisonEmails)
      .neq("status", "signed")
      .limit(1)
      .maybeSingle();
    if (prospect) {
      await admin.from("recruiter_prospects").update({ status: "signed" }).eq("id", prospect.id);
      const { data: recruiter } = await admin
        .from("recruiters")
        .select("full_name, email")
        .eq("id", prospect.recruiter_id)
        .maybeSingle();
      if (recruiter?.email) {
        const recruiterName = recruiter.full_name || recruiter.email;
        await sendRecruiterMaisonSigned(recruiter.email, { recruiterName, maisonName: prospect.maison_name });
        await sendAdminRecruiterMaisonSigned(ADMIN_INBOX, { recruiterName, maisonName: prospect.maison_name });
      }
    }
  } catch (recruiterErr) {
    // eslint-disable-next-line no-console
    console.error("recruiter attribution failed:", recruiterErr);
  }

  return { ok: true };
}
