import React from "react";
import styled from "styled-components";
import {
  ALL_OCSGE_COUVERTURE_CODES,
  ALL_OCSGE_USAGE_CODES,
  isArtifMatrice,
} from "@components/map/constants/ocsge_nomenclatures";
import type { Couverture, Usage } from "@components/map/types/ocsge";
import { getCouvertureLabel, getUsageLabel } from "@components/map/utils/ocsge";
import { artifColor, nonArtifColor } from "./SeuilsSchemas";

/*
Végétation non ligneuse en transition ou abandonnée : artificialisée dans la matrice publiée et dans
le calcul des données (macro dbt is_artificial), mais absente de ARTIFICIALISATION_MATRIX.
*/
const COUVERTURES_NON_LIGNEUSES: Couverture[] = ["CS2.2.1", "CS2.2.2"];
const USAGES_TRANSITION_OU_ABANDON: Usage[] = ["US6.1", "US6.2"];

export const isArtificialise = (couverture: Couverture, usage: Usage): boolean =>
  isArtifMatrice(couverture, usage)
  || (COUVERTURES_NON_LIGNEUSES.includes(couverture) && USAGES_TRANSITION_OU_ABANDON.includes(usage));

const Cell = styled.td<{ $artif: boolean }>`
  && {
    background-color: ${({ $artif }) => ($artif ? artifColor : nonArtifColor)};
    color: #161616;
    text-align: center;
  }
`;

/** Matrice de passage OCS GE en vrai tableau, lisible au lecteur d'écran et agrandissable (RGAA 1.8, 5.6, 5.7). */
export const OcsgeMatriceTable: React.FC = () => (
  <div className="fr-table fr-table--sm fr-table--bordered fr-mb-0">
    <div className="fr-table__wrapper">
      <div
        className="fr-table__container"
        tabIndex={0}
        role="group"
        aria-label="Tableau : matrice de croisement des usages et des couvertures"
      >
        <div className="fr-table__content">
          <table>
            <caption>
              Le croisement d'un usage (en ligne) et d'une couverture (en colonne) est-il artificialisé ?
            </caption>
            <thead>
              <tr>
                <th scope="col">Usage</th>
                {ALL_OCSGE_COUVERTURE_CODES.map((couverture) => (
                  <th scope="col" key={couverture}>
                    {couverture} - {getCouvertureLabel(couverture)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_OCSGE_USAGE_CODES.map((usage) => (
                <tr key={usage}>
                  <th scope="row">
                    {usage} - {getUsageLabel(usage)}
                  </th>
                  {ALL_OCSGE_COUVERTURE_CODES.map((couverture) => {
                    const artif = isArtificialise(couverture, usage);
                    return (
                      <Cell key={couverture} $artif={artif}>
                        {artif ? "Oui" : "Non"}
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
);
