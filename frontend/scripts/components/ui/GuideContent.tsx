import React, { useState, ReactNode } from 'react';
import styled from 'styled-components';
import Drawer from '@components/ui/Drawer';
import Button from '@components/ui/Button';

/*
Encadré d'explication : composant Mise en avant (fr-callout) du DSFR, avec icône,
titre, texte et lien « En savoir plus » ouvrant le panneau d'aide.
*/
const Callout = styled.div`
    height: 100%;
    display: flex;
    flex-direction: column;
    margin-bottom: 0;
`;

const Content = styled.div`
    flex: 1;

    /* texte de la mise en avant en taille fr-text--sm, comme avant la refonte */
    p,
    li {
        font-size: 0.875rem;
        line-height: 1.5rem;
    }

    p:last-child {
        margin-bottom: 0;
    }
`;

const MoreLinkWrapper = styled.div`
    align-self: flex-end;
    margin-top: auto;
    padding-top: 1rem;
`;

interface GuideContentProps {
    title: string;
    /** Niveau du titre selon la place de l'encadré dans la page (RGAA 9.1) */
    titleAs?: 'h3' | 'h4';
    children: ReactNode;
    DrawerTitle?: string;
    drawerChildren?: ReactNode;
}

const GuideContent: React.FC<GuideContentProps> = ({ title, titleAs: TitleTag = 'h3', children, DrawerTitle, drawerChildren }) => {
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const toggleDrawer = () => setIsDrawerOpen(!isDrawerOpen);

    return (
        <Callout className="fr-callout fr-icon-lightbulb-line">
            <TitleTag className="fr-callout__title fr-h6">{title}</TitleTag>
            <Content className="fr-text--sm">
                {children}
            </Content>
            {drawerChildren && (
                <>
                    <MoreLinkWrapper>
                        <Button
                            variant="tertiary"
                            noBackground
                            noPadding
                            size="sm"
                            icon="fr-icon-arrow-right-line"
                            iconPosition="right"
                            onClick={toggleDrawer}
                            type="button"
                        >
                            En savoir plus<span className="fr-sr-only"> : {title}</span>
                        </Button>
                    </MoreLinkWrapper>
                    <Drawer
                        isOpen={isDrawerOpen}
                        title={DrawerTitle}
                        onClose={toggleDrawer}
                    >
                        {drawerChildren}
                    </Drawer>
                </>
            )}
        </Callout>
    );
};

export default GuideContent;
