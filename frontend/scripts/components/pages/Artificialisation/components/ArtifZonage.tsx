import React from "react";
import { ArtificialisationZonage } from "./ArtificialisationZonage";
import { ZonageUrbanismeMap } from "@components/map/ui/ZonageUrbanismeMap";
import { ZoneTypeBadge } from "@components/ui/ZoneTypeBadge";
import { LandType } from "@services/types/land";
import { useArtificialisationContext } from "../context/ArtificialisationContext";

export const ArtifZonage: React.FC = () => {
  const { landData, landType, hasZonage, artifZonageIndex } = useArtificialisationContext();

  return (
    <div className="fr-mb-5w">
      <h2>Surfaces artificialisées des zones d'urbanisme</h2>
      <p className="fr-text--sm fr-mb-2w">
        Le tableau ci-dessous et la carte associée croisent les zonages d'urbanisme (PLU/PLUi) avec les données OCS GE pour mesurer le taux d'artificialisation de chaque zone.
      </p>
      <ArtificialisationZonage artifZonageIndex={artifZonageIndex} />
      <p className="fr-text--sm fr-mt-4w fr-mb-2w">
        La carte superpose les zones d'urbanisme et l'occupation du sol. Les zones sont colorées par type&nbsp;:
        {" "}<ZoneTypeBadge type="U" /> <ZoneTypeBadge type="AU" /> <ZoneTypeBadge type="N" /> <ZoneTypeBadge type="A" />.
      </p>
      <p className="fr-text--sm fr-mb-2w">
        Cliquez sur une zone pour révéler l'occupation du sol en dessous et survolez les objets OCS GE pour identifier leur couverture ou usage.
      </p>
      {landType !== LandType.REGION && hasZonage && (
        <ZonageUrbanismeMap landData={landData} mode="artif" />
      )}
    </div>
  );
};
