import React, { useRef, useEffect, useMemo, useId } from 'react';
import styled from 'styled-components';
import HighchartsReact from 'highcharts-react-official';
import * as Highcharts from 'highcharts';
import Button from '@components/ui/Button';
import ChartDataSource from './ChartDataSource';
import ChartDataTable from './ChartDataTable';
import { downloadChartPng } from './downloadChartPng';

/* ── Layout ──────────────────────────────────────── */

const Overlay = styled.div<{ $isOpen: boolean }>`
    position: fixed;
    inset: 0;
    background-color: rgba(22, 22, 22, 0.64);
    opacity: ${({ $isOpen }) => ($isOpen ? '1' : '0')};
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    pointer-events: ${({ $isOpen }) => ($isOpen ? 'auto' : 'none')};
    /* visible dès l'ouverture (le focus peut y entrer), masquée à la fin du fondu de fermeture */
    transition: opacity 0.25s ease, visibility 0s linear ${({ $isOpen }) => ($isOpen ? '0s' : '0.25s')};
    z-index: 1000;
`;

const Panel = styled.div<{ $isOpen: boolean }>`
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 90vw;
    max-width: 1200px;
    max-height: 90vh;
    background-color: var(--background-default-grey);
    border-radius: 0;
    box-shadow: var(--lifted-shadow);
    display: flex;
    flex-direction: column;
    z-index: 1001;
    opacity: ${({ $isOpen }) => ($isOpen ? '1' : '0')};
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    pointer-events: ${({ $isOpen }) => ($isOpen ? 'auto' : 'none')};
    /* visible dès l'ouverture (le focus peut y entrer), masquée à la fin du fondu de fermeture */
    transition: opacity 0.25s ease, visibility 0s linear ${({ $isOpen }) => ($isOpen ? '0s' : '0.25s')};
`;

/* ── Header ──────────────────────────────────────── */

const Header = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1.25rem 2rem;
    border-bottom: 1px solid var(--border-default-grey);
    flex-shrink: 0;
`;

const Title = styled.h2`
    font-size: 1.125rem;
    margin: 0;
`;

/* ── Body ────────────────────────────────────────── */

const Body = styled.div`
    flex: 1;
    overflow-y: auto;
    padding: 1.5rem 2rem 2rem;
`;

/* ── Toolbar ─────────────────────────────────────── */

const Toolbar = styled.div`
    display: flex;
    justify-content: flex-end;
    align-items: center;
    margin-bottom: 1.25rem;
`;

/* ── Sections ────────────────────────────────────── */

const ChartContainer = styled.div`
    width: 100%;
    min-height: 450px;
`;

const Separator = styled.div`
    margin-top: 1.5rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--border-default-grey);
`;

/* ── Types ────────────────────────────────────────── */

interface ChartExplorerProps {
    isOpen: boolean;
    onClose: () => void;
    chartTitle?: string;
    chartOptions: Highcharts.Options;
    sources: string[];
    dataTable?: {
        headers: string[];
        rows: any[];
        boldFirstColumn?: boolean;
        boldLastColumn?: boolean;
        boldLastRow?: boolean;
    };
    children?: React.ReactNode;
    isMap?: boolean;
}

/* ── Component ───────────────────────────────────── */

const ChartExplorer: React.FC<ChartExplorerProps> = ({
    isOpen,
    onClose,
    chartTitle,
    chartOptions,
    sources,
    dataTable,
    children,
    isMap = false,
}) => {
    const modalChartRef = useRef<any>(null);

    // Lock body scroll
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'auto';
        }
        return () => {
            document.body.style.overflow = 'auto';
        };
    }, [isOpen]);

    // Close on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    // Focus comme dans la modale du DSFR : à l'ouverture sur le bouton « Fermer », piégé dans la fenêtre
    // à la tabulation, rendu à l'élément déclencheur à la fermeture (RGAA 7.1, 12.8)
    const titleId = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const triggerRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        triggerRef.current = document.activeElement as HTMLElement | null;
        closeButtonRef.current?.focus();
        return () => {
            triggerRef.current?.focus?.();
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleTab = (e: KeyboardEvent) => {
            if (e.key !== 'Tab' || !panelRef.current) return;
            const focusables = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )).filter((el) => el.getClientRects().length > 0);
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;
            if (e.shiftKey && (active === first || !panelRef.current.contains(active))) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && (active === last || !panelRef.current.contains(active))) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', handleTab);
        return () => document.removeEventListener('keydown', handleTab);
    }, [isOpen]);

    // Clone chart options for the modal (Highcharts mutates them)
    const modalChartOptions = useMemo(() => {
        if (!chartOptions) return {};
        const cloned = JSON.parse(JSON.stringify(chartOptions));
        if (cloned.chart) {
            cloned.chart.height = 500;
        }
        cloned.lang = {
            ...cloned.lang,
            accessibility: {
                ...cloned.lang?.accessibility,
                chartContainerLabel: isMap ? '{title}. Carte interactive.' : '{title}. Graphique interactif.',
                svgContainerLabel: isMap ? 'Carte : {chartTitle}' : 'Graphique : {chartTitle}',
            },
        };
        return cloned;
    }, [chartOptions, isMap]);

    const handleDownloadPNG = () => downloadChartPng(modalChartRef.current?.chart);

    const hasTable = !!dataTable?.headers?.length;

    return (
        <>
            <Overlay $isOpen={isOpen} onClick={onClose} />
            <Panel
                ref={panelRef}
                $isOpen={isOpen}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
            >
                <Header>
                    <Title id={titleId}>{chartTitle || 'Explorer les données'}</Title>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        className="fr-btn--close fr-btn"
                        onClick={onClose}
                        title="Fermer la fenêtre modale"
                    >
                        Fermer
                    </button>
                </Header>

                <Body>
                    <Toolbar>
                        <Button
                            variant="secondary"
                            size="sm"
                            icon="fr-icon-download-line"
                            onClick={handleDownloadPNG}
                        >
                            Télécharger en PNG
                        </Button>
                    </Toolbar>

                    <ChartContainer>
                        <HighchartsReact
                            ref={modalChartRef}
                            highcharts={Highcharts}
                            options={modalChartOptions}
                            constructorType={isMap ? 'mapChart' : 'chart'}
                        />
                    </ChartContainer>

                    {hasTable && (
                        <Separator>
                            <h3 className="fr-h6">Données du graphique</h3>
                            <ChartDataTable
                                data={dataTable}
                                title={chartTitle || ''}
                            />
                        </Separator>
                    )}

                    {sources.length > 0 && (
                        <Separator>
                            <h3 className="fr-h6">Sources</h3>
                            <ChartDataSource sources={sources} displayMode="text" />
                        </Separator>
                    )}

                    {children && (
                        <Separator>
                            <h3 className="fr-h6">Détails du calcul</h3>
                            {children}
                        </Separator>
                    )}
                </Body>
            </Panel>
        </>
    );
};

export default ChartExplorer;
