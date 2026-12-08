import React from "react";
import { ExternalServiceTile } from "@components/ui/ExternalServiceTile";
import zeroLogementVacantImage from "@images/logo_ZLV.png";
import { ZLV_FIABILISATION_URL, ZLV_PLATEFORME_URL } from "../links";

export const LogementVacantExternalServices: React.FC = () => {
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
        <div className="fr-col-12 fr-col-lg-6">
          <ExternalServiceTile
            imageUrl={zeroLogementVacantImage}
            imageAlt="Logo de Zéro Logement Vacant"
            title="Fiabilisez les données LOVAC de votre territoire grâce à Zéro Logement Vacant"
            description="Les données LOVAC peuvent être fiabilisées par les collectivités : campagne auprès des propriétaires pour confirmer ou infirmer l'occupation des logements, collaboration avec les élus locaux, arpentage."
            href={`${ZLV_FIABILISATION_URL}?src=mda`}
          />
        </div>
      </div>
    </>
  );
};
