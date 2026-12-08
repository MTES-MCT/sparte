import React from "react";
import { useSelector, useDispatch } from "react-redux";
import { toggleNavbar, selectIsNavbarOpen } from "@store/navbarSlice";
import Button from "@components/ui/Button";

/** Bouton icône seule du DSFR : son intitulé est porté par title et aria-label. */
const ButtonToggleNavbar: React.FC = () => {
    const dispatch = useDispatch();
    const isOpen = useSelector(selectIsNavbarOpen);
    const label = isOpen ? "Fermer la barre latérale" : "Ouvrir la barre latérale";

    return (
        <Button
            variant="tertiary"
            size="sm"
            icon="fr-icon-layout-left-line"
            className="fr-mr-2w"
            onClick={() => dispatch(toggleNavbar())}
            title={label}
            aria-label={label}
            aria-expanded={isOpen}
        />
    );
};

export default ButtonToggleNavbar;
