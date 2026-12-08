import React, { ReactNode } from "react";

type NoticeType = "info" | "warning" | "alert";

interface NoticeProps {
    type: NoticeType;
    title: string;
    description: string | ReactNode;
    /** Conservé pour compatibilité : l'alerte DSFR porte déjà son propre cadre. */
    withCard?: boolean;
}

const SEVERITY: Record<NoticeType, string> = {
    info: "fr-alert--info",
    warning: "fr-alert--warning",
    alert: "fr-alert--error",
};

/**
 * Message d'information dans le contenu d'une page : composant Alerte du DSFR
 * (le bandeau fr-notice est réservé aux informations importantes en tête de site).
 * Avec un titre et une description, alerte standard ; avec l'un des deux seulement, alerte de petite taille.
 */
const Notice: React.FC<NoticeProps> = ({ type, title, description }) => {
    const hasTitle = Boolean(title);
    const hasDescription = description !== "" && description !== null && description !== undefined;

    if (hasTitle && hasDescription) {
        return (
            <div className={`fr-alert ${SEVERITY[type]}`}>
                <p className="fr-alert__title">{title}</p>
                <p>{description}</p>
            </div>
        );
    }

    return (
        <div className={`fr-alert fr-alert--sm ${SEVERITY[type]}`}>
            <p>{hasTitle ? title : description}</p>
        </div>
    );
};

export default Notice;
