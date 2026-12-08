import React from "react";
import { toast, ToastOptions, ToastContainer as ReactToastifyContainer } from "react-toastify";
import styled from "styled-components";
import Button from "@components/ui/Button";

type ToastType = "info" | "warning" | "error" | "success";

interface ToastAction {
    label: string;
    onClick: () => void;
}

/*
Le DSFR n'a pas de notification éphémère (toast) : react-toastify gère l'apparition,
le contenu est le composant Alerte du DSFR (fr-alert, titre, description, lien d'action).
*/
const SEVERITY: Record<ToastType, string> = {
    info: "fr-alert--info",
    warning: "fr-alert--warning",
    error: "fr-alert--error",
    success: "fr-alert--success",
};

const Alert = styled.div`
    width: 25rem;
    max-width: calc(100vw - 2rem);
    background-color: var(--background-default-grey);
`;

const ToastContent: React.FC<{
    type: ToastType;
    title: string;
    description?: string;
    action?: ToastAction;
    closeToast?: () => void;
}> = ({ type, title, description, action, closeToast }) => (
    <Alert className={`fr-alert ${SEVERITY[type]}`} role={type === "error" ? "alert" : "status"}>
        <p className="fr-alert__title">{title}</p>
        {description && <p>{description}</p>}
        {action && (
            <p className="fr-mt-1w">
                <Button variant="tertiary" noBackground noPadding onClick={action.onClick}>
                    {action.label}
                </Button>
            </p>
        )}
        {/* Bouton de fermeture de l'alerte DSFR */}
        <button className="fr-btn--close fr-btn" type="button" title="Masquer le message" onClick={closeToast}>
            Masquer le message
        </button>
    </Alert>
);

const StyledContainer = styled.div`
    .Toastify__toast-container {
        padding: 0;
    }

    .Toastify__toast {
        padding: 0;
        margin-bottom: 0.5rem;
        background: transparent;
        box-shadow: var(--overlap-shadow);
        border-radius: 0;
        min-height: auto;
    }

    .Toastify__toast-body {
        padding: 0;
        margin: 0;
    }
`;

export const ToastContainer: React.FC = () => (
    <StyledContainer>
        <ReactToastifyContainer
            position="top-right"
            autoClose={5000}
            hideProgressBar
            newestOnTop
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable={false}
            pauseOnHover
            theme="light"
        />
    </StyledContainer>
);

const DEFAULT_OPTIONS: ToastOptions = {
    position: "top-right",
    autoClose: 5000,
    hideProgressBar: true,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: false,
    closeButton: false,
};

function showToast(
    type: ToastType,
    title: string,
    description?: string,
    action?: ToastAction,
    options?: ToastOptions
) {
    toast(
        ({ closeToast }) => (
            <ToastContent type={type} title={title} description={description} action={action} closeToast={closeToast} />
        ),
        {
            ...DEFAULT_OPTIONS,
            // Pas de fermeture automatique pour un message qui propose une action (RGAA 13.1) :
            // l'usager le ferme avec « Masquer le message »
            ...(action ? { autoClose: false as const, closeOnClick: false } : {}),
            ...options,
        }
    );
}

export const showInfoToast = (title: string, description?: string) => 
    showToast("info", title, description);

export const showSuccessToast = (title: string, description?: string) => 
    showToast("success", title, description);

export const showErrorToast = (title: string, description?: string) => 
    showToast("error", title, description);

export const showAuthRequiredToast = (
    message = "Connectez-vous pour effectuer cette action",
    redirectUrl?: string
) => {
    const loginUrl = redirectUrl 
        ? `/users/signin/?next=${encodeURIComponent(redirectUrl)}`
        : `/users/signin/?next=${encodeURIComponent(window.location.pathname)}`;

    showToast(
        "warning",
        "Connexion requise",
        message,
        {
            label: "Se connecter",
            onClick: () => { window.location.href = loginUrl; },
        },
        {}
    );
};
