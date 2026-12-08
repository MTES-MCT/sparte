import React, { memo, useCallback } from 'react';
import { useSelector } from 'react-redux';
import styled from 'styled-components';
import { selectIsNavbarOpen } from "@store/navbarSlice";
import ButtonToggleNavbar from "@components/ui/ButtonToggleNavbar";
import Button from "@components/ui/Button";
import { Tooltip } from "react-tooltip";
import { useGetUserLandPreferenceQuery, useToggleFavoriteMutation } from '@services/api';
import { theme } from '@theme';
import { useAuthGuard } from '@hooks/useAuthGuard';
import { showSuccessToast } from '@components/ui/Toast';

const Container = styled.div`
    position: sticky;
    top: 0;
    background: rgba(255, 255, 255, 0.8);
    border-bottom: 1px solid ${theme.colors.border};
    z-index: 997;
    padding: ${theme.spacing.md} ${theme.spacing.lg};
    min-height: 4.6rem;
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: space-between;

    @media (max-width: 768px) {
        flex-direction: column;
        align-items: flex-start;
        gap: ${theme.spacing.md};
    }
`;

const LeftSection = styled.div`
    display: flex;
    align-items: center;

    @media (max-width: 768px) {
        width: 100%;
    }
`;

const RightSection = styled.div`
    display: flex;
    align-items: center;
    gap: ${theme.spacing.md};
    min-width: 0;

    @media (max-width: 768px) {
        width: 100%;
        justify-content: flex-start;
    }
`;

const Slot = styled.div`
    display: flex;
    align-items: center;
    gap: ${theme.spacing.md};
    min-width: 0;
`;

const Title = styled.div`
    color: ${theme.colors.purple};
    margin: 0;
    padding: 0;
    font-size: ${theme.fontSize.xxl};
    line-height: 1.2em;
    font-weight: ${theme.fontWeight.semibold};
`;

const TypeLabel = styled.span`
    font-size: ${theme.fontSize.sm};
    font-weight: ${theme.fontWeight.medium};
    color: ${theme.colors.textMuted};
    white-space: nowrap;
`;

const FavoriteButton = styled(Button)<{ $active: boolean }>`
    font-size: ${theme.fontSize.xl};
    line-height: 1;
    color: ${({ $active }) => ($active ? theme.colors.star : theme.colors.textMuted)};

    &:hover {
        color: ${theme.colors.star};
    }

    &:disabled {
        opacity: 0.5;
    }
`;

interface TopBarProps {
    name?: string;
    landType?: string;
    landTypeLabel?: string;
    landId?: string;
}

const TopBar: React.FC<TopBarProps> = ({ name, landType, landTypeLabel, landId }) => {
    const isOpen = useSelector(selectIsNavbarOpen);
    const { data: preference } = useGetUserLandPreferenceQuery(
        { land_type: landType!, land_id: landId! },
        { skip: !landType || !landId },
    );
    const [toggleFavorite, { isLoading: isToggling }] = useToggleFavoriteMutation();
    const { guardedAction } = useAuthGuard({
        message: "Connectez-vous pour ajouter ce territoire à vos territoires favoris.",
    });

    const handleToggleFavorite = useCallback(() => {
        if (!landType || !landId) return;
        guardedAction(() => {
            toggleFavorite({ land_type: landType, land_id: landId })
                .unwrap()
                .then((result) => {
                    showSuccessToast(
                        result.is_favorited ? "Ajouté aux territoires favoris" : "Retiré des territoires favoris",
                    );
                });
        });
    }, [landType, landId, toggleFavorite, guardedAction]);

    const isMain = preference?.is_main ?? false;
    const isFavorited = isMain || (preference?.is_favorited ?? false);

    return (
        <Container>
            <LeftSection>
                { !isOpen && <ButtonToggleNavbar /> }
                <Title>{ name }</Title>
                {landType && landId && (
                    <FavoriteButton
                        variant="tertiary" noBackground
                        $active={isFavorited}
                        onClick={isMain ? undefined : handleToggleFavorite}
                        disabled={isToggling}
                        data-tooltip-id="tooltip-favorite"
                        data-tooltip-content={
                            isMain
                                ? "Territoire principal d'intérêt, vous ne pouvez pas le retirer des favoris"
                                : isFavorited
                                    ? "Retirer des territoires favoris"
                                    : "Ajouter aux territoires favoris"
                        }
                        aria-label={
                            isMain
                                ? "Territoire principal d'intérêt, vous ne pouvez pas le retirer des favoris"
                                : isFavorited
                                    ? "Retirer des territoires favoris"
                                    : "Ajouter aux territoires favoris"
                        }
                    >
                        {isFavorited ? <i className='fr-icon-star-fill fr-icon--sm'></i> : <i className='fr-icon-star-line fr-icon--sm'></i>}
                        <Tooltip id="tooltip-favorite" className="fr-text--xs" place="right" />
                    </FavoriteButton>
                )}
            </LeftSection>
            <RightSection>
                <Slot id="topbar-slot">
                    {/* Le contenu sera rendu ici via React Portal */}
                </Slot>
                {landTypeLabel && <TypeLabel>{landTypeLabel}</TypeLabel>}
            </RightSection>
        </Container>
    );
};

export default memo(TopBar);
