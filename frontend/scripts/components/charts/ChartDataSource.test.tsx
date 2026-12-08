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
            'Seuls les logements vacants depuis plus de deux ans, dits structurellement vacants, sont repris ici',
        );
        expect(text).toContain("l'évolution d'une année sur l'autre est difficilement réalisable");
        expect(screen.getByRole('link', { name: 'Accéder aux données' })).toHaveAttribute(
            'href',
            'https://www.data.gouv.fr/datasets/61816c6e23197bb34835228e/',
        );
    });

    it('names the census vintages loaded in the application for the INSEE housing source', () => {
        const { container } = render(<ChartDataSource sources={['insee_logement']} displayMode="text" />);

        const text = container.textContent ?? '';
        expect(text).toContain('Recensements de la population de 2011, 2016 et 2022');
        expect(text).toContain('logements vacants au sens du recensement');
        expect(text).not.toContain('LOVAC');
    });

    it('shows one tag per source in tag mode', () => {
        render(<ChartDataSource sources={['lovac', 'rpls']} />);

        expect(screen.getByText('LOVAC')).toBeInTheDocument();
        expect(screen.getByText('RPLS')).toBeInTheDocument();
    });
});
