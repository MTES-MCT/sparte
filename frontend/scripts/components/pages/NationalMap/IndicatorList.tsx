import React, { Ref, useEffect, useRef } from 'react';
import styled from 'styled-components';
import { theme } from '@theme';
import Button from '@components/ui/Button';
import StandInNotice from './components/StandInNotice';
import { mapNameOf } from './domain/mapName';
import type { View } from './domain/viewProfile';
import { Indicator, menuLinesOf } from './indicators';
import { MENU_ACTIVE_BORDER, MENU_ACTIVE_COLOR, MENU_COLOR, MENU_LINE_COLOR, TOUCH_MENU, TOUCH_TARGET_HEIGHT } from './layoutStyles';

// Sous-menu d'une rubrique, dans le style des sous-menus du menu latéral des diagnostics :
// filet à gauche, entrée active en violet avec un filet à droite. Les lignes sont serrées : une
// carte par ligne de texte, pour que la rubrique entière se lise sans défiler.

const SubList = styled.ul`
    list-style: none;
    margin: 0 0 0.25rem 1.35rem;
    padding: 0 0 0 0.1rem;
    border-left: 1px solid ${MENU_LINE_COLOR};

    /* Sans l'espace que le système de design laisse sous chaque élément de liste : les lignes se
       touchent, et toute leur hauteur est cliquable */
    > li {
        padding-bottom: 0;
    }
`;

const Item = styled.label<{ $active: boolean }>`
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.4rem 0.5rem 0.4rem 0.6rem;
    font-size: 0.82rem;
    font-weight: ${theme.fontWeight.medium};
    line-height: 1.35;
    color: ${({ $active }) => ($active ? MENU_ACTIVE_COLOR : MENU_COLOR)};
    border-right: 4px solid ${({ $active }) => ($active ? MENU_ACTIVE_BORDER : 'transparent')};
    cursor: pointer;
    transition: color 0.2s ease, border-color 0.3s ease;

    &:hover {
        color: ${MENU_ACTIVE_COLOR};
    }

    input {
        flex-shrink: 0;
        margin: 0.15rem 0 0;
        accent-color: ${MENU_ACTIVE_COLOR};
    }

    @media ${TOUCH_MENU} {
        align-items: center;
        min-height: ${TOUCH_TARGET_HEIGHT};

        input {
            margin: 0;
        }
    }
`;

const Text = styled.span`
    flex: 1;
    min-width: 0;
`;

// Sous le libellé de la ligne choisie, ce qu'il faut savoir pour lire la carte
const Note = styled.span`
    display: block;
    margin-top: 0.2rem;
    font-size: ${theme.fontSize.xs};
    font-weight: ${theme.fontWeight.normal};
    line-height: 1.45;
    color: ${theme.colors.textLight};
`;

// Choix posé sous la ligne d'une famille de cartes, à l'aplomb de son libellé
const Choice = styled.div`
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0 0.5rem 0.4rem 1.95rem;
`;

const ChoiceTitle = styled.span`
    font-size: ${theme.fontSize.xs};
    font-weight: ${theme.fontWeight.semibold};
    line-height: 1.3;
    color: ${theme.colors.textMuted};
`;

const ChoiceButtons = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;

    @media ${TOUCH_MENU} {
        gap: 0.4rem;
    }
`;

// Bouton d'une carte de la famille : plus serré que les boutons de la page, pour que le choix
// tienne en peu de lignes sous la sienne
const ChoiceButton = styled(Button)`
    padding: 0.1rem 0.5rem;
    line-height: 1.25rem;

    @media ${TOUCH_MENU} {
        min-height: 2.25rem;
        padding: 0.25rem 0.75rem;
    }
`;

interface RowProps {
    // Carte que la ligne affiche : celle de la ligne, ou celle de sa famille qui est choisie
    indicator: Indicator;
    // Libellé de la ligne
    label: string;
    // Libellé complet de la carte, donné au survol et aux lecteurs d'écran quand la ligne l'abrège
    fullLabel?: string;
    // Ce que la ligne choisie dit sous son libellé
    note?: React.ReactNode;
    active: boolean;
    name: string;
    onChange: () => void;
    // Ce qui suit la ligne, hors de son libellé cliquable
    children?: React.ReactNode;
    lineRef?: Ref<HTMLLIElement>;
}

// Le libellé complet est porté par la ligne, pour le survol, et par le bouton radio, dont il est
// la description pour les lecteurs d'écran
const Row: React.FC<RowProps> = ({ indicator, label, fullLabel, note, active, name, onChange, children, lineRef }) => (
    <li ref={lineRef}>
        <Item $active={active} title={fullLabel}>
            <input type="radio" name={name} value={indicator.id} checked={active} onChange={onChange} title={fullLabel} />
            <Text>
                {label}
                {note && <Note>{note}</Note>}
            </Text>
        </Item>
        {children}
    </li>
);

// Pastille de la couleur d'une carte dans son bouton, comme sur les boutons de destination de la
// page Consommation ; son liseré la détache du fond du bouton, clair ou sombre quand il est choisi
const ChoiceDot = styled.span<{ $color: string; $onDark: boolean }>`
    flex: none;
    width: 0.625rem;
    height: 0.625rem;
    border: 1px solid ${({ $onDark }) => ($onDark ? '#ffffff' : theme.colors.border)};
    border-radius: 50%;
    background: ${({ $color }) => $color};
`;

interface LineChoiceProps {
    // Cartes entre lesquelles choisir, et celle qui est affichée
    choices: Indicator[];
    selected: string;
    onChange: (id: string) => void;
}

// Boutons à choix unique des cartes d'une même ligne, comme ceux de la maille
const LineChoice: React.FC<LineChoiceProps> = ({ choices, selected, onChange }) => {
    const { title } = choices[0].menuChoice;
    return (
        <Choice role="group" aria-label={title}>
            <ChoiceTitle aria-hidden="true">{title}</ChoiceTitle>
            <ChoiceButtons>
                {choices.map(({ id, menuChoice }) => (
                    <ChoiceButton key={id} type="button" size="sm" variant={id === selected ? 'primary' : 'secondary'} aria-pressed={id === selected} onClick={() => onChange(id)}>
                        {menuChoice.color && <ChoiceDot $color={menuChoice.color} $onDark={id === selected} aria-hidden="true" />}
                        {menuChoice.option}
                    </ChoiceButton>
                ))}
            </ChoiceButtons>
        </Choice>
    );
};

interface IndicatorListProps {
    // Identifiant du sous-menu, référencé par le bouton de la rubrique (aria-controls)
    id?: string;
    name: string;
    indicators: Indicator[];
    // Indicateur cartographique affiché (choix unique)
    selected: string;
    // Zone et maille demandées : la ligne choisie dit ce que la carte y dessine
    view: View;
    // Une ligne est choisie : appelé avec l'identifiant de sa carte, ou de la première de sa famille
    onLineChange: (id: string) => void;
    // Une carte est choisie parmi celles de la ligne sélectionnée
    onChange: (id: string) => void;
}

// Les cartes (simples ou bivariées) sont exclusives ; leurs graphiques complémentaires les
// accompagnent toujours, dans la colonne de la carte, et ne se choisissent pas ici.
// Chaque ligne porte le libellé court de sa carte : sa description est dans le volet d'information
// de la rubrique, et son libellé complet en titre de la légende.
// Les cartes d'une même famille (les destinations du carroyage) tiennent sur une ligne : le choix
// entre elles n'apparaît que sous la ligne sélectionnée, pour ne pas allonger la liste.
const IndicatorList: React.FC<IndicatorListProps> = ({ id, name, indicators, selected, view, onLineChange, onChange }) => {
    const maps = indicators.filter((i) => i.type !== 'chart');

    // La ligne qui vient d'être choisie reste entière dans la fenêtre du menu : son choix de
    // destination ou sa note peuvent la pousser dessous. Pas à l'ouverture, où le menu se lit
    // depuis le haut.
    const selectedLine = useRef<HTMLLIElement>(null);
    const opened = useRef(false);
    useEffect(() => {
        if (opened.current) selectedLine.current?.scrollIntoView?.({ block: 'nearest' });
        opened.current = true;
    }, [selected]);

    return (
        <SubList id={id} aria-label="Cartes">
            {menuLinesOf(maps).map(({ head, choices }) => {
                // La ligne affiche la carte choisie de sa famille, sous le libellé de la première
                const shown = choices.find((choice) => choice.id === selected) ?? head;
                const active = shown.id === selected;
                // Sur une vue qui dessine autre chose que la carte de la ligne (toutes les communes du
                // pays pour une carte en hectares), la ligne choisie le dit sous son libellé
                const drawn = active ? mapNameOf(view, shown) : null;
                return (
                    <Row
                        key={head.id}
                        indicator={shown}
                        label={head.menuLabel ?? head.label}
                        fullLabel={head.menuLabel ? head.label : undefined}
                        note={drawn?.standIn ? <StandInNotice name={drawn} /> : undefined}
                        active={active}
                        name={`${name}-map`}
                        onChange={() => onLineChange(head.id)}
                        lineRef={active ? selectedLine : undefined}
                    >
                        {active && choices.length > 0 && <LineChoice choices={choices} selected={selected} onChange={onChange} />}
                    </Row>
                );
            })}
        </SubList>
    );
};

export default IndicatorList;
