import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BivariateLegend } from './BivariateLegend';

const colorGrid = [
    ['#111111', '#222222', '#333333'],
    ['#444444', '#555555', '#666666'],
    ['#777777', '#888888', '#999999'],
];

describe('BivariateLegend', () => {
    it('donne au clavier le détail affiché au survol, chaque case portant un nom (RGAA 7.3, 3.1)', async () => {
        const user = userEvent.setup();
        render(
            <BivariateLegend
                colorGrid={colorGrid}
                consoLabel="Consommation d'ENAF"
                consoRanges={['[0, 1]', ']1, 2]', ']2, 3]']}
                indicName="Évolution de la population"
                indicUnit="%"
                indicRanges={['[−1, 0]', ']0, 1]', ']1, 2]']}
                indicQualif={['évolution faible', 'évolution moyenne', 'évolution forte']}
                adjectives={{ faible: 'faible', moyen: 'moyenne', fort: 'forte' }}
                childLandTypeLabel="communes"
            />,
        );
        const cells = screen.getAllByRole('button');
        expect(cells).toHaveLength(9);
        const names = cells.map((cell) => cell.getAttribute('aria-label'));
        expect(new Set(names).size).toBe(9);
        expect(screen.getByText(/Survolez ou sélectionnez une case/)).toBeInTheDocument();

        await user.tab();

        expect(cells[0]).toHaveFocus();
        expect(screen.queryByText(/Survolez ou sélectionnez une case/)).toBeNull();
        expect(screen.getByText('[0, 1] %')).toBeInTheDocument();
    });
});
