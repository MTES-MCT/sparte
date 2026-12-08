import React from "react";
import GenericChart from "@components/charts/GenericChart";
import BaseCard from "@components/ui/BaseCard";
import GuideContent from "@components/ui/GuideContent";
import Notice from "@components/ui/Notice";
import { useGetChartConfigQuery } from "@services/api";
import { useLogementVacantContext } from "../context/LogementVacantContext";
import { ZLV_ARTICLE_URL } from "../links";

const CHART_ID = "dc_logement_vacant";

/** Manière dont le territoire est recensé, calculée par le graphique à partir de sa population. */
type EchelleRecensement =
  | "commune_moins_de_10000"
  | "commune_plus_de_10000"
  | "commune_seuil_franchi"
  | "commune_population_inconnue"
  | "regroupement_de_communes";

interface RecensementCustom {
  echelle: EchelleRecensement;
  millesimes: string[];
  has_data: boolean;
}

interface ScaleNotice {
  type: "info" | "warning";
  title: string;
  description: string;
}

/** « 2011, 2016 et 2022 » */
const joinYears = (years: string[]): string =>
  years.length > 1
    ? `${years.slice(0, -1).join(", ")} et ${years[years.length - 1]}`
    : years.join("");

/**
 * Zéro Logement Vacant précise à quelle échelle le recensement se lit : enquête portant sur
 * toute la population dans les communes de moins de 10 000 habitants, échantillon et marge
 * d'incertitude dans celles de plus de 10 000 habitants. L'avertissement suit donc la nature
 * du territoire.
 */
const buildScaleNotice = (
  echelle: EchelleRecensement,
  name: string,
  years: string
): ScaleNotice => {
  switch (echelle) {
    case "commune_moins_de_10000":
      return {
        type: "info",
        title: "Commune de moins de 10 000 habitants.",
        description: `${name} comptait moins de 10 000 habitants aux recensements de ${years}. Dans ces communes, l'enquête de recensement porte sur toute la population, à raison d'une commune sur cinq chaque année : les tendances se suivent à moyen terme, cinq ans en temps normal et six ans du fait du report de la collecte de 2021 à 2022.`,
      };
    case "commune_plus_de_10000":
      return {
        type: "warning",
        title: "Commune de plus de 10 000 habitants : données construites à partir d'un échantillon.",
        description: `${name} comptait plus de 10 000 habitants aux recensements de ${years}. Dans ces communes, les données du recensement sont construites à partir d'un échantillon : même si cet échantillon est important, il en résulte une marge d'incertitude.`,
      };
    case "commune_seuil_franchi":
      return {
        type: "warning",
        title: "Commune passée de part et d'autre du seuil de 10 000 habitants.",
        description: `${name} a compté tantôt moins, tantôt plus de 10 000 habitants aux recensements de ${years}. En dessous de ce seuil, l'enquête de recensement porte sur toute la population, à raison d'une commune sur cinq chaque année ; au-dessus, les données sont construites à partir d'un échantillon, avec une marge d'incertitude. La méthode peut donc avoir changé d'un recensement à l'autre.`,
      };
    case "regroupement_de_communes":
      return {
        type: "warning",
        title: "Territoire regroupant plusieurs communes.",
        description: `Les chiffres affichés pour ${name} additionnent ceux de ses communes. Dans celles de moins de 10 000 habitants, l'enquête de recensement porte sur toute la population, à raison d'une commune sur cinq chaque année ; dans celles de plus de 10 000 habitants, les données sont construites à partir d'un échantillon, d'où une marge d'incertitude.`,
      };
    default:
      return {
        type: "warning",
        title: "Méthode de recensement selon la taille de la commune.",
        description:
          "Dans les communes de moins de 10 000 habitants, l'enquête de recensement porte sur toute la population, à raison d'une commune sur cinq chaque année ; dans celles de plus de 10 000 habitants, les données sont construites à partir d'un échantillon, d'où une marge d'incertitude.",
      };
  }
};

/**
 * Tendance de long terme de la vacance, d'après le recensement de la population (INSEE).
 *
 * Cette section ne partage aucun graphique ni aucun chiffre avec les données LOVAC et RPLS du
 * reste de la page : les deux sources n'ont pas la même définition du logement vacant.
 */
export const LogementVacantRecensement: React.FC = () => {
  const { landId, landType, name } = useLogementVacantContext();

  const { data: config } = useGetChartConfigQuery({
    id: CHART_ID,
    land_id: landId,
    land_type: landType,
  });
  const custom: RecensementCustom | undefined = config?.highcharts_options?.custom;

  // Pas de section tant qu'on ne sait pas si le recensement est chargé pour ce territoire.
  if (!custom?.has_data) return null;

  const scaleNotice = buildScaleNotice(custom.echelle, name, joinYears(custom.millesimes));

  return (
    <div className="fr-mb-5w">
      <h2 className="fr-mb-3w">
        Évolution de long terme : le recensement de la population (INSEE)
      </h2>
      <p className="fr-text--sm fr-mb-2w">
        D'après Zéro Logement Vacant, les données du recensement de la
        population de l'INSEE «&nbsp;existent depuis plus longtemps que les
        données LOVAC et permettent ainsi d'analyser l'évolution de la vacance
        dans le temps long&nbsp;». Il n'est en revanche «&nbsp;pas recommandé
        de mobiliser cette source de données dans le cadre d'un usage
        opérationnel&nbsp;» : pour repérer et remobiliser des logements, la
        référence reste LOVAC.
      </p>
      <div className="fr-mb-3w">
        <Notice
          type={scaleNotice.type}
          title={scaleNotice.title}
          description={scaleNotice.description}
        />
      </div>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-xl-8 fr-grid-row">
          <BaseCard className="h-100">
            <GenericChart
              id={CHART_ID}
              land_id={landId}
              land_type={landType}
              sources={["insee_logement"]}
              showDataTable={true}
            >
              <div>
                <h6 className="fr-mb-0">Calcul</h6>
                <p className="fr-text--xs fr-mb-0">
                  Part des logements vacants = logements vacants / ensemble des
                  logements, au sens du recensement de la population.
                </p>
              </div>
            </GenericChart>
          </BaseCard>
        </div>
        <div className="fr-col-12 fr-col-xl-4 fr-grid-row">
          <GuideContent title="Comprendre les données">
            <p>
              Le recensement ne définit pas le logement vacant comme LOVAC. Un
              logement y est vacant s'il est proposé à la vente ou à la
              location, déjà attribué à un acheteur ou à un locataire et en
              attente d'occupation, en attente de règlement de succession,
              conservé par un employeur pour un de ses employés, ou gardé
              vacant et sans affectation précise par son propriétaire.
            </p>
            <p>
              Cette définition ne fixe pas de durée de vacance et ne distingue
              pas le parc privé du parc social :{" "}
              <strong>
                ces chiffres ne se comparent pas à ceux de la vacance
                structurelle
              </strong>{" "}
              présentés sur le reste de la page.
            </p>
            <p>
              Les agents recenseurs peuvent identifier les logements vacants à
              partir des informations fournies par le gardien ou le voisinage
              : leur appréciation peut varier, d'où des surestimations ou des
              sous-estimations selon les territoires. Les informations d'un
              recensement datent au mieux d'un an, au pire de cinq voire six
              ans.
            </p>
            <p>
              <a href={ZLV_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
                Source : Zéro Logement Vacant, «&nbsp;Combien y a-t-il de
                logements vacants en France ?&nbsp;»
              </a>
            </p>
          </GuideContent>
        </div>
      </div>
    </div>
  );
};
