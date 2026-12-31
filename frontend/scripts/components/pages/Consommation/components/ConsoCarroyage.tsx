import React, { useId, useState } from "react";
import { LandDetailResultType } from "@services/types/land";
import { CarroyageLeaMap } from "@components/map";
import { useGetCarroyageDestinationConfigQuery } from "@services/api";
import { useConsommationControls } from "../context/ConsommationControlsContext";

interface ConsoCarroyageProps {
  landData: LandDetailResultType;
}

export const ConsoCarroyage: React.FC<ConsoCarroyageProps> = ({ landData }) => {
  const { startYear, endYear, childType } = useConsommationControls();
  const { data: destinationConfig } = useGetCarroyageDestinationConfigQuery(undefined);
  const [selectedDestination, setSelectedDestination] = useState("total");
  const selectId = `${useId()}-destination`;

  return (
    <div className="fr-mb-7w fr-mt-5w">
      <h2 id="conso-carroyage" className="fr-h3">Carroyage de la consommation d'ENAF</h2>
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
        /*
          Sept destinations : au-delà des 5 segments maximum du contrôle segmenté du DSFR,
          le choix passe par une liste déroulante (fr-select). La couleur de la destination
          choisie est celle du dégradé de la légende de la carte.
        */
        <div className="fr-grid-row fr-mb-2w">
          <div className="fr-col-12 fr-col-md-6 fr-col-lg-4">
            <div className="fr-select-group fr-mb-0">
              <label className="fr-label" htmlFor={selectId}>Destination affichée</label>
              <select
                className="fr-select"
                id={selectId}
                value={selectedDestination}
                onChange={(event) => setSelectedDestination(event.target.value)}
              >
                {Object.keys(destinationConfig).map((dest) => (
                  <option key={dest} value={dest}>{destinationConfig[dest].label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      <CarroyageLeaMap landData={landData} startYear={startYear} endYear={endYear} selectedDestination={selectedDestination} childLandType={childType} />
    </div>
  );
};
