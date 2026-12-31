import React, { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable } from './DataTable';

interface Friche {
    id: string;
    nom: string;
    surface: number;
}

const friches: Friche[] = [
    { id: '1', nom: 'Ancienne gare', surface: 12 },
    { id: '2', nom: 'Tannerie', surface: 3 },
];

const SortableTable: React.FC = () => {
    const [direction, setDirection] = useState<'asc' | 'desc' | undefined>();
    return (
        <DataTable
            data={friches}
            caption="Liste des friches"
            keyField="id"
            sortField={direction ? 'nom' : undefined}
            sortDirection={direction}
            onSort={() => setDirection((current) => (current === 'asc' ? 'desc' : 'asc'))}
            columns={[
                { key: 'nom', label: 'Nom', sortable: true, rowHeader: true },
                { key: 'surface', label: 'Surface', sortable: true },
            ]}
        />
    );
};

describe('DataTable', () => {
    it('se trie au clavier et annonce le sens du tri (RGAA 7.3)', async () => {
        const user = userEvent.setup();
        render(<SortableTable />);
        const header = screen.getByRole('columnheader', { name: /Nom/ });
        expect(header).toHaveAttribute('aria-sort', 'none');

        await user.tab(); // zone défilante du tableau
        expect(screen.getByRole('group', { name: 'Tableau : Liste des friches' })).toHaveFocus();
        await user.tab();
        expect(screen.getByRole('button', { name: 'Trier par nom' })).toHaveFocus();

        await user.keyboard('{Enter}');
        expect(header).toHaveAttribute('aria-sort', 'ascending');
        await user.keyboard(' ');
        expect(header).toHaveAttribute('aria-sort', 'descending');
        // une seule colonne triée à la fois
        expect(screen.getByRole('columnheader', { name: /Surface/ })).toHaveAttribute('aria-sort', 'none');
    });

    it('titre le tableau et relie chaque ligne à son en-tête (RGAA 5.4, 5.6, 5.7)', () => {
        render(<SortableTable />);

        const table = screen.getByRole('table', { name: 'Liste des friches' });
        const rowHeader = within(table).getByRole('rowheader', { name: 'Ancienne gare' });
        expect(rowHeader).toHaveAttribute('scope', 'row');
        screen.getAllByRole('columnheader').forEach((cell) => expect(cell).toHaveAttribute('scope', 'col'));
    });
});
