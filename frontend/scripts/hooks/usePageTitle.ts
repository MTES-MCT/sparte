import { useEffect } from 'react';

/**
 * Hook pour mettre à jour le titre de la page.
 * @param title - Le titre de la page.
 * @param landName - Territoire affiché : il distingue la même page ouverte pour deux territoires (RGAA 8.6).
 */
const usePageTitle = (title: string, landName?: string) => {
    useEffect(() => {
        document.title = `${landName ? `${title} - ${landName}` : title} | Mon Diagnostic Artificialisation`;
    }, [title, landName]);
};

export default usePageTitle;
