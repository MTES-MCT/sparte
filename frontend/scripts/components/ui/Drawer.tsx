import React, { useEffect, useId, useRef, ReactNode } from 'react';
import styled from 'styled-components';

/*
Panneau latéral d'aide. Le DSFR 1.15 n'a pas de composant « tiroir » : le panneau reprend
l'habillage de la modale DSFR (fond, élévation, voile, bouton « Fermer » fr-btn--close)
et son comportement (rôle dialog, fermeture par Échap, focus sur le bouton de fermeture).
*/
const DrawerContainer = styled.div<{ $isOpen: boolean }>`
    position: fixed;
    top: 0;
    right: 0;
    width: 100%;
    max-width: 40rem;
    height: 100%;
    background-color: var(--background-lifted-grey);
    box-shadow: var(--lifted-shadow);
    padding: 1rem 2rem 2rem;
    overflow-y: auto;
    transform: ${({ $isOpen }) => ($isOpen ? 'translateX(0)' : 'translateX(100%)')};
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    transition: transform 0.3s ease-in-out, visibility 0.3s;
    z-index: 1001;
`;

const ButtonContainer = styled.div`
    display: flex;
    justify-content: flex-end;
`;

const DrawerTitle = styled.h4`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin: 1rem 0 1.5rem;
    padding: 1rem;
    background: var(--background-alt-blue-france);
`;

const Overlay = styled.div<{ $isOpen: boolean }>`
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(22, 22, 22, 0.64);
    opacity: ${({ $isOpen }) => ($isOpen ? '1' : '0')};
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    transition: opacity 0.3s ease-in-out, visibility 0.3s ease-in-out;
    z-index: 1000;
`;

interface DrawerProps {
    isOpen: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
}

const Drawer: React.FC<DrawerProps> = ({ isOpen, title, children, onClose }) => {
    const titleId = useId();
    const closeRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
            closeRef.current?.focus();
        } else {
            document.body.style.overflow = 'auto';
        }
        return () => {
            document.body.style.overflow = 'auto';
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    return (
        <>
            <Overlay $isOpen={isOpen} onClick={onClose} />
            <DrawerContainer
                $isOpen={isOpen}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-hidden={!isOpen}
            >
                <ButtonContainer>
                    <button
                        ref={closeRef}
                        type="button"
                        className="fr-btn--close fr-btn"
                        title="Fermer la fenêtre modale"
                        onClick={onClose}
                    >
                        Fermer
                    </button>
                </ButtonContainer>
                <DrawerTitle id={titleId} className="fr-h6">
                    {title}
                    <span className="fr-icon-info-line fr-text-title--blue-france" aria-hidden="true" />
                </DrawerTitle>
                <div>{children}</div>
            </DrawerContainer>
        </>
    );
};

export default Drawer;
