import React, { useEffect } from 'react';
import { ConsentBannerAndConsentManagement } from '@hooks/useConsentManagement';

/*
react-dsfr 1.36 désigne la description des cookies par un identifiant (aria-labelledby) qu'il oublie de poser
sur le paragraphe : on le pose, sinon la référence ne mène nulle part (RGAA 8.2).
*/
const completeDescriptionId = (): boolean => {
  const fieldset = document.querySelector('fieldset[aria-labelledby$="-desc"]');
  const description = fieldset?.querySelector('.fr-consent-service__desc');
  if (!fieldset || !description) return false;
  description.id = fieldset.getAttribute('aria-labelledby')!.split(' ').pop()!;
  return true;
};

/*
La fenêtre de gestion est ouverte par du code : le DSFR ne connaît pas le bouton d'origine et renvoie le focus
en haut de la page. On le rend au bouton qui l'a ouverte (RGAA 12.8).
*/
const useFocusReturn = () => {
  useEffect(() => {
    let opener: HTMLElement | null = null;
    const isModal = (target: EventTarget | null) => target instanceof Element && target.id === 'fr-consent-modal';
    const rememberOpener = (event: MouseEvent) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>('button') : null;
      if (button && !button.closest('#fr-consent-modal')) opener = button;
    };
    const giveFocusBack = (event: Event) => {
      if (!isModal(event.target)) return;
      window.setTimeout(() => {
        // le bandeau est recréé juste après la fermeture : son bouton se retrouve par son libellé
        const target = opener?.isConnected
          ? opener
          : Array.from(document.querySelectorAll<HTMLElement>('.fr-consent-banner button')).find(
              (button) => button.textContent === opener?.textContent,
            );
        target?.focus();
      }, 100);
    };
    document.addEventListener('click', rememberOpener, true);
    document.addEventListener('dsfr.conceal', giveFocusBack, true);
    return () => {
      document.removeEventListener('click', rememberOpener, true);
      document.removeEventListener('dsfr.conceal', giveFocusBack, true);
    };
  }, []);
};

const CookieConsentManager: React.FC = () => {
  useFocusReturn();

  useEffect(() => {
    if (completeDescriptionId()) return undefined;
    // la fenêtre de gestion est insérée après le premier rendu
    const observer = new MutationObserver(() => {
      if (completeDescriptionId()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return <ConsentBannerAndConsentManagement />;
};

export default CookieConsentManager;
