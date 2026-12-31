import type { MenuItem } from '@services/types/project';

// Adresse du centre d'aide par défaut ; le tableau de bord reçoit celle de Django (settings.FAQ_URL,
// surchargeable par variable d'environnement) par l'attribut data-faq-url de project/layout/base.html
const FAQ_URL = "/aide/";

export type ProjectUrls = {
    synthese: string;
    artificialisation: string;
    impermeabilisation: string;
    rapportLocal: string;
    trajectoires: string;
    consommation: string;
    logementVacant: string;
    friches: string;
    residencesSecondaires: string;
    downloads: string;
};

export function buildUrls(landType: string, landSlug: string): ProjectUrls {
    const base = `/diagnostic/${landType}/${landSlug}`;
    return {
        synthese: `${base}/`,
        artificialisation: `${base}/artificialisation`,
        impermeabilisation: `${base}/impermeabilisation`,
        rapportLocal: `${base}/rapport-local`,
        trajectoires: `${base}/trajectoires`,
        consommation: `${base}/consommation`,
        logementVacant: `${base}/vacance-des-logements`,
        friches: `${base}/friches`,
        residencesSecondaires: `${base}/residences-secondaires`,
        downloads: `${base}/telechargements`,
    };
}

export function buildNavbar(landType: string, landSlug: string, isDGALNMember: boolean = false) {
    const urls = buildUrls(landType, landSlug);

    const filterDgaln = (items: MenuItem["subMenu"]): MenuItem["subMenu"] =>
        items?.filter(item => !item.dgaln_only || isDGALNMember);

    const menuItems: MenuItem[] = [
        {
            label: "Synthèse",
            url: urls.synthese,
            icon: "fr-icon-layout-grid-line",
        },
        {
            label: "Les attendus de la loi C&R",
            icon: "fr-icon-checkbox-line",
            subMenu: [
                { label: "Rapport triennal local", url: urls.rapportLocal },
                { label: "Trajectoire de sobriété foncière", url: urls.trajectoires },
            ],
        },
        {
            label: "Pilotage territorial",
            icon: "fr-icon-bar-chart-box-line",
            subMenu: [
                { label: "Consommation d'ENAF", url: urls.consommation },
                { label: "Artificialisation", url: urls.artificialisation },
                { label: "Imperméabilisation", url: urls.impermeabilisation },
            ],
        },
        {
            label: "Leviers de sobriété foncière",
            icon: "fr-icon-bar-chart-box-line",
            subMenu: filterDgaln([
                { label: "Vacance des logements", url: urls.logementVacant },
                { label: "Friches", url: urls.friches },
            ]),
        },
    ];
    return { menuItems };
}

export function buildFooter(faqUrl?: string) {
    const menuItems: MenuItem[] = [
        { label: "Plan du site", url: "/plan-du-site" },
        { label: "Accessibilité : non conforme", url: "/accessibilite" },
        { label: "Mentions légales", url: "/mentions-legales" },
        { label: "Données personnelles", url: "/confidentialit%C3%A9" },
        { label: "Centre d'aide", url: faqUrl || FAQ_URL },
        { label: "Contactez-nous", url: "/contact" },
    ];
    return { menuItems };
}

export function buildHeader(isAuthenticated: boolean, faqUrl?: string) {
    const menuItems: MenuItem[] = [
        { label: "Centre d'aide", url: faqUrl || FAQ_URL, shouldDisplay: true, icon: "fr-icon-question-line" },
        {
            label: "Mon compte",
            shouldDisplay: isAuthenticated,
            icon: "fr-icon-account-circle-line",
            subMenu: [
                { label: "Mes territoires favoris", url: "/diagnostic/mes-territoires" },
                { label: "Profil", url: "/users/profile/" },
                { label: "Déconnexion", url: "/users/signout/" },
            ],
        },
        { label: "Se connecter", url: "/users/signin/", shouldDisplay: !isAuthenticated, icon: "fr-icon-lock-line" },
        { label: "S'inscrire", url: "/users/signup/", shouldDisplay: !isAuthenticated, icon: "fr-icon-account-line" },
    ];
    return {
        logos: [
            {
                src: "/static/img/republique-francaise-logo.svg",
                alt: "Logo République Française",
                height: "70px",
            },
            {
                src: "/static/img/logo-mon-diagnostic-artificialisation.svg",
                alt: "Logo Mon Diagnostic Artificialisation",
                url: "/",
                height: "50px",
            },
        ],
        search: {},
        menuItems,
    };
}
