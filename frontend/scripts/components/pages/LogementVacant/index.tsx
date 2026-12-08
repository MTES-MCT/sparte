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
import { ZLV_ARTICLE_URL } from "./links";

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
          preview: "On distingue deux formes principales de vacance des logements : la vacance conjoncturelle, qui est de courte durée et nécessaire à la fluidité du marché du logement, et la vacance structurelle, qui pourrait se substituer à la construction neuve de logements, souvent génératrice d'artificialisation des sols et contre laquelle il est légitime de lutter.",
          content: (
            <>
              <p>
                On distingue deux formes principales de vacance des logements :{" "}
                <strong>la vacance conjoncturelle</strong>, qui est de courte
                durée et liée à la fluidité du marché du logement, et{" "}
                <strong>la vacance structurelle</strong>, de longue durée. 
                Faire baisser cette dernière peut permettre de diminuer le besoin de construction de logements neufs,
                qui génère souvent une artificialisation des sols.
              </p>
              <p>
                Dans cette perspective, l'analyse proposée s'appuie sur une
                définition différenciée selon le type de parc : sont ainsi pris
                en compte les logements vacants depuis plus de deux ans dans le
                parc privé et ceux inoccupés depuis plus de 3 mois dans le parc
                des bailleurs sociaux.
              </p>
            </>
          ),
        }}
        donnees={{
          preview: "Les données sur la vacance des logements affichées sur cette page proviennent de la base LOVAC produite par le Cerema pour le parc privé, ainsi que de la base RPLS produite par le Ministère de la Transition Écologique (MTE), pour ce qui concerne le parc des bailleurs sociaux.",
          content: (
            <>
              <p>
                Les données sur la vacance des logements affichées sur cette
                page proviennent de la <strong>base LOVAC</strong> produite par
                le Cerema pour le parc privé, ainsi que de la{" "}
                <strong>base RPLS</strong> produite par le Ministère de la
                Transition Écologique (MTE), pour ce qui concerne le parc des
                bailleurs sociaux.
              </p>
              <p>Les données LOVAC détaillées sont disponibles sur <a href="https://datafoncier.cerema.fr/lovac" target="_blank" rel="noopener noreferrer">Datafoncier</a> pour les ayants droit (collectivités territoriales à fiscalité propre, services de l'État, Anah).</p>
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
                Selon Zéro Logement Vacant, « l'évolution de la vacance d'une
                année sur l'autre est difficilement réalisable en raison de
                ruptures statistiques entre les derniers millésimes ». Pour le
                parc privé, cette page présente donc le seul millésime{" "}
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
