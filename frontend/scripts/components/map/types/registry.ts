import type { Millesime } from "@services/types/land";
import type { NomenclatureType } from "./ocsge";

export const layerCategories = ['orthophoto', 'emprise', 'impermeabilisation', 'artificialisation', 'impermeabilisation-diff', 'artificialisation-diff', 'impermeabilisation-diff-centroid-cluster', 'artificialisation-diff-centroid-cluster', 'friches', 'friches-outline', 'friches-centroid-cluster', 'ocsge-friches', 'ocsge-friches-impermeable', 'ocsge-friches-artificial', 'plan-ign', 'carroyage-lea', 'carroyage-lea-outline', 'zonage-urbanisme'] as const;
export type LayerCategory = typeof layerCategories[number];

export const layerIds = ['orthophoto-layer', 'emprise-layer', 'impermeabilisation-layer', 'artificialisation-layer', 'impermeabilisation-diff-layer', 'artificialisation-diff-layer', 'impermeabilisation-diff-centroid-cluster', 'artificialisation-diff-centroid-cluster', 'friches-layer', 'friches-centroid-cluster', 'ocsge-friches-layer', 'ocsge-friches-impermeable-layer', 'ocsge-friches-artificial-layer', 'zonage-urbanisme-layer', 'zonage-urbanisme-layer-outline'] as const;
export type LayerId = typeof layerIds[number];

export const isLayerId = (id: string): id is LayerId =>
    (layerIds as readonly string[]).includes(id);

export type LayerIdToCategory = {
    'orthophoto-layer': 'orthophoto';
    'emprise-layer': 'emprise';
    'impermeabilisation-layer': 'impermeabilisation';
    'artificialisation-layer': 'artificialisation';
    'impermeabilisation-diff-layer': 'impermeabilisation-diff';
    'artificialisation-diff-layer': 'artificialisation-diff';
    'impermeabilisation-diff-centroid-cluster': 'impermeabilisation-diff-centroid-cluster';
    'artificialisation-diff-centroid-cluster': 'artificialisation-diff-centroid-cluster';
    'friches-layer': 'friches';
    'friches-centroid-cluster': 'friches-centroid-cluster';
    'ocsge-friches-layer': 'ocsge-friches';
    'ocsge-friches-impermeable-layer': 'ocsge-friches-impermeable';
    'ocsge-friches-artificial-layer': 'ocsge-friches-artificial';
    'zonage-urbanisme-layer': 'zonage-urbanisme';
    'zonage-urbanisme-layer-outline': 'zonage-urbanisme';
};

export const layerCategoryToFactory = {
    orthophoto: 'orthophoto',
    emprise: 'emprise',
    impermeabilisation: 'impermeabilisation',
    artificialisation: 'artificialisation',
    'impermeabilisation-diff': 'impermeabilisation-diff',
    'artificialisation-diff': 'artificialisation-diff',
    'impermeabilisation-diff-centroid-cluster': 'impermeabilisation-diff-centroid-cluster',
    'artificialisation-diff-centroid-cluster': 'artificialisation-diff-centroid-cluster',
    'friches': 'friches',
    'friches-outline': 'friches-outline',
    'friches-centroid-cluster': 'friches-centroid-cluster',
    'ocsge-friches': 'ocsge-friches',
    'ocsge-friches-impermeable': 'ocsge-friches-impermeable',
    'ocsge-friches-artificial': 'ocsge-friches-artificial',
    'zonage-urbanisme': 'zonage-urbanisme',
} as const;

export interface BaseLayerConfig {
    type: LayerCategory;
}

export interface OcsgeLayerConfig extends BaseLayerConfig {
    type: 'impermeabilisation' | 'artificialisation';
    millesimeIndex: number;
    departement: string;
    nomenclature?: NomenclatureType;
    millesimes?: Array<{ index: number; year?: number }>;
}

export interface OcsgeDiffLayerConfig extends BaseLayerConfig {
    type: 'impermeabilisation-diff' | 'artificialisation-diff';
    startMillesimeIndex: number;
    endMillesimeIndex: number;
    departement: string;
}

export interface EmptyLayerConfig extends BaseLayerConfig {
    type: 'orthophoto' | 'emprise' | 'impermeabilisation-diff-centroid-cluster' | 'artificialisation-diff-centroid-cluster' | 'friches' | 'friches-centroid-cluster' | 'ocsge-friches' | 'ocsge-friches-impermeable' | 'ocsge-friches-artificial';
}

export type LayerConfig = OcsgeLayerConfig | OcsgeDiffLayerConfig | EmptyLayerConfig;

export interface BaseSourceConfig {
    type: string;
}

export interface EmpriseSourceConfig extends BaseSourceConfig {
    type: 'emprise';
    land_type: string;
    land_id: number;
}

export interface OcsgeSourceConfig extends BaseSourceConfig {
    type: 'ocsge';
    millesimes: Millesime[];
    departements: string[];
    millesimeIndex?: number;
}

export interface OcsgeDiffSourceConfig extends BaseSourceConfig {
    type: 'ocsge-diff';
    millesimes: Millesime[];
    departements: string[];
    startMillesimeIndex?: number;
    endMillesimeIndex?: number;
}

export interface OcsgeDiffCentroidSourceConfig extends BaseSourceConfig {
    type: 'ocsge-diff-centroid';
    startMillesimeIndex: number;
    endMillesimeIndex: number;
    departement: string;
}

export interface EmptySourceConfig extends BaseSourceConfig {
    type: 'orthophoto';
}

export type SourceConfig = EmpriseSourceConfig | OcsgeSourceConfig | OcsgeDiffSourceConfig | OcsgeDiffCentroidSourceConfig | EmptySourceConfig;
