import { RefObject, useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Focus d'une fenêtre maison (tiroir, panneau) comme dans la modale du DSFR (RGAA 7.1, 12.8) :
 * à l'ouverture, focus sur initialFocusRef (ou le premier élément focalisable) ; piège du focus
 * à la tabulation ; Échap appelle onClose ; à la fermeture, le focus revient à l'élément déclencheur.
 * Le conteneur doit être visible dès l'ouverture (pas de transition retardée sur visibility).
 */
const useDialogFocus = (
    isOpen: boolean,
    containerRef: RefObject<HTMLElement>,
    onClose: () => void,
    initialFocusRef?: RefObject<HTMLElement>,
) => {
    const triggerRef = useRef<HTMLElement | null>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!isOpen) return undefined;
        triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const target = initialFocusRef?.current
            ?? containerRef.current?.querySelector<HTMLElement>(FOCUSABLE)
            ?? containerRef.current;
        target?.focus();

        const onKeyDown = (event: KeyboardEvent) => {
            const container = containerRef.current;
            if (!container) return;
            if (event.key === 'Escape') {
                onCloseRef.current();
                return;
            }
            if (event.key !== 'Tab') return;
            const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE))
                .filter((element) => element.getClientRects().length > 0);
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || !container.contains(active))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || !container.contains(active))) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            const trigger = triggerRef.current;
            if (trigger && document.contains(trigger)) trigger.focus();
        };
    }, [isOpen, containerRef, initialFocusRef]);
};

export default useDialogFocus;
