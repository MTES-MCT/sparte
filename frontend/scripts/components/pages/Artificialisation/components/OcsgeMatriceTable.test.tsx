import React from 'react';
import { render, screen } from '@testing-library/react';
import { isArtificialise, OcsgeMatriceTable } from './OcsgeMatriceTable';

describe('OcsgeMatriceTable', () => {
    it('restitue la matrice en texte, oui ou non dans chaque case (RGAA 1.8, 5.7)', () => {
        render(<OcsgeMatriceTable />);

        const cells = screen.getAllByRole('cell');
        expect(cells).toHaveLength(screen.getAllByRole('rowheader').length * (screen.getAllByRole('columnheader').length - 1));
        cells.forEach((cell) => expect(cell).toHaveTextContent(/^(Oui|Non)$/));
    });

    it('suit la définition publiée de l\'artificialisation', () => {
        expect(isArtificialise('CS1.1.1.1', 'US2')).toBe(true); // zone bâtie
        expect(isArtificialise('CS1.1.2.1', 'US1.3')).toBe(false); // carrière
        expect(isArtificialise('CS2.1.1.1', 'US1.2')).toBe(false); // forêt
        expect(isArtificialise('CS2.2.1', 'US5')).toBe(true); // jardin d'habitation
        expect(isArtificialise('CS2.2.1', 'US1.1')).toBe(false); // prairie agricole
        expect(isArtificialise('CS2.2.1', 'US6.2')).toBe(true); // terrain abandonné
    });
});
