import React, { useState } from "react";
import GenericChart from "@components/charts/GenericChart";
import BaseCard from "@components/ui/BaseCard";
import Button from "@components/ui/Button";
import GuideContent from "@components/ui/GuideContent";
import Kpi from "@components/ui/Kpi";
import Notice from "@components/ui/Notice";
import { djangoApi, useGetChartConfigQuery } from "@services/api";
import { formatFirstJanuary, formatNumber, pluralize } from "@utils/formatUtils";
import { useLogementVacantContext } from "../context/LogementVacantContext";
import { ChildTypeButtons, SelectorGroup } from "./LogementVacantMaps";
import { INSEE_DEFINITIONS_RECENSEMENT_URL, ZLV_ARTICLE_URL } from "../links";

const CHART_ID = "dc_logement_vacant";

/** Manière dont le territoire est recensé, calculée par le graphique à partir de sa population. */
type EchelleRecensement =
  | "commune_moins_de_10000"
  | "commune_plus_de_10000"
  | "commune_seuil_franchi"
  | "commune_population_inconnue"
  | "regroupement_de_communes";

/** Dernier recensement disponible : part et nombre de logements vacants. */
interface DernierRecensement {
  year: string;
  part: number;
  vacants: number | null;
}

interface RecensementCustom {
  echelle: EchelleRecensement;
  millesimes: string[];
  has_data: boolean;
  dernier_recensement: DernierRecensement | null;
}

interface ScaleNotice {
  type: "info" | "warning";
  title: string;
  description: string;
}

/** « 2011, 2016 et 2022 » */
const joinYears = (years: string[]): string =>
  years.length > 1
    ? `${years.slice(0, -1).join(", ")} et ${years.at(-1)}`
    : years.join("");

/** « 10 000 » avec une espace insécable, pour que le nombre ne soit jamais coupé en fin de ligne. */
const SEUIL = "10\u00a0000";

/**
 * Zéro Logement Vacant précise à quelle échelle le recensement se lit : enquête portant sur
 * toute la population dans les communes de moins de 10 000 habitants, échantillon et marge
 * d'incertitude dans celles de plus de 10 000 habitants. L'avertissement suit donc la nature
 * du territoire.
 *
 * Une commune qui franchit le seuil ne change pas aussitôt de méthode : après deux constats
 * successifs de franchissement, l'INSEE a trois ans (cinq à la baisse) pour modifier son mode de
 * collecte (décret n° 2003-485, article 29 ; Économie et Statistique n° 483-484-485, 2016).
 * D'où le conditionnel pour les communes passées de part et d'autre du seuil.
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
        title: "Recensement complet, une fois tous les cinq ans.",
        description: `${name} compte moins de ${SEUIL} habitants : tous ses logements sont recensés, mais lors d'une enquête qui n'a lieu qu'une fois tous les cinq ans. Le statut de logement vacant reste une appréciation de l'agent recenseur, et sur de petits effectifs, quelques logements suffisent à faire varier la part : les évolutions sont à lire avec prudence.`,
      };
    case "commune_plus_de_10000":
      return {
        type: "info",
        title: "Chiffres estimés par sondage.",
        description: `${name} compte plus de ${SEUIL} habitants : seule une partie de ses logements est recensée, et les chiffres sont estimés à partir de cet échantillon. Ils comportent donc une marge d'incertitude.`,
      };
    case "commune_seuil_franchi":
      return {
        type: "warning",
        title: "Méthode de recensement peut-être différente selon les années.",
        description: `${name} a franchi le seuil de ${SEUIL} habitants entre deux recensements : selon les années, ses logements ont pu être tous recensés ou estimés par sondage. Les chiffres peuvent donc moins bien se comparer d'un recensement à l'autre.`,
      };
    case "regroupement_de_communes":
      return {
        type: "info",
        title: "Chiffres obtenus en additionnant les communes.",
        description: `Les chiffres de ce territoire sont la somme de ceux de ses communes. Les communes de moins de ${SEUIL} habitants sont recensées en entier ; dans les plus grandes, les chiffres sont estimés par sondage, avec une marge d'incertitude.`,
      };
    default:
      return {
        type: "info",
        title: "Méthode de recensement selon la taille de la commune.",
        description: `Les communes de moins de ${SEUIL} habitants sont recensées en entier ; dans les plus grandes, les chiffres sont estimés par sondage, avec une marge d'incertitude.`,
      };
  }
};

/**
 * Chiffres du dernier recensement, en tête de la section : la part, que suit le graphique, et à
 * côté le nombre de logements vacants. Même présentation que les autres chiffres de l'INSEE du
 * site (résidences secondaires, démographie) : la date du recensement en pied de carte, et la
 * source dans le libellé pour ne pas les confondre avec les chiffres actionnables de LOVAC et du RPLS.
 */
const DernierRecensementChiffres: React.FC<{ recensement: DernierRecensement }> = ({ recensement }) => {
  const vacants = recensement.vacants === null ? null : Math.round(recensement.vacants);

  return (
    <div className="fr-grid-row fr-grid-row--gutters fr-mb-3w">
      <div className="fr-col-12 fr-col-md-6">
        <Kpi
          icon="bi bi-percent"
          label={`Part des logements vacants (INSEE, recensement de ${recensement.year})`}
          value={`${formatNumber({ number: recensement.part, decimals: 1 })}\u00a0%`}
          variant="default"
          footer={{ type: "period", from: formatFirstJanuary(Number(recensement.year)) }}
        />
      </div>
      {vacants !== null && (
        <div className="fr-col-12 fr-col-md-6">
          <Kpi
            icon="bi bi-house-door"
            label={`${pluralize(vacants, "Logement vacant", "Logements vacants")} (INSEE, recensement de ${recensement.year})`}
            value={formatNumber({ number: vacants, decimals: 0 })}
            variant="default"
            footer={{ type: "period", from: formatFirstJanuary(Number(recensement.year)) }}
          />
        </div>
      )}
    </div>
  );
};

/**
 * Tendance de long terme de la vacance, d'après le recensement de la population (INSEE).
 *
 * Cette section ne partage aucun graphique ni aucun chiffre avec les données LOVAC et RPLS du
 * reste de la page : les deux sources n'ont pas la même définition du logement vacant. Elle vient
 * après les chiffres actionnables, sous son propre titre.
 */
export const LogementVacantRecensement: React.FC = () => {
  const { landId, landType, name, childLandTypes, childType } = useLogementVacantContext();

  const { data: config } = useGetChartConfigQuery({
    id: CHART_ID,
    land_id: landId,
    land_type: landType,
  });
  const custom: RecensementCustom | undefined = config?.highcharts_options?.custom;
  // Année de la carte : le dernier recensement tant que l'utilisateur n'en a pas choisi d'autre.
  const [mapYear, setMapYear] = useState<string | null>(null);
  // Au survol d'une année, la carte est chargée d'avance : mêmes arguments que ceux de GenericChart,
  // pour que le clic la trouve en cache.
  const prefetchChartConfig = djangoApi.usePrefetch("getChartConfig");
  const prefetchMapYear = (year: string) =>
    prefetchChartConfig({
      id: "dc_logement_vacant_map",
      land_id: landId,
      land_type: landType,
      child_land_type: childType,
      year,
    });

  // Pas de section tant qu'on ne sait pas si le recensement est chargé pour ce territoire.
  if (!custom) return null;

  if (!custom.has_data) {
    return (
      <div className="fr-mb-5w">
        <h2 className="fr-h4 fr-mb-3w">
          Évolution de long terme : le recensement de la population (INSEE)
        </h2>
        <Notice
          type="info"
          title="Recensement non disponible pour ce territoire."
          description="Les données du recensement de la population ne sont pas intégrées à Mon Diag Artif pour ce territoire : la tendance de long terme de la vacance n'y est donc pas présentée."
        />
      </div>
    );
  }

  const scaleNotice = buildScaleNotice(custom.echelle, name, joinYears(custom.millesimes));
  const selectedMapYear = mapYear ?? custom.millesimes.at(-1) ?? "2022";

  return (
    <div className="fr-mb-5w">
      <h2 className="fr-h4 fr-mb-3w">
        Évolution de long terme : le recensement de la population (INSEE)
      </h2>
      <div className="fr-mb-3w">
        <Notice
          type={scaleNotice.type}
          title={scaleNotice.title}
          description={scaleNotice.description}
        />
      </div>
      <p className="fr-text--sm fr-mb-3w">
        Le recensement compte tous les logements vacants, quelle que soit la
        durée de leur vacance, dans le parc privé comme dans le parc social :{" "}
        <strong>
          ses chiffres ne se comparent pas à ceux de LOVAC et du RPLS
        </strong>{" "}
        présentés plus haut. Il sert à suivre la vacance sur une dizaine
        d'années, pas à repérer les logements à remobiliser.
      </p>
      {custom.dernier_recensement && (
        <DernierRecensementChiffres recensement={custom.dernier_recensement} />
      )}
      <div className="fr-grid-row fr-grid-row--gutters fr-grid-row--top">
        <div className="fr-col-12 fr-col-xl-8">
          <BaseCard>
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
                  Part des logements vacants = logements vacants recensés /
                  ensemble des logements recensés.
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
              Les agents recenseurs peuvent identifier les logements vacants à
              partir des informations fournies par le gardien ou le voisinage
              : leur appréciation peut varier, d'où des surestimations ou des
              sous-estimations selon les territoires. Les informations d'un
              recensement datent au mieux d'un an, au pire de cinq voire six
              ans.
            </p>
            <p>
              <a href={INSEE_DEFINITIONS_RECENSEMENT_URL} target="_blank" rel="noopener noreferrer">
                Définition : INSEE, «&nbsp;Définitions des concepts&nbsp;» du
                recensement de la population
              </a>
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
      {childLandTypes.length > 0 && (
        <div className="fr-mt-5w">
          <h3 className="fr-h5 fr-mb-3w">
            Carte de la part des logements vacants au recensement de{" "}
            {selectedMapYear}
          </h3>
          <ChildTypeButtons />
          {custom.millesimes.length > 1 && (
            <SelectorGroup>
              {custom.millesimes.map((year) => (
                <Button
                  key={year}
                  variant={selectedMapYear === year ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setMapYear(year)}
                  onMouseEnter={() => prefetchMapYear(year)}
                >
                  {year}
                </Button>
              ))}
            </SelectorGroup>
          )}
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-grid-row">
              <GenericChart
                key={`dc_logement_vacant_map-${childType}-${selectedMapYear}`}
                id="dc_logement_vacant_map"
                land_id={landId}
                land_type={landType}
                params={{ child_land_type: childType, year: selectedMapYear }}
                showDataTable={true}
                isMap={true}
                sources={["insee_logement"]}
              >
                <div>
                  <h6 className="fr-mb-0">Calcul</h6>
                  <p className="fr-text--xs fr-mb-0">
                    Part des logements vacants = logements vacants recensés /
                    ensemble des logements recensés.
                  </p>
                </div>
              </GenericChart>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
