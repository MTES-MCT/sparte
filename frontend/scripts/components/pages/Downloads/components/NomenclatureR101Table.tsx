import React from 'react';
import styled from 'styled-components';

const SEUIL_BATI = "Supérieur ou égal à 50 m² d'emprise au sol";
const SEUIL_AUTRES = "Supérieur ou égal à 2 500 m² d'emprise au sol ou de terrain";

const ARTIFICIALISEES = [
    "1° Surfaces dont les sols sont imperméabilisés en raison du bâti (constructions, aménagements, ouvrages ou installations).",
    "2° Surfaces dont les sols sont imperméabilisés en raison d'un revêtement (artificiel, asphalté, bétonné, couvert de pavés ou de dalles).",
    "3° Surfaces partiellement ou totalement perméables dont les sols sont stabilisés et compactés ou recouverts de matériaux minéraux, ou dont les sols sont constitués de matériaux composites (couverture hétérogène et artificielle avec un mélange de matériaux non minéraux).",
    "4° Surfaces à usage résidentiel, de production secondaire ou tertiaire, ou d'infrastructures notamment de transport ou de logistique, dont les sols sont couverts par une végétation herbacée (**).",
    "5° Surfaces entrant dans les catégories 1° à 4°, qui sont en chantier ou en état d'abandon.",
];

const NON_ARTIFICIALISEES = [
    "6° Surfaces naturelles dont les sols sont soit nus (sable, galets, rochers, pierres ou tout autre matériau minéral, y compris les surfaces d'activités extractives de matériaux en exploitation) soit couverts en permanence d'eau, de neige ou de glace.",
    "7° Surfaces à usage de cultures dont les sols sont soit arables ou végétalisés (agriculture), y compris si ces surfaces sont en friche, soit recouverts d'eau (pêche, aquaculture, saliculture).",
    "8° Surfaces dont les sols sont végétalisés et à usage sylvicole.",
    "9° Surfaces dont les sols sont végétalisés et qui constituent un habitat naturel.",
    "10° Surfaces dont les sols sont végétalisés et qui n'entrent pas dans les catégories précédentes.",
];

/** Le tableau reste entier et ses textes reviennent à la ligne, à l'écran comme dans le PDF. */
const Wrapper = styled.div`
    && caption {
        font-size: 1rem;
        line-height: 1.5rem;
    }

    && td,
    && th {
        padding: 0.375rem 0.5rem;
        font-size: 0.75rem;
        line-height: 1.125rem;
        white-space: normal;
    }

    && th:first-child {
        width: 7rem;
    }

    && td:last-child,
    && thead th:last-child {
        width: 11rem;
    }

    @media print {
        page-break-inside: avoid;
    }
`;

const renderGroup = (title: string, surfaces: string[]) => (
    <tbody>
        {surfaces.map((surface, index) => (
            <tr key={surface}>
                {index === 0 && (
                    <th scope="rowgroup" rowSpan={surfaces.length}>
                        {title}
                    </th>
                )}
                <td>{surface}</td>
                <td>{surface.startsWith('1° ') ? SEUIL_BATI : SEUIL_AUTRES}</td>
            </tr>
        ))}
    </tbody>
);

/** Annexe de l'article R. 101-1 du code de l'urbanisme en vrai tableau, au lieu d'une image de tableau (RGAA 1.8). */
const NomenclatureR101Table: React.FC = () => (
    <Wrapper className="fr-my-3w">
        <div className="fr-table fr-table--sm fr-table--bordered fr-mb-1w">
            <div className="fr-table__wrapper">
                <div className="fr-table__container">
                    <div className="fr-table__content">
                        <table>
                            <caption>
                                Annexe de l'article R. 101-1 du code de l'urbanisme : nomenclature des surfaces artificialisées et non artificialisées
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Type de surface</th>
                                    <th scope="col">Catégories de surfaces</th>
                                    <th scope="col">Seuil de référence (*)</th>
                                </tr>
                            </thead>
                            {renderGroup('Surfaces artificialisées', ARTIFICIALISEES)}
                            {renderGroup('Surfaces non artificialisées', NON_ARTIFICIALISEES)}
                        </table>
                    </div>
                </div>
            </div>
        </div>
        <p className="fr-text--xs fr-mb-1w">(*) Les infrastructures linéaires sont qualifiées à partir d'une largeur minimale de cinq mètres.</p>
        <p className="fr-text--xs fr-mb-0">(**) Une surface végétalisée est qualifiée d'herbacée dès lors que moins de vingt-cinq pour cent du couvert végétal est arboré.</p>
    </Wrapper>
);

export default NomenclatureR101Table;
