import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useGetChartConfigQuery } from '@services/api';
import { LandDetailResultType, LogementVacantStatusEnum } from '@services/types/land';
import LogementVacant from './index';
import { LOVAC_OPEN_DATA_URL, ZLV_ARTICLE_URL, ZLV_FIABILISATION_URL, ZLV_PLATEFORME_URL } from './links';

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

/** Texte de la page sur une seule ligne, quelles que soient les balises qui le découpent. */
const pageText = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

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

            const text = pageText();
            expect(text).toContain(
                "« existent depuis plus longtemps que les données LOVAC et permettent ainsi d'analyser l'évolution de la vacance dans le temps long »",
            );
            expect(text).toContain(
                "« pas recommandé de mobiliser cette source de données dans le cadre d'un usage opérationnel » : pour repérer et remobiliser des logements, la référence reste LOVAC",
            );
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

    /**
     * Les définitions et le vocabulaire sont ceux de Zéro Logement Vacant ; là où les données de
     * l'application s'en écartent (parc social, taux rapporté aux deux parcs), la page le dit.
     */
    describe('definitions and vocabulary of Zéro Logement Vacant', () => {
        it('gives the vacancy duration of each housing stock next to its figure', () => {
            renderPage();

            expect(
                screen.getByText('Logements du parc privé vacants depuis plus de deux ans (vacance structurelle)'),
            ).toBeInTheDocument();
            expect(
                screen.getByText(
                    'Logements des bailleurs sociaux vacants depuis plus de trois mois (vacance structurelle)',
                ),
            ).toBeInTheDocument();
            expect(screen.getByText('Part du parc privé')).toBeInTheDocument();
        });

        it('defines structural vacancy, the fiscal definition and what is not counted', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Définition' }));

            const text = pageText();
            expect(text).toContain(
                'les logements du parc privé vacants depuis plus de deux ans sont dits « structurellement vacants »',
            );
            expect(text).toContain(
                "s'oppose à la vacance conjoncturelle, qui est bénéfique au marché immobilier et permet la mobilité résidentielle des ménages",
            );
            expect(text).toContain('toutes durées de vacance confondues, est plus élevé');
            expect(text).toContain(
                "depuis plus de trois mois, d'après le répertoire RPLS. Ce seuil est propre à cette source",
            );
            expect(screen.getAllByRole('listitem')).toHaveLength(5);
            expect(text).toContain('non occupé au 1er janvier de l\'année');
            expect(text).toContain('vide de meubles, ce qui exclut les meublés de tourisme');
        });

        it('says that a vacant dwelling is not necessarily taxable', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Définition' }));

            expect(pageText()).toContain(
                "Un logement fiscalement vacant, donc présent dans LOVAC, n'est pas pour autant taxable",
            );
        });

        it('describes LOVAC as ZLV does: fiscal source, operational use, a single vintage', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Données' }));

            const text = pageText();
            expect(text).toContain(
                'issues de sources fiscales, plus précisément des déclarations des propriétaires dans « Gérer mes biens immobiliers » (GMBI)',
            );
            expect(text).toContain('destinées à un usage opérationnel');
            expect(text).toContain('Seul le millésime 2024 de LOVAC est présenté');
            expect(text).toContain('le millésime 2024 correspond donc au 1er janvier 2023');
            expect(text).toContain(
                "recensement de la population de l'INSEE (recensements de 2011, 2016 et 2022). Sa définition du logement vacant est différente",
            );
            expect(screen.getByRole('link', { name: 'data.gouv.fr' })).toHaveAttribute('href', LOVAC_OPEN_DATA_URL);
            // L'exposant de « 1er » est séparé par une espace dans le nom accessible calculé par jsdom.
            expect(
                screen.getByRole('link', { name: /une photo figée de la situation au 1 ?er janvier de l'année N-1/ }),
            ).toHaveAttribute('href', ZLV_FIABILISATION_URL);
            expect(screen.getByRole('link', { name: 'Datafoncier' })).toHaveAttribute(
                'href',
                'https://datafoncier.cerema.fr/lovac',
            );
        });

        it('says what the maps add up and what their rate relates to', () => {
            renderPage();

            const text = pageText();
            expect(text).toContain(
                'les logements du parc privé vacants depuis plus de deux ans (LOVAC) et ceux des bailleurs sociaux vacants depuis plus de trois mois (RPLS)',
            );
            expect(text).toContain("Le taux les rapporte à l'ensemble des logements de ces deux parcs");
            expect(screen.getByTestId('chart-logement_vacant_map_percent')).toHaveTextContent(
                '(logements du parc privé + logements des bailleurs sociaux)',
            );
        });

        it('links every definition back to the article of Zéro Logement Vacant', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Définition' }));

            // Les guillemets sont suivis et précédés d'espaces insécables.
            const links = screen.getAllByRole('link', {
                name: /^Source : Zéro Logement Vacant, «\sCombien y a-t-il de logements vacants en France \?\s»$/,
            });
            expect(links.length).toBeGreaterThanOrEqual(2);
            links.forEach((link) => expect(link).toHaveAttribute('href', ZLV_ARTICLE_URL));
        });
    });

    /**
     * Zéro Logement Vacant : « les données LOVAC peuvent être fiabilisées par les collectivités
     * grâce à la plateforme Zéro logement vacant ».
     */
    describe('making LOVAC data reliable with Zéro Logement Vacant', () => {
        it('points to the platform and to the guide at the bottom of the page', () => {
            renderPage();

            expect(screen.getByRole('link', { name: /Réduisez votre consommation d'ENAF/ })).toHaveAttribute(
                'href',
                `${ZLV_PLATEFORME_URL}?src=mda`,
            );
            expect(
                screen.getByRole('link', {
                    name: 'Fiabilisez les données LOVAC de votre territoire grâce à Zéro Logement Vacant',
                }),
            ).toHaveAttribute('href', `${ZLV_FIABILISATION_URL}?src=mda`);
            expect(pageText()).toContain(
                "Les données LOVAC peuvent être fiabilisées par les collectivités : campagne auprès des propriétaires pour confirmer ou infirmer l'occupation des logements",
            );
        });

        it('recalls it where the data are described', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Données' }));

            expect(pageText()).toContain(
                'Les données LOVAC peuvent être fiabilisées par les collectivités grâce à la plateforme Zéro Logement Vacant',
            );
            expect(screen.getByRole('link', { name: 'plateforme Zéro Logement Vacant' })).toHaveAttribute(
                'href',
                ZLV_PLATEFORME_URL,
            );
            expect(screen.getByRole('link', { name: 'Comment fiabiliser les données LOVAC ?' })).toHaveAttribute(
                'href',
                ZLV_FIABILISATION_URL,
            );
        });
    });
});
