import React from "react";
import { useSelector, useDispatch } from "react-redux";
import { toggleNavbar, selectIsNavbarOpen } from "@store/navbarSlice";
import Button from "@components/ui/Button";

const OPEN_BUTTON_ID = "ouvrir-menu-diagnostic";
const CLOSE_BUTTON_ID = "fermer-menu-diagnostic";

/*
Le bouton change de place avec l'état du menu : dans le menu quand il est ouvert, dans la barre du haut quand il est
fermé. Le focus le suit, sinon il se perd en haut de la page (RGAA 12.8).
*/
export const focusNavbarToggle = (isOpen: boolean) => {
    window.requestAnimationFrame(() => {
        document.getElementById(isOpen ? CLOSE_BUTTON_ID : OPEN_BUTTON_ID)?.focus();
    });
};

interface ButtonToggleNavbarProps {
    /** Emplacement du bouton : dans le menu ou dans la barre du haut. */
    placement: "menu" | "topbar";
}

/** Bouton icône seule du DSFR : son intitulé est porté par title et aria-label. */
const ButtonToggleNavbar: React.FC<ButtonToggleNavbarProps> = ({ placement }) => {
    const dispatch = useDispatch();
    const isOpen = useSelector(selectIsNavbarOpen);
    // libellé propre à chaque emplacement : pendant l'animation de repli, les deux boutons sont présents
    const label = placement === "menu" ? "Fermer la barre latérale" : "Ouvrir la barre latérale";

    return (
        <Button
            id={placement === "menu" ? CLOSE_BUTTON_ID : OPEN_BUTTON_ID}
            variant="tertiary"
            size="sm"
            icon="fr-icon-layout-left-line"
            className="fr-mr-2w"
            onClick={() => {
                dispatch(toggleNavbar());
                focusNavbarToggle(!isOpen);
            }}
            title={label}
            aria-label={label}
            aria-expanded={isOpen}
        />
    );
};

export default ButtonToggleNavbar;
