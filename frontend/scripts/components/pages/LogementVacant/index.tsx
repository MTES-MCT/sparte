import React from "react";
import { LandDetailResultType } from "@services/types/land";
import Triptych from "@components/ui/Triptych";
import {
  LogementVacantProvider,
  useLogementVacantContext,
} from "./context/LogementVacantContext";
import {
  LogementVacantKpiCards,
  LogementVacantTaux,
  LogementVacantRecensement,
  LogementVacantMaps,
  LogementVacantExternalServices,
  LogementVacantZlv,
} from "./components";
import {
  DATAFONCIER_LOVAC_URL,
  LOVAC_OPEN_DATA_URL,
  ZLV_ARTICLE_URL,
  ZLV_FIABILISATION_URL,
  ZLV_PLATEFORME_URL,
} from "./links";

interface LogementVacantProps {
  landData: LandDetailResultType;
}

const LogementVacantContent: React.FC = () => {
  const { childLandTypes, landData, endYear } = useLogementVacantContext();

  return (
    <div className="fr-container--fluid fr-p-3w">
      <Triptych
        className="fr-mb-5w"
        definition={{
          preview: "Cette page compte les logements du parc privé vacants depuis plus de deux ans. Une vacance aussi longue se distingue de la vacance de courte durée, nécessaire au marché immobilier.",
          content: (
            <>
              <p>
                Cette page compte les logements du parc privé vacants depuis
                plus de deux ans. Une vacance aussi longue se distingue de la
                vacance de courte durée, liée aux ventes, aux locations ou aux
                travaux, qui est nécessaire au marché immobilier et à la
                mobilité résidentielle des ménages.
              </p>
              <p>
                Remettre ces logements sur le marché peut diminuer le besoin de
                construction de logements neufs, qui génère souvent une
                artificialisation des sols.
              </p>
              <p>
                Dans LOVAC, le nombre total de logements vacants du parc privé,
                toutes durées de vacance confondues, est plus élevé : il n'est
                pas présenté ici.
              </p>
              <p>
                Pour le parc des bailleurs sociaux, la page retient les
                logements vacants depuis plus de trois mois, d'après le
                répertoire RPLS. Ce seuil est propre à cette source : il ne
                relève pas de la définition de Zéro Logement Vacant, qui porte
                sur le parc privé.
              </p>
              <p>
                D'après les données fiscales, dont est issue LOVAC, un logement
                vacant est à la fois :
              </p>
              <ul>
                <li>un local à usage d'habitation (appartement ou maison) ;</li>
                <li>
                  habitable, c'est-à-dire clos, couvert et pourvu des éléments
                  de confort minimum (installation électrique, eau courante,
                  équipement sanitaire) ;
                </li>
                <li>
                  libre de toute occupation et non soumis à la taxe
                  d'habitation, c'est-à-dire non occupé au 1<sup>er</sup>{" "}
                  janvier de l'année ;
                </li>
                <li>non déclaré comme résidence secondaire ;</li>
                <li>vide de meubles, ce qui exclut les meublés de tourisme.</li>
              </ul>
              <p>
                Un logement fiscalement vacant, donc présent dans LOVAC, peut
                être exonéré de la taxe sur les logements vacants (TLV) ou de la
                taxe d'habitation sur les logements vacants (THLV) si sa vacance
                est imputable à une cause étrangère à la volonté du
                contribuable.
              </p>
              <p>
                <a href={ZLV_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
                  Source : Zéro Logement Vacant, «&nbsp;Combien y a-t-il de
                  logements vacants en France ?&nbsp;»
                </a>
              </p>
            </>
          ),
        }}
        donnees={{
          preview: "Les chiffres de logements vacants proviennent de la base LOVAC, produite par le Cerema, pour le parc privé, et du répertoire RPLS, tenu par le service statistique du ministère de la Transition écologique (SDES), pour le parc des bailleurs sociaux. La tendance de long terme, quand elle est disponible pour le territoire, vient du recensement de la population de l'INSEE.",
          content: (
            <>
              <p>
                Les chiffres de logements vacants affichés sur cette page
                proviennent de la <strong>base LOVAC</strong>, produite par le
                Cerema, pour le parc privé, et du{" "}
                <strong>répertoire RPLS</strong>, tenu par le service
                statistique du ministère de la Transition écologique (SDES),
                pour le parc des bailleurs sociaux.
              </p>
              <p>
                Les données LOVAC sont issues de sources fiscales, plus
                précisément des déclarations des propriétaires dans
                «&nbsp;Gérer mes biens immobiliers&nbsp;» (GMBI). Produites
                chaque année pour un usage opérationnel, elles sont la source
                de référence des collectivités pour repérer les logements
                vacants. GMBI n'ayant été mis en place qu'en 2023, elles
                devraient devenir de plus en plus fiables chaque année.
              </p>
              <p>
                <strong>
                  Seul le millésime {endYear} de LOVAC est présenté
                </strong>{" "}
                : c'est le plus récent intégré à cette page. Des ruptures
                statistiques entre les derniers millésimes rendent difficile le
                suivi de la vacance d'une année sur l'autre. Les données LOVAC
                représentent{" "}
                <a href={ZLV_FIABILISATION_URL} target="_blank" rel="noopener noreferrer">
                  une photo figée de la situation au 1<sup>er</sup> janvier de
                  l'année N-1
                </a>{" "}
                : le millésime {endYear} correspond donc au 1<sup>er</sup>{" "}
                janvier {endYear - 1}. Des millésimes LOVAC plus récents sont
                publiés sur data.gouv.fr ; ils ne sont pas encore intégrés à
                cette page.
              </p>
              <p>
                Le millésime RPLS {endYear} décrit le parc des bailleurs sociaux
                au 1<sup>er</sup> janvier {endYear} : les chiffres du parc privé
                et du parc social ne portent donc pas sur la même date.
              </p>
              <p>
                Les données LOVAC peuvent être fiabilisées par les
                collectivités grâce à la{" "}
                <a href={ZLV_PLATEFORME_URL} target="_blank" rel="noopener noreferrer">
                  plateforme Zéro Logement Vacant
                </a>
                .{" "}
                <a href={ZLV_FIABILISATION_URL} target="_blank" rel="noopener noreferrer">
                  Comment fiabiliser les données LOVAC ?
                </a>
              </p>
              <p>
                La tendance de long terme, quand elle est disponible pour le
                territoire, s'appuie sur une autre source, le{" "}
                <strong>recensement de la population</strong> de l'INSEE
                (recensements de 2011, 2016 et 2022). Sa définition du logement
                vacant est différente : ses chiffres sont présentés à part et
                ne se comparent pas à ceux de LOVAC ni du RPLS.
              </p>
              <p>
                Les données LOVAC agrégées par commune, département et région
                sont publiées sur{" "}
                <a href={LOVAC_OPEN_DATA_URL} target="_blank" rel="noopener noreferrer">
                  data.gouv.fr
                </a>
                . Les données détaillées par logement sont disponibles sur{" "}
                <a href={DATAFONCIER_LOVAC_URL} target="_blank" rel="noopener noreferrer">
                  Datafoncier
                </a>{" "}
                pour les ayants droit (collectivités territoriales à fiscalité
                propre, services de l'État, Anah).
              </p>
              <p>
                <a href={ZLV_ARTICLE_URL} target="_blank" rel="noopener noreferrer">
                  Source : Zéro Logement Vacant, «&nbsp;Combien y a-t-il de
                  logements vacants en France ?&nbsp;»
                </a>
              </p>
            </>
          ),
        }}
      />
      {/* Chiffres actionnables (LOVAC, RPLS) d'abord, puis le recensement de l'INSEE, à part :
          sa définition du logement vacant est différente. */}
      <LogementVacantKpiCards />


      {childLandTypes.length > 0 && (
        <LogementVacantMaps />
      )}

      {landData.has_logements_vacants_social && (
        <div className="fr-mb-5w">
          <h2 className="fr-h4 fr-mb-3w">
            Évolution du taux de vacance de plus de trois mois dans le parc des
            bailleurs sociaux (RPLS)
          </h2>
          <p className="fr-text--sm fr-mb-3w">
            Les bailleurs sociaux sont tenus de déclarer chaque année tous leurs
            logements au répertoire des logements locatifs des bailleurs sociaux
            (RPLS), tenu par le service statistique du ministère de la
            Transition écologique (SDES). Chaque millésime décrit le parc au
            1<sup>er</sup> janvier de l'année. Un logement est compté s'il est
            proposé à la location et inoccupé depuis plus de trois mois : les
            logements vides pour travaux ou en attente de démolition, qui ne
            sont pas proposés à la location, ne sont pas comptés. Le taux
            rapporte ces logements à ceux qui sont loués ou proposés à la
            location.
          </p>
          <LogementVacantTaux />
        </div>
      )}

      {/* Invitation à passer à l'action sur Zéro Logement Vacant avant la tendance statistique. */}
      <div className="fr-mb-5w">
        <LogementVacantZlv />
      </div>

      <LogementVacantRecensement />

      <LogementVacantExternalServices />
    </div>
  );
};

export const LogementVacant: React.FC<LogementVacantProps> = ({ landData }) => {
  if (!landData) {
    return (
      <div role="status" aria-live="polite">
        Données non disponibles
      </div>
    );
  }

  return (
    <LogementVacantProvider landData={landData}>
      <LogementVacantContent />
    </LogementVacantProvider>
  );
};

export default LogementVacant;
