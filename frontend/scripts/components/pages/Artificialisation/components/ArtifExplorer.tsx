import React from "react";
import styled from "styled-components";
import { LandType } from "@services/types/land";
import { OcsgeObjectMap } from "@components/map/ui/OcsgeObjectMap";
import { useArtificialisationContext } from "../context/ArtificialisationContext";
import Notice from "@components/ui/Notice";
import { COUVERTURE_COLORS, USAGE_COLORS } from "@components/map/constants/ocsge_nomenclatures";

const ColorSquare = styled.span.attrs({ 'aria-hidden': true })<{ $color: string }>`
  display: inline-block;
  width: 10px;
  height: 10px;
  background: ${({ $color }) => $color};
  margin-right: 3px;
  vertical-align: middle;
`;

export const ArtifExplorer: React.FC = () => {
  const { landData, landType } = useArtificialisationContext();

  if (landType === LandType.REGION) {
    return null;
  }

  return (
    <div className="fr-mb-5w">
      <h2>Visualiser les surfaces artificialisées de l’OCS GE</h2>
      <p className="fr-text--sm fr-mb-2w">
        Cette carte permet de visualiser les surfaces artificialisées du territoire. Elles sont représentées par des objets à sélectionner, qualifiés par leur couverture et leur usage.
        Cliquez sur un objet pour consulter ces informations.
      </p>
      <p className="fr-text--sm fr-mb-2w">
        Exemple : les objets de couverture <ColorSquare $color={COUVERTURE_COLORS["CS1.1.1.1"]} /> <strong>Zones bâties</strong> et d'usage <ColorSquare $color={USAGE_COLORS["US5"]} /> <strong>Résidentiel</strong> ainsi
        que les objets de couverture <ColorSquare $color={COUVERTURE_COLORS["CS2.2.1"]} /> <strong>Formations herbacées</strong> et d'usage <ColorSquare $color={USAGE_COLORS["US3"]} /> <strong>Production tertiaire</strong> sont
        considérés comme <strong className="fr-text-default--error">artificialisés</strong>.
      </p>
      <p className="fr-text--sm fr-mb-2w">
        À noter : les surfaces non artificialisées ne sont pas représentées ici. Elles ne sont couvertes par aucun objet.
      </p>
      <p className="fr-text--sm fr-mb-2w">
        Attention : certains objets dont le croisement couverture / usage correspond à de l'artificialisation peuvent ne pas être comptabilisés comme tels après application des <a href="#seuils-interpretation">seuils d'interprétation</a>.
      </p>
      <OcsgeObjectMap landData={landData} mode="artif" />
    </div>
  );
};
