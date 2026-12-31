import React from 'react';
import styled from 'styled-components';
import { formatNumber } from '@utils/formatUtils';
import type { StatCategory } from '../../types/layer';

interface StatsBarProps {
    categories: StatCategory[];
}

const StatsContainer = styled.div`
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    background-color: var(--background-default-grey);
    display: flex;
    flex-direction: row;
    width: 100%;
    height: 18px;
    overflow: hidden;
    z-index: 4;
`;

const StatSegment = styled.div<{ $percent: number; $color: string }>`
    width: ${(props) => props.$percent}%;
    background-color: ${(props) => props.$color};
`;

const LegendList = styled.ul`
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
`;

const LegendItem = styled.li`
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0;
`;

const LegendSquare = styled.span<{ $color: string }>`
    flex-shrink: 0;
    width: 0.75rem;
    height: 0.75rem;
    border: 1px solid var(--border-default-grey);
    background-color: ${(props) => props.$color};
`;

const getVisibleCategories = (categories: StatCategory[]) => categories.filter((category) => category.percent > 0);

/** Barre de répartition en bas de la carte : couleurs seules, la légende sous la carte en donne le texte. */
export const StatsBar: React.FC<StatsBarProps> = ({ categories }) => {
    const visibleCategories = getVisibleCategories(categories);
    if (visibleCategories.length === 0) return null;

    return (
        <StatsContainer aria-hidden="true">
            {visibleCategories.map((category) => (
                <StatSegment key={category.code} $percent={category.percent} $color={category.color} />
            ))}
        </StatsContainer>
    );
};

/** Légende de la barre : intitulé et part de chaque catégorie, en texte (RGAA 1.1, 3.1). */
export const StatsLegend: React.FC<StatsBarProps> = ({ categories }) => {
    const visibleCategories = getVisibleCategories(categories);
    if (visibleCategories.length === 0) return null;

    return (
        <div className="fr-mt-1w">
            <p className="fr-text--xs fr-mb-1v">Répartition des surfaces dans la partie visible de la carte :</p>
            <LegendList>
                {visibleCategories.map((category) => (
                    <LegendItem key={category.code} className="fr-text--xs fr-mb-0">
                        <LegendSquare $color={category.color} aria-hidden="true" />
                        <span>{category.label} : {formatNumber({ number: category.percent, decimals: 1 })} %</span>
                    </LegendItem>
                ))}
            </LegendList>
        </div>
    );
};
