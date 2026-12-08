import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useGetChartConfigQuery } from '@services/api';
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
/** Seule la description du recensement renvoyée avec le graphique est lue par la page. */
jest.mock('@services/api', () => ({
    useGetChartConfigQuery: jest.fn(),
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

/** Réponse du graphique du recensement : manière dont le territoire est recensé. */
const mockRecensement = (custom?: { echelle: string; millesimes?: string[]; has_data?: boolean }) =>
    (useGetChartConfigQuery as jest.Mock).mockReturnValue({
        data: custom && {
            highcharts_options: {
                custom: { millesimes: ['2011', '2016', '2022'], has_data: true, ...custom },
            },
        },
    });

describe('LogementVacant', () => {
    beforeEach(() => {
        mockRecensement({ echelle: 'regroupement_de_communes' });
    });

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

    /**
     * Zéro Logement Vacant : les données du recensement « permettent ainsi d'analyser
     * l'évolution de la vacance dans le temps long », sans être recommandées pour un usage
     * opérationnel, et leur définition du logement vacant n'est pas celle de LOVAC.
     */
    describe('long-term trend from the census (INSEE)', () => {
        it('shows the census in its own chart, with its own source, apart from LOVAC and RPLS', () => {
            renderPage();

            expect(
                screen.getByRole('heading', {
                    name: 'Évolution de long terme : le recensement de la population (INSEE)',
                }),
            ).toBeInTheDocument();
            expect(screen.getByTestId('chart-dc_logement_vacant')).toHaveAttribute('data-sources', 'insee_logement');
            expect(useGetChartConfigQuery).toHaveBeenCalledWith({
                id: 'dc_logement_vacant',
                land_id: '01',
                land_type: 'DEPART',
            });
        });

        it('says what each source is for and that their definitions differ', () => {
            renderPage();

            expect(screen.getByText(/« d'analyser l'évolution de la vacance dans le temps long »/)).toBeInTheDocument();
            expect(screen.getByText(/pas recommandée pour un usage opérationnel/)).toBeInTheDocument();
            expect(screen.getByText(/Le recensement ne définit pas le logement vacant comme LOVAC/)).toBeInTheDocument();
            expect(
                screen.getByText(/ces chiffres ne se comparent pas à ceux de la vacance structurelle/),
            ).toBeInTheDocument();
        });

        it.each([
            [
                'commune_moins_de_10000',
                'Commune de moins de 10 000 habitants.',
                /Ain comptait moins de 10 000 habitants aux recensements de 2011, 2016 et 2022\. .*porte sur toute la population, à raison d'une commune sur cinq chaque année/,
            ],
            [
                'commune_plus_de_10000',
                "Commune de plus de 10 000 habitants : données construites à partir d'un échantillon.",
                /Ain comptait plus de 10 000 habitants aux recensements de 2011, 2016 et 2022\. .*il en résulte une marge d'incertitude/,
            ],
            [
                'commune_seuil_franchi',
                "Commune passée de part et d'autre du seuil de 10 000 habitants.",
                /La méthode peut donc avoir changé d'un recensement à l'autre/,
            ],
            [
                'commune_population_inconnue',
                'Méthode de recensement selon la taille de la commune.',
                /dans celles de plus de 10 000 habitants, les données sont construites à partir d'un échantillon/,
            ],
            [
                'regroupement_de_communes',
                'Territoire regroupant plusieurs communes.',
                /Les chiffres affichés pour Ain additionnent ceux de ses communes/,
            ],
        ])('adapts the warning to the way the territory is surveyed (%s)', (echelle, title, description) => {
            mockRecensement({ echelle });

            renderPage();

            expect(screen.getByText(title)).toBeInTheDocument();
            expect(screen.getByText(description)).toBeInTheDocument();
        });

        it('shows nothing when the census is not loaded for the territory', () => {
            mockRecensement({ echelle: 'regroupement_de_communes', has_data: false });

            renderPage();

            expect(screen.queryByTestId('chart-dc_logement_vacant')).toBeNull();
            expect(screen.queryByRole('heading', { name: /recensement de la population/ })).toBeNull();
        });

        it('shows nothing while the census data are loading', () => {
            mockRecensement(undefined);

            renderPage();

            expect(screen.queryByTestId('chart-dc_logement_vacant')).toBeNull();
        });
    });
});
