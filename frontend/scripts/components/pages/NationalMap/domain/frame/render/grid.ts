// Mailles carrées en aplat, à bornes fixes, dessinées par MapLibre sur le contour des territoires
// de la zone. Trois familles de cartes : la consommation d'espaces carroyée (une carte par
// destination et une pour toutes : mêmes bornes, chacune dans la couleur de sa destination),
// l'artificialisation carroyée, sur la même grille avec ses propres bornes, dont les objets de
// différence remplacent les mailles aux grands zooms, et les sols artificialisés de l'OCS GE,
// dont les objets les remplacent de même.
import type { NationalMapFeature } from '@services/api';
import { formatNumber } from '@utils/formatUtils';
import { isArtifFluxIndicator } from '../../../artifIndicators';
import { GRID_METHOD_LABEL, consoCells, gridCellName, gridClasses, isInGridCoverage } from '../../../gridded';
import { GRID_DESTINATIONS } from '../../../indicators';
import { NO_DATA_COLOR, formatValue, periodLabel } from '../../../values';
import { chartsLandOf } from '../../../zones';
import { ARTIF_DIFF_BASIS, ARTIF_DIFF_CLASSES, ARTIF_DIFF_HINT, ARTIF_DIFF_METHOD_LABEL, ARTIF_DIFF_TITLE, artifDiffObjects } from '../../grid/artifDiffObjects';
import { ARTIF_GRID_CLASSES, ARTIF_GRID_METHOD_LABEL, artifFluxCells } from '../../grid/artifFluxCells';
import { SOIL_CLASSES, SOIL_METHOD_LABEL, SOIL_NO_DATA_LABEL, soilCells } from '../../grid/soilCells';
import { SOIL_IMAGE_BASIS, SOIL_IMAGE_CLASSES, dominantGeneration, soilImage, soilImageMethod } from '../../grid/soilImage';
import { SOIL_OBJECTS_BASIS, SOIL_OBJECTS_HINT, SOIL_OBJECTS_METHOD_LABEL, SOIL_OBJECT_CLASSES, soilObjects } from '../../grid/soilObjects';
import type { FrameBase, FrameContext, FrameRender, LegendModel, Period } from '../types';
import { legendSignature } from './points';

// Les lignes de la légende ont le même sens pour toutes les cartes carroyées de la consommation :
// une classe mise en avant le reste d'une destination à l'autre, comme d'une période à l'autre
const SHARED_CONSO_LEGEND = { id: 'grid' };

// Territoires dessinés sous les carreaux de la consommation. La géographie est réelle : sur la
// France entière et l'Hexagone, les territoires d'outre-mer (déplacés par le fond, et hors carroyage)
// sont retirés. Chaque fond n'est filtré qu'une fois : tant qu'il ne change pas, la carte reçoit le
// même tableau et ne redessine ni ne recadre son fond, ce qui garde le zoom d'une destination ou
// d'une période à l'autre.
const coveredFeatures = new WeakMap<FrameBase, NationalMapFeature[]>();
const consoFeaturesOf = (base: FrameBase): NationalMapFeature[] => {
    if (base.parent !== null) return base.features;
    const covered = coveredFeatures.get(base) ?? base.features.filter((feature) => isInGridCoverage(feature.properties.zone));
    coveredFeatures.set(base, covered);
    return covered;
};

const landIdsOf = (features: NationalMapFeature[]): string[] => features.map((feature) => feature.properties.land_id);

const buildConsoGrid = ({ base, indicator }: FrameContext, period: Period): { render: FrameRender; legend: LegendModel } => {
    const periodText = periodLabel(period.startYear, period.endYear);
    const destination = indicator.destination ?? null;
    // Complément qui désigne la destination dans les textes ; vide pour toutes les destinations
    const ofDestination = destination ? ` ${GRID_DESTINATIONS[destination].complement}` : '';
    const features = consoFeaturesOf(base);
    return {
        render: {
            renderer: 'grid',
            mode: 'grid',
            features,
            insets: [],
            separation: [],
            parentBoundary: base.parentBoundary,
            cells: consoCells({
                zone: base.zone,
                displayed: { scale: base.scale, landIds: landIdsOf(features) },
                covered: features.length === 0 || features.some((feature) => isInGridCoverage(feature.properties.zone)),
                destination,
                period,
                periodText,
                describeValue: (valueHa, cellSizeKm) => {
                    if (valueHa === null) return `Pas de consommation${ofDestination} localisée dans ce carreau ${periodText}`;
                    const value = formatValue(valueHa, indicator);
                    // À petite échelle les carreaux sont regroupés en blocs, dont la valeur est une moyenne par km²
                    return cellSizeKm > 1
                        ? `${value} consommés${ofDestination} par km², en moyenne sur ce ${gridCellName(cellSizeKm).toLowerCase()} ${periodText}`
                        : `${value} consommés${ofDestination} dans ce carreau ${periodText}`;
                },
            }),
            detail: null,
            image: null,
        },
        // Classes à bornes fixes : leur sens ne dépend ni de la période ni de la destination, seule
        // leur couleur est celle de la destination
        legend: {
            kind: 'grid',
            signature: legendSignature({ base, indicator: SHARED_CONSO_LEGEND }),
            title: indicator.label,
            classes: gridClasses(destination),
            // Par km² : la grandeur d'un carreau de 1 km comme d'un bloc de carreaux regroupés à petite échelle
            basis: `Par km², ${periodText}`,
            method: destination
                ? `${GRID_METHOD_LABEL}. Seule la consommation${ofDestination} est représentée, dans la couleur de cette destination, avec les bornes de la carte de toutes les destinations, pour que les cartes se comparent`
                : GRID_METHOD_LABEL,
            noData: null,
            detail: null,
            image: null,
        },
    };
};

// Artificialisation carroyée, en rythme annuel : la grille de la consommation en métropole, des
// carreaux de même taille dans les DROM
const BETWEEN_MILLESIMES = 'entre les deux derniers millésimes';
const M2_PER_HA = 10000;
// Plus petite valeur écrite en hectares, à deux décimales
const SMALLEST_HA_WRITTEN = 0.01;
const PER_YEAR = 'par an, en moyenne';
// Toutes les zones sont couvertes, comme pour les sols artificialisés : la France entière garde ses
// territoires d'outre-mer rapprochés de l'Hexagone, sur lesquels se posent leurs carreaux déplacés
const buildArtifFluxGrid = ({ base, indicator }: FrameContext): { render: FrameRender; legend: LegendModel } => {
    const displayed = { scale: base.scale, landIds: landIdsOf(base.features) };
    return {
        render: {
            renderer: 'grid',
            mode: 'grid',
            features: base.features,
            insets: base.insets,
            separation: base.separation,
            parentBoundary: base.parentBoundary,
            cells: artifFluxCells({
                zone: base.zone,
                displayed,
                describeValue: (valueHa, cellSizeKm) => {
                    // « à cet endroit » : la phrase vaut aussi quand les objets ont remplacé les carreaux
                    if (valueHa === null) return `Pas d’artificialisation nette mesurée à cet endroit ${BETWEEN_MILLESIMES}`;
                    // « +0,12 ha » : l'unité de la carte dit déjà « par an », que la phrase replace. En
                    // dessous de 0,01 ha, la valeur s'écrirait « 0,00 ha » sur un carreau coloré : elle
                    // est dite en m². Le signe est écrit : une valeur négative est une désartificialisation nette.
                    const size = Math.abs(valueHa);
                    const amount = size < SMALLEST_HA_WRITTEN ? `${formatNumber({ number: size * M2_PER_HA, decimals: 0 })} m²` : formatValue(size, { ...indicator, unit: 'ha' });
                    const value = `${valueHa < 0 ? '−' : '+'}${amount}`;
                    // À petite échelle les carreaux sont regroupés en blocs, dont la valeur est une moyenne par km²
                    return cellSizeKm > 1
                        ? `${value} d’artificialisation nette ${PER_YEAR}, par km² de ce ${gridCellName(cellSizeKm).toLowerCase()}, ${BETWEEN_MILLESIMES}`
                        : `${value} d’artificialisation nette ${PER_YEAR}, dans ce carreau ${BETWEEN_MILLESIMES}`;
                },
            }),
            // En zoomant, les objets de différence de l'OCS GE remplacent les carreaux qui les additionnent
            detail: artifDiffObjects(base.zone, displayed, chartsLandOf(base.zone)),
            image: null,
        },
        legend: {
            kind: 'grid',
            signature: legendSignature({ base, indicator }),
            title: indicator.label,
            classes: ARTIF_GRID_CLASSES,
            // Par km² : la grandeur d'un carreau de 1 km comme d'un bloc de carreaux regroupés à petite échelle
            basis: `Par km² et par an, ${BETWEEN_MILLESIMES}`,
            method: ARTIF_GRID_METHOD_LABEL,
            noData: null,
            detail: {
                title: ARTIF_DIFF_TITLE,
                classes: ARTIF_DIFF_CLASSES,
                basis: ARTIF_DIFF_BASIS,
                method: ARTIF_DIFF_METHOD_LABEL,
                hint: ARTIF_DIFF_HINT,
            },
            image: null,
        },
    };
};

// Départements de la zone quand elle est un EPCI, d'après son fond
const epciDepartmentsOf = ({ parent }: FrameBase): string[] =>
    parent?.land_type === 'EPCI' ? parent.ancestors.filter((ancestor) => ancestor.land_type === 'DEPART').map((ancestor) => ancestor.land_id) : [];

// Sols artificialisés : toutes les zones sont couvertes, et la France entière garde ses territoires
// d'outre-mer rapprochés de l'Hexagone, sur lesquels se posent leurs mailles déplacées
const buildSoilGrid = ({ base, indicator, data }: FrameContext): { render: FrameRender; legend: LegendModel } => {
    const displayed = { scale: base.scale, landIds: landIdsOf(base.features) };
    // L'image est celle de la génération des chiffres affichés à côté de la carte
    const image = soilImage(base.zone, data.source === 'artif' ? dominantGeneration(Object.values(data.response.lands)) : undefined);
    return {
        render: {
            renderer: 'grid',
            mode: 'grid',
            features: base.features,
            insets: base.insets,
            separation: base.separation,
            parentBoundary: base.parentBoundary,
            cells: soilCells(base.zone, { ...displayed, departments: epciDepartmentsOf(base) }),
            detail: soilObjects(base.zone, displayed, chartsLandOf(base.zone)),
            image,
        },
        legend: {
            kind: 'grid',
            signature: legendSignature({ base, indicator }),
            title: 'Part des sols artificialisés',
            classes: SOIL_CLASSES,
            basis: 'Par maille. Zoomez pour voir les objets OCS GE.',
            method: SOIL_METHOD_LABEL,
            noData: { label: SOIL_NO_DATA_LABEL, color: NO_DATA_COLOR },
            detail: {
                title: 'Nature des sols',
                classes: SOIL_OBJECT_CLASSES,
                basis: SOIL_OBJECTS_BASIS,
                method: SOIL_OBJECTS_METHOD_LABEL,
                hint: SOIL_OBJECTS_HINT,
            },
            image: {
                title: 'Nature des sols',
                classes: SOIL_IMAGE_CLASSES,
                basis: SOIL_IMAGE_BASIS,
                method: soilImageMethod(image),
                noDataColor: NO_DATA_COLOR,
            },
        },
    };
};

export const buildGrid = (ctx: FrameContext): { render: FrameRender; legend: LegendModel } => {
    const { data, indicator } = ctx;
    if (data.source !== 'artif') return buildConsoGrid(ctx, { startYear: data.response.start_year, endYear: data.response.end_year });
    return isArtifFluxIndicator(indicator) ? buildArtifFluxGrid(ctx) : buildSoilGrid(ctx);
};
