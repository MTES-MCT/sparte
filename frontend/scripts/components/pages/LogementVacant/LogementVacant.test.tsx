import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LandDetailResultType, LogementVacantStatusEnum } from '@services/types/land';
import LogementVacant from './index';
import { ZLV_ARTICLE_URL } from './links';

/**
 * Les graphiques sont remplacés par une doublure : seuls leur identifiant, leurs sources
 * et le texte qui les accompagne comptent ici, pas le rendu Highcharts ni l'appel réseau.
 */
jest.mock('@components/charts/GenericChart', () => ({
    __esModule: true,
    default: ({ id, sources, children }: { id: string; sources?: string[]; children?: React.ReactNode }) => (
        <div data-testid={`chart-${id}`} data-sources={(sources ?? []).join(',')}>
            {children}
        </div>
    ),
}));
jest.mock('@images/logo_ZLV.png', () => 'logo_ZLV.png');
/** La tuile du DSFR est un module ES que Jest ne sait pas lire : doublure minimale. */
jest.mock('@codegouvfr/react-dsfr/Tile', () => ({
    __esModule: true,
    default: ({ title, desc, linkProps }: { title: string; desc: string; linkProps: { href: string } }) => (
        <div>
            <a href={linkProps.href}>{title}</a>
            <p>{desc}</p>
        </div>
    ),
}));

const buildLandData = (overrides: Partial<LandDetailResultType> = {}) =>
    ({
        land_id: '01',
        land_type: 'DEPART',
        name: 'Ain',
        child_land_types: ['EPCI', 'COMM'],
        has_logements_vacants_prive: true,
        has_logements_vacants_social: true,
        logements_vacants_status: LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE,
        logements_vacants_status_details: {
            logements_parc_prive: 293837,
            logements_vacants_parc_prive: 10877,
            logements_parc_social: 49646,
            logements_vacants_parc_social: 561,
            logements_parc_general: 343483,
            logements_vacants_parc_general: 11438,
            logements_vacants_parc_general_percent: 3.33,
            logements_vacants_parc_prive_percent: 3.7,
            logements_vacants_parc_social_percent: 1.13,
            logements_vacants_parc_prive_on_parc_general_percent: 3.17,
            logements_vacants_parc_social_on_parc_general_percent: 0.16,
        },
        ...overrides,
    }) as unknown as LandDetailResultType;

const renderPage = (overrides: Partial<LandDetailResultType> = {}) =>
    render(
        <MemoryRouter>
            <LogementVacant landData={buildLandData(overrides)} />
        </MemoryRouter>,
    );

describe('LogementVacant', () => {
    /**
     * Zéro Logement Vacant : « L'évolution de la vacance d'une année sur l'autre est
     * difficilement réalisable en raison de ruptures statistiques entre les derniers
     * millésimes » de LOVAC. La page ne présente donc plus le parc privé année par année.
     */
    describe('no annual follow-up of LOVAC data', () => {
        it('keeps a single annual chart, fed by the social housing source only', () => {
            renderPage();

            expect(screen.queryByTestId('chart-logement_vacant_conso_progression_chart')).toBeNull();
            expect(screen.getByTestId('chart-logement_vacant_taux_progression_chart')).toHaveAttribute(
                'data-sources',
                'rpls',
            );
            expect(
                screen.getByRole('heading', {
                    name: 'Évolution du taux de vacance dans le parc des bailleurs sociaux',
                }),
            ).toBeInTheDocument();
            expect(screen.queryByRole('heading', { name: /consommation/i })).toBeNull();
        });

        it('explains why, quoting Zéro Logement Vacant and linking to its article', () => {
            renderPage();

            expect(screen.getByText('Pas de suivi annuel avec les données LOVAC.')).toBeInTheDocument();
            expect(
                screen.getByText(
                    /« l'évolution de la vacance d'une année sur l'autre est difficilement réalisable en raison de ruptures statistiques entre les derniers millésimes »/,
                ),
            ).toBeInTheDocument();
            expect(screen.getByRole('link', { name: "Lire l'article de Zéro Logement Vacant" })).toHaveAttribute(
                'href',
                ZLV_ARTICLE_URL,
            );
        });

        it('names the vintage of each source next to its figure', () => {
            renderPage();

            expect(screen.getByText('Millésime LOVAC')).toBeInTheDocument();
            expect(screen.getByText('Millésime RPLS')).toBeInTheDocument();
            expect(screen.queryByText('Année')).toBeNull();
            expect(screen.getAllByText('2024')).toHaveLength(2);
        });

        it('hides the social housing trend when the territory has no social housing data', () => {
            renderPage({ has_logements_vacants_social: false });

            expect(screen.queryByTestId('chart-logement_vacant_taux_progression_chart')).toBeNull();
        });

        it('does not mention the LOVAC vintage when private housing data are unavailable', () => {
            renderPage({ has_logements_vacants_prive: false });

            expect(screen.queryByText('Pas de suivi annuel avec les données LOVAC.')).toBeNull();
        });
    });
});
