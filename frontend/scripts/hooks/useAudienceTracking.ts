import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import getCsrfToken from '@utils/csrf';

/**
 * Mesure d'audience interne : le site enregistre lui-même les pages de diagnostic
 * vues et les clics sur les liens externes, sans dépendre d'un outil tiers.
 * Le navigateur n'envoie qu'un territoire, une page et un identifiant aléatoire
 * propre à l'onglet, qui évite de compter deux fois la même visite. Quand le
 * visiteur est connecté, le serveur rattache en plus l'événement à son compte.
 */

// Pages connues du serveur (project/models/audience.py) : les autres sont ignorées.
export const DIAGNOSTIC_PAGES = [
    'synthese',
    'consommation',
    'trajectoires',
    'artificialisation',
    'impermeabilisation',
    'rapport-local',
    'vacance-des-logements',
    'friches',
    'residences-secondaires',
    'telechargements',
];

// Une page compte comme vue si le visiteur y reste, onglet visible : cela écarte
// les passages éclair et les onglets ouverts en arrière-plan sans être lus.
export const PAGE_VIEW_DELAY_MS = 4000;
const VISIT_ID_KEY = 'audience-visit-id';

interface TrackedLand {
    land_type: string;
    land_id: string;
}

/** `/diagnostic/<type>/<territoire>/<page>` : la synthèse n'a pas de segment de page. */
export const pageFromPath = (pathname: string): string | null => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments[0] !== 'diagnostic' || segments.length < 3) {
        return null;
    }
    const page = segments[3] ?? 'synthese';
    return DIAGNOSTIC_PAGES.includes(page) ? page : null;
};

const randomId = (): string => {
    // `randomUUID` n'existe que dans un contexte sécurisé : sinon, 32 chiffres hexadécimaux tirés au hasard.
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
};

const getVisitId = (): string => {
    try {
        let visitId = sessionStorage.getItem(VISIT_ID_KEY);
        if (!visitId) {
            visitId = randomId();
            sessionStorage.setItem(VISIT_ID_KEY, visitId);
        }
        return visitId;
    } catch {
        // Stockage indisponible : l'événement est envoyé sans identifiant de visite.
        return '';
    }
};

const send = (path: string, data: Record<string, string>): void => {
    const csrfToken = getCsrfToken();
    fetch(path, {
        method: 'POST',
        // L'envoi doit aboutir même si le clic fait quitter la page.
        keepalive: true,
        headers: {
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
        },
        body: JSON.stringify({ ...data, visit_id: getVisitId() }),
    }).catch(() => {
        // La mesure ne doit jamais gêner la navigation : un échec d'envoi est ignoré.
    });
};

/** Site de destination d'un clic, s'il sort du site depuis le contenu de la page. */
const externalHost = (target: EventTarget | null): string | null => {
    const link = target instanceof Element ? target.closest('a[href]') : null;
    // L'en-tête, le menu et le pied de page portent des liens institutionnels sans rapport avec le diagnostic.
    if (!(link instanceof HTMLAnchorElement) || link.closest('header, footer, nav')) {
        return null;
    }
    try {
        const url = new URL(link.href);
        const isExternal = /^https?:$/.test(url.protocol) && url.host !== window.location.host;
        return isExternal ? url.hostname : null;
    } catch {
        return null;
    }
};

/**
 * @param land territoire du diagnostic affiché
 * @param unavailablePages pages dont le contenu n'est pas affiché pour ce territoire
 *   (données absentes) : y passer ne compte pas comme une consultation.
 */
const useAudienceTracking = (land: TrackedLand | undefined, unavailablePages: string[] = []): void => {
    const { pathname } = useLocation();
    const landType = land?.land_type;
    const landId = land?.land_id;
    const page = pageFromPath(pathname);
    const trackedPage = page && !unavailablePages.includes(page) ? page : null;

    useEffect(() => {
        if (!trackedPage || !landType || !landId) {
            return undefined;
        }
        const event = { land_type: landType, land_id: landId, page: trackedPage };

        let timer: number | undefined;
        let viewed = false;
        const startTimer = (): void => {
            window.clearTimeout(timer);
            if (viewed || document.visibilityState !== 'visible') {
                return;
            }
            timer = window.setTimeout(() => {
                viewed = true;
                send('/api/audience/page-view/', event);
            }, PAGE_VIEW_DELAY_MS);
        };
        startTimer();

        const onClick = (clickEvent: MouseEvent): void => {
            // `auxclick` se déclenche aussi pour le bouton droit : seul le clic du milieu ouvre le lien.
            if (clickEvent.type === 'auxclick' && clickEvent.button !== 1) {
                return;
            }
            const host = externalHost(clickEvent.target);
            if (host) {
                send('/api/audience/outlink/', { ...event, host });
            }
        };
        document.addEventListener('visibilitychange', startTimer);
        document.addEventListener('click', onClick, true);
        document.addEventListener('auxclick', onClick, true);

        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', startTimer);
            document.removeEventListener('click', onClick, true);
            document.removeEventListener('auxclick', onClick, true);
        };
    }, [trackedPage, landType, landId]);
};

export default useAudienceTracking;
