// Artificialisation carroyée de la carte nationale : le rythme annuel d'artificialisation nette
// (artificialisation moins désartificialisation) entre les deux derniers millésimes OCS GE de
// chaque département, par carreau de 1 km × 1 km. La grille est
// celle de la consommation d'espaces carroyée (EPSG:3035, voir gridded.ts) : les deux cartes
// dessinent les mêmes carrés. Cette grille ne couvre que l'Hexagone et la Corse : les DROM ont la
// leur, tracée dans la projection de chaque territoire, aux mêmes résolutions.
//
// La durée entre deux millésimes va de deux à cinq ans selon les départements : la carte dessine
// donc un rythme annuel, le flux de chaque commune divisé par cette durée, pour que deux carreaux
// de départements différents se comparent.
//
// Un seul fichier de tuiles pour toutes les zones, `carroyage_artif_national.pmtiles`, produit par
// le DAG `create_carroyage_artif_national_vector_tiles`. Il est multi-résolution comme celui de la
// consommation : blocs de 5 km (zooms 3 à 5) puis de 2 km (zoom 6), carreaux de 1 km ensuite,
// chacun indiquant son côté dans `resolution_km`. Tous portent la grandeur dessinée,
// `artif_net_annuel`, en m² par km² et par an, négative là où la désartificialisation l'emporte,
// ainsi que ses deux termes (`artif_annuel`, `desartif_annuel`) et les totaux sur la durée (`artif`,
// `desartif`). Chaque
// entité liste ses régions, ses départements et ses EPCI.
//
// Les carreaux d'outre-mer y figurent deux fois, départagés par `placement`, comme les mailles
// des sols artificialisés (voir soilCells.ts) : à leur position réelle (`reel`) et déplacés près
// de l'Hexagone (`cartouche`), là où le fond de la France entière place leurs territoires. Les
// carreaux de l'Hexagone et de la Corse n'ont pas cet attribut.
import type { ExpressionSpecification } from 'maplibre-gl';
import { formatNumber } from '@utils/formatUtils';
import { gridCellName, gridCellSizeKm } from '../../gridded';
import { SIGNED_SYMBOL_COLORS } from '../../artifIndicators';
import type { ValueClass } from '../../values';
import { ZONE_FRANCE, ZONE_HEXAGONE, zoneToLand } from '../../zones';
import { shadeOfLightness } from '../shades';
import { GridCells, cellClassIndex, hasCode } from './cells';

const TILES_FILE = 'carroyage_artif_national.pmtiles';
const TILES_LAYER = 'carroyage_artif_national';

const REGION_CORSE = '94';
const M2_PER_HA = 10000;

// Bornes des classes, en hectares par an et par carreau (pour un bloc : par km², en moyenne). Elles
// sont fixes : un carreau a la même couleur quels que soient le territoire affiché et le zoom.
// Elles sont symétriques autour de zéro : la désartificialisation l'emporte dans près d'un carreau
// sur cinq (27 681 sur 152 457 en métropole, dont 2 986 sous −0,2 ha par an et 303 sous −1,
// mesurés le 1er décembre 2026). Un rythme annuel est bien plus faible que les quatorze années de
// consommation que l'autre carte carroyée peut additionner : ces bornes sont propres à cette carte.
export const ARTIF_GRID_BOUNDS_HA = [-1, -0.2, -0.05, 0, 0.05, 0.2, 1];

// Rouge de l'artificialisation et bleu de la désartificialisation, ceux des anneaux et des objets
// de la carte. Une même clarté par ordre de grandeur des deux côtés de zéro, du plus clair près de
// zéro au plus sombre : la plus claire reste visible sur le fond gris des territoires (clarté 95).
const MAGNITUDE_LIGHTNESS = [90, 74, 58, 42];
const shadesOf = (color: string): string[] => MAGNITUDE_LIGHTNESS.map((lightness) => shadeOfLightness(color, lightness));
const ARTIF_PALETTE = [...shadesOf(SIGNED_SYMBOL_COLORS.decrease).reverse(), ...shadesOf(SIGNED_SYMBOL_COLORS.increase)];

// Autant de décimales que la borne en demande : « 0,05 », « 0,2 », « 1 » ; « −0,2 » sous zéro
const formatBound = (value: number): string => {
    const number = formatNumber({ number: Math.abs(value), decimals: Math.min(2, (String(Math.abs(value)).split('.')[1] ?? '').length) });
    return value < 0 ? `−${number}` : number;
};

const className = (from: number | undefined, to: number | undefined): string => {
    if (from === undefined) return `Moins de ${formatBound(to as number)} ha/an`;
    return to === undefined ? `Plus de ${formatBound(from)} ha/an` : `De ${formatBound(from)} à ${formatBound(to)} ha/an`;
};

export const ARTIF_GRID_CLASSES: ValueClass[] = ARTIF_PALETTE.map((color, index) => {
    const from = index === 0 ? undefined : ARTIF_GRID_BOUNDS_HA[index - 1];
    const to = ARTIF_GRID_BOUNDS_HA[index];
    return { from, to, color, name: className(from, to) };
});

export const ARTIF_GRID_METHOD_LABEL =
    'Surface artificialisée moins surface désartificialisée entre les deux derniers millésimes OCS GE de chaque département, divisées par le nombre d’années qui les séparent, par carreau de 1 km × 1 km (100 ha). ' +
    "Classes à bornes fixes. À l'échelle du pays, blocs de 2 ou 5 km de côté, colorés selon leur moyenne par km²";

// Rythme annuel net, calculé dans les tuiles : négatif là où la désartificialisation l'emporte
const NET_M2: ExpressionSpecification = ['coalesce', ['get', 'artif_net_annuel'], 0];

// Rythme annuel d'artificialisation nette d'un carreau, en hectares par an, d'après les attributs de
// sa tuile (en m² par an). Pour un bloc agrégé, c'est une moyenne : des hectares par km² et par an.
export const artifGridValueHa = (properties: Record<string, unknown>): number =>
    typeof properties.artif_net_annuel === 'number' ? properties.artif_net_annuel / M2_PER_HA : 0;

export const artifGridClassIndex = (valueHa: number): number => cellClassIndex(ARTIF_GRID_BOUNDS_HA, valueHa);

// Territoires dessinés d'une zone, dont dépendent les carreaux retenus
type Displayed = { scale: string; landIds: string[] };

const PLACEMENT: ExpressionSpecification = ['coalesce', ['get', 'placement'], ''];
const AT_REAL_POSITION: ExpressionSpecification = ['!=', PLACEMENT, 'cartouche'];

// Carreaux d'une zone de la carte nationale (voir zones.ts).
// - France entière : l'Hexagone, la Corse et les carreaux d'outre-mer déplacés.
// - Hexagone : la métropole sans la Corse.
// - Région, département, EPCI : ses carreaux à leur position réelle. Un EPCI dessiné peut déborder
//   de la région ou du département affiché : les carreaux retenus sont alors ceux des EPCI
//   dessinés, pour qu'aucun ne paraisse à moitié vide.
export const artifGridZoneFilter = (zone: string, { scale, landIds }: Displayed): ExpressionSpecification => {
    if (zone === ZONE_FRANCE) return ['!=', PLACEMENT, 'reel'];
    if (zone === ZONE_HEXAGONE) return ['all', ['==', PLACEMENT, ''], ['!', hasCode('REGION', REGION_CORSE)]];
    const land = zoneToLand(zone);
    if (!land) return AT_REAL_POSITION;
    if (scale === 'EPCI' && landIds.length > 0) return ['all', AT_REAL_POSITION, ['any', ...landIds.map((id) => hasCode('EPCI', id))]] as ExpressionSpecification;
    return ['all', AT_REAL_POSITION, hasCode(land.land_type, land.land_id)];
};
const NOTICE_MISSING =
    'L’artificialisation carroyée n’est pas encore disponible : la carte « Rythme annuel d’artificialisation nette » montre le rythme de chaque territoire.';

type ArtifFluxCellsOptions = {
    // Zone de la carte nationale et territoires qui y sont dessinés
    zone: string;
    displayed: Displayed;
    // Texte de la valeur d'un carreau, en hectares par an, d'après son côté en km (au-delà de 1 km : un
    // bloc, dont la valeur est une moyenne par km²) ; null : pas de carreau dessiné à cet endroit
    describeValue: (valueHa: number | null, cellSizeKm: number) => string;
};

// Carreaux de l'artificialisation d'une zone, tels que le moteur des carreaux les dessine
export const artifFluxCells = ({ zone, displayed, describeValue }: ArtifFluxCellsOptions): GridCells => {
    return {
        key: `${TILES_FILE}|${zone}`,
        file: TILES_FILE,
        layer: TILES_LAYER,
        // Seuls les carreaux dont le rythme net n'est pas nul (au moins 0,5 m² par an, dans un sens ou dans l'autre) : ailleurs le fond des territoires reste visible
        filter: ['all', ['!=', NET_M2, 0], artifGridZoneFilter(zone, displayed)],
        value: NET_M2,
        bounds: ARTIF_GRID_BOUNDS_HA.map((bound) => bound * M2_PER_HA),
        classes: ARTIF_GRID_CLASSES,
        antialias: true,
        landColor: '#f0f0f0',
        read: (properties) => {
            const cellSizeKm = gridCellSizeKm(properties);
            const valueHa = artifGridValueHa(properties);
            return { name: gridCellName(cellSizeKm), valueText: describeValue(valueHa, cellSizeKm), classIndex: artifGridClassIndex(valueHa) };
        },
        texts: {
            empty: describeValue(null, 1),
            loading: 'Chargement des carreaux…',
            missing: NOTICE_MISSING,
            // La carte couvre toutes les zones : l'Hexagone, la Corse et les DROM
            outside: null,
            caption: 'carreaux de 1 km × 1 km · rythme annuel net entre les deux derniers millésimes OCS GE de chaque département',
            spoken: 'par carreau de 1 km × 1 km, en rythme annuel net entre les deux derniers millésimes OCS GE de chaque département',
        },
    };
};
