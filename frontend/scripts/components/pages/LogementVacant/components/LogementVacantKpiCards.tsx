import React from "react";
import Kpi from "@components/ui/Kpi";
import { LogementVacantAbstract } from "@components/features/logementVacant";
import { formatNumber } from "@utils/formatUtils";
import { useLogementVacantContext } from "../context/LogementVacantContext";

/**
 * Chiffres actionnables du territoire : parc privé (LOVAC) et parc des bailleurs sociaux (RPLS).
 * Le chiffre du recensement de l'INSEE n'y figure pas : sa définition du logement vacant est
 * différente, il est présenté à part, en tête de la section du recensement.
 */
export const LogementVacantKpiCards: React.FC = () => {
  const {
    name,
    logementsVacantsStatus,
    logementsVacantsStatusDetails,
    endYear,
  } = useLogementVacantContext();

  const {
    logements_vacants_parc_prive,
    logements_vacants_parc_social,
    logements_vacants_parc_prive_percent,
    logements_vacants_parc_social_percent,
  } = logementsVacantsStatusDetails;

  const hasPriveData = logements_vacants_parc_prive !== null;
  const hasSocialData = logements_vacants_parc_social !== null;

  const priveFooterMetrics: [
    { icon: string; label: string; value: string },
    { icon: string; label: string; value: string }
  ] = [
    {
      icon: "bi bi-percent",
      label: "Part du parc privé",
      value: hasPriveData
        ? `${formatNumber({ number: logements_vacants_parc_prive_percent, decimals: 2 })}\u00a0%`
        : "–",
    },
    {
      icon: "bi bi-calendar3",
      label: "Millésime LOVAC",
      value: String(endYear),
    },
  ];

  const socialFooterMetrics: [
    { icon: string; label: string; value: string },
    { icon: string; label: string; value: string }
  ] = [
    {
      icon: "bi bi-percent",
      label: "Part du parc social",
      value: hasSocialData
        ? `${formatNumber({ number: logements_vacants_parc_social_percent, decimals: 2 })}\u00a0%`
        : "–",
    },
    {
      icon: "bi bi-calendar3",
      label: "Millésime RPLS",
      value: String(endYear),
    },
  ];

  return (
    <div className="fr-mb-5w">
      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-12 fr-col-lg-6">
          <Kpi
            icon="bi bi-house"
            label="Logements du parc privé vacants depuis plus de deux ans, identifiés et mobilisables sur Zéro Logement Vacant"
            value={
              hasPriveData
                ? formatNumber({ number: logements_vacants_parc_prive, decimals: 0 })
                : "Indisponible"
            }
            variant="default"
            badge={hasPriveData && logements_vacants_parc_prive > 0 ? "Actionnable" : undefined}
            footer={{
              type: "metric",
              items: priveFooterMetrics,
            }}
          />
        </div>
        <div className="fr-col-12 fr-col-lg-6">
          <Kpi
            icon="bi bi-houses"
            label="Logements des bailleurs sociaux vacants depuis plus de trois mois"
            value={
              // Sans chiffre, le territoire est absent du RPLS, qui recense tous les logements des
              // bailleurs sociaux : il n'en compte aucun (ce n'est pas une donnée manquante).
              hasSocialData
                ? formatNumber({ number: logements_vacants_parc_social, decimals: 0 })
                : "Aucun"
            }
            variant="default"
            badge={hasSocialData && logements_vacants_parc_social > 0 ? "Actionnable" : undefined}
            footer={{
              type: "metric",
              items: socialFooterMetrics,
            }}
          />
        </div>
      </div>

      <LogementVacantAbstract
        logements_vacants_status={logementsVacantsStatus}
        logements_vacants_status_details={logementsVacantsStatusDetails}
        name={name}
      />
    </div>
  );
};
