import React from "react";
import { LandDetailResultType } from "@services/types/land";
import Triptych from "@components/ui/Triptych";
import Notice from "@components/ui/Notice";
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
} from "./components";
import {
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
          preview: "Zéro Logement Vacant appelle «\u00a0structurellement vacants\u00a0» les logements du parc privé vacants depuis plus de deux ans. Cette vacance structurelle s'oppose à la vacance conjoncturelle, bénéfique au marché immobilier.",
          content: (
            <>
              <p>
                Selon Zéro Logement Vacant, les logements du parc privé vacants
                depuis plus de deux ans sont dits{" "}
                <strong>«&nbsp;structurellement vacants&nbsp;»</strong>. La{" "}
                <strong>vacance structurelle</strong> s'oppose à la{" "}
                <strong>vacance conjoncturelle</strong>, qui est bénéfique au
                marché immobilier et permet la mobilité résidentielle des
                ménages.
              </p>
              <p>
                Faire baisser la vacance structurelle peut permettre de
                diminuer le besoin de construction de logements neufs, qui
                génère souvent une artificialisation des sols.
              </p>
              <p>
                Pour le parc privé, cette page ne compte donc que les logements
                vacants depuis plus de deux ans. Le nombre total de logements
                vacants de ce parc, toutes durées de vacance confondues, est
                plus élevé : il n'est pas présenté ici.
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
                Un logement fiscalement vacant, donc présent dans LOVAC, n'est
                pas pour autant taxable : il peut être exonéré de la taxe sur
                les logements vacants (TLV) ou de la taxe d'habitation sur les
                logements vacants (THLV) si sa vacance est imputable à une
                cause étrangère à la volonté du contribuable.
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
          preview: "Les chiffres de vacance structurelle proviennent de la base LOVAC, produite par le Cerema, pour le parc privé, et de la base RPLS, produite par le Ministère de la Transition Écologique (MTE), pour le parc des bailleurs sociaux. La tendance de long terme vient du recensement de la population de l'INSEE.",
          content: (
            <>
              <p>
                Les chiffres de vacance structurelle affichés sur cette page
                proviennent de la <strong>base LOVAC</strong>, produite par le
                Cerema, pour le parc privé, et de la{" "}
                <strong>base RPLS</strong>, produite par le Ministère de la
                Transition Écologique (MTE), pour le parc des bailleurs
                sociaux.
              </p>
              <p>
                Les données LOVAC sont issues de sources fiscales, plus
                précisément des déclarations des propriétaires dans
                «&nbsp;Gérer mes biens immobiliers&nbsp;» (GMBI). Produites
                chaque année et destinées à un usage opérationnel, ce sont,
                selon Zéro Logement Vacant, «&nbsp;les données les plus
                précises et les plus fiables dont disposent les collectivités
                pour lutter contre les logements vacants à ce jour&nbsp;».
                GMBI n'ayant été mis en place qu'en 2023, elles devraient
                devenir de plus en plus fiables chaque année.
              </p>
              <p>
                <strong>
                  Seul le millésime {endYear} de LOVAC est présenté
                </strong>{" "}
                : c'est le plus récent intégré à cette page, et
                «&nbsp;l'évolution de la vacance d'une année sur l'autre est
                difficilement réalisable en raison de ruptures statistiques
                entre les derniers millésimes&nbsp;». Selon Zéro Logement
                Vacant, les données LOVAC représentent{" "}
                <a href={ZLV_FIABILISATION_URL} target="_blank" rel="noopener noreferrer">
                  une photo figée de la situation au 1<sup>er</sup> janvier de
                  l'année N-1
                </a>{" "}
                : le millésime {endYear} correspond donc au 1<sup>er</sup>{" "}
                janvier {endYear - 1}.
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
                La tendance de long terme s'appuie sur une autre source, le{" "}
                <strong>recensement de la population</strong> de l'INSEE
                (recensements de 2011, 2016 et 2022). Sa définition du logement
                vacant est différente : ses chiffres sont présentés à part et
                ne se comparent pas à ceux de LOVAC.
              </p>
              <p>
                Les données LOVAC agrégées par commune, département et région
                sont publiées sur{" "}
                <a href={LOVAC_OPEN_DATA_URL} target="_blank" rel="noopener noreferrer">
                  data.gouv.fr
                </a>
                . Les données détaillées sont disponibles sur{" "}
                <a href="https://datafoncier.cerema.fr/lovac" target="_blank" rel="noopener noreferrer">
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
      <LogementVacantKpiCards />

      {landData.has_logements_vacants_prive && (
        <div className="fr-mb-5w">
          <Notice
            type="info"
            title="Pas de suivi annuel avec les données LOVAC."
            description={
              <>
                Selon Zéro Logement Vacant, «&nbsp;l'évolution de la vacance
                d'une année sur l'autre est difficilement réalisable en raison
                de ruptures statistiques entre les derniers
                millésimes&nbsp;». Pour le parc privé, cette page présente
                donc le seul millésime{" "}
                {endYear}, le plus récent qui y soit intégré, sans le comparer
                aux précédents.{" "}
                <a
                  className="fr-notice__link"
                  href={ZLV_ARTICLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Lire l'article de Zéro Logement Vacant
                </a>
              </>
            }
          />
        </div>
      )}

      <LogementVacantRecensement />

      {landData.has_logements_vacants_social && (
        <div className="fr-mb-5w">
          <h2 className="fr-mb-3w">
            Évolution du taux de vacance dans le parc des bailleurs sociaux
          </h2>
          <LogementVacantTaux />
        </div>
      )}

      {childLandTypes.length > 0 && (
        <LogementVacantMaps />
      )}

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
