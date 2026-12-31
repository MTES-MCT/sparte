import React, { memo, useCallback } from 'react';
import { useSelector } from 'react-redux';
import styled, { createGlobalStyle } from 'styled-components';
import { selectIsNavbarOpen } from "@store/navbarSlice";
import ButtonToggleNavbar from "@components/ui/ButtonToggleNavbar";
import Button from "@components/ui/Button";
import { useGetUserLandPreferenceQuery, useToggleFavoriteMutation } from '@services/api';
import { theme } from '@theme';
import { useAuthGuard } from '@hooks/useAuthGuard';
import { showSuccessToast } from '@components/ui/Toast';

/*
La barre collante ne doit cacher ni l'élément qui reçoit le focus au clavier ni la cible d'une ancre
(#millesimes-table, #seuils-interpretation…) : le navigateur les arrête sous elle (RGAA 10.7).
*/
const ScrollOffset = createGlobalStyle`
    html {
        scroll-padding-top: 6rem;

        @media (max-width: 768px) {
            scroll-padding-top: 11rem;
        }
    }
`;

const Container = styled.div`
    position: sticky;
    top: 0;
    background: var(--background-default-grey);
    border-bottom: 1px solid ${theme.colors.border};
    /* sous l'en-tête DSFR (z-index 750) pour laisser passer son ombre, au-dessus du contenu défilant */
    z-index: 700;
    padding: ${theme.spacing.md} ${theme.spacing.lg};
    min-height: 4.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    /* contenu de 900 px : les réglages (période, maille) passent sous le nom plutôt que de le couper */
    flex-wrap: wrap;
    gap: ${theme.spacing.sm} ${theme.spacing.md};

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
    flex-wrap: wrap;
    align-items: center;
    gap: ${theme.spacing.md};
    min-width: 0;

    @media (max-width: 768px) {
        width: 100%;
        justify-content: flex-start;
        /* sur mobile, le type de territoire passe à la ligne au lieu d'être coupé à droite */
        flex-wrap: wrap;
    }
`;

const Slot = styled.div`
    display: flex;
    align-items: center;
    gap: ${theme.spacing.md};
    min-width: 0;
`;

const Title = styled.p`
    color: var(--text-title-blue-france);
    margin: 0;

    /* sur grand écran, le nom ne se coupe pas (les réglages passent dessous) */
    @media (min-width: 768px) {
        white-space: nowrap;
    }
`;

const TypeLabel = styled.span`
    font-size: ${theme.fontSize.sm};
    font-weight: ${theme.fontWeight.medium};
    color: ${theme.colors.textMuted};
    white-space: nowrap;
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
    const favoriteLabel = isMain
        ? "Territoire principal d'intérêt, vous ne pouvez pas le retirer des favoris"
        : isFavorited
            ? "Retirer des territoires favoris"
            : "Ajouter aux territoires favoris";

    return (
        <Container>
            <ScrollOffset />
            <LeftSection>
                { !isOpen && <ButtonToggleNavbar placement="topbar" /> }
                <Title className="fr-h4">{ name }</Title>
                {landType && landId && (
                    <Button
                        variant="tertiary"
                        noBackground
                        className="fr-ml-1w"
                        icon={isFavorited ? 'fr-icon-star-fill' : 'fr-icon-star-line'}
                        onClick={isMain ? undefined : handleToggleFavorite}
                        disabled={isToggling}
                        title={favoriteLabel}
                        aria-label={favoriteLabel}
                    />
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
