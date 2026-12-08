import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, Link } from 'react-router-dom';
import styled from 'styled-components';
import { toggleNavbar, selectIsNavbarOpen, handleResponsiveNavbar } from '@store/navbarSlice';
import useWindowSize from '@hooks/useWindowSize';
import ButtonToggleNavbar from "@components/ui/ButtonToggleNavbar";
import Button from "@components/ui/Button";
import { MenuItem } from '@services/types/project';
import { LandDetailResultType } from '@services/types/land';

/*
Navigation du diagnostic : composant Menu latéral du DSFR (fr-sidemenu), groupes repliables
(fr-sidemenu__btn + fr-collapse), entrée courante en fr-sidemenu__item--active avec aria-current.
Le panneau qui l'accueille garde son comportement (repli sur grand écran, tiroir sur mobile).
*/
const Container = styled.aside<{ $isOpen: boolean; $isMobile: boolean; $height: string }>`
    position: ${({ $isMobile }) => ($isMobile ? 'fixed' : 'sticky')};
    top: 0;
    width: ${({ $isOpen, $isMobile }) => ($isMobile || $isOpen ? '17.5rem' : '0')};
    height: ${({ $height }) => $height};
    display: flex;
    flex-direction: column;
    background: var(--background-default-grey);
    border-right: ${({ $isOpen, $isMobile }) => ($isMobile || $isOpen ? '1px solid var(--border-default-grey)' : 'none')};
    z-index: 999;
    overflow: hidden;
    visibility: ${({ $isOpen, $isMobile }) => ($isMobile && !$isOpen ? 'hidden' : 'visible')};
    transform: ${({ $isMobile, $isOpen }) => ($isMobile && !$isOpen ? 'translate3d(-17.5rem, 0, 0)' : 'translate3d(0, 0, 0)')};
    transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1), height 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), visibility 0.25s;
    align-self: flex-start;

    ${({ $isMobile }) => $isMobile && `
        left: 0;
        bottom: 0;
    `}

    .fr-sidemenu {
        padding: 0;
        margin: 0;
    }

    .fr-sidemenu__inner {
        padding: 0 0 1rem;
        box-shadow: none;
    }
`;

const NavContainer = styled.div`
    flex: 1 1 0%;
    overflow-y: auto;
    min-height: 0;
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

const ItemLabel: React.FC<{ item: MenuItem }> = ({ item }) => (
    <span>
        {item.new && (<span className="fr-badge fr-badge--sm fr-badge--new fr-mb-1v">Nouveau</span>)}
        {item.soon && (<span className="fr-badge fr-badge--sm fr-badge--info fr-mb-1v">Bientôt</span>)}
        {item.dgaln_only && (<span className="fr-badge fr-badge--sm fr-badge--purple-glycine fr-mb-1v" title="Page réservée aux membres du groupe DGALN">DGALN</span>)}
        {(item.new || item.soon || item.dgaln_only) && <br />}
        {item.label}
    </span>
);

const ItemIcon: React.FC<{ icon?: string }> = ({ icon }) =>
    icon ? <span className={`${icon} fr-icon--sm fr-mr-1w`} aria-hidden="true" /> : null;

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
    const [navbarHeight, setNavbarHeight] = useState<string>('100vh');

    const shouldDisplayDownloads = landData.has_conso

    const isActive = (url?: string) => location.pathname === url;

    // Calcul dynamique de la hauteur selon le scroll
    useEffect(() => {
        if (isMobile) {
            setNavbarHeight('100vh');
            return;
        }

        const updateHeight = () => {
            // Tant que l'en-tête DSFR est visible, la navigation laisse sa place ; ensuite elle prend 100vh
            const headerHeight = document.querySelector('header.fr-header')?.getBoundingClientRect().height ?? 0;
            const visibleHeader = Math.max(0, headerHeight - window.scrollY);
            setNavbarHeight(visibleHeader > 0 ? `calc(100vh - ${Math.round(visibleHeader)}px)` : '100vh');
        };

        updateHeight();
        window.addEventListener('scroll', updateHeight, { passive: true });
        return () => window.removeEventListener('scroll', updateHeight);
    }, [isMobile]);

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


    return (
        <>
            {isMobile && <Overlay $isOpen={isOpen} onClick={() => dispatch(toggleNavbar())} />}
            <Container $isOpen={isOpen} $isMobile={isMobile} $height={navbarHeight}>
                <NavbarHeader>
                    <ButtonToggleNavbar />
                </NavbarHeader>
                <NavContainer>
                    <nav className="fr-sidemenu" aria-label="Menu du diagnostic" id="menu-diagnostic" tabIndex={-1}>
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
                                                    <ItemIcon icon={menu.icon} />
                                                    {menu.label}
                                                </Link>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="fr-sidemenu__btn"
                                                        aria-expanded="true"
                                                        aria-controls={groupId}
                                                    >
                                                        <ItemIcon icon={menu.icon} />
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
                    </nav>
                </NavContainer>
                {shouldDisplayDownloads && urls.downloads && (
                    <div className="fr-p-2w">
                        <Button
                            to={urls.downloads}
                            icon="fr-icon-download-line"
                            iconPosition="right"
                            className="fr-btn--fluid"
                        >
                            Générer un rapport
                        </Button>
                    </div>
                )}
            </Container>
        </>
    );
};

export default Navbar;
