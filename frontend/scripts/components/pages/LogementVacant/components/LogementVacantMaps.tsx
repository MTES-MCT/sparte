import React from "react";
import GenericChart from "@components/charts/GenericChart";
import BaseCard from "@components/ui/BaseCard";
import Button from "@components/ui/Button";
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
      <p className="fr-text--sm fr-mb-3w">
        Ces cartes réunissent les logements du parc privé vacants depuis plus
        de deux ans (LOVAC) et ceux des bailleurs sociaux vacants depuis plus
        de trois mois (RPLS). Le taux les rapporte à l'ensemble des logements
        de ces deux parcs : il ne se compare pas à un taux de vacance du seul
        parc privé.
      </p>

      {childLandTypes.length > 1 && (
        <div className="fr-mb-3w">
          {childLandTypes.map((clt) => (
            <Button
              key={clt}
              variant={childType === clt ? "primary" : "tertiary"}
              size="sm"
              className="fr-mr-1w"
              onClick={() => setChildType(clt)}
            >
              {getLandTypeLabel(clt)}
            </Button>
          ))}
        </div>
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
          >
            <div>
              <h6 className="fr-mb-0">Calcul</h6>
              <p className="fr-text--xs fr-mb-0">
                Taux de vacance structurelle = (logements du parc privé vacants
                depuis plus de deux ans + logements des bailleurs sociaux
                vacants depuis plus de trois mois) / (logements du parc privé +
                logements des bailleurs sociaux)
              </p>
            </div>
          </GenericChart>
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
