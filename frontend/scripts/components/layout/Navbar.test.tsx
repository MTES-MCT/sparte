import React from 'react';
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import store from '@store/store';
import { LandDetailResultType } from '@services/types/land';
import Navbar from './Navbar';

const navbar = {
    menuItems: [
        { label: 'Synthèse', url: '/epci/200000172', icon: 'fr-icon-home-4-line' },
        {
            label: 'Indicateurs',
            subMenu: [
                { label: 'Consommation', url: '/epci/200000172/consommation' },
                { label: 'Friches', soon: true },
                { label: 'Suivi interne', url: '/epci/200000172/dgaln', dgaln_only: true, new: true },
            ],
        },
    ],
};
const urls = { downloads: '/epci/200000172/telechargements' };

const renderNavbar = (path: string, hasConso = true) =>
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <Navbar navbar={navbar} urls={urls} landData={{ has_conso: hasConso } as LandDetailResultType} />
            </MemoryRouter>
        </Provider>,
    );

/**
 * La Navbar construit ses entrées avec <Link> et repère la page courante via useLocation.
 */
describe('Navbar', () => {
    it('renders menu entries as links to their routes', () => {
        renderNavbar('/epci/200000172');

        expect(screen.getByRole('link', { name: 'Synthèse' })).toHaveAttribute('href', '/epci/200000172');
        expect(screen.getByRole('link', { name: 'Consommation' })).toHaveAttribute('href', '/epci/200000172/consommation');
        expect(screen.getByRole('link', { name: 'Générer un rapport' })).toHaveAttribute('href', '/epci/200000172/telechargements');
    });

    it('does not link entries without url', () => {
        renderNavbar('/epci/200000172');

        expect(screen.queryByRole('link', { name: /Friches/ })).toBeNull();
        expect(screen.getByText('Friches')).toBeInTheDocument();
    });

    it("n'affiche pas de badge dans les entrées et signale une page DGALN par une mention textuelle", () => {
        const { container } = renderNavbar('/epci/200000172');

        expect(container.querySelector('.fr-sidemenu .fr-badge')).toBeNull();
        expect(screen.queryByText('Bientôt')).toBeNull();
        expect(screen.queryByText('Nouveau')).toBeNull();
        expect(screen.getByRole('link', { name: 'Suivi interne (DGALN)' })).toHaveAttribute('href', '/epci/200000172/dgaln');
        expect(screen.getByTitle('Page réservée aux membres du groupe DGALN')).toHaveTextContent('(DGALN)');
    });

    it("n'affiche que du texte dans les entrées, sans icône, comme le menu latéral du DSFR", () => {
        const { container } = renderNavbar('/epci/200000172');

        expect(container.querySelector('.fr-sidemenu__list [class*="fr-icon-"]')).toBeNull();
        expect(screen.getByRole('button', { name: 'Indicateurs' })).toBeInTheDocument();
    });

    it('highlights the entry matching the current location', () => {
        renderNavbar('/epci/200000172/consommation');

        // menu latéral DSFR : page courante signalée par aria-current
        expect(screen.getByRole('link', { name: 'Consommation' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', { name: 'Synthèse' })).not.toHaveAttribute('aria-current');
        // bouton du groupe qui contient la page courante (modèle du menu latéral DSFR)
        expect(screen.getByRole('button', { name: 'Indicateurs' })).toHaveAttribute('aria-current', 'true');
    });

    it('prend la variante collante pleine hauteur du menu latéral DSFR, liste défilante comprise', () => {
        renderNavbar('/epci/200000172');

        const nav = screen.getByRole('navigation', { name: 'Menu du diagnostic' });
        expect(nav).toHaveClass('fr-sidemenu', 'fr-sidemenu--sticky-full-height');
        expect(nav.querySelector('.fr-sidemenu__inner .fr-sidemenu__list')).not.toBeNull();
        expect(nav).toContainElement(screen.getByRole('link', { name: 'Générer un rapport' }));
    });

    it('hides the report download button when the land has no consumption data', () => {
        renderNavbar('/epci/200000172', false);

        expect(screen.queryByRole('link', { name: 'Générer un rapport' })).toBeNull();
    });
});
