import React from 'react';

/*
Doublure Jest de @codegouvfr/react-dsfr/Modal : le paquet est publié en modules ES, que Jest ne
transforme pas. createModal rend le balisage utile aux tests (dialog, titre, contenu, liens et boutons
d'action) et ouvre la modale par window.dsfr, comme la vraie fonction.
*/
type ModalButton = { children: React.ReactNode; linkProps?: { href: string }; onClick?: () => void };

export const createModal = ({ id }: { id: string; isOpenedByDefault?: boolean }) => ({
    id,
    buttonProps: { 'aria-controls': id },
    open: () => (window as unknown as { dsfr: (el: Element | null) => { modal: { disclose: () => void } } })
        .dsfr(document.getElementById(id)).modal.disclose(),
    close: () => (window as unknown as { dsfr: (el: Element | null) => { modal: { conceal: () => void } } })
        .dsfr(document.getElementById(id)).modal.conceal(),
    Component: ({ title, children, buttons = [] }: { title: React.ReactNode; children?: React.ReactNode; buttons?: ModalButton[] }) => (
        <dialog id={id} aria-labelledby={`${id}-titre`}>
            <h1 id={`${id}-titre`}>{title}</h1>
            {children}
            {buttons.map((button, index) => (button.linkProps
                ? <a key={index} href={button.linkProps.href}>{button.children}</a>
                : <button key={index} type="button" onClick={button.onClick}>{button.children}</button>))}
        </dialog>
    ),
});
