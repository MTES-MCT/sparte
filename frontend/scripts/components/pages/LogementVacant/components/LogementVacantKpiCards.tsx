import React from "react";
import Kpi from "@components/ui/Kpi";
import { LogementVacantAbstract } from "@components/features/logementVacant";
import { formatNumber } from "@utils/formatUtils";
import { useLogementVacantContext } from "../context/LogementVacantContext";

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
      icon: "fr-icon-pie-chart-2-line",
      label: "Part du parc privé",
      value: hasPriveData
        ? `${formatNumber({ number: logements_vacants_parc_prive_percent })} %`
        : "–",
    },
    {
      icon: "fr-icon-calendar-line",
      label: "Année",
      value: String(endYear),
    },
  ];

  const socialFooterMetrics: [
    { icon: string; label: string; value: string },
    { icon: string; label: string; value: string }
  ] = [
    {
      icon: "fr-icon-pie-chart-2-line",
      label: "Part du parc social",
      value: hasSocialData
        ? `${formatNumber({ number: logements_vacants_parc_social_percent })} %`
        : "–",
    },
    {
      icon: "fr-icon-calendar-line",
      label: "Année",
      value: String(endYear),
    },
  ];

  return (
    <div className="fr-mb-5w">
      <h2 className="fr-sr-only">Chiffres clés de la vacance des logements</h2>
      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-12 fr-col-lg-6">
          <Kpi
            icon="fr-icon-home-4-line"
            label="Logements vacants dans le parc privé (vacance structurelle)"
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
            icon="fr-icon-community-line"
            label="Logements vacants dans le parc des bailleurs sociaux (vacance structurelle)"
            value={
              hasSocialData
                ? formatNumber({ number: logements_vacants_parc_social, decimals: 0 })
                : "Indisponible"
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
