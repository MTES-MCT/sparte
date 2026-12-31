import React from "react";
import styled from "styled-components";
import { theme } from "@theme";

interface BaseCardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

/* Bloc de contenu à l'habillage des cartes DSFR : fond par défaut, filet gris, sans arrondi ni ombre. */
const Card = styled.div`
  background: ${theme.colors.background};
  border: 1px solid ${theme.colors.border};
  width: 100%;
  overflow: hidden;
`;

export const BaseCard: React.FC<BaseCardProps> = ({ className, ...props }) => (
  <Card className={className} {...props} />
);

export default BaseCard;
