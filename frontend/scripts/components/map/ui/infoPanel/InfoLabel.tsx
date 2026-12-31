import React from "react";
import styled from "styled-components";

const StyledInfoLabel = styled.span`
    font-weight: 500;
    color: var(--text-mention-grey);
    font-size: 0.75rem;
    min-width: 80px;
`;

interface InfoLabelProps {
    children: React.ReactNode;
}

export const InfoLabel: React.FC<InfoLabelProps> = ({ children }) => (
    <StyledInfoLabel>{children}</StyledInfoLabel>
);

