import React, { useCallback, useEffect, useRef } from 'react';
import useDialogFocus from '@hooks/useDialogFocus';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, Link } from 'react-router-dom';
import styled from 'styled-components';
import { toggleNavbar, selectIsNavbarOpen, handleResponsiveNavbar } from '@store/navbarSlice';
import useWindowSize from '@hooks/useWindowSize';
import ButtonToggleNavbar, { focusNavbarToggle } from "@components/ui/ButtonToggleNavbar";
import Button from "@components/ui/Button";
import { MenuItem } from '@services/types/project';
import { LandDetailResultType } from '@services/types/land';

/*
Navigation du diagnostic : composant Menu latéral du DSFR (fr-sidemenu), groupes repliables
(fr-sidemenu__btn + fr-collapse), entrée courante en fr-sidemenu__item--active avec aria-current.
Le panneau qui l'accueille garde son comportement (repli sur grand écran, tiroir sur mobile).
*/
/*
Sur grand écran, le panneau s'étire sur toute la hauteur du contenu (filet droit continu) et la navigation
prend la variante collante pleine hauteur du DSFR (fr-sidemenu--sticky-full-height) : elle reste visible
au défilement et sa liste défile seule. overflow: clip (et non hidden) pour ne pas bloquer le collage.
Sur mobile, le panneau reste un tiroir fixe pleine hauteur.
*/
const Container = styled.aside<{ $isOpen: boolean; $isMobile: boolean }>`
    position: ${({ $isMobile }) => ($isMobile ? 'fixed' : 'relative')};
    /* sur grand écran, le panneau prend la colonne de 3 du conteneur ; replié, il ne prend plus de place */
    width: ${({ $isOpen, $isMobile }) => ($isMobile ? '17.5rem' : $isOpen ? '100%' : '0')};
    height: 100%;
    flex-shrink: 0;
    background: var(--background-default-grey);
    border-right: ${({ $isOpen, $isMobile }) => ($isMobile || $isOpen ? '1px solid var(--border-default-grey)' : 'none')};
    /* plan d'empilement propre au tiroir mobile : sur grand écran, le menu ne recouvre pas l'ombre de l'en-tête */
    z-index: ${({ $isMobile }) => ($isMobile ? 999 : 'auto')};
    overflow: clip;
    /* replié, le menu sort aussi du clavier et des lecteurs d'écran, sur mobile comme sur grand écran (RGAA 10.7, 12.8) */
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    transform: ${({ $isMobile, $isOpen }) => ($isMobile && !$isOpen ? 'translate3d(-17.5rem, 0, 0)' : 'translate3d(0, 0, 0)')};
    /* visible dès l'ouverture (le focus peut y entrer), masqué à la fin de la fermeture */
    transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), visibility 0s linear ${({ $isOpen }) => ($isOpen ? '0s' : '0.25s')};

    ${({ $isMobile }) => $isMobile && `
        top: 0;
        left: 0;
        bottom: 0;
    `}

    .fr-sidemenu {
        display: flex;
        flex-direction: column;
        height: 100vh;
        padding: 0;
        margin: 0;
    }

    /*
    Liste seule défilante entre le bouton de repli et le bouton « Générer un rapport ».
    Les groupes repliables du DSFR (.fr-sidemenu .fr-collapse) débordent de 0,25rem de chaque côté
    (marges négatives) pour laisser la place au contour de focus : la liste garde donc une marge
    intérieure de 0,25rem, sans quoi elle défile horizontalement de 4px et coupe le focus.
    */
    .fr-sidemenu .fr-sidemenu__inner {
        flex: 1 1 0%;
        min-height: 0;
        height: auto;
        overflow-y: auto;
        padding: 0 0.25rem 1rem;
        margin: 0;
        box-shadow: none;
    }
`;

const NavbarHeader = styled.div`
    display: flex;
    padding: 1rem 1rem 0.5rem;
`;

const Overlay = styled.div<{ $isOpen: boolean }>`
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(22, 22, 22, 0.64);
    transition: opacity 0.3s ease;
    opacity: ${({ $isOpen }) => ($isOpen ? '1' : '0')};
    pointer-events: ${({ $isOpen }) => ($isOpen ? 'auto' : 'none')};
    z-index: 998;
`;

/*
Le menu latéral du DSFR ne prévoit ni badge ni étiquette dans ses entrées : pas de badge « Nouveau »
ni « Bientôt » ; une page réservée à la DGALN porte la mention textuelle « (DGALN) » dans son libellé.
*/
const ItemLabel: React.FC<{ item: MenuItem }> = ({ item }) => (
    <span>
        {item.label}
        {item.dgaln_only && (
            <>
                {' '}
                <span title="Page réservée aux membres du groupe DGALN">(DGALN)</span>
            </>
        )}
    </span>
);

interface MenuItemsProps {
    items: MenuItem[];
    isActive: (url?: string) => boolean;
    isMobile: boolean;
    onToggleNavbar: () => void;
}

const MenuItems: React.FC<MenuItemsProps> = ({ items, isActive, isMobile, onToggleNavbar }) => (
    <ul className="fr-sidemenu__list">
        {items.map(item => (
            <li
                key={item.label}
                className={`fr-sidemenu__item${isActive(item.url) ? ' fr-sidemenu__item--active' : ''}`}
            >
                {item.url ? (
                    <Link
                        className="fr-sidemenu__link"
                        to={item.url}
                        aria-current={isActive(item.url) ? 'page' : undefined}
                        onClick={() => isMobile && onToggleNavbar()}
                    >
                        <ItemLabel item={item} />
                    </Link>
                ) : (
                    <span className="fr-sidemenu__link" aria-disabled="true">
                        <ItemLabel item={item} />
                    </span>
                )}
            </li>
        ))}
    </ul>
);

interface NavbarProps {
    navbar: { menuItems: MenuItem[] };
    urls: { downloads: string };
    landData: LandDetailResultType;
}

const Navbar: React.FC<NavbarProps> = ({ navbar, urls, landData }) => {
    const location = useLocation();

    const dispatch = useDispatch();
    const isOpen = useSelector(selectIsNavbarOpen);
    const { isMobile } = useWindowSize();

    const shouldDisplayDownloads = landData.has_conso

    const isActive = (url?: string) => location.pathname === url;

    // responsive
    useEffect(() => {
        dispatch(handleResponsiveNavbar({ isMobile }));
    }, [isMobile, dispatch]);

    useEffect(() => {
        if (isOpen && isMobile) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'auto';
        }
    }, [isOpen, isMobile]);

    // Tiroir mobile accessible (principe du tiroir inchangé) : fenêtre modale, focus dans le tiroir à
    // l'ouverture, piège du focus, Échap, retour du focus au bouton d'ouverture
    const containerRef = useRef<HTMLElement>(null);
    const isMobileDrawerOpen = isMobile && isOpen;
    const closeDrawer = useCallback(() => {
        dispatch(toggleNavbar());
        focusNavbarToggle(false);
    }, [dispatch]);
    useDialogFocus(isMobileDrawerOpen, containerRef, closeDrawer);

    // Lien d'évitement « Menu du diagnostic » sur mobile : le menu est dans le tiroir fermé, le lien
    // ouvre le tiroir et y place le focus
    useEffect(() => {
        if (!isMobile) return undefined;
        const onClick = (event: MouseEvent) => {
            const link = (event.target as Element | null)?.closest?.('a[href="#menu-diagnostic"]');
            if (!link) return;
            event.preventDefault();
            if (!isOpen) dispatch(toggleNavbar());
        };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, [isMobile, isOpen, dispatch]);


    return (
        <>
            {isMobile && <Overlay $isOpen={isOpen} onClick={closeDrawer} />}
            <Container
                ref={containerRef}
                /* un aside ne peut pas porter le rôle dialog : div sur mobile */
                as={isMobile ? 'div' : 'aside'}
                $isOpen={isOpen}
                $isMobile={isMobile}
                role={isMobileDrawerOpen ? 'dialog' : undefined}
                aria-modal={isMobileDrawerOpen ? true : undefined}
                aria-label={isMobileDrawerOpen ? 'Menu du diagnostic' : undefined}
            >
                <nav className="fr-sidemenu fr-sidemenu--sticky-full-height" aria-label="Menu du diagnostic" id="menu-diagnostic" tabIndex={-1}>
                    <NavbarHeader>
                        <ButtonToggleNavbar placement="menu" />
                    </NavbarHeader>
                    <div className="fr-sidemenu__inner">
                        {/* data-fr-group="false" : les groupes restent ouverts ensemble, comme avant */}
                        <ul className="fr-sidemenu__list" data-fr-group="false">
                            {navbar?.menuItems.map((menu, index) => {
                                const groupId = `sidemenu-groupe-${index}`;
                                const isGroupActive = !!menu.subMenu?.some((item) => isActive(item.url));
                                return (
                                    <li
                                        key={menu.label}
                                        className={`fr-sidemenu__item${isActive(menu.url) || isGroupActive ? ' fr-sidemenu__item--active' : ''}`}
                                    >
                                        {menu.url ? (
                                            <Link
                                                className="fr-sidemenu__link"
                                                to={menu.url}
                                                aria-current={isActive(menu.url) ? 'page' : undefined}
                                                onClick={() => isMobile && dispatch(toggleNavbar())}
                                            >
                                                {menu.label}
                                            </Link>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    className="fr-sidemenu__btn"
                                                    aria-expanded="true"
                                                    aria-current={isGroupActive ? 'true' : undefined}
                                                    aria-controls={groupId}
                                                >
                                                    {menu.label}
                                                </button>
                                                {menu.subMenu && (
                                                    <div className="fr-collapse fr-collapse--expanded" id={groupId}>
                                                        <MenuItems
                                                            items={menu.subMenu}
                                                            isActive={isActive}
                                                            isMobile={isMobile}
                                                            onToggleNavbar={() => dispatch(toggleNavbar())}
                                                        />
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                    {shouldDisplayDownloads && urls.downloads && (
                        <div className="fr-p-2w">
                            {/* groupe de boutons du DSFR : bouton sur toute la largeur (fr-btn--fluid n'existe pas en 1.15) */}
                            <ul className="fr-btns-group fr-btns-group--icon-right fr-mb-n2w">
                                <li>
                                    <Button
                                        to={urls.downloads}
                                        icon="fr-icon-download-line"
                                        iconPosition="right"
                                    >
                                        Générer un rapport
                                    </Button>
                                </li>
                            </ul>
                        </div>
                    )}
                </nav>
            </Container>
        </>
    );
};

export default Navbar;
