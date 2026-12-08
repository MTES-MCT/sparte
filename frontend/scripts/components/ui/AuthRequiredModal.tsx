import React, { useEffect, useState } from "react";
import { createModal } from "@codegouvfr/react-dsfr/Modal";
import { openModalWithFocusReturn } from "@utils/dsfrModal";

/*
« Connexion requise » : modale du DSFR (react-dsfr createModal) au lieu d'une notification flottante.
Titre, description propre à l'action, lien « Se connecter » (principal) et « Créer un compte »
(secondaire) avec le même paramètre next, fermeture standard (« Fermer », Échap, voile).
Le focus va dans la modale à l'ouverture et revient au bouton déclencheur à la fermeture.
*/
const modal = createModal({
    id: "connexion-requise",
    isOpenedByDefault: false,
});

const DEFAULT_MESSAGE = "Connectez-vous pour effectuer cette action";

interface AuthRequiredRequest {
    message: string;
    next: string;
}

type Listener = (request: AuthRequiredRequest) => void;
const listeners = new Set<Listener>();

/** Ouvre la modale « Connexion requise » ; next : adresse de retour après connexion (page courante par défaut). */
export const showAuthRequiredModal = (message = DEFAULT_MESSAGE, redirectUrl?: string) => {
    const request = { message, next: redirectUrl ?? window.location.pathname };
    const trigger = document.activeElement;
    listeners.forEach((listener) => listener(request));
    // la modale est rendue avant d'être ouverte (description et liens à jour)
    window.requestAnimationFrame(() => openModalWithFocusReturn(modal, trigger));
};

export const buildSigninUrl = (next: string) => `/users/signin/?next=${encodeURIComponent(next)}`;
export const buildSignupUrl = (next: string) => `/users/signup/?next=${encodeURIComponent(next)}`;

export const AuthRequiredModal: React.FC = () => {
    const [request, setRequest] = useState<AuthRequiredRequest>({ message: DEFAULT_MESSAGE, next: "/" });

    useEffect(() => {
        listeners.add(setRequest);
        return () => {
            listeners.delete(setRequest);
        };
    }, []);

    return (
        <modal.Component
            title="Connexion requise"
            size="small"
            buttons={[
                {
                    children: "Créer un compte",
                    priority: "secondary",
                    doClosesModal: false,
                    linkProps: { href: buildSignupUrl(request.next) },
                },
                {
                    children: "Se connecter",
                    priority: "primary",
                    doClosesModal: false,
                    linkProps: { href: buildSigninUrl(request.next) },
                },
            ]}
        >
            <p>{request.message}</p>
        </modal.Component>
    );
};

export default AuthRequiredModal;
