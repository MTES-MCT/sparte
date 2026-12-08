import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useSubmitFeedbackMutation, useGetAntispamTokenQuery } from '@services/api';
import Feedback from './Feedback';

jest.mock('@services/api', () => ({
    useSubmitFeedbackMutation: jest.fn(),
    useGetAntispamTokenQuery: jest.fn(),
}));

const submit = jest.fn();
const context = { pageName: 'Synthèse', landType: 'COMM', landId: '69123', landName: 'Lyon' };

beforeEach(() => {
    submit.mockReset();
    submit.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    (useSubmitFeedbackMutation as jest.Mock).mockReturnValue([submit, { isLoading: false }]);
    (useGetAntispamTokenQuery as jest.Mock).mockReturnValue({ data: { token: 'jeton' }, refetch: jest.fn() });
});

const setup = () => {
    const user = userEvent.setup();
    render(
        <MemoryRouter>
            <Feedback context={context} />
        </MemoryRouter>,
    );
    return { user };
};

describe('Feedback : bloc de satisfaction aux composants du DSFR', () => {
    it('propose la note en groupe de boutons radio DSFR, de 1 à 5 sur 5', () => {
        setup();

        const group = screen.getByRole('group', { name: 'Note' });
        expect(group).toHaveClass('fr-fieldset');
        RATINGS_NAMES.forEach((name) => expect(screen.getByRole('radio', { name })).toBeInTheDocument());
        expect(screen.queryByRole('button', { name: /étoile/ })).toBeNull();
    });

    it('se parcourt aux flèches du clavier entre les valeurs', async () => {
        const { user } = setup();

        await user.click(screen.getByRole('radio', { name: '1 sur 5' }));
        await user.keyboard('{ArrowRight}{ArrowRight}');

        expect(screen.getByRole('radio', { name: '3 sur 5' })).toBeChecked();
        expect(screen.getByRole('radio', { name: '3 sur 5' })).toHaveFocus();
    });

    it('étiquette visiblement le commentaire, sans texte indicatif seul', () => {
        setup();

        const textarea = screen.getByRole('textbox', { name: 'Un commentaire ? Une suggestion ? (facultatif)' });
        expect(textarea).not.toHaveAttribute('placeholder');
    });

    it("garde le bouton Envoyer actif et signale l'absence de note sur le groupe", async () => {
        const { user } = setup();
        const send = screen.getByRole('button', { name: 'Envoyer' });
        expect(send).toBeEnabled();

        await user.click(send);

        expect(submit).not.toHaveBeenCalled();
        const group = screen.getByRole('group', { name: /Note/ });
        expect(group).toHaveClass('fr-fieldset--error');
        expect(group).toHaveAccessibleName("Note Choisissez une note avant d'envoyer votre avis.");
        expect(screen.getByRole('radio', { name: '1 sur 5' })).toHaveFocus();

        await user.click(screen.getByRole('radio', { name: '4 sur 5' }));
        expect(screen.getByRole('group', { name: 'Note' })).not.toHaveClass('fr-fieldset--error');
    });

    it('envoie les mêmes données et affiche la confirmation', async () => {
        const { user } = setup();

        await user.click(screen.getByRole('radio', { name: '4 sur 5' }));
        await user.type(screen.getByRole('textbox'), 'Très clair');
        await user.click(screen.getByRole('button', { name: 'Envoyer' }));

        expect(submit).toHaveBeenCalledWith(expect.objectContaining({
            rating: 4,
            comment: 'Très clair',
            land_type: 'COMM',
            land_id: '69123',
            land_name: 'Lyon',
            page_name: 'Synthèse',
            _token: 'jeton',
        }));
        expect(await screen.findByRole('heading', { level: 2, name: 'Votre avis a bien été envoyé !' })).toBeInTheDocument();
    });
});

const RATINGS_NAMES = ['1 sur 5', '2 sur 5', '3 sur 5', '4 sur 5', '5 sur 5'];
