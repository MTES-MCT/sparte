import { gridClasses } from '../../gridded';
import { ARTIF_GRID_BOUNDS_HA, ARTIF_GRID_CLASSES, artifFluxCells, artifGridClassIndex, artifGridValueHa, artifGridZoneFilter } from './artifFluxCells';
import { hasCode } from './cells';

const describeValue = (valueHa: number | null, cellSizeKm: number): string => (valueHa === null ? 'rien' : `${valueHa} ha/an sur ${cellSizeKm} km`);
const cellsOf = (zone: string, displayed = { scale: 'REGION', landIds: [] as string[] }) => artifFluxCells({ zone, displayed, describeValue });

const PLACEMENT = ['coalesce', ['get', 'placement'], ''];
const AT_REAL_POSITION = ['!=', PLACEMENT, 'cartouche'];

describe('artificialisation carroyée', () => {
    it('a ses propres bornes, en hectares par an, symétriques autour de zéro', () => {
        expect(ARTIF_GRID_BOUNDS_HA).toEqual([-1, -0.2, -0.05, 0, 0.05, 0.2, 1]);
        expect(ARTIF_GRID_CLASSES.map(({ name }) => name)).toEqual([
            'Moins de −1 ha/an',
            'De −1 à −0,2 ha/an',
            'De −0,2 à −0,05 ha/an',
            'De −0,05 à 0 ha/an',
            'De 0 à 0,05 ha/an',
            'De 0,05 à 0,2 ha/an',
            'De 0,2 à 1 ha/an',
            'Plus de 1 ha/an',
        ]);
        expect(cellsOf('FRANCE').bounds).toEqual([-10000, -2000, -500, 0, 500, 2000, 10000]);
    });

    it('peint la désartificialisation nette en bleu et l’artificialisation nette en rouge, à clarté égale pour un même ordre de grandeur', () => {
        const colors = ARTIF_GRID_CLASSES.map(({ color }) => color);
        const lightnessOf = (hex: string): number => {
            const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
            return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
        };
        const isBlue = (hex: string): boolean => parseInt(hex.slice(5, 7), 16) > parseInt(hex.slice(1, 3), 16);

        expect(colors).toHaveLength(8);
        expect(new Set(colors).size).toBe(8);
        expect(colors.map(isBlue)).toEqual([true, true, true, true, false, false, false, false]);
        // Du plus sombre au plus clair vers zéro, puis du plus clair au plus sombre
        const lightness = colors.map(lightnessOf);
        expect([...lightness.slice(0, 4)].sort((x, y) => x - y)).toEqual(lightness.slice(0, 4));
        expect([...lightness.slice(4)].sort((x, y) => y - x)).toEqual(lightness.slice(4));
        // Les classes de la consommation carroyée ont d'autres couleurs
        expect(colors).not.toEqual(expect.arrayContaining(gridClasses(null).map(({ color }) => color)));
    });

    it('lit le rythme annuel net des tuiles, en m² par km² et par an, et le rend en hectares par an', () => {
        expect(artifGridValueHa({ artif_net_annuel: 2500, artif_annuel: 4000, artif: 10000 })).toBe(0.25);
        expect(artifGridValueHa({ artif_net_annuel: -700 })).toBe(-0.07);
        // Ni le rythme brut ni le total sur la durée entre les millésimes ne sont ce que la carte dessine
        expect(artifGridValueHa({ artif_annuel: 4000, artif: 10000 })).toBe(0);
    });

    it('range une valeur égale à une borne dans la classe supérieure', () => {
        expect([-3, -1, -0.5, -0.2, -0.05, -0.01, 0.01, 0.05, 0.19, 0.2, 3].map(artifGridClassIndex)).toEqual([0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7]);
    });

    it('ne dessine que les carreaux dont le rythme net n’est pas nul, dans un sens ou dans l’autre', () => {
        expect(cellsOf('FRANCE').filter).toEqual(['all', ['!=', ['coalesce', ['get', 'artif_net_annuel'], 0], 0], ['!=', PLACEMENT, 'reel']]);
        expect(cellsOf('FRANCE').value).toEqual(['coalesce', ['get', 'artif_net_annuel'], 0]);
    });

    it('retient pour la France entière la métropole et les carreaux d’outre-mer déplacés dans leurs cartouches', () => {
        // Tout sauf les carreaux d'outre-mer à leur position réelle, hors de la vue
        expect(artifGridZoneFilter('FRANCE', { scale: 'REGION', landIds: [] })).toEqual(['!=', PLACEMENT, 'reel']);
    });

    it('retient pour l’Hexagone la métropole sans la Corse ni l’outre-mer', () => {
        expect(artifGridZoneFilter('HEXAGONE', { scale: 'REGION', landIds: [] })).toEqual(['all', ['==', PLACEMENT, ''], ['!', hasCode('REGION', '94')]]);
    });

    it('retient pour un territoire d’outre-mer ses carreaux à leur position réelle', () => {
        expect(artifGridZoneFilter('REGION_01', { scale: 'DEPART', landIds: ['971'] })).toEqual(['all', AT_REAL_POSITION, hasCode('REGION', '01')]);
    });

    it('retient les carreaux du territoire affiché, d’après les listes de codes de la tuile', () => {
        expect(artifGridZoneFilter('REGION_53', { scale: 'DEPART', landIds: ['22', '29', '35', '56'] })).toEqual(['all', AT_REAL_POSITION, hasCode('REGION', '53')]);
        expect(artifGridZoneFilter('DEPART_35', { scale: 'COMM', landIds: ['35238'] })).toEqual(['all', AT_REAL_POSITION, hasCode('DEPART', '35')]);
        expect(artifGridZoneFilter('EPCI_243500139', { scale: 'COMM', landIds: ['35238'] })).toEqual(['all', AT_REAL_POSITION, hasCode('EPCI', '243500139')]);
    });

    it('retient les carreaux des EPCI dessinés quand ils débordent du territoire affiché', () => {
        expect(artifGridZoneFilter('DEPART_35', { scale: 'EPCI', landIds: ['243500139', '200070662'] })).toEqual(['all', AT_REAL_POSITION, ['any', hasCode('EPCI', '243500139'), hasCode('EPCI', '200070662')]]);
    });

    it('dit le rythme d’un carreau de 1 km et la moyenne d’un bloc', () => {
        const { read } = cellsOf('FRANCE');

        expect(read({ artif_net_annuel: 2500 })).toEqual({ name: 'Carreau de 1 km × 1 km', valueText: '0.25 ha/an sur 1 km', classIndex: 6 });
        expect(read({ artif_net_annuel: 100, resolution_km: 5 })).toEqual({ name: 'Bloc de 5 km × 5 km', valueText: '0.01 ha/an sur 5 km', classIndex: 4 });
        // La désartificialisation l'emporte
        expect(read({ artif_net_annuel: -3000 })).toEqual({ name: 'Carreau de 1 km × 1 km', valueText: '-0.3 ha/an sur 1 km', classIndex: 1 });
    });

    it('couvre toutes les zones, outre-mer compris', () => {
        expect(cellsOf('FRANCE').texts.outside).toBeNull();
        expect(cellsOf('REGION_01').texts.outside).toBeNull();
    });

    it('recrée sa source d’une zone à l’autre', () => {
        expect(cellsOf('FRANCE').key).not.toBe(cellsOf('REGION_53').key);
        expect(cellsOf('FRANCE').file).toBe('carroyage_artif_national.pmtiles');
        expect(cellsOf('FRANCE').layer).toBe('carroyage_artif_national');
    });
});
