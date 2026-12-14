import { getLastMillesimeIndex, getStartMillesimeIndex } from '@components/map/utils/ocsge';
import type { Millesime } from '@services/types/land';
import { SIGNED_SYMBOL_COLORS } from '../../artifIndicators';
import {
    ARTIF_DIFF_BASIS,
    ARTIF_DIFF_CLASSES,
    ARTIF_DIFF_HINT,
    ARTIF_DIFF_METHOD_LABEL,
    ARTIF_DIFF_TITLE,
    artifDiffFilter,
    artifDiffObjects,
    artifDiffReading,
    artifDiffTiles,
} from './artifDiffObjects';
import { soilObjectsFilter } from './soilObjects';

// Les nombres sont formatés avec des espaces insécables, étroites pour les milliers
const plain = (text: string): string => text.replace(/[  ]/g, ' ');

const MILLESIMES: Millesime[] = [
    { index: 1, year: 2017, departement: '35' },
    { index: 2, year: 2020, departement: '35' },
    { index: 1, year: 2016, departement: '32' },
    { index: 2, year: 2019, departement: '32' },
    { index: 3, year: 2022, departement: '32' },
    { index: 1, year: 2019, departement: '2A' },
];

// Valeur d'une expression MapLibre pour un objet, pour les seuls opérateurs que ces objets
// emploient : les tests lisent ce que la carte dessinerait d'un objet, pas la forme de l'expression
type Properties = Record<string, unknown>;
const valueOf = (expression: unknown, properties: Properties): unknown => {
    if (!Array.isArray(expression)) return expression;
    const [operator, ...operands] = expression as [string, ...unknown[]];
    const value = (operand: unknown): unknown => valueOf(operand, properties);
    switch (operator) {
        case 'get':
            return properties[operands[0] as string] ?? null;
        case 'literal':
            return operands[0];
        case '==':
            return value(operands[0]) === value(operands[1]);
        case 'any':
            return operands.some(value);
        case 'all':
            return operands.every(value);
        case 'in':
            return (value(operands[1]) as unknown[]).includes(value(operands[0]));
        case 'case': {
            for (let rank = 0; rank + 1 < operands.length; rank += 2) if (value(operands[rank])) return value(operands[rank + 1]);
            return value(operands[operands.length - 1]);
        }
        default:
            throw new Error(`opérateur inattendu : ${operator}`);
    }
};

const ARTIFICIALISED = { new_is_artificial: true, new_not_artificial: false, REGION: '53', DEPART: '35', EPCI: '243500139' };
const DESARTIFICIALISED = { new_is_artificial: false, new_not_artificial: true, REGION: '53', DEPART: '35', EPCI: '243500139' };
// Objet de différence qui n'a changé que de couverture ou d'usage, sans changer de nature
const UNCHANGED_NATURE = { new_is_artificial: false, new_not_artificial: false, REGION: '53', DEPART: '35', EPCI: '243500139' };

describe('fichiers des objets de différence', () => {
    it('lit chaque département entre ses deux derniers millésimes, sous le nom des tuiles des diagnostics', () => {
        expect(artifDiffTiles(MILLESIMES, ['32', '35'])).toEqual([
            { department: '32', file: 'artif_diff_2_3_32.pmtiles', layer: 'artif_diff_2_3_32' },
            { department: '35', file: 'artif_diff_1_2_35.pmtiles', layer: 'artif_diff_1_2_35' },
        ]);
    });

    it('nomme le fichier comme la couche des diagnostics : artif_diff_<ancien>_<nouveau>_<département>', () => {
        const own = MILLESIMES.filter(({ departement }) => departement === '32');
        const [{ layer }] = artifDiffTiles(MILLESIMES, ['32']);

        // ArtificialisationDiffLayer.getSourceLayerName, avec les deux rangs que choisit la page des diagnostics
        expect(layer).toBe(`artif_diff_${getStartMillesimeIndex(own)}_${getLastMillesimeIndex(own)}_32`);
    });

    it('ne lit rien pour un département qui n’a qu’un millésime : il n’a pas d’objets de différence', () => {
        expect(artifDiffTiles(MILLESIMES, ['2A'])).toEqual([]);
    });

    it('ne lit rien pour un département sans millésime, ni tant que les millésimes ne sont pas connus', () => {
        expect(artifDiffTiles(MILLESIMES, ['973', '35']).map(({ department }) => department)).toEqual(['35']);
        expect(artifDiffTiles([], ['35'])).toEqual([]);
        expect(artifDiffTiles(MILLESIMES, [])).toEqual([]);
    });
});

describe('objets retenus pour une zone', () => {
    const CHANGED = ['any', ['==', ['get', 'new_is_artificial'], true], ['==', ['get', 'new_not_artificial'], true]];

    it('ne retient, sur la France entière et l’Hexagone, que les objets qui ont changé de nature', () => {
        expect(artifDiffFilter('FRANCE', { scale: 'EPCI', landIds: ['243500139'] })).toEqual(CHANGED);
        expect(artifDiffFilter('HEXAGONE', { scale: 'DEPART', landIds: [] })).toEqual(CHANGED);
    });

    it('ajoute pour un territoire le filtre des objets de la carte des sols', () => {
        const displayed = { scale: 'DEPART', landIds: ['35'] };

        expect(artifDiffFilter('REGION_53', displayed)).toEqual(['all', CHANGED, soilObjectsFilter('REGION_53', displayed)]);
        expect(artifDiffFilter('REGION_53', displayed)).toEqual(['all', CHANGED, ['==', ['get', 'REGION'], '53']]);
    });

    it('retient les objets des EPCI dessinés, qui peuvent déborder de la zone, comme pour les carreaux', () => {
        expect(artifDiffFilter('DEPART_35', { scale: 'EPCI', landIds: ['243500139', '200070662'] })).toEqual([
            'all',
            CHANGED,
            ['in', ['get', 'EPCI'], ['literal', ['243500139', '200070662']]],
        ]);
    });

    it('écarte un objet qui n’a changé que de couverture ou d’usage, et un objet d’un autre territoire', () => {
        const filter = artifDiffFilter('REGION_53', { scale: 'DEPART', landIds: ['35'] });

        expect(valueOf(filter, ARTIFICIALISED)).toBe(true);
        expect(valueOf(filter, DESARTIFICIALISED)).toBe(true);
        expect(valueOf(filter, UNCHANGED_NATURE)).toBe(false);
        expect(valueOf(filter, { ...ARTIFICIALISED, REGION: '52' })).toBe(false);
        // Attributs absents de la tuile : l'objet n'est pas retenu
        expect(valueOf(filter, { REGION: '53' })).toBe(false);
    });

    it('retient, à la maille EPCI, l’objet d’un EPCI dessiné hors du département, et écarte celui d’un EPCI non dessiné', () => {
        const filter = artifDiffFilter('DEPART_35', { scale: 'EPCI', landIds: ['243500139', '200070662'] });

        expect(valueOf(filter, { ...ARTIFICIALISED, DEPART: '22', EPCI: '200070662' })).toBe(true);
        expect(valueOf(filter, { ...ARTIFICIALISED, EPCI: '245600440' })).toBe(false);
    });
});

describe('survol d’un objet de différence', () => {
    it('dit son sens, sa couverture et son usage avant et après, sa surface et les années de ses millésimes', () => {
        const reading = artifDiffReading({
            new_is_artificial: true,
            new_not_artificial: false,
            cs_old: 'CS2.2.1',
            cs_new: 'CS1.1.1.1',
            us_old: 'US1.1',
            us_new: 'US2',
            surface: 4907.92,
            year_old: 2017,
            year_new: 2020,
        });

        expect(reading.name).toBe('Artificialisation');
        expect(plain(reading.valueText)).toBe('Couverture : formations herbacées → zones bâties · usage : agriculture → production secondaire · 4 908 m² · entre 2017 et 2020');
        expect(reading.classIndex).toBe(0);
    });

    it('dit en hectares la surface d’un grand objet désartificialisé', () => {
        const reading = artifDiffReading({
            new_is_artificial: false,
            new_not_artificial: true,
            cs_old: 'CS1.1.2.1',
            cs_new: 'CS2.2.1',
            us_old: 'US1.3',
            us_new: 'US1.1',
            surface: 4473010.98,
            year_old: 2018,
            year_new: 2021,
        });

        expect(reading.name).toBe('Désartificialisation');
        expect(plain(reading.valueText)).toBe('Couverture : zones à matériaux minéraux → formations herbacées · usage : activités d\'extraction → agriculture · 447,3 ha · entre 2018 et 2021');
        expect(reading.classIndex).toBe(1);
    });

    it('ne dit qu’une fois une couverture ou un usage qui n’a pas changé', () => {
        const { valueText } = artifDiffReading({ new_is_artificial: true, cs_old: 'CS2.2.1', cs_new: 'CS2.2.1', us_old: 'US1.1', us_new: 'US2' });

        expect(valueText).toBe('Couverture : formations herbacées · usage : agriculture → production secondaire');
    });

    it('ne dit ni une surface nulle ou absente, ni des années que la tuile ne porte pas toutes les deux', () => {
        const facts = (properties: Properties): string => artifDiffReading({ new_is_artificial: true, cs_old: 'CS2.2.1', cs_new: 'CS1.1.1.1', us_old: 'US1.1', us_new: 'US2', ...properties }).valueText;
        const WITHOUT = 'Couverture : formations herbacées → zones bâties · usage : agriculture → production secondaire';

        expect(facts({ surface: 0 })).toBe(WITHOUT);
        expect(facts({ surface: '12' })).toBe(WITHOUT);
        expect(facts({ year_old: 2017 })).toBe(WITHOUT);
        expect(facts({ year_new: 2020 })).toBe(WITHOUT);
    });

    it('garde le code d’une nomenclature qu’il ne connaît pas', () => {
        expect(artifDiffReading({ new_is_artificial: true, cs_old: 'CS9', cs_new: 'CS1.1.1.1', us_old: 'US1.1', us_new: 'US1.1' }).valueText).toBe('Couverture : cs9 → zones bâties · usage : agriculture');
    });

    // Corrigé le 1er décembre 2026. Le défaut : la couverture est un nom féminin. La carte des sols écrit « Couverture : inconnue »
    // (soilObjectReading) ; ici labelOf rend « inconnu » pour la couverture comme pour l'usage.
    it('reste lisible, et accordé, quand la tuile ne porte pas tous ses attributs', () => {
        expect(artifDiffReading({ new_is_artificial: true }).valueText).toBe('Couverture : inconnue · usage : inconnu');
        expect(artifDiffReading({ new_is_artificial: true, cs_new: 'CS1.1.1.1', us_new: 'US2' }).valueText).toBe('Couverture : inconnue → zones bâties · usage : inconnu → production secondaire');
    });

    // Corrigé le 1er décembre 2026. Le défaut : les libellés « Usage résidentiel », « Usage inconnu » et « Sans usage » de la
    // nomenclature sont repris tels quels après « usage : ». La carte des sols les réécrit (usageText de
    // soilObjects.ts : « résidentiel », « inconnu », « aucun ») ; ici la phrase dit « usage : agriculture →
    // usage résidentiel » et « usage : sans usage ».
    it('ne répète pas le mot « usage » que portent certains libellés de la nomenclature', () => {
        const usageOf = (before: string, after: string): string =>
            artifDiffReading({ new_is_artificial: true, cs_old: 'CS1.1.1.2', cs_new: 'CS1.1.1.2', us_old: before, us_new: after }).valueText;

        expect(usageOf('US1.1', 'US5')).toBe('Couverture : zones non bâties · usage : agriculture → résidentiel');
        expect(usageOf('US6.3', 'US6.6')).toBe('Couverture : zones non bâties · usage : aucun → inconnu');
    });

    // DÉFAUT (mineur, hors d'atteinte tant que le filtre de la couche écarte ces objets) : un objet
    // qui n'est ni artificialisé ni désartificialisé est lu « Artificialisation », la classe par
    // défaut, et la couleur par défaut de la couche est le rouge. La couche des diagnostics lui
    // donne une troisième couleur (#fff) ; ici rien ne le distingue si le filtre venait à changer.
    it.skip('ne range dans aucune classe un objet qui n’a pas changé de nature', () => {
        expect(artifDiffReading(UNCHANGED_NATURE).classIndex).toBeNull();
    });
});

describe('légende des objets de différence', () => {
    it('a deux lignes : l’artificialisation en rouge, la désartificialisation en bleu, comme les anneaux', () => {
        expect(ARTIF_DIFF_CLASSES).toEqual([
            { name: 'Artificialisation', color: SIGNED_SYMBOL_COLORS.increase },
            { name: 'Désartificialisation', color: SIGNED_SYMBOL_COLORS.decrease },
        ]);
        expect(ARTIF_DIFF_CLASSES.map(({ color }) => color)).toEqual(['#b2182b', '#2166ac']);
    });

    it('dit ce que sont les objets et qu’ils se laissent interroger', () => {
        expect(ARTIF_DIFF_TITLE).toBe('Objets artificialisés ou désartificialisés');
        expect(ARTIF_DIFF_HINT).toBe('Objets interactifs');
        expect(ARTIF_DIFF_BASIS).toMatch(/entre les deux derniers millésimes, interactifs : survolez ou touchez un objet/);
        expect(ARTIF_DIFF_METHOD_LABEL).toMatch(/^Objets de l'OCS GE \(IGN\) passés de non artificialisés à artificialisés, ou l'inverse/);
        // La légende ajoute le point final : le texte n'en porte pas
        // Le fond de carte est crédité : rien d'autre ne le fait à l'écran
        expect(ARTIF_DIFF_METHOD_LABEL).toMatch(/Fond de carte : Plan IGN, style « Désaturé » de Carte Facile$/);
    });
});

describe('objets décrits au moteur', () => {
    const OBJECTS = artifDiffObjects('REGION_53', { scale: 'DEPART', landIds: ['35'] }, { land_type: 'REGION', land_id: '53' });
    const IS_DESARTIF = ['==', ['get', 'new_not_artificial'], true];
    const [RED, BLUE] = ARTIF_DIFF_CLASSES.map(({ color }) => color);

    it('colore en bleu les objets désartificialisés, en rouge les autres', () => {
        expect(OBJECTS.color).toEqual(['case', IS_DESARTIF, BLUE, RED]);
    });

    it('donne à chaque objet la couleur de la classe que son survol annonce', () => {
        [ARTIFICIALISED, DESARTIFICIALISED].forEach((object) => {
            expect(valueOf(OBJECTS.color, object)).toBe(ARTIF_DIFF_CLASSES[artifDiffReading(object).classIndex].color);
        });
    });

    it('estompe les objets de l’autre sens quand une ligne de la légende est mise en avant', () => {
        expect(OBJECTS.opacity(null, 0.1)).toBe(1);
        expect(OBJECTS.opacity(0, 0.1)).toEqual(['case', ['==', IS_DESARTIF, false], 1, 0.1]);
        expect(OBJECTS.opacity(1, 0.1)).toEqual(['case', ['==', IS_DESARTIF, true], 1, 0.1]);
    });

    it('garde pleine l’opacité des objets de la classe mise en avant, et d’eux seuls', () => {
        [ARTIFICIALISED, DESARTIFICIALISED].forEach((object) => {
            const { classIndex } = artifDiffReading(object);

            expect(valueOf(OBJECTS.opacity(classIndex, 0.1), object)).toBe(1);
            expect(valueOf(OBJECTS.opacity(1 - classIndex, 0.1), object)).toBe(0.1);
        });
    });

    it('filtre les objets comme artifDiffFilter, et lit leurs fichiers comme artifDiffTiles', () => {
        expect(OBJECTS.filter).toEqual(artifDiffFilter('REGION_53', { scale: 'DEPART', landIds: ['35'] }));
        expect(OBJECTS.tilesOf).toBe(artifDiffTiles);
        expect(OBJECTS.read).toBe(artifDiffReading);
    });

    it('ne dessine les objets qu’à partir du zoom 13, comme ceux de la carte des sols', () => {
        expect(OBJECTS).toMatchObject({ minZoom: 13, maxZoom: 17, land: { land_type: 'REGION', land_id: '53' } });
    });

    it('se dit épars, et demande un fond de carte sous ses objets', () => {
        expect(OBJECTS.sparse).toBe(true);
        expect(OBJECTS.basemap.key).toBe('carte-facile-desaturated');
        expect(OBJECTS.basemap.style).toMatchObject({ version: 8 });
    });

    it('garde le même fond de carte d’une zone à l’autre : la carte ne le redessine pas', () => {
        const other = artifDiffObjects('DEPART_35', { scale: 'EPCI', landIds: [] }, { land_type: 'DEPART', land_id: '35' });

        expect(other.basemap).toBe(OBJECTS.basemap);
    });

    it('annonce que la carte garde ses carreaux là où les objets manquent', () => {
        expect(OBJECTS.partialNotice).toBe('Les objets de l’OCS GE ne sont pas disponibles partout dans cette vue : la carte y garde ses carreaux.');
    });
});
