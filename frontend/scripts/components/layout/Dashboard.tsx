import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { selectIsNavbarOpen } from '@store/navbarSlice';
import useWindowSize from '@hooks/useWindowSize';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import styled from 'styled-components';
import { useGetLandQuery, useGetCurrentUserQuery, useGetUserLandPreferenceQuery } from '@services/api';
import { buildUrls, buildNavbar, buildFooter, buildHeader } from '@utils/projectUrls';
import { landTypeCodeToSlug } from '@utils/landUtils';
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

/*
Disposition des pages avec menu latéral du DSFR : menu et contenu dans le même conteneur centré que
l'en-tête (fr-container > fr-grid-row), menu sur 3 colonnes et contenu sur 9 à partir de md
(sidemenu/_part/doc : « une largeur de 3 colonnes sur toute la hauteur de la page »). Menu replié :
le contenu reprend les 12 colonnes. Sur mobile, le menu reste un tiroir. Le pied de page suit,
hors de la zone principale.
*/
const ContentWrapper = styled.div`
    position: relative;
    min-height: 100vh;
    align-items: stretch;
`;

const MainColumn = styled.div`
    display: flex;
    flex-direction: column;
    min-width: 0;
`;

const Main = styled.main`
    flex: 1;
    display: flex;
    flex-direction: column;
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


    const isNavbarOpen = useSelector(selectIsNavbarOpen);
    const { isMobile } = useWindowSize();
    const hasSideColumn = isNavbarOpen && !isMobile;

    const isDGALNMember = currentUser?.groups?.includes('DGALN') ?? false;

    const landTypeSlug = useMemo(() => landTypeCodeToSlug(landType), [landType]);
    const urls = useMemo(() => buildUrls(landTypeSlug, landSlug), [landTypeSlug, landSlug]);
    const navbar = useMemo(() => buildNavbar(landTypeSlug, landSlug, isDGALNMember), [landTypeSlug, landSlug, isDGALNMember]);
    const footer = useMemo(() => buildFooter(faqUrl), [faqUrl]);
    const header = useMemo(() => buildHeader(currentUser?.is_authenticated ?? false, faqUrl), [currentUser?.is_authenticated, faqUrl]);

    const { ocsge_status, has_ocsge, has_friche, has_conso, consommation_correction_status, has_logements_vacants_prive, has_logements_vacants_social, logements_vacants_status } = landData || {};

    return (
        <>
            {landData && !isLoading && !error && (
                <>
                    <Header header={header} />
                    <Router>
                        <TrackingWrapper />
                        <div className="fr-container">
                        <ContentWrapper className="fr-grid-row">
                            <div className={hasSideColumn ? 'fr-col-12 fr-col-md-3' : undefined}>
                                <Navbar navbar={navbar} urls={urls} landData={landData} />
                            </div>
                            <MainColumn className={hasSideColumn ? 'fr-col-12 fr-col-md-9' : 'fr-col-12'}>
                                <Main id="contenu" tabIndex={-1}>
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
                                </Main>
                            </MainColumn>
                        </ContentWrapper>
                        </div>
                        <Footer footer={footer} />
                    </Router>
                </>
            )}
        </>
    );
};

const TrackingWrapper: React.FC = () => {
    useMatomoTracking();
    return null; // Ce composant ne rend rien
};

export default Dashboard;
