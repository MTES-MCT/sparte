import React from 'react';
import { FooterConsentManagementItem } from '@hooks/useConsentManagement';

interface MenuItem {
    label: string;
    url?: string;
    target?: string;
}

const INSTITUTIONAL_LINKS = ['info.gouv.fr', 'service-public.gouv.fr', 'legifrance.gouv.fr', 'data.gouv.fr'];

/**
 * Pied de page du tableau de bord, au balisage du composant Pied de page du DSFR
 * (bloc marque, liens institutionnels obligatoires, liens réglementaires, licence).
 * Même structure que templates/footer.html.
 */
const Footer = ({ footer }: { footer: { menuItems: MenuItem[] } }) => (
    <footer role="contentinfo" className="fr-footer" id="footer">
        <div className="fr-container">
            <div className="fr-footer__body">
                <div className="fr-footer__brand fr-enlarge-link">
                    <p className="fr-logo">
                        République
                        <br />
                        Française
                    </p>
                    <a
                        className="fr-footer__brand-link"
                        href="/"
                        title="Retour à l’accueil du site - Mon Diagnostic Artificialisation - République Française"
                    >
                        <img
                            className="fr-footer__logo"
                            style={{ width: '10rem' }}
                            src="/static/img/logo-mon-diagnostic-artificialisation.svg"
                            alt="Mon Diagnostic Artificialisation"
                        />
                    </a>
                </div>
                <div className="fr-footer__content">
                    <ul className="fr-footer__content-list">
                        {INSTITUTIONAL_LINKS.map((domain) => (
                            <li className="fr-footer__content-item" key={domain}>
                                <a
                                    className="fr-footer__content-link"
                                    title={`${domain} - nouvelle fenêtre`}
                                    href={`https://${domain}`}
                                    target="_blank"
                                    rel="noopener external"
                                >
                                    {domain}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            <div className="fr-footer__bottom">
                <ul className="fr-footer__bottom-list">
                    {footer?.menuItems.map((item) => (
                        <React.Fragment key={item.label}>
                            <li className="fr-footer__bottom-item">
                                <a
                                    className="fr-footer__bottom-link"
                                    href={item.url ?? '#'}
                                    target={item.target}
                                    rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
                                    title={item.target === '_blank' ? `${item.label} - nouvelle fenêtre` : undefined}
                                >
                                    {item.label}
                                </a>
                            </li>
                            {/* Lien obligatoire du pied de page DSFR : gestion des cookies, après « Données personnelles » */}
                            {item.label === 'Données personnelles' && (
                                <li className="fr-footer__bottom-item">
                                    <FooterConsentManagementItem />
                                </li>
                            )}
                        </React.Fragment>
                    ))}
                </ul>
                <div className="fr-footer__bottom-copy">
                    <p>
                        Sauf mention explicite de propriété intellectuelle détenue par des tiers, les contenus de ce site sont proposés sous{' '}
                        <a
                            href="https://github.com/etalab/licence-ouverte/blob/master/LO.md"
                            target="_blank"
                            rel="noopener external"
                            title="licence etalab-2.0 - nouvelle fenêtre"
                        >
                            licence etalab-2.0
                        </a>
                    </p>
                </div>
            </div>
        </div>
    </footer>
);

export default Footer;
