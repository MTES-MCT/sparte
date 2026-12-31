import React from 'react';
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import AuthRequiredModal, { showAuthRequiredModal } from './AuthRequiredModal';


describe('AuthRequiredModal : « Connexion requise » en modale DSFR', () => {
    const disclose = jest.fn();

    beforeEach(() => {
        disclose.mockReset();
        // JavaScript du DSFR (window.dsfr) absent de jsdom : doublure de l'ouverture de la modale
        (window as unknown as { dsfr: unknown }).dsfr = jest.fn(() => ({ modal: { disclose } }));
        jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => { cb(0); return 0; });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("ouvre la modale avec le message de l'action et les liens de connexion et d'inscription", () => {
        render(<AuthRequiredModal />);

        act(() => { showAuthRequiredModal('Connectez-vous pour créer et enregistrer des rapports.', '/diagnostic/commune/69123-lyon/telechargements'); });

        expect(disclose).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('dialog', { hidden: true })).toHaveAttribute('id', 'connexion-requise');
        expect(screen.getByText('Connexion requise')).toBeInTheDocument();
        expect(screen.getByText('Connectez-vous pour créer et enregistrer des rapports.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Se connecter', hidden: true }))
            .toHaveAttribute('href', '/users/signin/?next=%2Fdiagnostic%2Fcommune%2F69123-lyon%2Ftelechargements');
        expect(screen.getByRole('link', { name: 'Créer un compte', hidden: true }))
            .toHaveAttribute('href', '/users/signup/?next=%2Fdiagnostic%2Fcommune%2F69123-lyon%2Ftelechargements');
    });

    it('revient par défaut à la page courante après connexion', () => {
        render(<AuthRequiredModal />);

        act(() => { showAuthRequiredModal(); });

        expect(screen.getByText('Connectez-vous pour effectuer cette action')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Se connecter', hidden: true }))
            .toHaveAttribute('href', `/users/signin/?next=${encodeURIComponent(window.location.pathname)}`);
    });
});
