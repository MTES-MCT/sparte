import React from "react";
import Kpi from "@components/ui/Kpi";
import GuideContent from "@components/ui/GuideContent";
import Timeline from "@components/ui/Timeline";
import Badge from "@components/ui/Badge";
import Button from "@components/ui/Button";
import { TrajectoiresBulletChart } from "./TrajectoiresBulletChart";
import { formatNumber } from "@utils/formatUtils";
import { useTrajectoiresContext } from "../context/TrajectoiresContext";

export const TrajectoiresObjectifs: React.FC = () => {
  const {
    landType,
    name,
    conso2011_2020,
    annualConsoSince2021,
    consoSince2021,
    hasTerritorialisation,
    isFromParent,
    objectifReduction,
    objectifLabel,
    objectifTypeBadge,
    allowedConso2021_2030,
    allowedConso2021_2030PerYear,
    targetCustom,
    hasCustomTarget,
    allowedConsoCustom,
    allowedConsoCustomPerYear,
    sourceDocument,
    currentDocument,
    parentDocument,
    openModal,
  } = useTrajectoiresContext();

  const annualConsoReference = conso2011_2020 / 10;

  const referenceContent = (
    <div className="fr-grid-row fr-grid-row--gutters">
      <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
        <Kpi
          icon="fr-icon-time-line"
          label="Consommation d'ENAF mesurée"
          value={
            <>
              <div>{formatNumber({ number: conso2011_2020 })} <span>ha</span></div>
              <Badge variant="primary"><strong>{formatNumber({ number: conso2011_2020 / 10 })} ha / an</strong></Badge>
            </>
          }
          variant="default"
          footer={{
            type: "period",
            from: "1er janv. 2011",
            to: "1er janv. 2021",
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
              <strong>{formatNumber({ number: conso2011_2020 })} ha</strong> ont été
              consommés sur cette période selon les données du Portail de l'artificialisation des sols.{" "}
              Cette valeur sert de point de départ pour apprécier les efforts
              de réduction à mettre en œuvre sur ce territoire.
            </p>
          </GuideContent>
        </div>
    </div>
  );

  const reductionContent = (
    <>
      {/* encart pleine largeur sous les chiffres clés : en colonne de 4 sur 12 dans la frise, il ne
          laissait que 2 ou 3 mots par ligne */}
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12">
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-md-6 fr-grid-row">
              <Kpi
                icon="fr-icon-focus-3-line"
                label="Consommation d'ENAF maximale"
                value={
                  <>
                    <div>{formatNumber({ number: allowedConso2021_2030 })} <span>ha</span></div>
                    <Badge variant="success"><strong>{formatNumber({ number: allowedConso2021_2030 / 10 })} ha / an</strong></Badge>
                  </>
                }
                variant="success"
                badge={objectifTypeBadge}
                footer={{
                  type: "period",
                  from: "1er janv. 2021",
                  to: "1er janv. 2031",
                }}
              />
            </div>
            <div className="fr-col-12 fr-col-md-6 fr-grid-row">
              <Kpi
                icon="fr-icon-equalizer-line"
                label="Consommation d'ENAF maximale"
                value={
                  <>
                    <div>
                      {
                        hasCustomTarget ? (
                          <>
                            {formatNumber({ number: allowedConsoCustom })} <span>ha</span>
                          </>
                        ) : "Non défini"
                      }
                    </div>
                    <Badge variant="highlight"><strong>{ hasCustomTarget ? formatNumber({ number: allowedConsoCustom / 10 }) : "-" } ha / an</strong></Badge>
                  </>
                }
                variant="highlight"
                badge={hasCustomTarget ? `Objectif personnalisé (-${targetCustom}%)` : "Objectif personnalisé (non défini)"}
                footer={{
                  type: "period",
                  from: "1er janv. 2021",
                  to: "1er janv. 2031",
                }}
              />
            </div>
          </div>
          <div className="fr-mt-2w">
            <TrajectoiresBulletChart
              referenceValue={annualConsoReference}
              referenceLabel="Rythme 1er janv. 2011 – 1er janv. 2021"
              currentValue={annualConsoSince2021}
              currentLabel="Rythme actuel 1er janv. 2021 – 1er janv. 2025"
              markers={[
                { value: allowedConso2021_2030PerYear, label: "Objectif national (-50%)", variant: "target" },
                ...(hasCustomTarget
                  ? [{ value: allowedConsoCustomPerYear, label: `Objectif personnalisé (-${targetCustom}%)`, variant: "custom" as const }]
                  : []),
              ]}
            />
          </div>
        </div>
        <div className="fr-col-12 fr-grid-row">
          <GuideContent titleAs="h4" title="Comprendre l'objectif de réduction">
            <p>
              <strong>{objectifLabel}</strong> : c'est la superficie maximale d'ENAF que le
              territoire peut consommer entre le 1<sup>er</sup> janvier 2021 et le 1<sup>er</sup> janvier 2031. Elle est calculée en
              appliquant une réduction de <strong>{objectifReduction}%</strong> à
              la consommation de référence (du 1<sup>er</sup> janvier 2011 au 1<sup>er</sup> janvier 2021).
            </p>
            {hasTerritorialisation && !isFromParent && (
              <p>
                Cet objectif est issu du{" "}
                {sourceDocument ? (
                  parentDocument?.document_url ? (
                    <a
                      href={parentDocument.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${sourceDocument.nom_document} - nouvelle fenêtre`}
                    >
                      {sourceDocument.nom_document}
                    </a>
                  ) : (
                    sourceDocument.nom_document
                  )
                ) : currentDocument ? (
                  currentDocument.document_url ? (
                    <a
                      href={currentDocument.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${currentDocument.nom_document} - nouvelle fenêtre`}
                    >
                      {currentDocument.nom_document}
                    </a>
                  ) : (
                    currentDocument.nom_document
                  )
                ) : null}
                {landType !== "REGION" &&
                  " et doit être inscrit dans vos documents d'urbanisme"}
                .
              </p>
            )}
            {hasTerritorialisation && isFromParent && (
              <p>
                Cet objectif reprend celui de l'échelon supérieur, car {name} ne
                dispose pas encore d'un objectif territorialisé propre. Il est
                fourni à titre indicatif et n'a donc pas de valeur réglementaire.
              </p>
            )}
            {!hasTerritorialisation && (
              <p>
                En l'absence d'objectif territorialisé, la trajectoire nationale
                de <strong>-50%</strong> s'applique par défaut. Les documents de
                planification (SRADDET, SCoT, PLU) pourront définir un objectif
                spécifique.
              </p>
            )}
            <p>
              <strong>Rythme actuel</strong> : entre le 1<sup>er</sup> janvier 2021 et le 1<sup>er</sup> janvier 2025, le territoire a consommé{" "}
              <strong>{formatNumber({ number: consoSince2021 })} ha</strong>, soit un rythme de{" "}
              <strong>{formatNumber({ number: annualConsoSince2021 })} ha/an</strong>.
            </p>
            <p>
              <strong>Objectif personnalisé</strong> : définissez votre propre
              objectif de réduction pour simuler différents scénarios et anticiper
              les besoins du territoire.
            </p>
            <Button variant="primary" onClick={openModal} icon="fr-icon-equalizer-line">
              Définir un objectif personnalisé
            </Button>
          </GuideContent>
        </div>
      </div>
    </>
  );

  return (
    <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
      <div className="fr-col-12">
        <h2 className="fr-sr-only">Périodes de référence et de réduction</h2>
        <Timeline phases={[
            {
              badge: <Badge variant="primary">1er janv. 2011 – 1er janv. 2021</Badge>,
              title: "Période de référence",
              description:
                "La consommation d'ENAF de cette décennie sert de base pour calculer l'objectif de réduction.",
              content: referenceContent,
            },
            {
              badge: <Badge variant="primary">1er janv. 2021 – 1er janv. 2031</Badge>,
              title: "Période de réduction",
              description:
                "À l'échelle nationale, l'objectif est de diviser par deux la consommation d'ENAF par rapport à la période de référence.",
              content: reductionContent,
            },
          ]}
        />
      </div>
    </div>
  );
};
