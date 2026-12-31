export const FRICHE_STATUS_CONFIG = {
    'friche avec projet': { icon: 'fr-icon-pencil-ruler-line' },
    'friche sans projet': { icon: 'fr-icon-building-line' },
    'friche reconvertie': { icon: 'fr-icon-checkbox-circle-line' },
} as const;

export const STATUT_BADGE_CONFIG = {
    'friche reconvertie': 'fr-badge--success',
    'friche avec projet': 'fr-badge--info',
    'friche sans projet': 'fr-badge--warning',
} as const;

export const STATUT_ORDER = [
    'friche sans projet',
    'friche avec projet',
    'friche reconvertie'
] as const; 