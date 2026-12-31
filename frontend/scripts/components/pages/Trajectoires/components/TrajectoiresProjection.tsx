import React from "react";
import styled from "styled-components";
import GenericChart from "@components/charts/GenericChart";
import GuideContent from "@components/ui/GuideContent";
import BaseCard from "@components/ui/BaseCard";
import { useTrajectoiresContext } from "../context/TrajectoiresContext";

const SectionTitle = styled.h2`
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: var(--text-title-grey);
`;

export const TrajectoiresProjection: React.FC = () => {
  const { landId, landType, hasCustomTarget, targetCustom, objectifReduction } =
    useTrajectoiresContext();

  return (
    <div className="fr-mt-5w">
      <SectionTitle>Projection jusqu'au 1<sup>er</sup> janvier 2031</SectionTitle>
      {/* encart pleine largeur sous le graphique (en colonne de 4 sur 12, texte en colonne étroite
          et carte du graphique étirée à sa hauteur) */}
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-grid-row">
          <BaseCard>
            {landId && landType && (
              <GenericChart
                id="objective_chart"
                land_id={landId}
                land_type={landType}
                sources={["majic"]}
                showDataTable
                params={
                  hasCustomTarget ? { target_2031_custom: targetCustom } : {}
                }
              />
            )}
          </BaseCard>
        </div>
        <div className="fr-col-12 fr-grid-row">
          <GuideContent title="Comment lire ce graphique ?">
            <p>
              Ce graphique compare la <strong>consommation réelle</strong>{" "}
              d'espaces naturels, agricoles et forestiers (ENAF) avec la <strong>trajectoire théorique</strong>{" "}
              permettant d'atteindre l'objectif de réduction au 1<sup>er</sup> janvier 2031.
            </p>
            <p>
              À gauche pour chaque année, les <strong>barres grises</strong> montrent la consommation annuelle d’ENAF selon les Fichiers Fonciers.
              À droite, les <strong>barres vertes</strong> symbolisent le rythme annuel moyen de consommation d’ENAF pour atteindre l’objectif de réduction de {objectifReduction}%.
            </p>
            <p>
              Les lignes montrent le cumul : si la{" "}
              <strong>ligne grise continue</strong> reste en-dessous de la{" "}
              <strong>ligne verte pointillée</strong>, le territoire est en bonne voie
              pour respecter son objectif de réduction.
            </p>
          </GuideContent>
        </div>
      </div>
    </div>
  );
};
