import React from 'react';
import { Link } from 'react-router-dom';

interface Action {
  label: string;
  to: string;
}

interface CallToActionProps {
  title: string;
  text: string;
  actions?: Action[];
  className?: string;
}

/** Composant Mise en avant (fr-callout) du DSFR. */
const CallToAction: React.FC<CallToActionProps> = ({ title, text, actions, className }) => (
  <div className={['fr-callout', className ?? ''].filter(Boolean).join(' ')}>
    <h2 className="fr-callout__title">{title}</h2>
    <p className="fr-callout__text">{text}</p>
    {actions && actions.length > 0 && (
      <ul className="fr-btns-group fr-btns-group--inline-md fr-btns-group--icon-right fr-mt-2w">
        {actions.map((action) => (
          <li key={action.to}>
            <Link className="fr-btn fr-icon-arrow-right-line" to={action.to}>
              {action.label}
            </Link>
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default CallToAction;
