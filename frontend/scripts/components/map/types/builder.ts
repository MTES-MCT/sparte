import type { LayerCategory } from './registry';
import type { ControlGroup } from './controls';
import type { LayerInfoConfig } from './infoPanel';

type MillesimeRaw = { index: number;[k: string]: unknown };

export interface OrthophotoSourceConfig {
    type: 'orthophoto';
}

export interface EmpriseSourceConfig {
    type: 'emprise';
}

export interface OcsgeSourceConfig {
    type: 'ocsge';
}

export interface OcsgeDiffSourceConfig {
    type: 'ocsge-diff';
}

export interface OcsgeDiffCentroidSourceConfig {
    type: 'ocsge-diff-centroid';
}

export interface OcsgeArtifDiffSourceConfig {
    type: 'ocsge-artif-diff';
}

export interface OcsgeArtifDiffCentroidSourceConfig {
    type: 'ocsge-artif-diff-centroid';
}

export interface FrichesSourceConfig {
    type: 'friches';
}

export interface FrichesCentroidSourceConfig {
    type: 'friches-centroid';
}

export interface OcsgeFrichesSourceConfig {
    type: 'ocsge-friches';
}

export interface PlanIgnSourceConfig {
    type: 'plan-ign';
}

export interface CarroyageLeaSourceConfig {
    type: 'carroyage-lea';
}

export interface ZonageUrbanismeSourceConfig {
    type: 'zonage-urbanisme';
}

export type SourceConfig =
    | OrthophotoSourceConfig
    | EmpriseSourceConfig
    | OcsgeSourceConfig
    | OcsgeDiffSourceConfig
    | OcsgeDiffCentroidSourceConfig
    | OcsgeArtifDiffSourceConfig
    | OcsgeArtifDiffCentroidSourceConfig
    | FrichesSourceConfig
    | FrichesCentroidSourceConfig
    | OcsgeFrichesSourceConfig
    | PlanIgnSourceConfig
    | CarroyageLeaSourceConfig
    | ZonageUrbanismeSourceConfig;

interface BaseLayerConfig {
    type: LayerCategory;
    stats?: boolean;
}

export interface OrthophotoLayerConfig extends BaseLayerConfig {
    type: 'orthophoto';
}

export interface EmpriseLayerConfig extends BaseLayerConfig {
    type: 'emprise';
}

type NomenclatureType = 'couverture' | 'usage';

export interface ImpermeabilisationLayerConfig extends BaseLayerConfig {
    type: 'impermeabilisation';
    nomenclature?: NomenclatureType;
}

export interface ArtificialisationLayerConfig extends BaseLayerConfig {
    type: 'artificialisation';
    nomenclature?: NomenclatureType;
}

export interface ImpermeabilisationDiffLayerConfig extends BaseLayerConfig {
    type: 'impermeabilisation-diff';
}

export interface ArtificialisationDiffLayerConfig extends BaseLayerConfig {
    type: 'artificialisation-diff';
}

export interface ImpermeabilisationDiffCentroidClusterLayerConfig extends BaseLayerConfig {
    type: 'impermeabilisation-diff-centroid-cluster';
}

export interface ArtificialisationDiffCentroidClusterLayerConfig extends BaseLayerConfig {
    type: 'artificialisation-diff-centroid-cluster';
}

export interface FrichesLayerConfig extends BaseLayerConfig {
    type: 'friches';
}

export interface FrichesOutlineLayerConfig extends BaseLayerConfig {
    type: 'friches-outline';
}

export interface FrichesCentroidClusterLayerConfig extends BaseLayerConfig {
    type: 'friches-centroid-cluster';
}

export interface OcsgeFrichesLayerConfig extends BaseLayerConfig {
    type: 'ocsge-friches';
    nomenclature?: NomenclatureType;
}

export interface OcsgeFrichesImpermeableLayerConfig extends BaseLayerConfig {
    type: 'ocsge-friches-impermeable';
}

export interface OcsgeFrichesArtificialLayerConfig extends BaseLayerConfig {
    type: 'ocsge-friches-artificial';
}

export interface PlanIgnLayerConfig extends BaseLayerConfig {
    type: 'plan-ign';
}

export interface CarroyageLeaLayerConfig extends BaseLayerConfig {
    type: 'carroyage-lea';
}

export interface CarroyageLeaOutlineLayerConfig extends BaseLayerConfig {
    type: 'carroyage-lea-outline';
}

export interface ZonageUrbanismeLayerConfig extends BaseLayerConfig {
    type: 'zonage-urbanisme';
    mode?: 'artif' | 'imper';
}

export type LayerConfig =
    | OrthophotoLayerConfig
    | EmpriseLayerConfig
    | ImpermeabilisationLayerConfig
    | ArtificialisationLayerConfig
    | ImpermeabilisationDiffLayerConfig
    | ArtificialisationDiffLayerConfig
    | ImpermeabilisationDiffCentroidClusterLayerConfig
    | ArtificialisationDiffCentroidClusterLayerConfig
    | FrichesLayerConfig
    | FrichesOutlineLayerConfig
    | FrichesCentroidClusterLayerConfig
    | OcsgeFrichesLayerConfig
    | OcsgeFrichesImpermeableLayerConfig
    | OcsgeFrichesArtificialLayerConfig
    | PlanIgnLayerConfig
    | CarroyageLeaLayerConfig
    | CarroyageLeaOutlineLayerConfig
    | ZonageUrbanismeLayerConfig;

export interface MapConfig {
    sources?: SourceConfig[];
    layers?: LayerConfig[];
    controlGroups?: ControlGroup[];
    infoPanels?: LayerInfoConfig[];
}

export function defineMapConfig<const T extends MapConfig>(cfg: T): T {
    return cfg;
}


