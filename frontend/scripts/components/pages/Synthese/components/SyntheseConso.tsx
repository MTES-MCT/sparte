import React from "react";
import { LandDetailResultType } from "@services/types/land";
import { ProjectUrls } from "@utils/projectUrls";
import { formatNumber } from "@utils/formatUtils";
import Kpi from "@components/ui/Kpi";
import GuideContent from "@components/ui/GuideContent";
import ConsoCorrectionStatus from "@components/features/status/ConsoCorrectionStatus";
import Badge from "@components/ui/Badge";

interface SyntheseConsoProps {
  landData: LandDetailResultType;
  urls: ProjectUrls;
  phase: "reference" | "reduction";
}

const SyntheseConso: React.FC<SyntheseConsoProps> = ({
  landData,
  urls,
  phase,
}) => {
  const { has_conso, consommation_correction_status } = landData;

  if (!has_conso) {
    return <ConsoCorrectionStatus status={consommation_correction_status} />;
  }

  const { name, conso_details } = landData;
  const { conso_2011_2020, allowed_conso_2021_2030, conso_since_2021 } = conso_details;

  if (phase === "reference") {
    return (
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <Kpi
            icon="fr-icon-archive-line"
            label="Consommation d'ENAF mesurée"
            value={
              <>
                <div>{formatNumber({ number: conso_2011_2020 })} <span>ha</span></div>
                <Badge variant="primary"><strong>{formatNumber({ number: conso_2011_2020 / 10 })} ha / an</strong></Badge>
              </>
            }
            variant="default"
            footer={{
              type: "period",
              from: "1er janv. 2011",
              to: "1er janv. 2021",
            }}
            action={{
              label: "Voir le diagnostic de consommation",
              to: urls.consommation,
            }}
          />
        </div>
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <GuideContent titleAs="h4" title="Comprendre la période de référence">
            <p className="fr-text--sm">
              La consommation d'ENAF entre le 1<sup>er</sup> janvier 2011 et le 1<sup>er</sup> janvier 2021 constitue
              la base de calcul pour définir la trajectoire de réduction fixée
              par la <strong>loi Climat et Résilience</strong>.
            </p>
            <p className="fr-text--sm fr-mb-0">
              Sur le territoire de <strong>{name}</strong>,{" "}
              <strong>{formatNumber({ number: conso_2011_2020 })} ha</strong> ont été
              consommés sur cette période selon les données du Portail de l'artificialisation des sols.{" "}
              Cette valeur sert de point de départ pour apprécier les efforts
              de réduction à mettre en œuvre sur ce territoire.
            </p>
          </GuideContent>
        </div>
      </div>
    );
  }

  return (
    <div className="fr-grid-row fr-grid-row--gutters">
      <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
        <Kpi
          icon="fr-icon-check-line"
          label="Consommation d'ENAF mesurée"
          value={
            <>
              <div>{formatNumber({ number: conso_since_2021 })} <span>ha</span></div>
              <Badge variant="primary"><strong>{formatNumber({ number: conso_since_2021 / 4 })} ha / an</strong></Badge>
            </>
          }
          variant="default"
          footer={{
            type: "period",
            from: "1er janv. 2021",
            to: "1er janv. 2025",
          }}
          action={{
            label: "Voir le diagnostic de consommation",
            to: urls.consommation,
          }}
        />
      </div>
      <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
        <Kpi
          icon="fr-icon-focus-3-line"
          label="Consommation d'ENAF maximale"
          value={
            <>
              <div>{formatNumber({ number: allowed_conso_2021_2030 })} <span>ha</span></div>
              <Badge variant="success"><strong>{formatNumber({ number: allowed_conso_2021_2030 / 10 })} ha / an</strong></Badge>
            </>
          }
          variant="success"
          badge="Objectif national (-50%)"
          footer={{
            type: "period",
            from: "1er janv. 2021",
            to: "1er janv. 2031",
          }}
          action={{
            label: "Simuler une trajectoire",
            to: urls.trajectoires,
          }}
        />
      </div>
      {/* encart pleine largeur sous les deux chiffres clés : en colonne de 4 sur 12, 1 à 3 mots par ligne */}
      <div className="fr-col-12 fr-grid-row">
        <GuideContent titleAs="h4" title="Comprendre l'objectif de réduction">
          <p className="fr-text--sm">
            L'objectif national de réduction de 50% se traduit, pour le territoire de <strong>{name}</strong>,
            par une consommation maximale de <strong>{formatNumber({ number: allowed_conso_2021_2030 })} ha entre le 1<sup>er</sup> janvier 2021 et le 1<sup>er</sup> janvier 2031</strong>.
          </p>
          <p className="fr-text--sm fr-mb-0">
            D'après les données du Portail de l'artificialisation des sols, <strong>{formatNumber({ number: conso_since_2021 })} ha</strong> ont déjà été consommés <strong>entre le 1<sup>er</sup> janvier 2021 et le 1<sup>er</sup> janvier 2025</strong>.
          </p>
        </GuideContent>
      </div>
    </div>
  );
};

export default SyntheseConso;
