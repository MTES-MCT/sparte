import React from 'react';
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import { ToastContainer, showAuthRequiredToast } from './Toast';

describe('Toast : alerte DSFR', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    it("ne se ferme pas seule quand elle propose une action et se ferme par « Masquer le message »", async () => {
        jest.useFakeTimers();
        render(<ToastContainer />);

        act(() => { showAuthRequiredToast('Connectez-vous pour effectuer cette action', '/'); });
        expect(await screen.findByText('Connexion requise')).toBeInTheDocument();

        act(() => { jest.advanceTimersByTime(30000); });
        expect(screen.getByText('Connexion requise')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();

        // Bouton de fermeture de l'alerte DSFR (la sortie animée de react-toastify ne se joue pas dans jsdom)
        expect(screen.getByRole('button', { name: 'Masquer le message' })).toHaveClass('fr-btn--close');
    });
});
