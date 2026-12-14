import React from "react";
import GenericChart from "@components/charts/GenericChart";
import BaseCard from "@components/ui/BaseCard";
import Button from "@components/ui/Button";
import { useLogementVacantContext } from "../context/LogementVacantContext";

/**
 * Cadre des sélecteurs au-dessus des cartes, comme celui des cartes bivariées de la page de
 * consommation : fond blanc, coins arrondis, légère ombre.
 */
export const SelectorGroup: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="fr-mb-2w d-flex gap-2"
    style={{
      flexWrap: "wrap",
      background: "white",
      borderRadius: "0.5rem",
      padding: "0.5rem 0.75rem",
      boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
      width: "fit-content",
    }}
  >
    {children}
  </div>
);

/**
 * Choix de l'échelle des cartes (communes, EPCI…). Partagé par les cartes LOVAC et RPLS et par
 * celle du recensement : changer d'échelle sur l'une la change sur l'autre.
 */
export const ChildTypeButtons: React.FC = () => {
  const { childLandTypes, childType, setChildType, getLandTypeLabel } = useLogementVacantContext();

  if (childLandTypes.length < 2) return null;

  return (
    <SelectorGroup>
      {childLandTypes.map((clt) => (
        <Button
          key={clt}
          variant={childType === clt ? "primary" : "secondary"}
          size="sm"
          onClick={() => setChildType(clt)}
        >
          {getLandTypeLabel(clt)}
        </Button>
      ))}
    </SelectorGroup>
  );
};

export const LogementVacantMaps: React.FC = () => {
  const { landId, landType, childLandTypes, childType, endYear } = useLogementVacantContext();

  if (!childLandTypes.length) return null;

  return (
    <div className="fr-mb-7w">
      <h2 className="fr-h4 fr-mb-3w">
        Cartes des logements vacants actionnables (LOVAC et RPLS)
      </h2>
      <p className="fr-text--sm fr-mb-3w">
        Ces cartes montrent les logements vacants actionnables, ceux que le
        territoire peut chercher à remobiliser :{" "}
        <strong>
          ce n'est pas une mesure statistique de la vacance totale
        </strong>
        , que donne le recensement plus bas. Les deux parcs ne se comptent pas
        selon la même durée de vacance : plus de deux ans dans le parc privé
        (LOVAC), plus de trois mois dans le parc des bailleurs sociaux (RPLS).
        Les cercles donnent le nombre de logements de chaque territoire.
      </p>

      <ChildTypeButtons />

      <div className="fr-grid-row fr-grid-row--gutters">
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <GenericChart
            key={`logement_vacant_map_prive-${childType}-${endYear}`}
            id="logement_vacant_map_prive"
            land_id={landId}
            land_type={landType}
            params={{
              end_date: String(endYear),
              child_land_type: childType,
            }}
            showDataTable={true}
            isMap={true}
            sources={["lovac"]}
          />
        </div>
        <div className="fr-col-12 fr-col-xl-6 fr-grid-row">
          <GenericChart
            key={`logement_vacant_map_social-${childType}-${endYear}`}
            id="logement_vacant_map_social"
            land_id={landId}
            land_type={landType}
            params={{
              end_date: String(endYear),
              child_land_type: childType,
            }}
            showDataTable={true}
            isMap={true}
            sources={["rpls"]}
          />
        </div>
      </div>
    </div>
  );
};
