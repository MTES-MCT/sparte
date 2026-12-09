import React from 'react';
import styled from 'styled-components';
import { theme } from '@theme';
import IndicatorList from './IndicatorList';
import type { View } from './domain/viewProfile';
import type { Indicator } from './indicators';
import { MENU_ACTIVE_BORDER, MENU_ACTIVE_COLOR, MENU_COLOR, MENU_LINE_COLOR, TOUCH_MENU, TOUCH_TARGET_HEIGHT } from './layoutStyles';
import { LAYERS } from './domain/viewState';

// Rubriques de la carte, dans le style du menu latéral des diagnostics. Une seule rubrique
// est dépliée à la fois ; son sous-menu liste ses cartes.
// Le menu est serré : le titre d'une rubrique tient sur une ligne, après le chevron qui dit si
// elle est dépliée.
const Menu = styled.ul`
    list-style: none;
    margin: 0;
    padding: 0.25rem 0 0.5rem;
`;

const LayerItem = styled.li`
    margin-bottom: 0.125rem;
    padding-bottom: 0;
`;

const LayerRow = styled.div<{ $active: boolean }>`
    display: flex;
    align-items: center;
    border-right: 4px solid ${({ $active }) => ($active ? MENU_ACTIVE_BORDER : 'transparent')};
    transition: border-color 0.3s ease;
`;

const LayerButton = styled.button<{ $active: boolean }>`
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.75rem 0.4rem 1rem;
    font-family: inherit;
    font-size: 0.85rem;
    font-weight: ${theme.fontWeight.medium};
    line-height: 1.35;
    text-align: left;
    color: ${({ $active }) => ($active ? MENU_ACTIVE_COLOR : MENU_COLOR)};
    background: transparent;
    border: none;
    cursor: pointer;
    transition: color 0.2s ease;

    &:hover {
        color: ${MENU_ACTIVE_COLOR};
    }

    @media ${TOUCH_MENU} {
        min-height: ${TOUCH_TARGET_HEIGHT};
    }
`;

const LayerText = styled.span`
    flex: 1;
    min-width: 0;
`;

// En tête de ligne, à l'aplomb du filet du sous-menu : pointé vers la droite, puis vers le bas
// quand la rubrique est dépliée
const Chevron = styled.i<{ $open: boolean }>`
    flex-shrink: 0;
    font-size: 0.7rem;
    color: ${({ $open }) => ($open ? MENU_ACTIVE_COLOR : theme.colors.textMuted)};
    transition: transform 0.2s ease;
    transform: rotate(${({ $open }) => ($open ? '90deg' : '0deg')});
`;

const Placeholder = styled.p`
    margin: 0 0 0.25rem 1.35rem;
    padding: 0.4rem 0.5rem 0.4rem 0.6rem;
    border-left: 1px solid ${MENU_LINE_COLOR};
    font-size: 0.82rem;
    color: ${theme.colors.textMuted};
`;

interface LayerMenuProps {
    openLayer: string | null;
    onToggleLayer: (label: string) => void;
    // Indicateurs de la rubrique consommation, libellés déjà résolus
    indicators: Indicator[];
    selected: string;
    // Zone et maille demandées : le menu dit ce que chaque carte y dessine
    view: View;
    // Une ligne du menu est choisie : sa carte s'affiche, ou la dernière carte choisie de sa famille
    onSelectLine: (id: string) => void;
    // Une carte est choisie parmi celles de la ligne sélectionnée (destination du carroyage)
    onSelect: (id: string) => void;
    // Indicateurs des autres rubriques, par libellé de rubrique ; sans entrée, la rubrique est annoncée « à venir »
    layerIndicators?: Record<string, Indicator[]>;
}

const LayerMenu: React.FC<LayerMenuProps> = ({
    openLayer,
    onToggleLayer,
    indicators,
    selected,
    view,
    onSelectLine,
    onSelect,
    layerIndicators,
}) => {
    const indicatorsOf = (label: string): Indicator[] | undefined => (label === LAYERS[0] ? indicators : layerIndicators?.[label]);

    return (
        <Menu aria-label="Rubriques de la carte">
            {LAYERS.map((label, index) => {
                const isOpen = openLayer === label;
                const layerList = indicatorsOf(label);
                const contentId = `national-map-layer-${index}`;
                return (
                    <LayerItem key={label}>
                        <LayerRow $active={isOpen}>
                            <LayerButton type="button" $active={isOpen} aria-expanded={isOpen} aria-controls={contentId} onClick={() => onToggleLayer(label)}>
                                <Chevron className="bi bi-chevron-right" aria-hidden="true" $open={isOpen} />
                                <LayerText>{label}</LayerText>
                            </LayerButton>
                        </LayerRow>
                        {isOpen &&
                            (layerList ? (
                                <IndicatorList
                                    id={contentId}
                                    name={`layer-${index}-indicator`}
                                    indicators={layerList}
                                    selected={selected}
                                    view={view}
                                    onLineChange={onSelectLine}
                                    onChange={onSelect}
                                />
                            ) : (
                                <Placeholder id={contentId}>Chiffres clés et légende à venir.</Placeholder>
                            ))}
                    </LayerItem>
                );
            })}
        </Menu>
    );
};

export default LayerMenu;
