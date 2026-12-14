import React from "react";
import { ExternalServiceTile } from "@components/ui/ExternalServiceTile";
import zeroLogementVacantImage from "@images/logo_ZLV.png";
import datafoncierImage from "@images/logo-datafoncier.png";
import { DATAFONCIER_LOVAC_URL, RPLS_SDES_URL, ZLV_PLATEFORME_URL } from "../links";

/** Invitation à passer à l'action sur Zéro Logement Vacant, avant la tendance statistique. */
export const LogementVacantZlv: React.FC = () => {
  return (
    <>
      <h2 className="fr-h4 fr-mb-3w">
        Pour aller plus loin dans votre démarche de remobilisation des logements
        vacants
      </h2>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-lg-6">
          <ExternalServiceTile
            imageUrl={zeroLogementVacantImage}
            imageAlt="Logo de Zéro Logement Vacant"
            title="Réduisez votre consommation d'ENAF en mobilisant le parc de logements vacants grâce à Zéro Logement Vacant"
            description="Zéro Logement Vacant est un outil gratuit qui accompagne les territoires dans leur démarche de remise sur le marché des logements vacants."
            href={`${ZLV_PLATEFORME_URL}?src=mda`}
          />
        </div>
      </div>
    </>
  );
};

/** Données détaillées des deux sources des chiffres actionnables, en bas de page. */
export const LogementVacantExternalServices: React.FC = () => {
  return (
    <>
      <h2 className="fr-h4 fr-mb-3w">Accéder aux données détaillées</h2>
      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-lg-6">
          <ExternalServiceTile
            imageUrl={datafoncierImage}
            imageAlt="Logo du Cerema et de Datafoncier"
            title="Accédez aux données LOVAC détaillées, source de Zéro Logement Vacant"
            description="Le Cerema diffuse sur Datafoncier les données LOVAC détaillées par logement, celles qui alimentent Zéro Logement Vacant. Elles sont réservées aux collectivités territoriales à fiscalité propre, aux services de l'État et à l'Anah, après une demande d'accès, la même que pour Zéro Logement Vacant."
            href={`${DATAFONCIER_LOVAC_URL}?src=mda`}
          />
        </div>
        <div className="fr-col-12 fr-col-lg-6">
          <ExternalServiceTile
            imageUrl="/static/img/republique-francaise-logo.svg"
            imageAlt="Logo de la République française"
            title="Consultez le répertoire RPLS des logements des bailleurs sociaux"
            description="Le SDES présente le répertoire des logements locatifs des bailleurs sociaux, que ceux-ci renseignent chaque année. Ses données détaillées, logement par logement et géolocalisées, sont en accès libre ; elles ne disent pas si un logement est vacant."
            href={RPLS_SDES_URL}
          />
        </div>
      </div>
    </>
  );
};
