import React from "react";
import Kpi from "@components/ui/Kpi";
import { formatNumber } from "@utils/formatUtils";
import { MillesimeDisplay } from "@components/features/ocsge/MillesimeDisplay";
import { useArtificialisationContext } from "../context/ArtificialisationContext";

export const ArtifKpiCards: React.FC = () => {
  const {
    landArtifStockIndex,
    landArtifFluxIndex,
    isInterdepartemental,
  } = useArtificialisationContext();

  const artifNetteFooterMetrics: [{ icon: string; label: string; value: string; iconVariant?: "default" | "success" | "error" }, { icon: string; label: string; value: string; iconVariant?: "default" | "success" | "error" }] = [
    { icon: "fr-icon-add-line", label: "Artificialisation", value: landArtifFluxIndex != null ? `${formatNumber({ number: landArtifFluxIndex.flux_artif })} ha` : "–", iconVariant: "error" },
    { icon: "fr-icon-subtract-line", label: "Désartificialisation", value: landArtifFluxIndex != null ? `${formatNumber({ number: landArtifFluxIndex.flux_desartif })} ha` : "–", iconVariant: "success" },
  ];

  const millesimeLabel = isInterdepartemental
    ? `Millésime n°${landArtifStockIndex.millesime_index}`
    : String(landArtifStockIndex.years?.[0] ?? "–");

  const surfacesArtifFooterMetrics: [{ icon: string; label: string; value: string }, { icon: string; label: string; value: string }] = [
    { icon: "fr-icon-pie-chart-2-line", label: "Part du territoire", value: `${formatNumber({ number: landArtifStockIndex.percent })} %` },
    { icon: "fr-icon-calendar-line", label: "Millésime", value: millesimeLabel },
  ];

  return (
    <div className="fr-mb-5w">
      <h2 className="fr-sr-only">Chiffres clés de l'artificialisation</h2>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-md-6">
          <Kpi
            icon="fr-icon-building-line"
            label="Artificialisation nette"
            description={
              <MillesimeDisplay
                is_interdepartemental={isInterdepartemental}
                landArtifStockIndex={landArtifStockIndex}
                between={true}
                capitalize={true}
              />
            }
            value={<>{formatNumber({ number: landArtifStockIndex.flux_surface, addSymbol: true })} <span>ha</span></>}
            variant="default"
            badge="Donnée clé"
            footer={{
              type: "metric",
              items: artifNetteFooterMetrics,
            }}
          />
        </div>
        <div className="fr-col-12 fr-col-md-6">
          <Kpi
            icon="fr-icon-building-line"
            label="Surfaces artificialisées"
            value={<>{formatNumber({ number: landArtifStockIndex.surface })} <span>ha</span></>}
            variant="default"
            footer={{
              type: "metric",
              items: surfacesArtifFooterMetrics,
            }}
          />
        </div>
      </div>
    </div>
  );
};
