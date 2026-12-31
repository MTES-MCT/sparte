import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LandDetailResultType } from '@services/types/land';
import { TrajectoiresProvider, useTrajectoiresContext } from '../context/TrajectoiresContext';
import { TrajectoiresCustomTargetModal } from './TrajectoiresCustomTargetModal';

const mockUpdateTarget2031 = jest.fn();
const mockCurrentUser = { data: { is_authenticated: true, groups: [] as string[] } };

jest.mock('@services/api', () => ({
    useUpdatePreferenceTarget2031Mutation: () => [mockUpdateTarget2031, { isLoading: false }],
    useGetCurrentUserQuery: () => mockCurrentUser,
}));

jest.mock('@hooks/useAuthGuard', () => ({
    useAuthGuard: () => ({ guardedAction: (action: () => void) => action() }),
}));

const landData = {
    land_id: '12345',
    land_type: 'COMM',
    land_type_slug: 'commune',
    slug: 'ma-commune',
    name: 'Ma commune',
    conso_details: { conso_2011_2020: 200, annual_conso_since_2021: 8, conso_since_2021: 24 },
    territorialisation: null,
} as unknown as LandDetailResultType;

const OpenModalButton = () => {
    const { openModal, allowedConsoCustom } = useTrajectoiresContext();
    return (
        <>
            <button type="button" onClick={openModal}>Ouvrir</button>
            <output aria-label="Consommation personnalisée">{allowedConsoCustom}</output>
        </>
    );
};

const renderModal = async (
    target2031: number | null = null,
    target2031Hectares: number | null = null,
    data: LandDetailResultType = landData,
) => {
    render(
        <TrajectoiresProvider
            landData={data}
            preference={{ target_2031: target2031, target_2031_hectares: target2031Hectares } as never}
        >
            <OpenModalButton />
            <TrajectoiresCustomTargetModal />
        </TrajectoiresProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir' }));
};

describe('TrajectoiresCustomTargetModal', () => {
    beforeEach(() => {
        mockUpdateTarget2031.mockReset();
    });

    it("s'ouvre en % et affiche l'équivalent en hectares", async () => {
        await renderModal(40);

        expect(screen.getByRole('button', { name: 'En %' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByLabelText('Taux de réduction')).toHaveValue(40);
        expect(screen.getByText(/Soit 120 ha de consommation d'espaces autorisés/)).toBeInTheDocument();
    });

    it("convertit la saisie au changement d'unité et montre l'équivalent en %", async () => {
        await renderModal(40);

        await userEvent.click(screen.getByRole('button', { name: 'En hectares' }));

        const input = screen.getByLabelText('Consommation maximale autorisée 2021-2030');
        expect(input).toHaveValue(120);
        expect(screen.getByText('ha')).toBeInTheDocument();

        await userEvent.clear(input);
        await userEvent.type(input, '57');
        expect(screen.getByText(/Soit une réduction de 71,5 %/)).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'En %' }));
        expect(screen.getByLabelText('Taux de réduction')).toHaveValue(71.5);
    });

    it('enregistre un objectif saisi en hectares avec son équivalent en %', async () => {
        await renderModal();

        await userEvent.click(screen.getByRole('button', { name: 'En hectares' }));
        await userEvent.type(screen.getByLabelText('Consommation maximale autorisée 2021-2030'), '50');
        await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

        expect(mockUpdateTarget2031).toHaveBeenCalledWith({
            land_type: 'COMM',
            land_id: '12345',
            target_2031: 75,
            target_2031_hectares: 50,
        });
    });

    it("n'envoie pas d'hectares pour un objectif saisi en %", async () => {
        await renderModal(null, 50);

        await userEvent.click(screen.getByRole('button', { name: 'En %' }));
        const input = screen.getByLabelText('Taux de réduction');
        await userEvent.clear(input);
        await userEvent.type(input, '60');
        await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

        expect(mockUpdateTarget2031).toHaveBeenCalledWith({ land_type: 'COMM', land_id: '12345', target_2031: 60 });
    });

    it('se rouvre en hectares avec la valeur saisie', async () => {
        await renderModal(75, 50);

        expect(screen.getByRole('button', { name: 'En hectares' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByLabelText('Consommation maximale autorisée 2021-2030')).toHaveValue(50);
    });

    it('garde les hectares saisis même avec un taux enregistré arrondi', async () => {
        const revised = {
            ...landData,
            conso_details: { ...landData.conso_details, conso_2011_2020: 460 },
        } as LandDetailResultType;
        await renderModal(73, 123, revised);

        const value = Number(screen.getByLabelText('Consommation personnalisée').textContent);
        expect(value).toBeCloseTo(123, 9);
    });

    it('revient au taux enregistré si la consommation 2011-2020 révisée est inférieure aux hectares saisis', async () => {
        const revised = {
            ...landData,
            conso_details: { ...landData.conso_details, conso_2011_2020: 100 },
        } as LandDetailResultType;
        await renderModal(73, 123, revised);

        const value = Number(screen.getByLabelText('Consommation personnalisée').textContent);
        expect(value).toBeCloseTo(27, 9);
    });

    it("n'enregistre pas une consommation supérieure à celle de 2011-2020", async () => {
        await renderModal();

        await userEvent.click(screen.getByRole('button', { name: 'En hectares' }));
        await userEvent.type(screen.getByLabelText('Consommation maximale autorisée 2021-2030'), '250');
        await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

        expect(mockUpdateTarget2031).not.toHaveBeenCalled();
    });
});
