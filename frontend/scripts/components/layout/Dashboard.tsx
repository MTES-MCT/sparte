import React, { useMemo } from 'react';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import styled from 'styled-components';
import { useGetLandQuery, useGetCurrentUserQuery, useGetUserLandPreferenceQuery } from '@services/api';
import { buildUrls, buildNavbar, buildFooter, buildHeader } from '@utils/projectUrls';
import { landTypeCodeToSlug } from '@utils/landUtils';
import useAudienceTracking from '@hooks/useAudienceTracking';
import useMatomoTracking from '@hooks/useMatomoTracking';
import Footer from '@components/layout/Footer';
import Header from '@components/layout/Header';
import Navbar from '@components/layout/Navbar';
import TopBar from '@components/layout/TopBar';
import Synthese from '@components/pages/Synthese';
import { Consommation } from '@components/pages/Consommation';
import LogementVacant from '@components/pages/LogementVacant';
import Trajectoires from '@components/pages/Trajectoires';
import RapportLocal from '@components/pages/RapportLocal';
import Downloads from '@components/pages/Downloads';
import { Artificialisation } from '@components/pages/Artificialisation';
import { Impermeabilisation } from '@components/pages/Impermeabilisation';
import { Friches } from '@components/pages/Friches';
import RouteWrapper from '@components/ui/RouteWrapper';
import ConsoCorrectionStatus, { ConsoCorrectionStatusEnum } from '@components/features/status/ConsoCorrectionStatus';
import OcsgeStatus, { OcsgeStatusEnum } from '@components/features/status/OcsgeStatus';
import LogementVacantStatus from '@components/features/status/LogementVacantStatus';
import FricheStatus from '@components/features/status/FricheStatus';

interface DashboardProps {
    landType: string;
    landId: string;
    landSlug: string;
    faqUrl?: string; // settings.FAQ_URL, transmis par le gabarit (data-faq-url)
}

const ContentWrapper = styled.div`
    display: flex;
    flex: 1;
    position: relative;
    min-height: calc(100vh - 80px);
`;

const Main = styled.main`
    flex: 1;
    display: flex;
    flex-direction: column;
    background: #f8f9ff;
    min-width: 0;
`;

const Content = styled.div`
    flex-grow: 1;
    display: flex;
    flex-direction: column;
`;


const Dashboard: React.FC<DashboardProps> = ({ landType, landId, landSlug, faqUrl }) => {
    const { data: landData, error, isLoading } = useGetLandQuery({ land_type: landType, land_id: landId });
    const { data: currentUser } = useGetCurrentUserQuery();
    const { data: preference } = useGetUserLandPreferenceQuery(
        { land_type: landData?.land_type ?? landType, land_id: landData?.land_id ?? landId },
        { skip: !landData },
    );


    const isDGALNMember = currentUser?.groups?.includes('DGALN') ?? false;

    const landTypeSlug = useMemo(() => landTypeCodeToSlug(landType), [landType]);
    const urls = useMemo(() => buildUrls(landTypeSlug, landSlug), [landTypeSlug, landSlug]);
    const navbar = useMemo(() => buildNavbar(landTypeSlug, landSlug, isDGALNMember), [landTypeSlug, landSlug, isDGALNMember]);
    const footer = useMemo(() => buildFooter(faqUrl), [faqUrl]);
    const header = useMemo(() => buildHeader(currentUser?.is_authenticated ?? false, faqUrl), [currentUser?.is_authenticated, faqUrl]);

    const { ocsge_status, has_ocsge, has_friche, has_conso, consommation_correction_status, has_logements_vacants_prive, has_logements_vacants_social, logements_vacants_status } = landData || {};

    // Pages dont le contenu n'est pas affiché pour ce territoire (mêmes conditions que
    // `showPage` ci-dessous) : la mesure d'audience ne les compte pas comme consultées.
    const unavailablePages = [
        ...(has_conso ? [] : ['consommation', 'trajectoires', 'rapport-local']),
        ...(has_ocsge ? [] : ['artificialisation', 'impermeabilisation']),
        ...(has_logements_vacants_prive || has_logements_vacants_social ? [] : ['vacance-des-logements']),
        ...(has_friche ? [] : ['friches']),
        // Pas encore de route pour cette page dans le tableau de bord.
        'residences-secondaires',
    ];

    return (
        <>
            {landData && !isLoading && !error && (
                <>
                    <Header header={header} />
                    <Router>
                        <TrackingWrapper landType={landData.land_type} landId={landData.land_id} unavailablePages={unavailablePages} />
                        <ContentWrapper>
                            <Navbar navbar={navbar} urls={urls} landData={landData} />
                            <Main>
                                <TopBar name={landData.name} landType={landData.land_type} landTypeLabel={landData.land_type_label} landId={landData.land_id} />
                                <Content>
                                    <Routes>
                                        <Route
                                            path={urls.synthese}
                                            element={
                                                <RouteWrapper
                                                    title="Synthèse"
                                                    landData={landData}
                                                >
                                                    <Synthese
                                                        landData={landData}
                                                    />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.consommation}
                                            element={
                                                <RouteWrapper
                                                    title="Consommation d'espaces naturels, agricoles et forestiers (ENAF)"
                                                    showPage={has_conso}
                                                    showStatus={consommation_correction_status !== ConsoCorrectionStatusEnum.DONNEES_INCHANGEES}
                                                    status={
                                                        <ConsoCorrectionStatus status={consommation_correction_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                    <Consommation landData={landData} preference={preference} />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.trajectoires}
                                            element={
                                                <RouteWrapper
                                                    title="Trajectoire de sobriété foncière"
                                                    showPage={has_conso}
                                                    showStatus={![
                                                        ConsoCorrectionStatusEnum.DONNEES_INCHANGEES,
                                                        ConsoCorrectionStatusEnum.DONNEES_PARTIELLEMENT_CORRIGEES,
                                                        ConsoCorrectionStatusEnum.DONNEES_PARTIELLEMENT_DIVISEES
                                                    ].includes(consommation_correction_status)}
                                                    status={
                                                        <ConsoCorrectionStatus status={consommation_correction_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                    <Trajectoires landData={landData} preference={preference} />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.artificialisation}
                                            element={
                                                <RouteWrapper
                                                    title="Artificialisation des sols"
                                                    showPage={has_ocsge}
                                                    showStatus={ocsge_status !== OcsgeStatusEnum.COMPLETE_UNIFORM}
                                                    status={
                                                        <OcsgeStatus status={ocsge_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                        <Artificialisation landData={landData} />
                                                    </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.impermeabilisation}
                                            element={
                                                <RouteWrapper
                                                    title="Imperméabilisation des sols"
                                                    showPage={has_ocsge}
                                                    showStatus={ocsge_status !== OcsgeStatusEnum.COMPLETE_UNIFORM}
                                                    status={
                                                        <OcsgeStatus status={ocsge_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                        <Impermeabilisation
                                                            landData={landData}
                                                        />
                                                    </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.logementVacant}
                                            element={
                                                <RouteWrapper
                                                    title="Vacance des logements"
                                                    showPage={has_logements_vacants_prive || has_logements_vacants_social}
                                                    showStatus={!has_logements_vacants_prive || !has_logements_vacants_social || logements_vacants_status?.includes('secretise') || logements_vacants_status?.includes('indisponibles')}
                                                    status={
                                                        <LogementVacantStatus status={logements_vacants_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                    <LogementVacant landData={landData} />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.friches}
                                            element={
                                                <RouteWrapper
                                                    title="Friches"
                                                    showPage={has_friche}
                                                    showStatus={!has_friche}
                                                    status={
                                                        <FricheStatus />
                                                    }
                                                    landData={landData}
                                                >
                                                        <Friches landData={landData} />
                                                    </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.rapportLocal}
                                            element={
                                                <RouteWrapper
                                                    title="Rapport triennal local"
                                                    showPage={has_conso}
                                                    showStatus={consommation_correction_status !== ConsoCorrectionStatusEnum.DONNEES_INCHANGEES}
                                                    status={
                                                        <ConsoCorrectionStatus status={consommation_correction_status} />
                                                    }
                                                    landData={landData}
                                                >
                                                    <RapportLocal landData={landData} />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={urls.downloads}
                                            element={
                                                <RouteWrapper
                                                    title="Téléchargements"
                                                    landData={landData}
                                                    showFeedback={false}
                                                >
                                                    <Downloads landData={landData} />
                                                </RouteWrapper>
                                            }
                                        />
                                        <Route
                                            path={`${urls.downloads}/:draftId`}
                                            element={
                                                <RouteWrapper
                                                    title="Téléchargements"
                                                    landData={landData}
                                                    showFeedback={false}
                                                >
                                                    <Downloads landData={landData} />
                                                </RouteWrapper>
                                            }
                                        />
                                    </Routes>
                                </Content>
                                <Footer footer={footer} />
                            </Main>
                        </ContentWrapper>
                    </Router>
                </>
            )}
        </>
    );
};

const TrackingWrapper: React.FC<{ landType: string; landId: string; unavailablePages: string[] }> = ({
    landType,
    landId,
    unavailablePages,
}) => {
    useMatomoTracking();
    // Mesure interne au site : pages de diagnostic vues et clics sur les liens externes.
    useAudienceTracking({ land_type: landType, land_id: landId }, unavailablePages);
    return null; // Ce composant ne rend rien
};

export default Dashboard;
