// Fond de carte des objets d'une carte de mailles (voir GridDetail.basemap) : à partir du zoom où
// les objets remplacent les mailles, un fond de plan est dessiné sous eux, pour dire où l'on est.
// C'est un style MapLibre complet, dont la carte reprend la source et les couches sous les
// siennes : mailles, objets et limites administratives restent au-dessus. Hors des territoires
// dessinés, un voile l'éteint : la carte n'y montre aucun objet, et le fond seul laisserait
// croire que rien n'y a changé. Les territoires d'outre-mer des cartouches sont déplacés : le fond
// y montrerait un autre endroit, ils gardent donc leur fond uni. Ses couches ne sont posées que lorsque la carte atteint ce zoom.
import { useEffect, useMemo, useRef, useState } from 'react';
import type * as maplibregl from 'maplibre-gl';
import type { GridBasemap } from '../../domain/grid/cells';
import type { NationalMapFeature } from '@services/api';
import { type LayerAbove, imageMaskOf } from './gridLayers';
import { STAGE_BACKGROUND_COLOR } from './mapLibre';

type MapRef = { current: maplibregl.Map | null };

const PREFIX = 'national-map-basemap-';
const VEIL_ID = `${PREFIX}veil`;
// Le fond reste lisible sous le voile, pour se repérer aux abords du territoire
const VEIL_OPACITY = 0.7;
const MOVED_ID = `${PREFIX}moved-lands`;

type Options = {
    // Fond de la carte affichée ; null : elle n'en a pas
    basemap: GridBasemap | null;
    // Zoom à partir duquel il est dessiné ; null : jamais
    fromZoom: number | null;
    // Territoires dessinés à leur position réelle, hors desquels le fond est voilé
    features: NationalMapFeature[];
    // Territoires déplacés (cartouches d'outre-mer), en longitude et latitude ; null : aucun
    movedLands: GeoJSON.FeatureCollection | null;
    // Couleur du fond des territoires, que gardent les territoires déplacés
    landColor: string;
    // Première couche de la carte posée au-dessus du fond, sous laquelle il se glisse
    layerAbove: LayerAbove;
};

type Drawn = { key: string; layers: string[]; sources: string[] };

const remove = (map: maplibregl.Map, { layers, sources }: Drawn): void => {
    layers.filter((id) => map.getLayer(id)).forEach((id) => map.removeLayer(id));
    sources.filter((id) => map.getSource(id)).forEach((id) => map.removeSource(id));
};

// Couches du style, sous d'autres noms que celles de la carte, et dessinées seulement à partir du
// zoom des objets ; celles qui s'arrêtent avant lui ne sont pas reprises
const layersOf = (style: maplibregl.StyleSpecification, fromZoom: number): maplibregl.LayerSpecification[] =>
    style.layers
        .filter((layer) => layer.maxzoom === undefined || layer.maxzoom > fromZoom)
        .map(
            (layer) =>
                ({
                    ...layer,
                    id: `${PREFIX}${layer.id}`,
                    ...('source' in layer ? { source: `${PREFIX}${layer.source}` } : {}),
                    minzoom: Math.max(layer.minzoom ?? 0, fromZoom),
                }) as maplibregl.LayerSpecification,
        );

const draw = (map: maplibregl.Map, key: string, style: maplibregl.StyleSpecification, fromZoom: number, above: string | undefined): Drawn => {
    // Polices des noms de lieux : la carte n'en a pas d'autres
    if (style.glyphs) map.setGlyphs(style.glyphs);
    const sources = Object.entries(style.sources).map(([id, source]) => {
        map.addSource(`${PREFIX}${id}`, source);
        return `${PREFIX}${id}`;
    });
    const layers = layersOf(style, fromZoom);
    layers.forEach((layer) => map.addLayer(layer, above));
    return { key, layers: layers.map(({ id }) => id), sources };
};

export const useGridBasemap = (mapRef: MapRef, ready: boolean, { basemap, fromZoom, features, movedLands, landColor, layerAbove }: Options): void => {
    // La carte a atteint le zoom du fond : ses couches sont posées, et le restent ensuite
    const [reached, setReached] = useState(false);
    const drawn = useRef<Drawn | null>(null);

    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready || !basemap || fromZoom === null) {
            setReached(false);
            return undefined;
        }
        const follow = () => {
            if (map.getZoom() >= fromZoom) setReached(true);
        };
        follow();
        map.on('zoom', follow);
        return () => {
            map.off('zoom', follow);
        };
    }, [mapRef, ready, basemap, fromZoom]);

    // Le fond est posé une fois, et retiré quand la carte affichée n'en a plus ou en change
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        const wanted = basemap && fromZoom !== null && reached ? `${basemap.key}|${fromZoom}` : null;
        if (drawn.current && drawn.current.key !== wanted) {
            remove(map, drawn.current);
            drawn.current = null;
        }
        if (!wanted || drawn.current || !basemap || fromZoom === null) return;
        drawn.current = draw(map, wanted, basemap.style, fromZoom, layerAbove(map));
    }, [mapRef, ready, basemap, fromZoom, reached, layerAbove]);

    // Voile hors des territoires dessinés, entre le fond et les couches de la carte
    const veil = useMemo(() => (basemap && reached ? imageMaskOf(true, features) : null), [basemap, reached, features]);
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        const source = map.getSource(VEIL_ID) as maplibregl.GeoJSONSource | undefined;
        if (!veil || !drawn.current || fromZoom === null) {
            if (map.getLayer(VEIL_ID)) map.removeLayer(VEIL_ID);
            if (source) map.removeSource(VEIL_ID);
            return;
        }
        if (source) {
            source.setData(veil);
            return;
        }
        map.addSource(VEIL_ID, { type: 'geojson', data: veil });
        map.addLayer(
            { id: VEIL_ID, type: 'fill', source: VEIL_ID, minzoom: fromZoom, paint: { 'fill-color': STAGE_BACKGROUND_COLOR, 'fill-opacity': VEIL_OPACITY } },
            layerAbove(map),
        );
    }, [mapRef, ready, veil, fromZoom, reached, basemap, layerAbove]);

    // Fond uni des territoires déplacés, par-dessus le fond de carte et son voile
    const moved = basemap ? movedLands : null;
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        const source = map.getSource(MOVED_ID) as maplibregl.GeoJSONSource | undefined;
        if (!moved || !drawn.current || fromZoom === null) {
            if (map.getLayer(MOVED_ID)) map.removeLayer(MOVED_ID);
            if (source) map.removeSource(MOVED_ID);
            return;
        }
        if (source) {
            source.setData(moved);
            map.setPaintProperty(MOVED_ID, 'fill-color', landColor);
            return;
        }
        map.addSource(MOVED_ID, { type: 'geojson', data: moved });
        map.addLayer({ id: MOVED_ID, type: 'fill', source: MOVED_ID, minzoom: fromZoom, paint: { 'fill-color': landColor } }, layerAbove(map));
    }, [mapRef, ready, moved, landColor, fromZoom, reached, basemap, layerAbove]);
};
