import React, { useState } from "react";
import styled from "styled-components";
import { LandDetailResultType } from "@services/types/land";
import { CarroyageLeaMap } from "@components/map";
import SegmentedButtons from "@components/ui/SegmentedButtons";
import { useGetCarroyageDestinationConfigQuery } from "@services/api";
import { useConsommationControls } from "../context/ConsommationControlsContext";

/* Pastille de la couleur de la destination sur la carte (sémiologie inchangée) */
const ColorDot = styled.span<{ $color: string }>`
  display: inline-block;
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 50%;
  background-color: ${({ $color }) => $color};
  margin-right: 0.375rem;
  vertical-align: middle;
  border: 1px solid var(--border-default-grey);
`;

interface ConsoCarroyageProps {
  landData: LandDetailResultType;
}

export const ConsoCarroyage: React.FC<ConsoCarroyageProps> = ({ landData }) => {
  const { startYear, endYear, childType } = useConsommationControls();
  const { data: destinationConfig } = useGetCarroyageDestinationConfigQuery(undefined);
  const [selectedDestination, setSelectedDestination] = useState("total");

  return (
    <div className="fr-mb-7w fr-mt-5w">
      <h3 id="conso-carroyage">Carroyage de la consommation d'ENAF</h3>
      <p className="fr-text--sm fr-mb-2w">
        Cette carte utilise un <strong>carroyage de 1 km x 1 km</strong> afin
        de <strong>respecter le secret statistique</strong> tout en permettant de localiser la consommation d'ENAF.
        Cette représentation ne reflète pas la forme exacte des parcelles consommées et un même carreau peut chevaucher plusieurs communes.
        Les valeurs affichées sont donc des approximations liées à ce maillage, mais permettent toutefois d'identifier les secteurs les plus consommateurs du territoire.
      </p>
      <div className="fr-alert fr-alert--warning fr-alert--sm fr-mb-2w">
        <p className="fr-text--sm fr-mb-0">
          Seules les données ayant pu être géolocalisées sont présentes dans les données carroyées.
          Le total affiché ici peut donc être <strong>différent de celui du territoire</strong>.
        </p>
      </div>

      {destinationConfig && (
        <SegmentedButtons
          className="fr-mb-2w"
          legend="Destination affichée"
          hideLegend
          value={selectedDestination}
          onChange={(dest) => setSelectedDestination(String(dest))}
          options={Object.keys(destinationConfig).map((dest) => ({
            value: dest,
            label: (
              <>
                <ColorDot $color={destinationConfig[dest].color} aria-hidden="true" />
                {destinationConfig[dest].label}
              </>
            ),
          }))}
        />
      )}

      <CarroyageLeaMap landData={landData} startYear={startYear} endYear={endYear} selectedDestination={selectedDestination} childLandType={childType} />
    </div>
  );
};
