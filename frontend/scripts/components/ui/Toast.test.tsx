import React from 'react';
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import { ToastContainer, showErrorToast } from './Toast';

describe('Toast : alerte DSFR', () => {
    it("affiche une alerte DSFR avec le bouton « Masquer le message »", async () => {
        render(<ToastContainer />);

        act(() => { showErrorToast('Erreur', 'Une erreur est survenue'); });

        expect(await screen.findByText('Erreur')).toBeInTheDocument();
        expect(screen.getByText('Erreur').closest('.fr-alert')).toHaveClass('fr-alert--error');
        expect(screen.getByRole('button', { name: 'Masquer le message' })).toHaveClass('fr-btn--close');
    });
});
