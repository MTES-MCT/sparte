import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useGetChartConfigQuery } from '@services/api';
import { LandDetailResultType, LogementVacantStatusEnum } from '@services/types/land';
import LogementVacant from './index';
import {
    DATAFONCIER_LOVAC_URL,
    LOVAC_OPEN_DATA_URL,
    RPLS_SDES_URL,
    INSEE_DEFINITIONS_RECENSEMENT_URL,
    ZLV_ARTICLE_URL,
    ZLV_FIABILISATION_URL,
    ZLV_PLATEFORME_URL,
} from './links';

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
const prefetchChartConfig = jest.fn();
jest.mock('@services/api', () => ({
    useGetChartConfigQuery: jest.fn(),
    djangoApi: { usePrefetch: () => prefetchChartConfig },
}));
jest.mock('@images/logo_ZLV.png', () => 'logo_ZLV.png');
jest.mock('@images/logo-datafoncier.png', () => 'logo-datafoncier.png');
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

/** Texte d'un bloc sur une seule ligne, quelles que soient les balises qui le découpent. */
const sectionText = (element: HTMLElement) => (element.textContent ?? '').replace(/\s+/g, ' ');

/** Texte de la page sur une seule ligne. */
const pageText = () => sectionText(document.body);

/** Section du recensement : le bloc qui porte son titre. */
const censusSection = () =>
    screen.getByRole('heading', { name: 'Évolution de long terme : le recensement de la population (INSEE)' })
        .parentElement as HTMLElement;

/** Réponse du graphique du recensement : manière dont le territoire est recensé, dernier recensement. */
const mockRecensement = (custom?: {
    echelle: string;
    millesimes?: string[];
    has_data?: boolean;
    dernier_recensement?: { year: string; part: number; vacants: number | null } | null;
}) =>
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
                    name: 'Évolution du taux de vacance de plus de trois mois dans le parc des bailleurs sociaux (RPLS)',
                }),
            ).toBeInTheDocument();
            expect(screen.queryByRole('heading', { name: /consommation/i })).toBeNull();
        });

        // Dictionnaire RPLS du SDES : vacance de plus de 3 mois = logements vacants (mode d'occupation 2)
        // remis en location avant octobre N-1, rapportés aux logements loués ou proposés à la location.
        it('explains what the RPLS counts under its chart', () => {
            renderPage();

            const text = pageText();
            expect(text).toContain('Les bailleurs sociaux sont tenus de déclarer chaque année tous leurs logements');
            expect(text).toContain('proposé à la location et inoccupé depuis plus de trois mois');
            expect(text).toContain('Le taux rapporte ces logements à ceux qui sont loués ou proposés à la location.');
        });

        it('points to the RPLS without promising vacancy data it does not publish', () => {
            renderPage();

            expect(
                screen.getByRole('link', { name: 'Consultez le répertoire RPLS des logements des bailleurs sociaux' }),
            ).toHaveAttribute('href', RPLS_SDES_URL);
            expect(pageText()).toContain('elles ne disent pas si un logement est vacant');
        });

        // L'explication figure dans le panneau « Données » (voir le test qui l'ouvre), pas dans un encart.
        it('does not add a notice about the missing LOVAC trend', () => {
            renderPage();

            expect(screen.queryByText('Pas de suivi annuel avec les données LOVAC.')).toBeNull();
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

        it('says there is no social housing, not that data are missing, for a territory absent from the RPLS', () => {
            const landData = buildLandData();
            renderPage({
                has_logements_vacants_social: false,
                logements_vacants_status: LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES,
                logements_vacants_status_details: {
                    ...landData.logements_vacants_status_details,
                    logements_parc_social: null,
                    logements_vacants_parc_social: null,
                    logements_vacants_parc_social_percent: null,
                },
            });

            expect(screen.getByText('Aucun')).toBeInTheDocument();
            expect(pageText()).toContain('Le RPLS ne recense aucun logement de bailleur social sur ce territoire.');
        });

    });

    /**
     * D'après Zéro Logement Vacant, le recensement permet de suivre la vacance sur le temps
     * long mais n'est pas fait pour un usage opérationnel, et sa définition du logement vacant
     * n'est pas celle de LOVAC.
     */
    describe('long-term trend from the census (INSEE)', () => {
        /**
         * Les chiffres actionnables (LOVAC, RPLS) se suivent en haut de la page ; le recensement,
         * dont la définition du logement vacant est différente, vient ensuite. Chaque titre de
         * section nomme sa source.
         */
        it('comes after the actionable figures, the maps, the social housing trend and the links to Zéro Logement Vacant', () => {
            renderPage();

            const census = screen.getByRole('heading', {
                name: 'Évolution de long terme : le recensement de la population (INSEE)',
            });
            const actionable = [
                screen.getByText('Logements des bailleurs sociaux vacants depuis plus de trois mois'),
                screen.getByRole('heading', { name: 'Cartes des logements vacants actionnables (LOVAC et RPLS)' }),
                // L'évolution du parc social vient sous les cartes.
                screen.getByRole('heading', {
                    name: 'Évolution du taux de vacance de plus de trois mois dans le parc des bailleurs sociaux (RPLS)',
                }),
                // L'invitation à passer par Zéro Logement Vacant vient avant la tendance statistique.
                screen.getByRole('heading', {
                    name: 'Pour aller plus loin dans votre démarche de remobilisation des logements vacants',
                }),
            ];
            actionable.forEach((element) =>
                expect(element.compareDocumentPosition(census) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(),
            );
            actionable.slice(0, -1).forEach((element, index) =>
                expect(
                    element.compareDocumentPosition(actionable[index + 1]) & Node.DOCUMENT_POSITION_FOLLOWING,
                ).toBeTruthy(),
            );
            // Les données détaillées de LOVAC et du RPLS restent en bas de page.
            const detailedData = screen.getByRole('heading', { name: 'Accéder aux données détaillées' });
            expect(census.compareDocumentPosition(detailedData) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        });

        it('maps the census share of vacant dwellings of the child territories, and no LOVAC count map', () => {
            renderPage();

            const map = screen.getByTestId('chart-dc_logement_vacant_map');
            expect(censusSection()).toContainElement(map);
            expect(map).toHaveAttribute('data-sources', 'insee_logement');
            expect(screen.queryByTestId('chart-logement_vacant_map_absolute')).toBeNull();
        });

        it('lets the census map switch between the census vintages, the latest first', async () => {
            renderPage();

            expect(
                screen.getByRole('heading', { name: 'Carte de la part des logements vacants au recensement de 2022' }),
            ).toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: '2011' }));

            expect(
                screen.getByRole('heading', { name: 'Carte de la part des logements vacants au recensement de 2011' }),
            ).toBeInTheDocument();
        });

        it('prefetches a census map year when its button is hovered', async () => {
            renderPage();

            await userEvent.hover(screen.getByRole('button', { name: '2016' }));

            expect(prefetchChartConfig).toHaveBeenCalledWith(
                expect.objectContaining({ id: 'dc_logement_vacant_map', year: '2016' }),
            );
        });

        it('cites the INSEE census concepts as the source of the vacant dwelling definition', () => {
            renderPage();

            expect(
                screen.getByRole('link', {
                    name: /^Définition : INSEE, «\sDéfinitions des concepts\s» du recensement de la population$/,
                }),
            ).toHaveAttribute('href', INSEE_DEFINITIONS_RECENSEMENT_URL);
        });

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

        // L'explication est visible sous le titre de la section, pas seulement dans un panneau replié.
        it('says what the census counts, what it is for, and that it does not compare with LOVAC and RPLS', () => {
            renderPage();

            const text = sectionText(censusSection());
            expect(text).toContain(
                'Le recensement compte tous les logements vacants, quelle que soit la durée de leur vacance, dans le parc privé comme dans le parc social : ses chiffres ne se comparent pas à ceux de LOVAC et du RPLS présentés plus haut.',
            );
            expect(text).toContain(
                "Il sert à suivre la vacance sur une dizaine d'années, pas à repérer les logements à remobiliser.",
            );
            expect(screen.getByText(/Le recensement ne définit pas le logement vacant comme LOVAC/)).toBeInTheDocument();
            // Dit une seule fois : plus de répétition dans « Comprendre les données ».
            expect(text.match(/ne se comparent pas/g)).toHaveLength(1);
        });

        it('heads its section with two cards: the share and the number of vacant dwellings of the latest census', () => {
            mockRecensement({
                echelle: 'regroupement_de_communes',
                // Effectif estimé par sondage dans les grandes communes : la somme n'est pas entière.
                dernier_recensement: { year: '2022', part: 7.9, vacants: 26280.03 },
            });

            renderPage();

            const section = censusSection();
            // Les cartes viennent après le titre, l'avertissement et l'explication.
            const cards = section.children[3] as HTMLElement;
            expect(cards.children).toHaveLength(2);
            expect(cards.children[0]).toHaveTextContent(/7,9\s%/);
            expect(cards.children[0]).toHaveTextContent('Part des logements vacants (INSEE, recensement de 2022)');
            expect(cards.children[1]).toHaveTextContent('26 280');
            expect(cards.children[1]).toHaveTextContent('Logements vacants (INSEE, recensement de 2022)');
        });

        it('keeps the census figure out of the actionable figures at the top of the page', () => {
            mockRecensement({
                echelle: 'regroupement_de_communes',
                dernier_recensement: { year: '2022', part: 7.9, vacants: 26280 },
            });

            renderPage();

            const kpiRow = screen
                .getByText('Logements des bailleurs sociaux vacants depuis plus de trois mois')
                .closest('.fr-grid-row') as HTMLElement;
            expect(kpiRow.children).toHaveLength(2);
            expect(kpiRow).not.toHaveTextContent(/INSEE|recensement/i);
            expect(screen.queryByText(/selon le recensement de la population/)).toBeNull();
            expect(censusSection()).toContainElement(screen.getByText('26 280'));
            expect(censusSection()).toContainElement(screen.getByText('7,9 %'));
        });

        it('gives only the share card when the census count is missing', () => {
            mockRecensement({
                echelle: 'commune_plus_de_10000',
                dernier_recensement: { year: '2022', part: 8.9, vacants: null },
            });

            renderPage();

            const cards = censusSection().children[3] as HTMLElement;
            expect(cards.children).toHaveLength(1);
            expect(cards).toHaveTextContent(/8,9\s%/);
            expect(screen.getAllByText(/^8,9\s%$/)).toHaveLength(1);
            expect(pageText()).not.toContain('Non communiqué');
        });

        it('keeps the singular for a single vacant dwelling', () => {
            mockRecensement({
                echelle: 'commune_moins_de_10000',
                dernier_recensement: { year: '2022', part: 0.6, vacants: 1 },
            });

            renderPage();

            expect(sectionText(censusSection())).toContain('Logement vacant (INSEE, recensement de 2022)');
        });

        it('shows no figure when the census is not loaded for the territory', () => {
            mockRecensement({ echelle: 'regroupement_de_communes', has_data: false, dernier_recensement: null });

            renderPage();

            expect(sectionText(censusSection())).not.toContain('(INSEE, recensement de 2022)');
        });

        it.each([
            [
                'commune_moins_de_10000',
                'Recensement complet, une fois tous les cinq ans.',
                /Ain compte moins de 10 000 habitants : tous ses logements sont recensés, mais lors d'une enquête qui n'a lieu qu'une fois tous les cinq ans/,
            ],
            [
                'commune_plus_de_10000',
                'Chiffres estimés par sondage.',
                /Ain compte plus de 10 000 habitants : .*marge d'incertitude/,
            ],
            [
                // Le changement de méthode n'est pas immédiat (décret n° 2003-485, article 29) :
                // la page ne l'affirme pas, elle dit qu'il a pu avoir lieu.
                'commune_seuil_franchi',
                'Méthode de recensement peut-être différente selon les années.',
                /Ain a franchi le seuil de 10 000 habitants entre deux recensements : selon les années, ses logements ont pu être tous recensés ou estimés par sondage/,
            ],
            [
                'commune_population_inconnue',
                'Méthode de recensement selon la taille de la commune.',
                /dans les plus grandes, les chiffres sont estimés par sondage/,
            ],
            [
                'regroupement_de_communes',
                'Chiffres obtenus en additionnant les communes.',
                /Les chiffres de ce territoire sont la somme de ceux de ses communes/,
            ],
        ])('adapts the warning to the way the territory is surveyed (%s)', (echelle, title, description) => {
            mockRecensement({ echelle });

            renderPage();

            expect(screen.getByText(title)).toBeInTheDocument();
            expect(screen.getByText(description)).toBeInTheDocument();
        });

        it('says the census is unavailable when it is not loaded for the territory', () => {
            mockRecensement({ echelle: 'regroupement_de_communes', has_data: false });

            renderPage();

            expect(screen.queryByTestId('chart-dc_logement_vacant')).toBeNull();
            expect(screen.getByText('Recensement non disponible pour ce territoire.')).toBeInTheDocument();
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
                screen.getByText(
                    'Logements du parc privé vacants depuis plus de deux ans, identifiés et mobilisables sur Zéro Logement Vacant',
                ),
            ).toBeInTheDocument();
            expect(
                screen.getByText(
                    'Logements des bailleurs sociaux vacants depuis plus de trois mois',
                ),
            ).toBeInTheDocument();
            expect(screen.getByText('Part du parc privé')).toBeInTheDocument();
        });

        it('shows the actionable figures without waiting for the census', () => {
            (useGetChartConfigQuery as jest.Mock).mockReturnValue({ data: undefined, isLoading: true });

            renderPage();

            expect(screen.getAllByText('10 877').length).toBeGreaterThan(0);
            expect(screen.getAllByText('561').length).toBeGreaterThan(0);
            expect(screen.queryByText('…')).toBeNull();
            expect(screen.queryByText('Indisponible')).toBeNull();
        });

        it('defines long-term vacancy, the fiscal definition and what is not counted', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Définition' }));

            const text = pageText();
            expect(text).toContain('Cette page compte les logements du parc privé vacants depuis plus de deux ans.');
            expect(text).toContain(
                'se distingue de la vacance de courte durée, liée aux ventes, aux locations ou aux travaux, qui est nécessaire au marché immobilier',
            );
            expect(text).not.toMatch(/structurel/);
            // « Dans LOVAC » : le recensement, présenté plus bas, compte lui aussi toutes les durées.
            expect(text).toContain(
                'Dans LOVAC, le nombre total de logements vacants du parc privé, toutes durées de vacance confondues, est plus élevé',
            );
            expect(text).toContain(
                "depuis plus de trois mois, d'après le répertoire RPLS. Ce seuil est propre à cette source",
            );
            expect(screen.getAllByRole('listitem')).toHaveLength(5);
            expect(text).toContain('non occupé au 1er janvier de l\'année');
            expect(text).toContain('vide de meubles, ce qui exclut les meublés de tourisme');
        });

        it('says that a vacant dwelling may be exempt from the vacancy taxes', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Définition' }));

            expect(pageText()).toContain(
                'Un logement fiscalement vacant, donc présent dans LOVAC, peut être exonéré de la taxe sur les logements vacants (TLV)',
            );
        });

        it('describes LOVAC as ZLV does: fiscal source, operational use, a single vintage', async () => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: 'Ouvrir Données' }));

            const text = pageText();
            expect(text).toContain(
                'issues de sources fiscales, plus précisément des déclarations des propriétaires dans « Gérer mes biens immobiliers » (GMBI)',
            );
            expect(text).toContain(
                'Produites chaque année pour un usage opérationnel, elles sont la source de référence des collectivités pour repérer les logements vacants.',
            );
            expect(text).toContain('Seul le millésime 2024 de LOVAC est présenté');
            expect(text).toContain(
                "Des ruptures statistiques entre les derniers millésimes rendent difficile le suivi de la vacance d'une année sur l'autre.",
            );
            expect(text).toContain('le millésime 2024 correspond donc au 1er janvier 2023');
            expect(text).toContain(
                "recensement de la population de l'INSEE (recensements de 2011, 2016 et 2022). Sa définition du logement vacant est différente",
            );
            expect(screen.getByRole('link', { name: 'data.gouv.fr' })).toHaveAttribute('href', LOVAC_OPEN_DATA_URL);
            // L'exposant de « 1er » est séparé par une espace dans le nom accessible calculé par jsdom.
            expect(
                screen.getByRole('link', { name: /une photo figée de la situation au 1 ?er janvier de l'année N-1/ }),
            ).toHaveAttribute('href', ZLV_FIABILISATION_URL);
            expect(screen.getByRole('link', { name: 'Datafoncier' })).toHaveAttribute('href', DATAFONCIER_LOVAC_URL);
            expect(text).toContain(
                'du répertoire RPLS, tenu par le service statistique du ministère de la Transition écologique (SDES)',
            );
        });

        it('says what the maps add up and what their rate relates to', () => {
            renderPage();

            const text = pageText();
            expect(text).toContain(
                'plus de deux ans dans le parc privé (LOVAC), plus de trois mois dans le parc des bailleurs sociaux (RPLS)',
            );
            expect(text).toContain("ce n'est pas une mesure statistique de la vacance totale, que donne le recensement plus bas");
            expect(text).toContain('Les cercles donnent le nombre de logements de chaque territoire.');
            // Une carte par parc, chacune avec sa source.
            const prive = screen.getByTestId('chart-logement_vacant_map_prive');
            const social = screen.getByTestId('chart-logement_vacant_map_social');
            expect(prive).toHaveAttribute('data-sources', 'lovac');
            expect(social).toHaveAttribute('data-sources', 'rpls');
            expect(screen.queryByTestId('chart-logement_vacant_map_percent')).toBeNull();
        });

        /**
         * Les textes repris de Zéro Logement Vacant sont reformulés, pas cités. Seuls restent entre
         * guillemets des noms : celui d'un service en ligne et les titres des pages en lien.
         */
        it.each(['Définition', 'Données'])('writes its own sentences instead of quoting its sources (%s)', async (panel) => {
            renderPage();

            await userEvent.click(screen.getByRole('button', { name: `Ouvrir ${panel}` }));

            const quoted = [...pageText().matchAll(/«\s*([^»]*?)\s*»/g)].map((match) => match[1]);
            expect(quoted.length).toBeGreaterThan(0);
            quoted.forEach((text) =>
                expect([
                    'Gérer mes biens immobiliers',
                    'Combien y a-t-il de logements vacants en France ?',
                    'Définitions des concepts',
                ]).toContain(text),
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
        it('points to the platform at the bottom of the page', () => {
            renderPage();

            expect(screen.getByRole('link', { name: /Réduisez votre consommation d'ENAF/ })).toHaveAttribute(
                'href',
                `${ZLV_PLATEFORME_URL}?src=mda`,
            );
        });

        /**
         * Datafoncier (Cerema) : « Les données LOVAC alimentent la plateforme Zéro Logement Vacant » ;
         * « Les données détaillées par logement peuvent être obtenues par les collectivités
         * territoriales à fiscalité propre, les services de l'État et l'Anah ». La demande d'accès
         * est la même que pour Zéro Logement Vacant (jeu de données LOVAC de data.gouv.fr).
         */
        it('points to the detailed LOVAC data on Datafoncier, the source of Zéro Logement Vacant', () => {
            renderPage();

            expect(
                screen.getByRole('link', { name: 'Accédez aux données LOVAC détaillées, source de Zéro Logement Vacant' }),
            ).toHaveAttribute('href', `${DATAFONCIER_LOVAC_URL}?src=mda`);
            expect(pageText()).toContain(
                "réservées aux collectivités territoriales à fiscalité propre, aux services de l'État et à l'Anah, après une demande d'accès, la même que pour Zéro Logement Vacant",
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
