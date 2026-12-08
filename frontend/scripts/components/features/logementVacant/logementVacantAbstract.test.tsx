import React from 'react';
import { render } from '@testing-library/react';
import { LogementVacantStatusEnum, LogementsVacantsStatusDetails } from '@services/types/land';
import LogementVacantAbstract from './logementVacantAbstract';

/**
 * Zéro Logement Vacant distingue les logements vacants du parc privé de ceux qui le sont
 * depuis plus de deux ans, dits « structurellement vacants ». L'application ne compte que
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
    it('counts dwellings in structural vacancy, not vacant dwellings as a whole', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE);

        expect(text).toContain('11438 logements en vacance structurelle sur le territoire de Ain');
        expect(text).not.toMatch(/\d+ logements? vacants?/);
    });

    it('says which housing stock the combined rate relates to', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_SOCIAL_ET_LE_PRIVE);

        expect(text).toContain('du parc total (privé et social)');
    });

    it('keeps the singular for a single dwelling', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_POTENTIEL_DANS_LE_PRIVE, {
            logements_vacants_parc_prive: 1,
        });

        expect(text).toContain('1 logement en vacance structurelle dans le parc privé');
    });

    it('does not claim that there is no vacant dwelling at all when the count is zero', () => {
        const text = renderAbstract(LogementVacantStatusEnum.GISEMENT_NUL, {
            logements_vacants_parc_prive: 0,
            logements_vacants_parc_social: 0,
            logements_vacants_parc_general: 0,
        });

        expect(text).toContain('aucun logement en vacance structurelle');
        expect(text).not.toContain('aucun logement vacant');
    });

    it.each(statusesWithACount)('names structural vacancy and its two thresholds for « %s »', (status) => {
        const text = renderAbstract(status);

        expect(text).toContain('en vacance structurelle');
        expect(text).toContain(
            'logements vacants depuis plus de deux ans dans le parc privé (LOVAC), selon la définition de Zéro Logement Vacant, et depuis plus de trois mois dans le parc social (RPLS)',
        );
    });

    it.each(statusesWithACount)('does not present a dated figure as the current situation for « %s »', (status) => {
        expect(renderAbstract(status)).not.toContain('actuellement');
    });

    it('gives no definition when there is no figure to qualify', () => {
        const text = renderAbstract(LogementVacantStatusEnum.DONNEES_INDISPONIBLES);

        expect(text).not.toContain('Vacance structurelle, telle');
    });
});
