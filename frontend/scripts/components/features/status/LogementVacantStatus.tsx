import React from 'react';
import { LogementVacantStatusEnum } from '@services/types/land';
import Notice from '@components/ui/Notice';

interface LogementVacantStatusProps {
  status?: LogementVacantStatusEnum;
}

interface NoticeContent {
  title: string;
  description: string;
}

/**
 * Secret statistique de LOVAC : les petits effectifs (seuil de 11 logements) ne sont pas diffusés
 * dans le jeu de données de data.gouv.fr. Un territoire qui additionne des communes en partie
 * masquées est donc sous-estimé.
 */
const PRIVE_PARTIELLEMENT_SECRET: NoticeContent = {
  title: "Données du parc privé en partie couvertes par le secret statistique.",
  description: "Dans LOVAC, les petits effectifs ne sont pas diffusés (secret statistique, seuil de 11 logements) : les chiffres du parc privé de ce territoire n'en tiennent pas compte et sont donc sous-estimés.",
};

const PRIVE_SECRET: NoticeContent = {
  title: "Données du parc privé couvertes par le secret statistique.",
  description: "Dans LOVAC, les petits effectifs ne sont pas diffusés (secret statistique, seuil de 11 logements) : c'est le cas des chiffres du parc privé de ce territoire. Seules les données du parc social sont affichées.",
};

/**
 * Parc social sans chiffre : le territoire est absent du RPLS, qui recense tous les logements des
 * bailleurs sociaux. Il n'en compte donc aucun : ce n'est pas une donnée manquante.
 */
const AUCUN_LOGEMENT_SOCIAL: NoticeContent = {
  title: "Aucun logement de bailleur social recensé.",
  description: "Le RPLS ne recense aucun logement de bailleur social sur ce territoire : seules les données du parc privé sont affichées.",
};

const noticeContentMap: Partial<Record<LogementVacantStatusEnum, NoticeContent>> = {
  [LogementVacantStatusEnum.GISEMENT_NUL]: {
    title: "Données non disponibles.",
    description: "Les données de logements vacants ne sont pas disponibles pour ce territoire."
  },
  [LogementVacantStatusEnum.DONNEES_INDISPONIBLES]: {
    title: "Données non disponibles.",
    description: "Les chiffres du parc privé de ce territoire ne sont pas diffusés (secret statistique), et le RPLS n'y recense aucun logement de bailleur social."
  },
  [LogementVacantStatusEnum.GISEMENT_NUL_PARTIELLEMENT_SECRETISE]: PRIVE_PARTIELLEMENT_SECRET,
  [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE_PARTIELLEMENT_SECRETISE]: PRIVE_PARTIELLEMENT_SECRET,
  [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_PARTIELLEMENT_SECRETISE]: PRIVE_PARTIELLEMENT_SECRET,
  [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_PARTIELLEMENT_SECRETISE]: PRIVE_PARTIELLEMENT_SECRET,
  [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: PRIVE_SECRET,
  [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: PRIVE_SECRET,
  [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: AUCUN_LOGEMENT_SOCIAL,
  [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: AUCUN_LOGEMENT_SOCIAL,
};

const LogementVacantStatus: React.FC<LogementVacantStatusProps> = ({ status }) => {
  if (!status) return null;

  const content = noticeContentMap[status];
  if (!content) return null;

  return <Notice type="warning" title={content.title} description={content.description} />;
};

export default LogementVacantStatus;
