import React from 'react';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import NomenclatureR101Table from './NomenclatureR101Table';

describe("NomenclatureR101Table : annexe de l'article R. 101-1 en vrai tableau", () => {
    it('donne les dix catégories, leurs deux groupes et leur seuil', () => {
        render(<NomenclatureR101Table />);

        const table = screen.getByRole('table', { name: /Annexe de l'article R\. 101-1/ });
        const rows = within(table).getAllByRole('row').slice(1);
        expect(rows).toHaveLength(10);
        rows.forEach((row, index) => {
            expect(row).toHaveTextContent(`${index + 1}° Surfaces`);
            expect(row).toHaveTextContent(index === 0 ? 'égal à 50 m²' : 'égal à 2 500 m²');
        });

        const groups = Array.from(table.querySelectorAll('th[scope="rowgroup"]')).map((th) => th.textContent);
        expect(groups).toEqual(['Surfaces artificialisées', 'Surfaces non artificialisées']);
    });
});
