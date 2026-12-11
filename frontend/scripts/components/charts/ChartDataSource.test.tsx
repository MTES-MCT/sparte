import React from 'react';
import { render, screen } from '@testing-library/react';
import ChartDataSource from './ChartDataSource';

/**
 * Les notes de source sont du HTML écrit à la main : ces tests vérifient qu'il est bien
 * formé (le lien existe) et que les deux sources de la vacance sont décrites séparément.
 */
describe('ChartDataSource', () => {
    it('describes LOVAC as Zéro Logement Vacant does and links to the open data', () => {
        const { container } = render(<ChartDataSource sources={['lovac']} displayMode="text" />);

        const text = container.textContent ?? '';
        expect(text).toContain(
            'produite chaque année par le Cerema à partir de sources fiscales et destinée à un usage opérationnel',
        );
        expect(text).toContain(
            'Seuls les logements vacants depuis plus de deux ans sont repris ici',
        );
        // Reformulé, sans citer Zéro Logement Vacant.
        expect(text).toContain(
            "des ruptures statistiques entre les derniers millésimes rendent difficile le suivi d'une année sur l'autre",
        );
        expect(text).not.toContain('difficilement réalisable');
        // Schéma du jeu LOVAC (data.gouv.fr) : millésime 2024 = situation au 01/01/2023.
        expect(text).toContain("Un millésime décrit la situation au 1er janvier de l'année précédente");
        expect(screen.getByRole('link', { name: 'Accéder aux données' })).toHaveAttribute(
            'href',
            'https://www.data.gouv.fr/datasets/61816c6e23197bb34835228e/',
        );
    });

    it('names who keeps the RPLS and which date a vintage describes', () => {
        const { container } = render(<ChartDataSource sources={['rpls']} displayMode="text" />);

        const text = container.textContent ?? '';
        expect(text).toContain('tenu par le service statistique du ministère de la Transition écologique (SDES)');
        expect(text).toContain("Un millésime décrit le parc au 1er janvier de l'année");
    });

    it('names the census vintages loaded in the application for the INSEE housing source', () => {
        const { container } = render(<ChartDataSource sources={['insee_logement']} displayMode="text" />);

        const text = container.textContent ?? '';
        expect(text).toContain('Recensements de la population de 2011, 2016 et 2022');
        expect(text).toContain('logements vacants recensés');
        expect(text).not.toContain('LOVAC');
    });

    it('shows one tag per source in tag mode', () => {
        render(<ChartDataSource sources={['lovac', 'rpls']} />);

        expect(screen.getByText('LOVAC')).toBeInTheDocument();
        expect(screen.getByText('RPLS')).toBeInTheDocument();
    });
});
