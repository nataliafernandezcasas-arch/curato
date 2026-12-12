import { Capital, Corps, Enlace, Filas, Nota, Shell, SITE, Titre } from "./shell";

// ── Le rapport du mois ─────────────────────────────────────────────────────
// El día 1, a cada storyteller con visitas hechas el mes anterior y a cada
// casa firmada: el PDF del mes adjunto y sus cifras en el cuerpo (Natalia,
// 2026-12-12: "cada mes llega al correo el pdf, mismo para las casas").

export type InformeStorytellerProps = {
  firstName: string;
  mes: string;
  visitas: number;
  casas: number;
  stories: number;
  cuentas: string;
};

export function InformeStoryteller(p: InformeStorytellerProps) {
  return (
    <Shell preview={`Votre mois de ${p.mes} chez Curato, en un PDF.`}>
      <Capital>Votre mois</Capital>
      <Titre>{p.mes.charAt(0).toUpperCase() + p.mes.slice(1)}</Titre>
      <Corps>
        {p.firstName ? `${p.firstName}, voici` : "Voici"} votre mois en un coup d&apos;œil. Le rapport complet est en pièce
        jointe : les maisons visitées, vos stories et leur portée.
      </Corps>
      <Filas
        filas={[
          ["Visites", String(p.visitas)],
          ["Maisons", String(p.casas)],
          ["Stories publiées", String(p.stories)],
          ["Comptes atteints", p.cuentas],
        ]}
      />
      <Enlace href={`${SITE}/dashboard/storyteller/visits`}>Voir mes visites</Enlace>
      <Nota>Chaque mois se retrouve aussi dans Mes visites, prêt à télécharger.</Nota>
    </Shell>
  );
}

export type InformeMaisonProps = {
  maison: string;
  mes: string;
  visitas: number;
  garantizadas: number;
  cuentas: string;
};

export function InformeMaison(p: InformeMaisonProps) {
  return (
    <Shell preview={`Le rapport de ${p.mes} pour ${p.maison}.`}>
      <Capital>Rapport mensuel</Capital>
      <Titre>{p.mes.charAt(0).toUpperCase() + p.mes.slice(1)}</Titre>
      <Corps>
        Le rapport de {p.maison} pour ce mois est en pièce jointe : les storytellers reçus, la portée de leurs stories et
        les photos encore en exclusivité.
      </Corps>
      <Filas
        filas={[
          ["Visites", `${p.visitas} sur ${p.garantizadas} garanties`],
          ["Comptes atteints", p.cuentas],
        ]}
      />
      <Enlace href={`${SITE}/dashboard/business?section=visitors`}>Ouvrir le rapport</Enlace>
      <Nota>Vous pouvez le transférer tel quel à votre équipe.</Nota>
    </Shell>
  );
}
