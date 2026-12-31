import React from 'react';
import { render } from '@testing-library/react';
import { LogementVacantStatusEnum, LogementsVacantsStatusDetails } from '@services/types/land';
import LogementVacantAbstract from './logementVacantAbstract';

/**
 * Zéro Logement Vacant distingue les logements vacants du parc privé de ceux qui le sont
 * depuis plus de deux ans. L'application ne compte que
 * les seconds (et, pour le parc social, les logements vacants depuis plus de trois mois
 * d'après le RPLS) : la phrase de synthèse doit le dire à chaque décompte.
 * https://zerologementvacant.beta.gouv.fr/blog-et-actualites/combien-logements-vacants-france/
 */
const details: LogementsVacantsStatusDetails = {
    logements_parc_prive: 293837,
    logements_vacants_parc_prive: 10877,
    logements_parc_social: 49646,
    logements_vacants_parc_social: 561,
    logements_parc_general: 343483,
    logements_vacants_parc_general: 11438,
    logements_vacants_parc_general_percent: 3.33,
    logements_vacants_parc_prive_percent: 3.7,
    logements_vacants_parc_social_percent: 1.13,
    logements_vacants_parc_prive_on_parc_general_percent: 3.17,
    logements_vacants_parc_social_on_parc_general_percent: 0.16,
};

const renderAbstract = (status: LogementVacantStatusEnum, overrides: Partial<LogementsVacantsStatusDetails> = {}) =>
    render(
        <LogementVacantAbstract
            logements_vacants_status={status}
            logements_vacants_status_details={{ ...details, ...overrides }}
            name="Ain"
            contentOnly
        />,
    ).container.textContent ?? '';

const statusesWithACount = Object.values(LogementVacantStatusEnum).filter(
    (status) => status !== LogementVacantStatusEnum.DONNEES_INDISPONIBLES,
);

describe('LogementVacantAbstract', () => {
    it('counts actionable vacant dwellings, not vacant dwellings as a whole', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE);

        expect(text).toMatch(/Il y a 11\s438 logements vacants actionnables sur ce territoire/);
        expect(text).not.toMatch(/\d+ logements? vacants?\b(?! actionnable)/);
    });

    it('says which housing stock the combined rate relates to', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE);

        expect(text).toContain('du parc total (privé et social)');
    });

    it('always gives shares with two decimals, whatever their size', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE, {
            logements_vacants_parc_general_percent: 0.9281,
        });

        expect(text).toMatch(/soit 0,93\s%/);
        expect(text).not.toContain('0,928');
    });

    it('keeps the singular for a single dwelling', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE, {
            logements_vacants_parc_prive: 1,
        });

        expect(text).toContain('1 logement vacant actionnable dans le parc privé');
    });

    it('does not claim that there is no vacant dwelling at all when none is actionable', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_NUL, {
            logements_vacants_parc_prive: 0,
            logements_vacants_parc_social: 0,
            logements_vacants_parc_general: 0,
        });

        expect(text).toContain('Aucun logement vacant actionnable');
        expect(text).toContain("Ce n'est qu'une partie des logements vacants recensés par l'INSEE");
    });

    it.each(statusesWithACount)('defines actionable vacant dwellings and their two thresholds for « %s »', (status) => {
        const text = renderAbstract(status);

        expect(text).toContain('Logements vacants actionnables : vacants depuis plus de deux ans dans le parc privé (LOVAC');
        expect(text).toContain('plus de trois mois dans le parc social (RPLS)');
        expect(text).toContain("Ce n'est qu'une partie des logements vacants recensés par l'INSEE");
    });

    it.each(statusesWithACount)('does not present a dated figure as the current situation for « %s »', (status) => {
        expect(renderAbstract(status)).not.toContain('actuellement');
    });

    /**
     * Le RPLS recense tous les logements des bailleurs sociaux : un territoire qui en est absent
     * n'en compte aucun. Ce n'est pas une donnée manquante.
     */
    it.each([
        LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES,
        LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_PRIVE_DONNEES_SOCIALES_INDISPONIBLES,
    ])('says that a territory absent from the RPLS has no social housing for « %s »', (status) => {
        const text = renderAbstract(status, { logements_vacants_parc_social: null, logements_parc_social: null });

        expect(text).toContain('Le RPLS ne recense aucun logement de bailleur social sur ce territoire.');
        expect(text).not.toContain('données RPLS ne sont pas disponibles');
    });

    it.each([
        LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES,
        LogementVacantStatusEnum.GISEMENT_NUL_DANS_LE_SOCIAL_DONNEES_PRIVEES_INDISPONIBLES,
    ])('names the statistical secrecy when private housing figures are missing for « %s »', (status) => {
        const text = renderAbstract(status, { logements_vacants_parc_prive: null });

        expect(text).toContain('les données LOVAC ne sont pas diffusées (secret statistique)');
    });

    it('gives no definition when there is no figure to qualify', () => {
        const text = renderAbstract(LogementVacantStatusEnum.DONNEES_INDISPONIBLES);

        expect(text).not.toContain('Logements vacants actionnables :');
    });
});
