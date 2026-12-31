import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import useAudienceTracking, { PAGE_VIEW_DELAY_MS, pageFromPath } from './useAudienceTracking';

const LAND = { land_type: 'COMM', land_id: '88029' };
const BASE = '/diagnostic/commune/88029-la-voge-les-bains';

const Tracked: React.FC<{ children: React.ReactNode; unavailablePages?: string[] }> = ({
    children,
    unavailablePages,
}) => {
    useAudienceTracking(LAND, unavailablePages);
    return <>{children}</>;
};

const renderAt = (path: string, page: React.ReactNode = <p>Page</p>, unavailablePages?: string[]) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Tracked unavailablePages={unavailablePages}>
                <Routes>
                    <Route path="*" element={page} />
                </Routes>
            </Tracked>
        </MemoryRouter>,
    );

const setVisibility = (state: 'visible' | 'hidden') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
};

const postedEvents = (fetchMock: jest.Mock) =>
    fetchMock.mock.calls
        .filter(([, options]) => options?.method === 'POST')
        .map(([url, options]) => ({ url, body: JSON.parse(options.body) }));

/** Laisse passer le délai de lecture de la page, puis les promesses de l'envoi. */
const waitForPageView = async () => {
    await act(async () => {
        await jest.advanceTimersByTimeAsync(PAGE_VIEW_DELAY_MS + 100);
    });
};

describe('pageFromPath', () => {
    it('reconnaît la page d’un diagnostic, la synthèse n’ayant pas de segment', () => {
        expect(pageFromPath(`${BASE}/`)).toBe('synthese');
        expect(pageFromPath(`${BASE}/friches`)).toBe('friches');
        expect(pageFromPath(`${BASE}/vacance-des-logements/`)).toBe('vacance-des-logements');
    });

    it('ignore les pages inconnues et les adresses hors diagnostic', () => {
        expect(pageFromPath(`${BASE}/page-inconnue`)).toBeNull();
        expect(pageFromPath('/carte')).toBeNull();
    });
});

describe('useAudienceTracking', () => {
    let fetchMock: jest.Mock;

    beforeEach(() => {
        jest.useFakeTimers();
        sessionStorage.clear();
        fetchMock = jest.fn(() => Promise.resolve({ ok: true }));
        globalThis.fetch = fetchMock as unknown as typeof fetch;
    });

    afterEach(() => {
        setVisibility('visible');
        jest.useRealTimers();
    });

    it('enregistre la page vue une fois le délai de lecture écoulé', async () => {
        renderAt(`${BASE}/friches`);

        expect(postedEvents(fetchMock)).toEqual([]);
        await waitForPageView();

        const events = postedEvents(fetchMock);
        expect(events).toHaveLength(1);
        expect(events[0].url).toBe('/api/audience/page-view/');
        expect(events[0].body).toMatchObject({ ...LAND, page: 'friches' });
        expect(events[0].body.visit_id).toBe(sessionStorage.getItem('audience-visit-id'));
    });

    it('n’enregistre rien si le visiteur quitte la page avant le délai', async () => {
        const { unmount } = renderAt(`${BASE}/friches`);

        await act(async () => {
            await jest.advanceTimersByTimeAsync(PAGE_VIEW_DELAY_MS / 2);
        });
        unmount();
        await waitForPageView();

        expect(postedEvents(fetchMock)).toEqual([]);
    });

    it('n’enregistre rien hors des pages de diagnostic connues', async () => {
        renderAt(`${BASE}/page-inconnue`);

        await waitForPageView();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('n’enregistre rien pour une page dont le contenu n’est pas affiché', async () => {
        renderAt(`${BASE}/friches`, <p>Pas de données de friches</p>, ['friches']);

        await waitForPageView();

        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('attend que l’onglet soit visible pour compter la page', async () => {
        setVisibility('hidden');
        renderAt(`${BASE}/friches`);

        await waitForPageView();
        expect(postedEvents(fetchMock)).toEqual([]);

        await act(async () => {
            setVisibility('visible');
        });
        await waitForPageView();
        expect(postedEvents(fetchMock)).toHaveLength(1);
    });

    it('enregistre aussi le clic du milieu, qui ouvre le lien dans un nouvel onglet', async () => {
        renderAt(`${BASE}/friches`, <a href="https://urbanvitaliz.fr/">UrbanVitaliz</a>);
        await waitForPageView();
        fetchMock.mockClear();

        await act(async () => {
            const link = screen.getByText('UrbanVitaliz');
            link.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 2 }));
            link.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, button: 1 }));
            await jest.advanceTimersByTimeAsync(100);
        });

        const events = postedEvents(fetchMock);
        expect(events).toHaveLength(1);
        expect(events[0].body).toMatchObject({ page: 'friches', host: 'urbanvitaliz.fr' });
    });

    it('enregistre le clic sur un lien externe du contenu, pas sur ceux du pied de page ni les liens internes', async () => {
        renderAt(
            `${BASE}/friches`,
            <>
                <a href="https://cartofriches.cerema.fr/cartofriches/?commune=88029#carte">Cartofriches</a>
                <a href="/diagnostic/commune/88029-la-voge-les-bains/consommation">Consommation</a>
                <footer>
                    <a href="https://www.legifrance.gouv.fr">Légifrance</a>
                </footer>
            </>,
        );
        await waitForPageView();
        fetchMock.mockClear();

        // Les liens ne mènent nulle part dans jsdom : seul l'écouteur de clic du hook réagit.
        await act(async () => {
            screen.getByText('Consommation').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            screen.getByText('Légifrance').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            screen.getByText('Cartofriches').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            await jest.advanceTimersByTimeAsync(100);
        });

        const events = postedEvents(fetchMock);
        expect(events).toHaveLength(1);
        expect(events[0].url).toBe('/api/audience/outlink/');
        expect(events[0].body).toMatchObject({
            ...LAND,
            page: 'friches',
            // Seul le site de destination est transmis, pas l'adresse complète.
            host: 'cartofriches.cerema.fr',
        });
    });
});
