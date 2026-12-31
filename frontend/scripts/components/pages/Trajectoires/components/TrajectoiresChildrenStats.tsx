import React from "react";
import styled from "styled-components";
import GenericChart from "@components/charts/GenericChart";
import GuideContent from "@components/ui/GuideContent";
import Kpi from "@components/ui/Kpi";
import BaseCard from "@components/ui/BaseCard";
import Notice from "@components/ui/Notice";
import { formatNumber } from "@utils/formatUtils";
import { useTrajectoiresContext } from "../context/TrajectoiresContext";

const SectionTitle = styled.h2`
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: var(--text-title-grey);
`;

const MutedText = styled.p`
  color: var(--text-mention-grey);
  margin: 0;
`;

/* couleur de la légende en pastille : appliquée au texte, elle n'atteint pas le contraste de 4,5:1 (RGAA 3.2) */
const ColoredStrong = styled.strong<{ $color: string }>`
  &::before {
    content: "";
    display: inline-block;
    width: 0.75rem;
    height: 0.75rem;
    margin-right: 0.375rem;
    background: ${({ $color }) => $color};
  }
`;

export const TrajectoiresChildrenStats: React.FC = () => {
  const {
    landData,
    landId,
    landType,
    name,
    childrenLandTypesLabel,
    consoProjetee2031,
    tauxAtteinte2031,
    depassement2031,
    allowedConso2021_2030,
    isDGALNMember,
  } = useTrajectoiresContext();

  const { territorialisation } = landData;

  if (
    !territorialisation?.has_children ||
    !isDGALNMember ||
    !territorialisation?.children_stats
  ) {
    return null;
  }

  const { children_stats } = territorialisation;

  const projectionKpis: [
    { icon: string; label: string; value: string },
    { icon: string; label: string; value: string }
  ] = [
    {
      icon: "fr-icon-focus-3-line",
      label: "Conso. max autorisée",
      value: `${formatNumber({ number: allowedConso2021_2030 })} ha`,
    },
    {
      icon:
        depassement2031 > 0
          ? "fr-icon-warning-line"
          : "fr-icon-checkbox-circle-line",
      label: depassement2031 > 0 ? "Dépassement" : "Marge",
      value: `${depassement2031 > 0 ? "+" : ""}${formatNumber({ number: depassement2031 })} ha`,
    },
  ];

  return (
    <div className="fr-mt-5w">
      <SectionTitle>
        Suivi de la territorialisation des {childrenLandTypesLabel} de {name}
      </SectionTitle>

      <Notice
        type="warning"
        title="Section réservée DGALN"
        description="Cette section est réservée aux agents de la DGALN et n'est pas visible par les autres utilisateurs."
      />

      <MutedText className="fr-text--sm fr-mb-2w fr-mt-3w">
        Suivez la progression de chaque territoire vers son objectif.
      </MutedText>

      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-6 fr-col-lg-4">
          <Kpi
            icon="fr-icon-checkbox-circle-line"
            label={`${children_stats.en_bonne_voie} territoire${children_stats.en_bonne_voie > 1 ? "s" : ""} en bonne voie`}
            value={children_stats.en_bonne_voie}
            variant="success"
          />
        </div>
        <div className="fr-col-6 fr-col-lg-4">
          <Kpi
            icon="fr-icon-warning-line"
            label={`${children_stats.vont_depasser} territoire${children_stats.vont_depasser > 1 ? "s risquent" : " risque"} de dépasser`}
            value={children_stats.vont_depasser}
            variant="default"
          />
        </div>
        <div className="fr-col-6 fr-col-lg-4">
          <Kpi
            icon="fr-icon-close-circle-line"
            label={`${children_stats.deja_depasse} territoire${children_stats.deja_depasse > 1 ? "s ont" : " a"} déjà dépassé`}
            value={children_stats.deja_depasse}
            variant="error"
          />
        </div>
      </div>

      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-12 fr-col-lg-8">
          <BaseCard className="h-100">
            <GenericChart
              id="territorialisation_progress_map"
              isMap
              land_id={landId}
              land_type={landType}
              showDataTable
            />
          </BaseCard>
        </div>
        <div className="fr-col-12 fr-col-lg-4">
          <GuideContent title="Lecture de la carte de progression">
            <p>
              <ColoredStrong $color="#34D399">
                {children_stats.en_bonne_voie}
              </ColoredStrong>{" "}
              {children_stats.en_bonne_voie > 1
                ? "territoires sont"
                : "territoire est"}{" "}
              en bonne voie pour respecter leur maximum autorisé.
            </p>
            <p>
              <ColoredStrong $color="#FBBF24">
                {children_stats.vont_depasser}
              </ColoredStrong>{" "}
              {children_stats.vont_depasser > 1
                ? "territoires risquent"
                : "territoire risque"}{" "}
              de dépasser leur objectif de réduction au rythme actuel de
              consommation d'espace.
            </p>
            <p>
              <ColoredStrong $color="#F87171">
                {children_stats.deja_depasse}
              </ColoredStrong>{" "}
              {children_stats.deja_depasse > 1
                ? "territoires ont"
                : "territoire a"}{" "}
              déjà dépassé leur maximum autorisé.
            </p>
            <MutedText className="fr-text--sm">
              Survolez un territoire pour voir les détails.
            </MutedText>
          </GuideContent>
        </div>
      </div>

      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-12 fr-col-lg-8">
          <BaseCard className="h-100">
            <GenericChart
              id="territorialisation_rythme_map"
              isMap
              land_id={landId}
              land_type={landType}
              showDataTable
            />
          </BaseCard>
        </div>
        <div className="fr-col-12 fr-col-lg-4">
          <GuideContent title="Lecture de la carte des rythmes">
            <p>
              Compare la consommation annuelle actuelle à la consommation
              annualisée autorisée pour atteindre l'objectif de réduction.
            </p>
            <p>
              <ColoredStrong $color="#34D399">Vert</ColoredStrong> : consomme
              moins que le rythme autorisé.
            </p>
            <p>
              <ColoredStrong $color="#B71C1C">Rouge</ColoredStrong> : consomme
              plus que le rythme autorisé.
            </p>
            <MutedText className="fr-text--sm">
              Survolez un territoire pour voir les détails.
            </MutedText>
          </GuideContent>
        </div>
      </div>

      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-lg-6">
          <BaseCard className="h-100">
            <GenericChart
              id="territorialisation_conso_map"
              isMap
              land_id={landId}
              land_type={landType}
              showDataTable
            />
          </BaseCard>
        </div>
        <div className="fr-col-12 fr-col-lg-6">
          <BaseCard className="h-100">
            <GenericChart
              id="territorialisation_restante_map"
              isMap
              land_id={landId}
              land_type={landType}
              showDataTable
            />
          </BaseCard>
        </div>
      </div>

      <SectionTitle className="fr-mt-5w">
        Projection de {name} au 1<sup>er</sup> janvier 2031 au rythme actuel
      </SectionTitle>
      <MutedText className="fr-text--sm fr-mb-2w">
        Estimation de la situation au 1<sup>er</sup> janvier 2031 si le rythme de consommation actuel
        se maintient.
      </MutedText>

      <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
        <div className="fr-col-6 fr-col-md-3">
          <Kpi
            icon="fr-icon-line-chart-line"
            label="Consommation projetée au 1er janv. 2031"
            value={
              <>
                {formatNumber({ number: consoProjetee2031 })} <span>ha</span>
              </>
            }
            variant="default"
          />
        </div>
        <div className="fr-col-6 fr-col-md-3">
          <Kpi
            icon="fr-icon-focus-3-line"
            label="Consommation d'ENAF maximale"
            value={
              <>
                {formatNumber({ number: allowedConso2021_2030 })}{" "}
                <span>ha</span>
              </>
            }
            variant="default"
          />
        </div>
        <div className="fr-col-6 fr-col-md-3">
          <Kpi
            icon="fr-icon-pie-chart-2-line"
            label="de l'objectif atteint au 1er janv. 2031"
            value={`${formatNumber({ number: tauxAtteinte2031, decimals: 1 })}%`}
            variant={tauxAtteinte2031 > 100 ? "error" : "success"}
            badge={
              tauxAtteinte2031 > 100 ? "Taux de dépassement" : "Dans l'objectif"
            }
          />
        </div>
        <div className="fr-col-6 fr-col-md-3">
          <Kpi
            icon={
              depassement2031 > 0
                ? "fr-icon-warning-line"
                : "fr-icon-checkbox-circle-line"
            }
            label={
              depassement2031 > 0
                ? "de dépassement projeté"
                : "de marge disponible"
            }
            value={
              <>
                {depassement2031 > 0 ? "+" : ""}
                {formatNumber({ number: depassement2031 })} <span>ha</span>
              </>
            }
            variant={depassement2031 > 0 ? "error" : "success"}
            badge={depassement2031 > 0 ? "Dépassement" : "Marge"}
          />
        </div>
      </div>
    </div>
  );
};
