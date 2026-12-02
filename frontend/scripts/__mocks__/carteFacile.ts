// Doublure de la bibliothèque Carte Facile pour les tests : des fonds de carte vides
import type { StyleSpecification } from 'maplibre-gl';

const emptyStyle: StyleSpecification = { version: 8, sources: {}, layers: [] };

export const mapStyles = { simple: emptyStyle, simpleOsm: emptyStyle, aerial: emptyStyle, desaturated: emptyStyle };
