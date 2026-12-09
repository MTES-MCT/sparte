// Objets de différence de l'OCS GE sur la carte de l'artificialisation carroyée : aux grands zooms,
// la carte dessine à la place des carreaux les objets eux-mêmes, ceux qui ont été artificialisés
// ou désartificialisés entre les deux derniers millésimes de leur département. Ce sont les tuiles
// de la page Artificialisation des diagnostics, un fichier par département et par couple de
// millésimes (`artif_diff_<ancien>_<nouveau>_<département>.pmtiles`). Seuls les départements en
// vue sont lus.
import { mapStyles } from 'carte-facile';
import type { ExpressionSpecification } from 'maplibre-gl';
import { getCouvertureLabel, getLastMillesimeIndex } from '@components/map/utils/ocsge';
import type { Millesime } from '@services/types/land';
import { formatNumber } from '@utils/formatUtils';
import { SIGNED_SYMBOL_COLORS } from '../../artifIndicators';
import type { ValueClass } from '../../values';
import type { LandRef } from '../../zones';
import type { DetailTiles, GridBasemap, GridDetail, TileReading } from './cells';
import { departmentsOfCells, departmentsOfLands, soilObjectsFilter, usageText } from './soilObjects';

// Zoom de la carte à partir duquel les objets remplacent les carreaux : celui de la carte des sols
// artificialisés. Un carreau de 1 km y fait environ 75 pixels de côté, et une vue une dizaine de
// kilomètres de large. Ces fichiers ne portent que les objets qui ont changé : ils pèsent quelques
// Mo par département, contre plus de cent pour tous les objets.
const OBJECTS_MIN_ZOOM = 13;
// Les tuiles s'arrêtent au zoom 14, la carte les agrandit ensuite
const MAP_MAX_ZOOM = 17;

const TILES_PREFIX = 'artif_diff';

// Fond de carte sous les objets : ils sont épars, et sans fond rien ne dit où l'on est. C'est le
// fond « Désaturé » de Carte Facile (plan de l'IGN en gris), qui laisse ressortir le rouge et le
// bleu des objets.
const DESATURATED_BASEMAP: GridBasemap = { key: 'carte-facile-desaturated', style: mapStyles.desaturated };

// Lignes de la légende des objets, dans l'ordre : leur rang est la classe d'un objet. Rouge pour
// l'artificialisation, bleu pour la désartificialisation, comme les anneaux et les graphiques de la rubrique.
const ARTIF_CLASS = 0;
const DESARTIF_CLASS = 1;
export const ARTIF_DIFF_CLASSES: ValueClass[] = [
    { name: 'Artificialisation', color: SIGNED_SYMBOL_COLORS.increase },
    { name: 'Désartificialisation', color: SIGNED_SYMBOL_COLORS.decrease },
];

export const ARTIF_DIFF_TITLE = 'Objets artificialisés ou désartificialisés';
export const ARTIF_DIFF_BASIS = "Objets de l'OCS GE qui ont changé entre les deux derniers millésimes, interactifs : survolez ou touchez un objet pour lire ce qu'il était et ce qu'il est devenu.";
export const ARTIF_DIFF_HINT = 'Objets interactifs';
export const ARTIF_DIFF_METHOD_LABEL =
    "Objets de l'OCS GE (IGN) passés de non artificialisés à artificialisés, ou l'inverse, entre les deux derniers millésimes de leur département. " +
    'Fond de carte : Plan IGN, style « Désaturé » de Carte Facile';

const IS_ARTIF: ExpressionSpecification = ['==', ['get', 'new_is_artificial'], true];
const IS_DESARTIF: ExpressionSpecification = ['==', ['get', 'new_not_artificial'], true];

// Fichiers des objets de ces départements, entre leurs deux derniers millésimes ; un département
// qui n'en a qu'un n'a pas d'objets de différence
export const artifDiffTiles = (millesimes: Millesime[], departments: string[]): DetailTiles[] =>
    departments.flatMap((department) => {
        const own = millesimes.filter((millesime) => millesime.departement === department);
        const last = getLastMillesimeIndex(own);
        if (last < 2) return [];
        const name = `${TILES_PREFIX}_${last - 1}_${last}_${department}`;
        return [{ department, file: `${name}.pmtiles`, layer: name }];
    });

// Territoires dessinés d'une zone, dont dépendent les objets retenus
type Displayed = { scale: string; landIds: string[] };

// Objets d'une zone de la carte nationale : ceux qui ont été artificialisés ou désartificialisés,
// dans le territoire affiché (chaque objet porte le code de son territoire de chaque niveau, comme
// ceux de la carte des sols)
export const artifDiffFilter = (zone: string, displayed: Displayed): ExpressionSpecification => {
    const changed: ExpressionSpecification = ['any', IS_ARTIF, IS_DESARTIF];
    const inZone = soilObjectsFilter(zone, displayed);
    return inZone ? ['all', changed, inZone] : changed;
};

const M2_PER_HA = 10000;

// « 4 908 m² », « 447,3 ha » à partir d'un hectare
const surfaceText = (surfaceM2: number): string =>
    surfaceM2 >= M2_PER_HA ? `${formatNumber({ number: surfaceM2 / M2_PER_HA, decimals: 1 })} ha` : `${formatNumber({ number: surfaceM2, decimals: 0 })} m²`;

const coverText = (code: unknown): string => (typeof code === 'string' ? getCouvertureLabel(code).toLowerCase() : 'inconnue');

// « zones bâties », ou « formations herbacées → zones bâties » quand la valeur a changé
const changeText = (before: unknown, after: unknown, text: (code: unknown) => string): string => (before === after ? text(after) : `${text(before)} → ${text(after)}`);

// Ce que le survol dit d'un objet : son sens, puis sa couverture et son usage avant et après, sa
// surface et les années de ses deux millésimes
export const artifDiffReading = (properties: Record<string, unknown>): TileReading => {
    const classIndex = properties.new_not_artificial === true ? DESARTIF_CLASS : ARTIF_CLASS;
    const { cs_old: coverBefore, cs_new: coverAfter, us_old: useBefore, us_new: useAfter, surface, year_old: yearBefore, year_new: yearAfter } = properties;
    const facts = [
        `Couverture : ${changeText(coverBefore, coverAfter, coverText)}`,
        // Sans le mot « usage » que répètent certains libellés de la nomenclature
        `usage : ${changeText(useBefore, useAfter, usageText)}`,
        ...(typeof surface === 'number' && surface > 0 ? [surfaceText(surface)] : []),
        ...(typeof yearBefore === 'number' && typeof yearAfter === 'number' ? [`entre ${yearBefore} et ${yearAfter}`] : []),
    ];
    return { name: ARTIF_DIFF_CLASSES[classIndex].name, valueText: facts.join(' · '), classIndex };
};

const NOTICE_PARTIAL = 'Les objets de l’OCS GE ne sont pas disponibles partout dans cette vue : la carte y garde ses carreaux.';

// Objets de différence d'une zone, tels que le moteur des carreaux les dessine. `land` : territoire
// dont la fiche donne les millésimes des départements de la zone.
export const artifDiffObjects = (zone: string, displayed: Displayed, land: LandRef): GridDetail => ({
    minZoom: OBJECTS_MIN_ZOOM,
    maxZoom: MAP_MAX_ZOOM,
    land,
    departmentsOf: departmentsOfCells,
    departmentsWithoutCells: departmentsOfLands(zone),
    tilesOf: artifDiffTiles,
    filter: artifDiffFilter(zone, displayed),
    color: ['case', IS_DESARTIF, ARTIF_DIFF_CLASSES[DESARTIF_CLASS].color, ARTIF_DIFF_CLASSES[ARTIF_CLASS].color],
    outlineColor: 'rgba(255, 255, 255, 0.6)',
    opacity: (highlightedClass, dimmedOpacity) => {
        if (highlightedClass === null) return 1;
        return ['case', ['==', IS_DESARTIF, highlightedClass === DESARTIF_CLASS], 1, dimmedOpacity];
    },
    classes: ARTIF_DIFF_CLASSES,
    read: artifDiffReading,
    caption: 'objets OCS GE artificialisés ou désartificialisés · entre les deux derniers millésimes de chaque département · fond de carte IGN',
    partialNotice: NOTICE_PARTIAL,
    sparse: true,
    basemap: DESATURATED_BASEMAP,
});
