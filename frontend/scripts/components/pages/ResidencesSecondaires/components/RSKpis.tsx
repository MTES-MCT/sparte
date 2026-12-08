import React from "react";
import Kpi from "@components/ui/Kpi";
import { formatNumber, formatFirstJanuary } from "@utils/formatUtils";

interface RSKpisProps {
  residencesSecondaires: number | null;
  evolutionPercent: number | null;
  evolutionAbsolute: number | null;
  densite: number | null;
}

export const RSKpis: React.FC<RSKpisProps> = ({
  residencesSecondaires,
  evolutionPercent,
  evolutionAbsolute,
  densite,
}) => {
  const evolutionValue = evolutionAbsolute != null
    ? `${evolutionAbsolute > 0 ? "+" : ""}${formatNumber({ number: evolutionAbsolute })}`
    : "n.d.";

  const evolutionVariant = evolutionAbsolute != null
    ? evolutionAbsolute > 0 ? "error" : evolutionAbsolute < 0 ? "success" : "default"
    : "default";

  return (
    <div className="fr-grid-row fr-grid-row--gutters fr-mb-5w">
      <div className="fr-col-12 fr-col-lg-4">
        <Kpi
          icon={evolutionAbsolute != null && evolutionAbsolute > 0 ? "fr-icon-arrow-up-line" : evolutionAbsolute != null && evolutionAbsolute < 0 ? "fr-icon-arrow-down-line" : "fr-icon-subtract-line"}
          label="Évolution des résidences secondaires"
          value={evolutionValue}
          description={evolutionPercent != null ? `${evolutionPercent > 0 ? "+" : ""}${evolutionPercent} %` : undefined}
          variant={evolutionVariant}
          badge="Donnée clé"
          footer={{
            type: "period",
            from: formatFirstJanuary(2011),
            to: formatFirstJanuary(2022),
          }}
        />
      </div>
      <div className="fr-col-12 fr-col-lg-4">
        <Kpi
          icon="fr-icon-home-4-line"
          label="Résidences secondaires"
          value={residencesSecondaires != null ? formatNumber({ number: residencesSecondaires }) : "n.d."}
          variant="default"
          footer={{
            type: "period",
            from: formatFirstJanuary(2022),
          }}
        />
      </div>
      <div className="fr-col-12 fr-col-lg-4">
        <Kpi
          icon="fr-icon-grid-line"
          label="Densité de résidences secondaires"
          value={<>{densite != null ? formatNumber({ number: densite }) : "n.d."} <span>/ ha</span></>}
          variant="default"
          footer={{
            type: "period",
            from: formatFirstJanuary(2022),
          }}
        />
      </div>
    </div>
  );
};
