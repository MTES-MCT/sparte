import React from "react";
import styled from "styled-components";

const StyledInfoValue = styled.span`
    font-weight: 400;
    text-align: right;
    word-wrap: break-word;
    font-size: 0.75rem;
    color: var(--text-title-grey);
    flex: 1;
`;

interface InfoValueProps {
    children: React.ReactNode;
}

export const InfoValue: React.FC<InfoValueProps> = ({ children }) => (
    <StyledInfoValue>{children}</StyledInfoValue>
);

