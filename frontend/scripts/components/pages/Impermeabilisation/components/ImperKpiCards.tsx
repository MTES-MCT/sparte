import React from "react";
import Kpi from "@components/ui/Kpi";
import { formatNumber } from "@utils/formatUtils";
import { MillesimeDisplay } from "@components/features/ocsge/MillesimeDisplay";
import { useImpermeabilisationContext } from "../context/ImpermeabilisationContext";

export const ImperKpiCards: React.FC = () => {
  const {
    landImperStockIndex,
    landImperFluxIndex,
    isInterdepartemental,
  } = useImpermeabilisationContext();

  const millesimeLabel = isInterdepartemental
    ? `Millésime n°${landImperStockIndex.millesime_index}`
    : landImperStockIndex.years?.[0]?.toString() ?? "–";

  const imperNetteFooterMetrics: [
    { icon: string; label: string; value: string; iconVariant?: "default" | "success" | "error" },
    { icon: string; label: string; value: string; iconVariant?: "default" | "success" | "error" }
  ] = [
    {
      icon: "fr-icon-add-line",
      label: "Imperméabilisation",
      value: `${formatNumber({ number: landImperFluxIndex?.flux_imper })} ha`,
      iconVariant: "error",
    },
    {
      icon: "fr-icon-subtract-line",
      label: "Désimperméabilisation",
      value: `${formatNumber({ number: landImperFluxIndex?.flux_desimper })} ha`,
      iconVariant: "success",
    },
  ];

  const surfacesImperFooterMetrics: [
    { icon: string; label: string; value: string },
    { icon: string; label: string; value: string }
  ] = [
    {
      icon: "fr-icon-pie-chart-2-line",
      label: "Part du territoire",
      value: `${formatNumber({ number: landImperStockIndex.percent })} %`,
    },
    {
      icon: "fr-icon-calendar-line",
      label: "Millésime",
      value: millesimeLabel,
    },
  ];

  return (
    <div className="fr-mb-5w">
      <h2 className="fr-sr-only">Chiffres clés de l'imperméabilisation</h2>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-md-6">
          <Kpi
            icon="fr-icon-drop-line"
            label="Imperméabilisation nette"
            description={
              <MillesimeDisplay
                is_interdepartemental={isInterdepartemental}
                landArtifStockIndex={landImperStockIndex}
                between={true}
                capitalize={true}
              />
            }
            value={
              <>
                {formatNumber({
                  number: landImperStockIndex.flux_surface,
                  addSymbol: true,
                })}{" "}
                <span>ha</span>
              </>
            }
            variant="default"
            badge="Donnée clé"
            footer={{
              type: "metric",
              items: imperNetteFooterMetrics,
            }}
          />
        </div>
        <div className="fr-col-12 fr-col-md-6">
          <Kpi
            icon="fr-icon-drop-line"
            label="Surfaces imperméabilisées"
            value={
              <>
                {formatNumber({ number: landImperStockIndex.surface })}{" "}
                <span>ha</span>
              </>
            }
            variant="default"
            footer={{
              type: "metric",
              items: surfacesImperFooterMetrics,
            }}
          />
        </div>
      </div>
    </div>
  );
};
