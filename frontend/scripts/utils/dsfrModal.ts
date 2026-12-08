/**
 * Ouvre une modale react-dsfr (createModal) depuis le code et rend le focus à l'élément déclencheur
 * à la fermeture (Échap, bouton « Fermer », clic sur le voile ou bouton d'action).
 *
 * Ouverte par modal.open(), la modale DSFR rend sinon le focus à son bouton de contrôle caché
 * (fr-hidden, tabindex -1), qui ne peut pas le prendre : le focus retombe sur <body> (RGAA 12.8).
 */
export interface OpenableModal {
    id: string;
    open: () => void;
}

export function openModalWithFocusReturn(modal: OpenableModal, trigger: Element | null = document.activeElement): void {
    const element = document.getElementById(modal.id);
    const returnTarget = trigger instanceof HTMLElement && trigger !== document.body ? trigger : null;
    if (element && returnTarget) {
        element.addEventListener(
            'dsfr.conceal',
            () => {
                // après la gestion du focus du DSFR, qui vise son bouton de contrôle caché
                window.requestAnimationFrame(() => returnTarget.focus());
            },
            { once: true },
        );
    }
    modal.open();
}
