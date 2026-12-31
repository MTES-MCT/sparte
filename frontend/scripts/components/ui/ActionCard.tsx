import React from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";

interface ActionCardProps {
  icon?: string;
  title: string;
  description: string;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
}

/*
Composant Tuile du DSFR, horizontale et de petite taille, cliquable sur toute sa surface
(fr-enlarge-link pour un lien, fr-enlarge-button pour un bouton). L'icône DSFR de l'action
occupe l'emplacement du pictogramme.
*/
const Pictogram = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-action-high-blue-france);
`;

const Tile = styled.div<{ $disabled: boolean }>`
  height: 100%;
  ${({ $disabled }) => $disabled && `
    .fr-tile__title {
      color: var(--text-disabled-grey);
    }
  `}

  /* écran étroit (320 px) : les mots longs se coupent au lieu de sortir de la tuile */
  @media (max-width: 36em) {
    hyphens: auto;
    overflow-wrap: break-word;

    .fr-tile__body {
      min-width: 0;
    }
  }
`;

const TitleButton = styled.button`
  font: inherit;
  color: inherit;
  text-align: left;
`;

const ActionCard: React.FC<ActionCardProps> = ({
  icon,
  title,
  description,
  to,
  onClick,
  disabled = false,
}) => {
  const isLink = Boolean(to) && !disabled;
  const isButton = !isLink && Boolean(onClick);

  const classes = [
    "fr-tile",
    "fr-tile--horizontal",
    "fr-tile--sm",
    isLink ? "fr-enlarge-link" : "",
    isButton && !disabled ? "fr-enlarge-button" : "",
    !isLink && !isButton ? "fr-tile--no-icon" : "",
  ].filter(Boolean).join(" ");

  let titleContent: React.ReactNode = title;
  if (isLink) {
    titleContent = <Link to={to as string}>{title}</Link>;
  } else if (isButton) {
    titleContent = (
      <TitleButton type="button" onClick={disabled ? undefined : onClick} disabled={disabled}>
        {title}
      </TitleButton>
    );
  }

  return (
    <Tile className={classes} $disabled={disabled}>
      <div className="fr-tile__body">
        <div className="fr-tile__content">
          <h3 className="fr-tile__title">{titleContent}</h3>
          <p className="fr-tile__desc">{description}</p>
        </div>
      </div>
      {icon && (
        <div className="fr-tile__header">
          <Pictogram className="fr-tile__pictogram">
            <span className={`${icon} fr-icon--lg`} aria-hidden="true" />
          </Pictogram>
        </div>
      )}
    </Tile>
  );
};

export default ActionCard;
