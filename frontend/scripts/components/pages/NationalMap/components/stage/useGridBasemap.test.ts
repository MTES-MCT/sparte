import React from 'react';
import { act, render } from '@testing-library/react';
import { mapStyles } from 'carte-facile';
import { artifFrame, consoFrame } from '../../__fixtures__/frames';
import { StubMap, mapLibreStub } from '../../__fixtures__/mapLibreStub';
import { ARTIF_FRANCE_BY_REGION, BRETAGNE_BY_DEPARTEMENT, CONSO_BRETAGNE_BY_DEPARTEMENT, FRANCE_BY_REGION } from '../../__fixtures__/nationalMapFixtures';
import { exportInfoOf, exportLegendOf } from '../../domain/frame/exportImage';
import type { GridRender, MapFrame } from '../../domain/frame/types';
import GriddedMap from '../../GriddedMap';
import { ZONE_FRANCE } from '../../zones';
import { HOVER_SOURCE } from './hoverOutline';

// Fond de carte des objets de l'artificialisation carroyée, éprouvé sur la carte de mailles montée
// sur une carte d'essai : les tests lisent ce que la carte demande à MapLibre, et l'ordre dans
// lequel ses couches s'empilent réellement, quand elle atteint le zoom des objets, en repart,
// change de zone ou de carte.

jest.mock('./mapLibre', () => jest.requireActual('../../__fixtures__/mapLibreStub').mapLibreModule);
// Fiche du territoire, où la carte lit les millésimes de ses départements : le même tableau à chaque
// rendu, comme le rend le cache des requêtes
const mockMillesimes = [
    { index: 1, year: 2017, departement: '35' },
    { index: 2, year: 2020, departement: '35' },
    { index: 1, year: 2018, departement: '22' },
    { index: 2, year: 2021, departement: '22' },
];
jest.mock('@services/api', () => ({
    __esModule: true,
    useGetEnvironmentQuery: () => ({ data: { vector_tiles_location: 'https://tuiles.test/vector_tiles' } }),
    useGetLandQuery: (_land: unknown, { skip }: { skip: boolean }) => ({ currentData: skip ? undefined : { millesimes: mockMillesimes } }),
}));
// Un fond de quelques couches, à la forme de ceux de Carte Facile : un aplat sans source, des
// couches qui commencent avant ou après le zoom des objets, d'autres qui s'arrêtent avant lui ou
// juste à lui, des noms de lieux qui demandent une police
jest.mock('carte-facile', () => ({
    __esModule: true,
    mapStyles: {
        desaturated: {
            version: 8,
            glyphs: 'https://polices.test/{fontstack}/{range}.pbf',
            sources: { plan_ign: { type: 'vector', tiles: ['https://plan.test/{z}/{x}/{y}.pbf'], maxzoom: 18, attribution: '© IGN' } },
            layers: [
                { id: 'background', type: 'background', paint: { 'background-color': '#f6f6f6' } },
                { id: 'bati', type: 'fill', source: 'plan_ign', 'source-layer': 'bati_surf', minzoom: 14 },
                { id: 'routes', type: 'line', source: 'plan_ign', 'source-layer': 'routier', minzoom: 8 },
                { id: 'pays', type: 'symbol', source: 'plan_ign', 'source-layer': 'toponyme', minzoom: 2, maxzoom: 10, layout: { 'text-field': '{texte}' } },
                { id: 'localités', type: 'symbol', source: 'plan_ign', 'source-layer': 'toponyme', minzoom: 7, maxzoom: 13, layout: { 'text-field': '{texte}' } },
                { id: 'rues', type: 'symbol', source: 'plan_ign', 'source-layer': 'toponyme', minzoom: 13, maxzoom: 16, layout: { 'text-field': '{texte}' } },
            ],
        },
    },
}));

// La carte d'essai n'a pas de polices : elle consigne celle que le fond lui donne
type WithGlyphs = StubMap & { setGlyphs: (url: string) => void };
(StubMap.prototype as WithGlyphs).setGlyphs = function setGlyphs(this: StubMap, url: string): void {
    this.calls.push({ method: 'setGlyphs', args: [url] });
};

const LANDS_FILL = 'national-map-lands-fill';
const LANDS_NO_DATA = 'national-map-lands-no-data';
const LANDS_HALO = 'national-map-lands-halo';
const GRID_FILL = 'national-map-grid-fill';
// Une couche par fichier d'objets : ceux de l'artificialisation, ceux des sols
const OBJECTS_35 = 'national-map-detail-artif_diff_1_2_35';
const SOIL_OBJECTS_35 = 'national-map-detail-occupation_du_sol_2_35';
const BASEMAP_SOURCE = 'national-map-basemap-plan_ign';
const BASEMAP_LAYERS = ['national-map-basemap-background', 'national-map-basemap-bati', 'national-map-basemap-routes', 'national-map-basemap-rues'];
const VEIL = 'national-map-basemap-veil';
const MOVED = 'national-map-basemap-moved-lands';

const ARTIF_BRETAGNE = artifFrame('REGION_53', BRETAGNE_BY_DEPARTEMENT, 'artif_net_annual_ha_gridded', { scale: 'DEPART', lands: {} });
const ARTIF_FRANCE = artifFrame(ZONE_FRANCE, FRANCE_BY_REGION, 'artif_net_annual_ha_gridded', ARTIF_FRANCE_BY_REGION);
const SOILS_BRETAGNE = artifFrame('REGION_53', BRETAGNE_BY_DEPARTEMENT, 'artif_soils', { scale: 'DEPART', lands: {} });
const CONSO_BRETAGNE = consoFrame('REGION_53', BRETAGNE_BY_DEPARTEMENT, 'conso_ha_gridded', CONSO_BRETAGNE_BY_DEPARTEMENT);

// Sans l'image de l'IGN : la carte des sols dessine ses mailles, comme l'artificialisation ses carreaux
const gridOf = ({ render: drawn }: MapFrame): GridRender => {
    if (drawn.renderer !== 'grid') throw new Error('rendu de mailles attendu');
    return { ...drawn, image: null };
};

const mount = (frame: MapFrame) => {
    const onStageChange = jest.fn();
    const statuses: { notice: string | null }[] = [];
    const element = (shown: MapFrame) =>
        React.createElement(GriddedMap, {
            zone: shown.base.zone,
            render: gridOf(shown),
            scale: shown.base.scale,
            numberedInsets: false,
            highlightedClass: null,
            highlightedDetailClass: null,
            clickable: shown.base.clickable,
            busy: false,
            exportInfo: exportInfoOf(shown.exportMeta),
            exportLegend: exportLegendOf(shown.legend),
            ariaLabel: shown.ariaLabel,
            onHover: jest.fn(),
            touching: () => false,
            onZoneChange: jest.fn(),
            onStatusChange: (status: { notice: string | null }) => statuses.push(status),
            onStageChange,
        });
    const view = render(element(frame));
    act(() => mapLibreStub.maps[0].fire('load'));
    return {
        show: (next: MapFrame) => view.rerender(element(next)),
        // Dernière annonce de ce que la carte dessine : ses carreaux ou ses objets
        stage: (): string => onStageChange.mock.calls[onStageChange.mock.calls.length - 1]?.[0],
        notice: (): string | null => statuses[statuses.length - 1]?.notice ?? null,
    };
};

const theMap = (): StubMap => mapLibreStub.maps[0];
type DrawnLayer = { id: string; type: string; source?: string; 'source-layer'?: string; minzoom?: number; maxzoom?: number; paint?: Record<string, unknown> };
const layerOf = (id: string) => theMap().getLayer(id) as unknown as DrawnLayer | undefined;
const sourceOf = (id: string) => theMap().sources.get(id);

// Ordre réel des couches, du dessous au dessus, tel que MapLibre l'établit : une couche posée
// « avant » une autre se glisse juste sous elle, les autres vont au-dessus de tout. MapLibre refuse
// une couche à glisser sous une couche qui n'existe pas : ici, c'est une erreur.
const stacking = (): string[] => {
    const order: string[] = [];
    theMap().calls.forEach(({ method, args }) => {
        if (method === 'addLayer') {
            const [{ id }, beforeId] = args as [{ id: string }, string | undefined];
            if (beforeId !== undefined && !order.includes(beforeId)) throw new Error(`couche ${id} posée sous une couche absente : ${beforeId}`);
            order.splice(beforeId === undefined ? order.length : order.indexOf(beforeId), 0, id);
        }
        if (method === 'removeLayer' && order.includes(args[0] as string)) order.splice(order.indexOf(args[0] as string), 1);
    });
    return order;
};
const rankOf = (id: string): number => {
    const rank = stacking().indexOf(id);
    if (rank < 0) throw new Error(`couche absente : ${id}`);
    return rank;
};
// Ce que la carte a demandé pour ces sources ou ces couches depuis un repère, dans l'ordre
const callsFor = (targets: string[], since: number): string[] =>
    theMap()
        .calls.slice(since)
        .filter(({ args }) => targets.includes(typeof args[0] === 'string' ? args[0] : (args[0] as { id?: string })?.id))
        .map(({ method }) => method);
const basemapCalls = (since: number): string[] => callsFor([BASEMAP_SOURCE, ...BASEMAP_LAYERS], since);

const zoomTo = (zoom: number): void => act(() => theMap().zoomTo(zoom));
const rest = (): void => act(() => theMap().fire('idle'));
const CELL_35 = { DEPART: '["35"]', REGION: '["53"]', artif_net_annuel: 2500, resolution_km: 1 };
const seeDepartments = (...departments: string[]): void => {
    theMap().drawn[GRID_FILL] = departments.map((department) => ({ ...CELL_35, DEPART: `["${department}"]` }));
};
// La carte zoomée sur l'Ille-et-Vilaine jusqu'aux objets, tous chargés
const zoomOnRennes = (frame: MapFrame = ARTIF_BRETAGNE) => {
    const mounted = mount(frame);
    seeDepartments('35');
    zoomTo(14.5);
    rest();
    rest();
    return mounted;
};

beforeEach(() => mapLibreStub.reset());

describe('fond de carte sous les objets', () => {
    it('ne pose rien tant que la carte n’a pas atteint le zoom des objets', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(12.9);
        rest();

        expect(theMap().callsOf('setGlyphs')).toEqual([]);
        expect(sourceOf(BASEMAP_SOURCE)).toBeUndefined();
        expect(theMap().layers.filter(({ id }) => id.startsWith('national-map-basemap-'))).toEqual([]);
    });

    it('reprend, au zoom des objets, la police, la source et les couches du style, sous d’autres noms', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(13);

        expect(theMap().callsOf('setGlyphs')).toEqual([['https://polices.test/{fontstack}/{range}.pbf']]);
        expect(sourceOf(BASEMAP_SOURCE).spec).toEqual(mapStyles.desaturated.sources.plan_ign);
        expect(theMap().layers.filter(({ id }) => id.startsWith('national-map-basemap-') && id !== VEIL).map(({ id }) => id)).toEqual(BASEMAP_LAYERS);
        expect(layerOf('national-map-basemap-routes')).toMatchObject({ type: 'line', source: BASEMAP_SOURCE, 'source-layer': 'routier' });
        // L'aplat du style n'a pas de source
        expect(layerOf('national-map-basemap-background').source).toBeUndefined();
    });

    it('donne la police avant de poser les couches de noms de lieux, qui en ont besoin', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(13);
        const methods = theMap().calls.map(({ method, args }) => (method === 'addLayer' ? `addLayer ${(args[0] as { id: string }).id}` : method));

        expect(methods.indexOf('setGlyphs')).toBeGreaterThanOrEqual(0);
        expect(methods.indexOf('setGlyphs')).toBeLessThan(methods.indexOf('addLayer national-map-basemap-rues'));
    });

    it('ne dessine ses couches qu’à partir du zoom des objets, et laisse celles qui s’arrêtent avant lui', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(13);

        expect(BASEMAP_LAYERS.map((id) => layerOf(id).minzoom)).toEqual([13, 14, 13, 13]);
        expect(layerOf('national-map-basemap-rues').maxzoom).toBe(16);
        expect(layerOf('national-map-basemap-pays')).toBeUndefined();
        // Une couche qui s'arrête au zoom des objets ne serait jamais dessinée
        expect(layerOf('national-map-basemap-localités')).toBeUndefined();
    });

    it('se glisse au-dessus du fond des territoires, sous les carreaux, les objets et les limites', () => {
        zoomOnRennes();
        const order = stacking();

        expect(order.slice(order.indexOf(LANDS_NO_DATA) + 1, order.indexOf(GRID_FILL))).toEqual([...BASEMAP_LAYERS, VEIL]);
        expect(rankOf(LANDS_FILL)).toBeLessThan(rankOf(BASEMAP_LAYERS[0]));
        expect(rankOf(GRID_FILL)).toBeLessThan(rankOf(OBJECTS_35));
        expect(rankOf(OBJECTS_35)).toBeLessThan(rankOf(LANDS_HALO));
    });

    it('se glisse sous les limites quand le fichier des carreaux manque', () => {
        mapLibreStub.tilesAvailable = false;
        mount(ARTIF_BRETAGNE);
        zoomTo(13);
        const order = stacking();

        expect(theMap().getLayer(GRID_FILL)).toBeUndefined();
        expect(order.slice(order.indexOf(LANDS_NO_DATA) + 1, order.indexOf(LANDS_HALO))).toEqual([...BASEMAP_LAYERS, VEIL]);
    });

    it('reste en place quand la carte repasse sous le zoom des objets : rien n’est retiré, rien n’est reposé au retour', () => {
        zoomOnRennes();
        const mark = theMap().mark();
        zoomTo(9);
        rest();
        zoomTo(14);
        rest();

        expect(basemapCalls(mark)).toEqual([]);
        expect(callsFor([VEIL], mark).filter((method) => method !== 'setData')).toEqual([]);
        expect(theMap().callsOf('setGlyphs')).toHaveLength(1);
    });

    it('n’est pas redessiné d’une zone à l’autre : seul son voile suit les territoires dessinés', () => {
        const { show } = zoomOnRennes();
        const mark = theMap().mark();
        show(ARTIF_FRANCE);

        expect(basemapCalls(mark)).toEqual([]);
        expect(callsFor([VEIL], mark)).toEqual(['setData']);
    });

    it('est retiré, avec son voile, quand la carte affichée n’a pas de fond, et reposé au retour', () => {
        const { show } = zoomOnRennes();
        show(CONSO_BRETAGNE);

        expect(theMap().layers.filter(({ id }) => id.startsWith('national-map-basemap-'))).toEqual([]);
        expect(sourceOf(BASEMAP_SOURCE)).toBeUndefined();
        expect(sourceOf(VEIL)).toBeUndefined();

        const back = theMap().mark();
        show(ARTIF_BRETAGNE);

        expect(basemapCalls(back)).toEqual(['addSource', 'addLayer', 'addLayer', 'addLayer', 'addLayer']);
        expect(rankOf(BASEMAP_LAYERS[3])).toBeLessThan(rankOf(VEIL));
        expect(rankOf(VEIL)).toBeLessThan(rankOf(GRID_FILL));
    });

    it('n’est pas posé sur la carte des sols artificialisés, qui n’en demande pas', () => {
        zoomOnRennes(SOILS_BRETAGNE);

        expect(theMap().getLayer(SOIL_OBJECTS_35)).toBeDefined();
        expect(theMap().layers.filter(({ id }) => id.startsWith('national-map-basemap-'))).toEqual([]);
        expect(theMap().callsOf('setGlyphs')).toEqual([]);
    });
});

describe('voile et territoires déplacés', () => {
    type Mask = { features: { geometry: { type: string; coordinates: unknown[][] } }[] };
    type Lands = { features: { properties: { land_id: string } }[] };

    it('voile le fond hors des territoires dessinés, sans l’éteindre, à partir du zoom des objets', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(13);
        const mask = sourceOf(VEIL).data as Mask;

        expect(layerOf(VEIL)).toMatchObject({ type: 'fill', source: VEIL, minzoom: 13, paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.7 } });
        // Le monde, percé des quatre départements de la Bretagne d'essai, qui ne se touchent pas
        expect(mask.features[0].geometry.type).toBe('MultiPolygon');
        expect(mask.features[0].geometry.coordinates[0]).toHaveLength(1 + 4);
    });

    it('n’a pas d’aplat de territoires déplacés pour une région', () => {
        mount(ARTIF_BRETAGNE);
        zoomTo(13);

        expect(theMap().getLayer(MOVED)).toBeUndefined();
    });

    it('couvre d’un aplat uni, sur la France entière, les territoires d’outre-mer déplacés, que le voile ne perce pas', () => {
        mount(ARTIF_FRANCE);
        zoomTo(13);
        const mask = sourceOf(VEIL).data as Mask;

        expect((sourceOf(MOVED).data as Lands).features.map(({ properties }) => properties.land_id)).toEqual(['03', '06']);
        expect(layerOf(MOVED)).toMatchObject({ type: 'fill', source: MOVED, minzoom: 13, paint: { 'fill-color': gridOf(ARTIF_FRANCE).cells.landColor } });
        // Cinq régions à leur place (Hexagone et Corse) : le voile couvre les deux autres
        expect(mask.features[0].geometry.coordinates[0]).toHaveLength(1 + 5);
        // Fond < voile < aplat des territoires déplacés < carreaux
        expect(rankOf(BASEMAP_LAYERS[3])).toBeLessThan(rankOf(VEIL));
        expect(rankOf(VEIL)).toBeLessThan(rankOf(MOVED));
        expect(rankOf(MOVED)).toBeLessThan(rankOf(GRID_FILL));
    });

    it('pose l’aplat en passant d’une région à la France entière, et le retire au retour', () => {
        const { show } = zoomOnRennes();
        show(ARTIF_FRANCE);

        expect(theMap().getLayer(MOVED)).toBeDefined();
        expect(rankOf(VEIL)).toBeLessThan(rankOf(MOVED));

        show(ARTIF_BRETAGNE);

        expect(theMap().getLayer(MOVED)).toBeUndefined();
        expect(sourceOf(MOVED)).toBeUndefined();
    });
});

describe('d’une carte à l’autre, au zoom des objets', () => {
    // Corrigé le 1er décembre 2026. Le défaut : au retour d'une carte sans objets (consommation carroyée), les objets
    // reviennent dans le rendu même où la couche des carreaux est recréée. useGridDetail pose
    // d'abord ses couches sous les limites, puis drawCells recrée les carreaux sous les limites,
    // donc AU-DESSUS des objets ; le fond, posé au rendu suivant « sous les carreaux »
    // (layerAboveImage rend GRID_FILL), se retrouve lui aussi au-dessus des objets. Son aplat
    // opaque les recouvre : la carte montre le fond de plan seul, les carreaux étant effacés dès
    // que les objets sont chargés, alors que le survol lit toujours des objets invisibles.
    it('garde le fond sous les objets au retour d’une carte sans objets', () => {
        const { show, stage } = zoomOnRennes();
        show(CONSO_BRETAGNE);
        show(ARTIF_BRETAGNE);
        rest();
        rest();

        expect(stage()).toBe('objects');
        BASEMAP_LAYERS.forEach((id) => expect(rankOf(id)).toBeLessThan(rankOf(OBJECTS_35)));
        expect(rankOf(VEIL)).toBeLessThan(rankOf(OBJECTS_35));
    });

    // Corrigé le 1er décembre 2026. Le défaut : les couches d'objets des deux cartes portent le même nom
    // (national-map-detail-<département>). Quand la carte passe de l'une à l'autre et que la
    // présence du fichier du département est déjà connue, useGridDetail tient la couche pour la
    // sienne et ne change que son filtre : la source, la couche de tuiles et les couleurs restent
    // celles de l'autre carte. Ici, la carte de l'artificialisation garde les tuiles
    // occupation_du_sol de la carte des sols, que son filtre (new_is_artificial…) vide en entier.
    it('lit les objets de différence, et non ceux de la carte des sols qu’elle remplace', () => {
        const { show } = zoomOnRennes(SOILS_BRETAGNE);
        show(ARTIF_BRETAGNE);
        rest();
        rest();

        expect(sourceOf(OBJECTS_35).spec).toEqual({ type: 'vector', url: 'pmtiles://https://tuiles.test/vector_tiles/artif_diff_1_2_35.pmtiles' });
        expect(layerOf(OBJECTS_35)['source-layer']).toBe('artif_diff_1_2_35');
        expect(layerOf(OBJECTS_35).paint['fill-color']).toEqual(gridOf(ARTIF_BRETAGNE).detail.color);
        expect(theMap().getLayer(SOIL_OBJECTS_35)).toBeUndefined();
    });

    // Le même défaut dans l'autre sens : la carte des sols garde les objets de différence, rouges
    // et bleus, sous la légende « Sol artificialisé / non artificialisé »
    it('rend à la carte des sols ses propres objets au retour de l’artificialisation carroyée', () => {
        const { show } = zoomOnRennes();
        show(SOILS_BRETAGNE);
        rest();
        rest();

        expect(sourceOf(SOIL_OBJECTS_35).spec).toEqual({ type: 'vector', url: 'pmtiles://https://tuiles.test/vector_tiles/occupation_du_sol_2_35.pmtiles' });
        expect(layerOf(SOIL_OBJECTS_35)['source-layer']).toBe('occupation_du_sol_2_35');
        // Les objets de l'autre carte sont retirés
        expect(theMap().getLayer(OBJECTS_35)).toBeUndefined();
    });

    // Corrigé le 1er décembre 2026. Le défaut : même quand leurs fichiers changent, les objets qui
    // restent d'une carte à l'autre passent sous les carreaux recréés. Sans fond de carte cela ne
    // se voyait pas (les carreaux s'effacent sous les objets chargés) ; tant qu'ils chargent,
    // les carreaux recouvrent maintenant des objets déjà dessinés.
    it('garde les objets au-dessus des carreaux au retour de la carte des sols', () => {
        const { show } = zoomOnRennes(SOILS_BRETAGNE);
        show(ARTIF_BRETAGNE);
        rest();
        rest();

        expect(rankOf(GRID_FILL)).toBeLessThan(rankOf(OBJECTS_35));
        BASEMAP_LAYERS.forEach((id) => expect(rankOf(id)).toBeLessThan(rankOf(OBJECTS_35)));
    });
});

describe('survol entre des objets épars', () => {
    const LAND = { land_id: '35', name: 'Ille-et-Vilaine' };
    const SQUARE = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] };
    const outlined = () => sourceOf(HOVER_SOURCE)?.data as { geometry?: { coordinates: unknown }; features?: unknown[] } | undefined;
    const hover = (drawn: StubMap['drawn']): void =>
        act(() => {
            theMap().drawn = drawn;
            theMap().fire('mousemove');
        });

    it('ne lit pas le carreau masqué sous le pointeur : la carte dit qu’aucun objet n’est là', () => {
        const { stage } = zoomOnRennes();
        hover({ [GRID_FILL]: [CELL_35], [LANDS_FILL]: [LAND] });

        expect(stage()).toBe('objects');
        expect(mapLibreStub.tooltip).toEqual({ name: 'Ille-et-Vilaine', value: 'Pas d’artificialisation nette mesurée à cet endroit entre les deux derniers millésimes' });
        expect(mapLibreStub.tooltipSwatch).toBeNull();
    });

    // Corrigé le 1er décembre 2026. Le défaut : la règle des objets épars n'a été posée que sur le texte. Le contour du
    // survol (outlineHit de gridPointer.ts) cerne toujours le carreau trouvé sous le pointeur, qui
    // n'est plus dessiné (opacité nulle, mais toujours rendu par queryRenderedFeatures) : un carré
    // d'un kilomètre apparaît autour de rien, sous une infobulle qui dit qu'il n'y a rien.
    it('ne cerne pas le carreau masqué sous le pointeur', () => {
        zoomOnRennes();
        theMap().shapes.set(CELL_35, SQUARE);
        hover({ [GRID_FILL]: [CELL_35], [LANDS_FILL]: [LAND] });

        expect(outlined()?.geometry?.coordinates).not.toEqual(SQUARE.coordinates);
    });

    // Corrigé le 1er décembre 2026. Le défaut : là où les objets d'un département ne sont pas publiés, la carte garde
    // ses carreaux et le dit, mais leur survol répond « Pas d'artificialisation mesurée à cet
    // endroit » : `objectsShown` suffit à taire le carreau, qu'il soit masqué ou non (voir aussi
    // pointerReading.test.ts).
    it('lit le carreau que la carte garde là où les objets ne sont pas publiés', () => {
        mapLibreStub.missingFiles = ['artif_diff_1_2_22.pmtiles'];
        const { stage, notice } = mount(ARTIF_BRETAGNE);
        seeDepartments('22', '35');
        zoomTo(15);
        rest();
        rest();
        hover({ [GRID_FILL]: [{ ...CELL_35, DEPART: '["22"]' }], [LANDS_FILL]: [{ land_id: '22', name: "Côtes-d'Armor" }] });

        expect(stage()).toBe('objects');
        expect(notice()).toBe('Les objets de l’OCS GE ne sont pas disponibles partout dans cette vue : la carte y garde ses carreaux.');
        expect(mapLibreStub.tooltip.value).toMatch(/^\+0,25 ha d’artificialisation nette par an/);
    });
});

describe('objets là où aucun carreau n’est dessiné', () => {
    // Corrigé le 1er décembre 2026. Le défaut : les départements à lire sont déduits des carreaux DESSINÉS dans la vue.
    // Ceux des sols couvrent tout le territoire ; ceux de l'artificialisation ne sont dessinés que
    // là où de l'artificialisation a été mesurée (filtre artif_annuel > 0). Une vue rapprochée
    // sans carreau artificialisé (campagne au zoom 15 à 17, ou secteur qui n'a connu que de la
    // désartificialisation, dont les carreaux sont écartés par ce filtre) ne donne plus aucun
    // département : les couches d'objets sont retirées, la légende revient aux carreaux, et les
    // objets désartificialisés de la vue ne sont jamais dessinés.
    it('garde les objets du département quand la vue ne contient aucun carreau artificialisé', () => {
        const { stage } = zoomOnRennes();
        seeDepartments();
        rest();
        rest();

        expect(theMap().getLayer(OBJECTS_35)).toBeDefined();
        expect(stage()).toBe('objects');
    });
});
