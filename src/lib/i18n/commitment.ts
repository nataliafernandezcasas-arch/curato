// Copy for the maison commitment step (/onboarding/maison). Kept in its own
// file (like welcome.ts) so the agreement wording is easy to review and update.

import type { Lang } from "./translations";

// The maison presentation dossier (8 pages, exported from the Canva PDF). Shown
// as stacked slides at the top of the commitment step, mirroring the creators'
// welcome dossier. French only for now (like the creators', ES/EN fall back).
// English has its own translated deck; French and Spanish share the French one.
export function getMaisonDossierSlides(lang: Lang): string[] {
  const dir = lang === "en" ? "/onboarding/maison/en" : "/onboarding/maison";
  return Array.from({ length: 8 }, (_, i) => `${dir}/slide-${i + 1}.jpg`);
}
export function getMaisonDossierPdf(lang: Lang): string {
  return lang === "en"
    ? "/onboarding/maison/dossier-curato-maison-en.pdf"
    : "/onboarding/maison/dossier-curato-maison.pdf";
}
export function getMaisonDossierFilename(lang: Lang): string {
  return lang === "en" ? "Curato - Selected Addresses EN.pdf" : "Curato - Adresses sélectionnées FR.pdf";
}

export type CommitmentLabels = {
  dossierEyebrow: string;
  downloadLabel: string;
  eyebrow: string;
  title: string;
  intro: string;
  terms: string[]; // the bullet points of what they commit to
  signatureLabel: string;
  signaturePlaceholder: string;
  drawLabel: string;
  drawHint: string;
  drawClear: string;
  errorMustDraw: string;
  acceptLabel: string; // "{maison}" is replaced with the maison name; ends before the linked docs
  termsLink: string;
  acceptAndThe: string; // connector between the two document links
  privacyLink: string;
  required: string;
  submit: string;
  submitting: string;
  errorMustAccept: string;
  errorMustSign: string;
  errorGeneric: string;
  // Record: PDF + confirmation email copy
  signedBy: string;
  dateWord: string;
  pdfFooter: string;
  pdfAcceptance: string; // "{maison}" replaced; states T&C + privacy acceptance
  pdfEyebrow: string; // en capitales, encima del título del PDF
  pdfTitle: string;
  termLabels: string[]; // una por condición, en el PDF
  emailSubject: string;
  emailHeading: string;
  emailIntro: string;
  emailConfirmNote: string;
};

const LABELS: Record<Lang, CommitmentLabels> = {
  fr: {
    dossierEyebrow: "Le dossier",
    downloadLabel: "Télécharger le dossier (PDF)",
    eyebrow: "Dernière étape",
    title: "Votre engagement Curato",
    intro:
      "Avant d'accéder à votre espace, confirmez les conditions de votre partenariat avec Curato.",
    terms: [
      "Les 15 premiers jours vous sont offerts.",
      "Puis un abonnement mensuel de 299 € TTC pour rejoindre le cercle Curato.",
      "Un engagement initial de 3 mois minimum.",
      "À l'issue de ces 3 mois, l'abonnement se poursuit au mois et reste résiliable à tout moment.",
      "Curato vous garantit un minimum de 5 visites de storytellers par mois. Si ce seuil n'est pas atteint, le mois suivant vous est offert.",
      "Ce minimum se mesure sur les visites que Curato vous propose : une demande que vous refusez compte comme une visite proposée.",
    ],
    signatureLabel: "Nom et prénom du signataire",
    signaturePlaceholder: "Prénom et nom",
    drawLabel: "Signature",
    drawHint: "Signez ici avec le doigt",
    drawClear: "Effacer",
    acceptLabel:
      "J'ai lu et j'accepte, au nom de {maison}, les conditions d'engagement ci-dessus, ainsi que les",
    termsLink: "Conditions Générales",
    acceptAndThe: "et la",
    privacyLink: "Politique de Confidentialité",
    required: "*",
    submit: "Signer et entrer",
    submitting: "Signature…",
    errorMustAccept: "Merci d'accepter les conditions d'engagement pour continuer.",
    errorMustSign: "Merci de saisir votre nom complet.",
    errorMustDraw: "Merci de signer dans le cadre avec le doigt.",
    errorGeneric: "Une erreur est survenue. Réessayez.",
    signedBy: "Signé par",
    dateWord: "Date",
    pdfFooter: "Curato · Paris · curatocollective.com",
    pdfAcceptance:
      "En signant, {maison} accepte les conditions d'engagement ci-dessus, ainsi que les Conditions Générales et la Politique de Confidentialité de Curato.",
    pdfEyebrow: "Conditions d'engagement",
    pdfTitle: "Votre engagement",
    termLabels: ["Essai", "Abonnement", "Durée", "Ensuite", "Garantie", "Mesure"],
    emailSubject: "Curato · Votre engagement est signé",
    emailHeading: "Engagement confirmé",
    emailIntro:
      "Merci, et bienvenue dans le cercle Curato. Voici le récapitulatif de votre engagement, dont une copie signée est jointe en PDF.",
    emailConfirmNote:
      "Conservez ce document. Pour toute question, écrivez-nous à hello@curatocollective.com.",
  },
  en: {
    dossierEyebrow: "The dossier",
    downloadLabel: "Download the dossier (PDF)",
    eyebrow: "Last step",
    title: "Your Curato commitment",
    intro:
      "Before entering your space, confirm the terms of your partnership with Curato.",
    terms: [
      "Your first 15 days are free.",
      "Then a monthly subscription of 299 € including tax to join the Curato circle.",
      "An initial commitment of 3 months minimum.",
      "After these 3 months, the subscription continues month to month and can be cancelled at any time.",
      "Curato guarantees a minimum of 5 storyteller visits per month. If that threshold is not met, the following month is free.",
      "That minimum is measured on the visits Curato offers you: a request you decline counts as a visit offered.",
    ],
    signatureLabel: "Full name of the signatory",
    signaturePlaceholder: "First and last name",
    drawLabel: "Signature",
    drawHint: "Sign here with your finger",
    drawClear: "Clear",
    acceptLabel:
      "I have read and accept, on behalf of {maison}, the commitment terms above, as well as the",
    termsLink: "Terms & Conditions",
    acceptAndThe: "and the",
    privacyLink: "Privacy Policy",
    required: "*",
    submit: "Sign and enter",
    submitting: "Signing…",
    errorMustAccept: "Please accept the commitment terms to continue.",
    errorMustSign: "Please type your full name.",
    errorMustDraw: "Please sign in the box with your finger.",
    errorGeneric: "Something went wrong. Please try again.",
    signedBy: "Signed by",
    dateWord: "Date",
    pdfFooter: "Curato · Paris · curatocollective.com",
    pdfAcceptance:
      "By signing, {maison} accepts the commitment terms above, as well as Curato's Terms & Conditions and Privacy Policy.",
    pdfEyebrow: "Terms of commitment",
    pdfTitle: "Your commitment",
    termLabels: ["Trial", "Subscription", "Term", "Afterwards", "Guarantee", "Measure"],
    emailSubject: "Curato · Your commitment is signed",
    emailHeading: "Commitment confirmed",
    emailIntro:
      "Thank you, and welcome to the Curato circle. Here is a summary of your commitment; a signed copy is attached as a PDF.",
    emailConfirmNote:
      "Please keep this document. For any question, write to us at hello@curatocollective.com.",
  },
  es: {
    dossierEyebrow: "El dossier",
    downloadLabel: "Descargar el dossier (PDF)",
    eyebrow: "Último paso",
    title: "Tu compromiso con Curato",
    intro:
      "Antes de entrar a tu espacio, confirma las condiciones de tu alianza con Curato.",
    terms: [
      "Los primeros 15 días son gratis.",
      "Luego una suscripción mensual de 299 € impuestos incluidos para unirte al círculo Curato.",
      "Un compromiso inicial de 3 meses mínimo.",
      "Pasados esos 3 meses, la suscripción continúa mes a mes y se puede cancelar en cualquier momento.",
      "Curato te garantiza un mínimo de 5 visitas de storytellers al mes. Si no se alcanza ese umbral, el mes siguiente es gratis.",
      "Ese mínimo se mide sobre las visitas que Curato te propone: una solicitud que rechaces cuenta como visita propuesta.",
    ],
    signatureLabel: "Nombre y apellido de quien firma",
    signaturePlaceholder: "Nombre y apellido",
    drawLabel: "Firma",
    drawHint: "Firma aquí con el dedo",
    drawClear: "Borrar",
    acceptLabel:
      "He leído y acepto, en nombre de {maison}, las condiciones de compromiso anteriores, así como los",
    termsLink: "Términos y Condiciones",
    acceptAndThe: "y la",
    privacyLink: "Política de Privacidad",
    required: "*",
    submit: "Firmar y entrar",
    submitting: "Firmando…",
    errorMustAccept: "Acepta las condiciones de compromiso para continuar.",
    errorMustSign: "Escribe tu nombre completo.",
    errorMustDraw: "Firma en el recuadro con el dedo.",
    errorGeneric: "Ocurrió un error. Inténtalo de nuevo.",
    signedBy: "Firmado por",
    dateWord: "Fecha",
    pdfFooter: "Curato · Paris · curatocollective.com",
    pdfAcceptance:
      "Al firmar, {maison} acepta las condiciones de compromiso anteriores, así como los Términos y Condiciones y la Política de Privacidad de Curato.",
    pdfEyebrow: "Condiciones del compromiso",
    pdfTitle: "Tu compromiso",
    termLabels: ["Prueba", "Suscripción", "Duración", "Después", "Garantía", "Medida"],
    emailSubject: "Curato · Tu compromiso está firmado",
    emailHeading: "Compromiso confirmado",
    emailIntro:
      "Gracias, y bienvenida al círculo Curato. Aquí tienes el resumen de tu compromiso; se adjunta una copia firmada en PDF.",
    emailConfirmNote:
      "Conserva este documento. Para cualquier duda, escríbenos a hello@curatocollective.com.",
  },
};

export function getCommitmentLabels(lang: Lang): CommitmentLabels {
  return LABELS[lang] ?? LABELS.fr;
}
