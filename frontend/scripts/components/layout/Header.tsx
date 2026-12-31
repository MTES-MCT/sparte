import React from 'react';
import SearchBar from '@components/ui/SearchBar';
import type { SubMenuItem } from '@services/types/project';

interface Logo {
    src: string;
    alt: string;
    height?: string;
    url?: string;
}

interface HeaderMenuItem {
    label: string;
    url?: string;
    target?: string;
    shouldDisplay?: boolean;
    subMenu?: SubMenuItem[];
    icon?: string;
}

interface HeaderData {
    logos: Logo[];
    search: Record<string, never>;
    menuItems: HeaderMenuItem[];
}

const MENU_MODAL_ID = 'header-menu-modal';
const MENU_BUTTON_ID = 'header-menu-button';
const SEARCH_MODAL_ID = 'header-search-modal';
const SEARCH_BUTTON_ID = 'header-search-button';
const ACCOUNT_MENU_ID = 'header-menu-mon-compte';

/**
 * En-tête du tableau de bord, au balisage du composant En-tête du DSFR
 * (bloc marque, logo opérateur portant le lien d'accueil, accès rapides, recherche en modale sur mobile).
 * Même structure que templates/header.html.
 */
const Header = ({ header }: { header: HeaderData }) => {
    const operatorLogo = header?.logos.find((logo) => logo.url);
    const items = header?.menuItems.filter(({ shouldDisplay }) => shouldDisplay) ?? [];

    return (
        <>
        <div className="fr-skiplinks">
            <nav role="navigation" aria-label="Accès rapide" className="fr-container">
                <ul className="fr-skiplinks__list">
                    <li><a className="fr-link" href="#contenu">Contenu</a></li>
                    <li><a className="fr-link" href="#menu-diagnostic">Menu du diagnostic</a></li>
                    <li><a className="fr-link" href="#footer">Pied de page</a></li>
                </ul>
            </nav>
        </div>
        <header role="banner" className="fr-header">
            <div className="fr-header__body">
                {/* Conteneur centré exigé par le composant En-tête du DSFR (code : « un élément <div> de classe fr-container ») */}
                <div className="fr-container">
                    <div className="fr-header__body-row">
                        <div className="fr-header__brand fr-enlarge-link">
                            <div className="fr-header__brand-top">
                                <div className="fr-header__logo">
                                    <p className="fr-logo">
                                        République
                                        <br />
                                        Française
                                    </p>
                                </div>
                                {operatorLogo && (
                                    <div className="fr-header__operator">
                                        <a href={operatorLogo.url} title="Retour à l’accueil du site - Mon Diagnostic Artificialisation - République Française">
                                            <img
                                                className="fr-responsive-img"
                                                style={{ maxWidth: '10rem' }}
                                                src={operatorLogo.src}
                                                alt="Mon Diagnostic Artificialisation"
                                            />
                                        </a>
                                    </div>
                                )}
                                <div className="fr-header__navbar">
                                    <button
                                        className="fr-btn--search fr-btn"
                                        data-fr-opened="false"
                                        aria-controls={SEARCH_MODAL_ID}
                                        id={SEARCH_BUTTON_ID}
                                        title="Rechercher un territoire"
                                        type="button"
                                    >
                                        Rechercher un territoire
                                    </button>
                                    <button
                                        className="fr-btn--menu fr-btn"
                                        data-fr-opened="false"
                                        aria-controls={MENU_MODAL_ID}
                                        id={MENU_BUTTON_ID}
                                        title="Menu"
                                        type="button"
                                    >
                                        Menu
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="fr-header__tools">
                            <div className="fr-header__tools-links">
                                <ul className="fr-btns-group">
                                    {items.map((item) =>
                                        item.subMenu ? (
                                            <li key={item.label}>
                                                <button
                                                    className={`fr-btn ${item.icon ?? ''}`}
                                                    type="button"
                                                    aria-expanded="false"
                                                    aria-controls={ACCOUNT_MENU_ID}
                                                >
                                                    {item.label}
                                                </button>
                                                <div className="fr-collapse fr-menu" id={ACCOUNT_MENU_ID}>
                                                    <ul className="fr-menu__list">
                                                        {item.subMenu.map((subItem) => (
                                                            <li key={subItem.label}>
                                                                <a className="fr-nav__link" href={subItem.url}>
                                                                    {subItem.label}
                                                                </a>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </li>
                                        ) : (
                                            <li key={item.label}>
                                                <a
                                                    className={`fr-btn ${item.icon ?? ''}`}
                                                    href={item.url}
                                                    target={item.target}
                                                    rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
                                                    title={item.target === '_blank' ? `${item.label} - nouvelle fenêtre` : undefined}
                                                >
                                                    {item.label}
                                                </a>
                                            </li>
                                        )
                                    )}
                                </ul>
                            </div>
                            <div className="fr-header__search fr-modal" id={SEARCH_MODAL_ID} aria-labelledby={SEARCH_BUTTON_ID}>
                                <div className="fr-container fr-container-lg--fluid">
                                    <button className="fr-btn--close fr-btn" aria-controls={SEARCH_MODAL_ID} title="Fermer" type="button">
                                        Fermer
                                    </button>
                                    {/* barre de recherche du DSFR, taille par défaut, comme l'en-tête des pages publiques */}
                                    <SearchBar searchBarSize="md" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div className="fr-header__menu fr-modal" id={MENU_MODAL_ID} aria-labelledby={MENU_BUTTON_ID}>
                <div className="fr-container">
                    <button className="fr-btn--close fr-btn" aria-controls={MENU_MODAL_ID} title="Fermer" type="button">
                        Fermer
                    </button>
                    <div className="fr-header__menu-links" />
                </div>
            </div>
        </header>
        </>
    );
};

export default Header;
