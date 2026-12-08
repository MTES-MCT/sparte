import React from 'react';
import { formatNumber, pluralize } from "@utils/formatUtils";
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
    const contentMap = {
        [LogementVacantStatusEnum.DONNEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                <strong>Il n'est pas possible de déterminer si l'exploitation des logements vacants est un levier de sobriété foncière pour le territoire de {name}.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il n'y a <strong>aucun logement en vacance structurelle</strong> sur le territoire de <strong>{name}</strong>.{" "}
                <strong>L'exploitation des logements vacants ne semble pas être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                Dans les données disponibles, il n'y a{" "}
                <strong>aucun logement en vacance structurelle</strong> sur le territoire de <strong>{name}</strong>.{" "}
                <strong>L'exploitation des logements vacants ne semble pas être un levier actionnable, sous réserve des données manquantes.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                Le parc social ne compte <strong>aucun logement en vacance structurelle</strong> sur le territoire de <strong>{name}</strong>.{" "}
                <strong>Il n'est pas possible de conclure pour le parc privé (données indisponibles).</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                Le parc privé ne compte <strong>aucun logement en vacance structurelle</strong> sur le territoire de <strong>{name}</strong>.{" "}
                <strong>Il n'est pas possible de conclure pour le parc social (données indisponibles).</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_general} {pluralize(logements_vacants_status_details.logements_vacants_parc_general, "logement")} en vacance structurelle</strong>{" "}
                sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general_percent })}%</strong> du parc total (privé et social).{" "}
                Parmi eux, <strong>{logements_vacants_status_details.logements_vacants_parc_prive}</strong> dans le parc privé
                et <strong>{logements_vacants_status_details.logements_vacants_parc_social}</strong> dans le parc social.{" "}
                <strong>L'exploitation des logements vacants semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les données disponibles, il y a environ{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_general} {pluralize(logements_vacants_status_details.logements_vacants_parc_general, "logement")} en vacance structurelle</strong>{" "}
                sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_general_percent })}%</strong> du parc total (privé et social).{" "}
                <strong>L'exploitation des logements vacants semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_social} {pluralize(logements_vacants_status_details.logements_vacants_parc_social ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc social sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent })}%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_social} {pluralize(logements_vacants_status_details.logements_vacants_parc_social ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc social sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent })}%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_social} {pluralize(logements_vacants_status_details.logements_vacants_parc_social ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc social sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_social_percent })}%</strong> du parc social.{" "}
                <strong>L'exploitation des logements vacants du parc social semble être un levier actionnable. Il n'est pas possible de conclure pour le parc privé (données indisponibles).</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_prive} {pluralize(logements_vacants_status_details.logements_vacants_parc_prive ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc privé sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent })}%</strong> du parc privé.{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable pour ce territoire.</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_PARTIELLEMENT_SECRETISE]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les données disponibles, il y a environ{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_prive} {pluralize(logements_vacants_status_details.logements_vacants_parc_prive ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc privé sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent })}%</strong> du parc privé.{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable (chiffres potentiellement sous-estimés).</strong>
            </p>
        ),

        [LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES]: (
            <p className="fr-text--sm fr-mb-0">
                D'après les derniers millésimes intégrés, il y a{" "}
                <strong>{logements_vacants_status_details.logements_vacants_parc_prive} {pluralize(logements_vacants_status_details.logements_vacants_parc_prive ?? 0, "logement")} en vacance structurelle</strong>{" "}
                dans le parc privé sur le territoire de <strong>{name}</strong>, soit{" "}
                <strong>{formatNumber({ number: logements_vacants_status_details.logements_vacants_parc_prive_percent })}%</strong> du parc privé.{" "}
                <strong>L'exploitation des logements vacants du parc privé semble être un levier actionnable. Il n'est pas possible de conclure pour le parc social (données indisponibles).</strong>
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
                    Vacance structurelle, telle qu'elle est comptée ici : logements vacants depuis plus de deux ans
                    dans le parc privé (LOVAC), selon la définition de Zéro Logement Vacant, et depuis plus de trois
                    mois dans le parc social (RPLS).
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
