import React from "react";
import GenericChart from "@components/charts/GenericChart";
import BaseCard from "@components/ui/BaseCard";
import SegmentedButtons from "@components/ui/SegmentedButtons";
import { useLogementVacantContext } from "../context/LogementVacantContext";

export const LogementVacantMaps: React.FC = () => {
  const { landId, landType, childLandTypes, childType, setChildType, endYear, getLandTypeLabel } =
    useLogementVacantContext();

  if (!childLandTypes.length) return null;

  return (
    <div className="fr-mb-7w">
      <h2 className="fr-h4 fr-mb-3w">
        Cartes de la vacance structurelle des logements
      </h2>

      {childLandTypes.length > 1 && (
        <SegmentedButtons
          className="fr-mb-3w"
          legend="Maille d'analyse"
          hideLegend
          value={childType}
          onChange={setChildType}
          options={childLandTypes.map((clt) => ({ value: clt, label: getLandTypeLabel(clt) }))}
        />
      )}

      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <GenericChart
            key={`logement_vacant_map_percent-${childType}-${endYear}`}
            id="logement_vacant_map_percent"
            land_id={landId}
            land_type={landType}
            params={{
              end_date: String(endYear),
              child_land_type: childType,
            }}
            showDataTable={true}
            isMap={true}
            sources={["lovac", "rpls"]}
          />
        </div>
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <GenericChart
            key={`logement_vacant_map_absolute-${childType}-${endYear}`}
            id="logement_vacant_map_absolute"
            land_id={landId}
            land_type={landType}
            params={{
              end_date: String(endYear),
              child_land_type: childType,
            }}
            showDataTable={true}
            isMap={true}
            sources={["lovac", "rpls"]}
          />
        </div>
      </div>
    </div>
  );
};
