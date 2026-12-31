import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Drawer from './Drawer';

const DrawerExample: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
        <>
            <button type="button" onClick={() => setIsOpen(true)}>Ouvrir la définition</button>
            <Drawer isOpen={isOpen} title="Définition" onClose={() => setIsOpen(false)}>
                <a href="/aide">Lien du panneau</a>
            </Drawer>
        </>
    );
};

/** Le panneau suit le modèle de la modale : focus à l'ouverture, piège, Échap, retour au déclencheur (RGAA 7.1, 12.8). */
describe('Drawer', () => {
    let getClientRects: jest.SpyInstance;

    beforeEach(() => {
        // jsdom ne calcule pas la mise en page : tous les éléments sont tenus pour visibles
        getClientRects = jest.spyOn(Element.prototype, 'getClientRects')
            .mockReturnValue([{}] as unknown as DOMRectList);
    });

    afterEach(() => getClientRects.mockRestore());

    const openWithKeyboard = async () => {
        const user = userEvent.setup();
        render(<DrawerExample />);
        await user.tab();
        await user.keyboard('{Enter}');
        return user;
    };

    it('place le focus sur « Fermer » à l\'ouverture et nomme la fenêtre par son titre', async () => {
        await openWithKeyboard();

        expect(screen.getByRole('dialog', { name: 'Définition' })).toHaveAttribute('aria-modal', 'true');
        expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
    });

    it('garde le focus dans la fenêtre à la tabulation, dans les deux sens', async () => {
        const user = await openWithKeyboard();

        await user.tab();
        expect(screen.getByRole('link', { name: 'Lien du panneau' })).toHaveFocus();
        await user.tab();
        expect(screen.getByRole('button', { name: 'Fermer' })).toHaveFocus();
        await user.tab({ shift: true });
        expect(screen.getByRole('link', { name: 'Lien du panneau' })).toHaveFocus();
    });

    it('se ferme avec Échap et rend le focus au bouton d\'ouverture', async () => {
        const user = await openWithKeyboard();

        await user.keyboard('{Escape}');

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('button', { name: 'Ouvrir la définition' })).toHaveFocus();
    });
});
