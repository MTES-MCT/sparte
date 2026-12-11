import React from 'react';
import { formatNumber } from "@utils/formatUtils";
import { LogementVacantStatusEnum, LogementsVacantsStatusDetails } from "@services/types/land";
import styled from "styled-components";
import Button from "@components/ui/Button";

const LogementVacantAbstractContainer = styled.div`
    background-color: white;
    padding: 2rem;
    border-radius: 4px;
`;

interface LogementVacantAbstractProps {
    logements_vacants_status: LogementVacantStatusEnum;
    logements_vacants_status_details: LogementsVacantsStatusDetails;
    name: string;
    className?: string;
    link?: string;
    contentOnly?: boolean;
}

const LogementVacantAbstract: React.FC<LogementVacantAbstractProps> = ({
    logements_vacants_status,
    logements_vacants_status_details,
    name,
    className,
    link,
    contentOnly = false,
}) => {
    // « Actionnable » : logement vacant identifié dans LOVAC (parc privé) ou le RPLS (parc social),
    // donc mobilisable. Ce n'est qu'une partie du stock de logements vacants estimé par l'INSEE.
    const libelle = (count: number | null | undefined) =>
        (count ?? 0) > 1 ? "logements vacants actionnables" : "logement vacant actionnable";

    // Parc privé sans chiffre : dans LOVAC, les nombres inférieurs à 11 logements ne sont pas
    // diffusés (secret statistique).
    const priveNonDiffuse =
        "Pour le parc privé, les données LOVAC ne sont pas diffusées (secret statistique) : il n'est pas possible de savoir si des logements vacants y sont actionnables.";
    // Parc social sans chiffre : le territoire est absent du RPLS, qui recense tous les logements
    // des bailleurs sociaux. Il n'en compte donc aucun, et ce n'est pas une donnée manquante.
    const aucunLogementSocial = "Le RPLS ne recense aucun logement de bailleur social sur ce territoire.";

    const contentMap = {
        [LogementVacantStatusEnum.DONNEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                <strong>Les données LOVAC et RPLS ne sont pas disponibles pour ce territoire : il n'est pas possible de savoir si des logements vacants y sont actionnables.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL]: (
            <p className="fr-text--sm fr-mb-0">
                <strong>Aucun logement vacant actionnable</strong> n'est identifié sur ce territoire, ni dans le parc privé ni dans le parc social.{" "}
                <strong>L'exploitation des logements vacants ne semble pas être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                Dans les données diffusées, <strong>aucun logement vacant actionnable</strong> n'est identifié sur ce territoire.{" "}
                <strong>L'exploitation des logements vacants ne semble pas être un levier actionnable, sous réserve des données non diffusées.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                <strong>Aucun logement vacant actionnable</strong> n'est identifié dans le parc social de ce territoire.{" "}
                <strong>{priveNonDiffuse}</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                <strong>Aucun logement vacant actionnable</strong> n'est identifié dans le parc privé de ce territoire.{" "}
                {aucunLogementSocial}{" "}
                <strong>L'exploitation des logements vacants ne semble pas être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE]: (
            <p className="fr-text--sm fr-mb-0">
                Il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_general)}</strong> sur ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general_percent, decimals: 2 })}&nbsp;%</strong> du parc total (privé et social) :{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive, decimals: 0 })}</strong> dans le parc privé et <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social, decimals: 0 })}</strong> dans le parc social.{" "}
                <strong>L'exploitation des logements vacants semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                Dans les données diffusées, il y a environ <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_general)}</strong> sur ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general_percent, decimals: 2 })}&nbsp;%</strong> du parc total (privé et social).{" "}
                <strong>L'exploitation des logements vacants semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL]: (
            <p className="fr-text--sm fr-mb-0">
                Il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_social)}</strong> dans le parc social de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent, decimals: 2 })}&nbsp;%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                Dans les données diffusées, il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_social)}</strong> dans le parc social de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent, decimals: 2 })}&nbsp;%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                Il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_social)}</strong> dans le parc social de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent, decimals: 2 })}&nbsp;%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable. {priveNonDiffuse}</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE]: (
            <p className="fr-text--sm fr-mb-0">
                Il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_prive)}</strong> dans le parc privé de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent, decimals: 2 })}&nbsp;%</strong> du parc privé.{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                Dans les données diffusées, il y a environ <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_prive)}</strong> dans le parc privé de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent, decimals: 2 })}&nbsp;%</strong> du parc privé.{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable (chiffres potentiellement sous-estimés).</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                Il y a <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive, decimals: 0 })} {libelle(logements_vacants_status_details.logements_vacants_parc_prive)}</strong> dans le parc privé de ce territoire, soit <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent, decimals: 2 })}&nbsp;%</strong> du parc privé.{" "}
                {aucunLogementSocial}{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),
    };

    // Les deux parcs ne sont pas comptés selon la même durée de vacance, et seule celle du parc
    // privé vient de Zéro Logement Vacant : le rappeler à côté de chaque décompte, pour ne pas
    // laisser croire qu'il s'agit de tous les logements vacants.
    const content = (
        <>
            {contentMap[logements_vacants_status]}
            {logements_vacants_status !== LogementVacantStatusEnum.DONNEES_INDISPONIBLES && (
                <p className="fr-text--xs fr-mb-0 fr-mt-1w">
                    Logements vacants actionnables : logements identifiés dans LOVAC pour le parc privé (vacants
                    depuis plus de deux ans, selon la définition de Zéro Logement Vacant) et dans le RPLS pour le
                    parc social (vacants depuis plus de trois mois). Ils ne représentent qu'une partie des
                    logements vacants estimés par l'INSEE lors du recensement de la population : un territoire
                    peut compter des logements vacants sans en avoir d'actionnables.
                </p>
            )}
        </>
    );

    if (contentOnly) {
        return content;
    }

    return (
        <LogementVacantAbstractContainer className={className}>
            <div className="fr-grid-row fr-grid-row--gutters">
                <div className="fr-col-12">
                    <h3 className="fr-text--lg fr-mb-2w">
                        <i className="bi bi-lightning-charge text-primary fr-mr-1w" />
                        Les logements vacants : un levier actionnable pour la sobriété foncière
                    </h3>
                    {content}
                    {link && (
                        <Button to={link} icon="bi bi-arrow-right" iconPosition="right" className="fr-mt-3w">
                            Accéder au détail des logements vacants
                        </Button>
                    )}
                </div>
            </div>
        </LogementVacantAbstractContainer>
    );
};

export default LogementVacantAbstract;
