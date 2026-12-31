import React, { useRef, useState } from 'react';
import styled from 'styled-components';

import HighchartsReact from 'highcharts-react-official';
import * as Highcharts from 'highcharts';

import HighchartsMore from 'highcharts/highcharts-more';
import HCSoldGauge from 'highcharts/modules/solid-gauge';

import HighchartsMap from 'highcharts/modules/map';
import HighchartsHeatmap from 'highcharts/modules/heatmap';
import HighchartsTilemap from 'highcharts/modules/tilemap';
import HighchartsTreemap from 'highcharts/modules/treemap';
import Drilldown from 'highcharts/modules/drilldown';
import Exporting from 'highcharts/modules/exporting';
import OfflineExporting from 'highcharts/modules/offline-exporting';
import Fullscreen from 'highcharts/modules/full-screen';
import NoDataToDisplay from 'highcharts/modules/no-data-to-display';
import SeriesOnPoint from 'highcharts/modules/series-on-point';
import Accessibility from 'highcharts/modules/accessibility';

import { theme } from '@theme';
import Loader from '@components/ui/Loader';
import Button from '@components/ui/Button';
import ChartDataSource from './ChartDataSource';
import ChartDataTable from './ChartDataTable';
import ChartExplorer from './ChartExplorer';
import { downloadChartPng } from './downloadChartPng';
import { applyFrenchColorAxisLabels } from './colorAxisLabels';
import MailleIndicator from '@components/ui/MailleIndicator';
import { useGetChartConfigQuery } from '@services/api';
import { applyDsfrChartTheme, toPlainText } from './highchartsTheme';

// Initialize the modules
HighchartsMore(Highcharts);
HighchartsMap(Highcharts)
HighchartsHeatmap(Highcharts)
HighchartsTilemap(Highcharts)
HighchartsTreemap(Highcharts)
Drilldown(Highcharts)
Exporting(Highcharts)
OfflineExporting(Highcharts)
Fullscreen(Highcharts)
// Module d'accessibilité : rôles et noms ARIA, navigation au clavier dans les graphiques (RGAA 1.x, 7.x)
Accessibility(Highcharts)
NoDataToDisplay(Highcharts)
HCSoldGauge(Highcharts)
SeriesOnPoint(Highcharts)
applyDsfrChartTheme(Highcharts)

export type DataSource =
  | 'insee'
  | 'majic'
  | 'gpu'
  | 'lovac'
  | 'ocsge'
  | 'rpls'
  | 'sitadel'
  | 'cartofriches';

type GenericChartProps = {
  id: string;
  land_id: string;
  land_type: string;
  params?: object;
  containerProps?: React.HTMLAttributes<HTMLDivElement>;
  cardStyle?: React.CSSProperties;
  isMap?: boolean;
  showToolbar?: boolean;
  sources?: DataSource[];
  children?: React.ReactNode;
  showDataTable?: boolean;
  dataTableHeader?: React.ReactNode;
  dataTableOnly?: boolean;
  hideToggle?: boolean;
  compactDataTable?: boolean;
  hideDetails?: boolean;
  showMailleIndicator?: boolean;
  onPointClick?: (point: { land_id: string; land_type: string; name: string }) => void;
  onPointHover?: (point: { color: string; name: string; value: number; land_id?: string; land_type?: string; pointOptions?: Record<string, any> } | null) => void;
}

const ChartCard = styled.div`
  display: flex;
  flex-direction: column;
  background: ${theme.colors.background};
  /* habillage de la carte DSFR par défaut (filet gris, sans ombre), comme les chiffres clés voisins */
  border: 1px solid ${theme.colors.border};
  overflow: hidden;
  width: 100%;
`;

const LoaderContainer = styled.div`
  height: 400px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const ChartBody = styled.div`
  flex: 1;
  padding: ${theme.spacing.lg};
`;

/* dans une carte étroite, les boutons passent à la ligne entiers au lieu de couper leur libellé */
const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${theme.spacing.sm};
  margin-bottom: ${theme.spacing.md};

  .fr-btn {
    white-space: nowrap;
  }
`;

const ChartFooter = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: ${theme.spacing.sm};
  border-top: 1px solid ${theme.colors.border};
`;

const GenericChart = ({
  id,
  land_id,
  land_type,
  params,
  containerProps,
  cardStyle,
  isMap = false,
  showToolbar = true,
  sources = [],
  children,
  showDataTable = false,
  dataTableHeader,
  dataTableOnly = false,
  compactDataTable = false,
  hideDetails = false,
  showMailleIndicator = false,
  onPointClick,
  onPointHover,
} : GenericChartProps) => {
  const chartRef = useRef<any>(null);
  const [isExplorerOpen, setIsExplorerOpen] = useState(false);

  const {
    data: chartOptions, isLoading, isFetching, error,
  } = useGetChartConfigQuery({
    id,
    land_id,
    land_type,
    ...params,
  });

  const isLoadingOrFetching = isLoading || isFetching
  const effectiveShowDataTable = dataTableOnly || showDataTable

  const handleDownloadPNG = () => downloadChartPng(chartRef.current?.chart)

  const handleFullscreen = () => {
    if (chartRef.current?.chart) {
      chartRef.current.chart.fullscreen.toggle()
    }
  }

  if (isLoadingOrFetching) {
    return (
      <ChartCard style={cardStyle}>
        <LoaderContainer>
          <Loader />
        </LoaderContainer>
      </ChartCard>
    )
  }

  if (error || !chartOptions?.highcharts_options) {
    return (
      <ChartCard style={cardStyle}>
        <ChartBody className="fr-text--sm fr-text-mention--grey fr-py-4w" role="alert">
          <span className="fr-icon-warning-line fr-icon--sm fr-mr-1w" aria-hidden="true" />
          Erreur lors du chargement des données
        </ChartBody>
      </ChartCard>
    )
  }

  const mutableChartOptions = JSON.parse(JSON.stringify(chartOptions.highcharts_options || {}))

  // Textes pour les lecteurs d'écran : nature du graphique et accès à son tableau de données (RGAA 1.6)
  mutableChartOptions.lang = {
    ...mutableChartOptions.lang,
    accessibility: {
      ...mutableChartOptions.lang?.accessibility,
      chartContainerLabel: isMap ? '{title}. Carte interactive.' : '{title}. Graphique interactif.',
      svgContainerLabel: isMap ? 'Carte : {chartTitle}' : 'Graphique : {chartTitle}',
    },
  }
  if (effectiveShowDataTable && !hideDetails) {
    mutableChartOptions.accessibility = {
      description: 'Les données sont présentées en tableau par le bouton « Voir les données et calculs ».',
      ...mutableChartOptions.accessibility,
    }
  }

  const pieSeries = mutableChartOptions._pieSeries
  delete mutableChartOptions._pieSeries

  applyFrenchColorAxisLabels(mutableChartOptions)

  if (mutableChartOptions.tooltip?.shared) {
    mutableChartOptions.tooltip.formatter = function tooltipFormatter(this: Highcharts.TooltipFormatterContextObject) {
      const points = this.points?.filter((p) => !p.point.options.custom?.skipTooltip)
      if (!points || points.length === 0) return false

      let tooltip = `<b>${this.x}</b><br/>`
      // Tooltip partagé : Highcharts appelle le formatter une fois par abscisse, et non
      // une fois par point. `this.points` contient donc un point par série à cette
      // abscisse, et la boucle produit une ligne par série dans une même bulle. Chaque
      // série porte ses propres unité et précision, d'où la lecture de tooltipOptions
      // à l'intérieur de la boucle plutôt qu'une seule fois au-dessus.
      points.forEach((p) => {
        const seriesTooltipOptions = (p.series as Highcharts.Series & { tooltipOptions?: Highcharts.TooltipOptions }).tooltipOptions
        const suffix = seriesTooltipOptions?.valueSuffix || ''
        // valueDecimals est repris de la série si elle le déclare, sinon des options
        // globales du tooltip. Le repli à 0 conserve le rendu des graphes existants.
        const decimals = seriesTooltipOptions?.valueDecimals ?? mutableChartOptions.tooltip?.valueDecimals ?? 0
        tooltip += `<span style="color:${p.color}">●</span> ${p.series.name}: <b>${Highcharts.numberFormat(p.y || 0, decimals, ',', ' ')}${suffix}</b><br/>`
      })
      return tooltip
    }
  }

  const handleChartCallback = (chart: Highcharts.Chart) => {
    if (pieSeries && pieSeries.length > 0) {
      pieSeries.forEach((series: Highcharts.SeriesOptionsType) => {
        chart.addSeries(series, false)
      })
      chart.redraw()
    }

    if (onPointClick) {
      chart.series.forEach((series) => {
        Highcharts.addEvent(series, 'click', (e: any) => {
          const opts = e?.point?.options
          const pt = e?.point
          if (opts?.land_id) {
            onPointClick({
              land_id: opts.land_id,
              land_type: opts.land_type || '',
              name: pt?.name || opts?.name || '',
            })
          }
        })
      })
    }

    if (onPointHover) {
      const attachHoverEvents = () => {
        chart.series.forEach((series) => {
          series.points?.forEach((point) => {
            Highcharts.addEvent(point, 'mouseOver', () => {
              const opts = point.options as any
              onPointHover({
                color: point.color as string,
                name: point.name || '',
                value: point.value ?? (point as any).y ?? 0,
                land_id: opts?.land_id,
                land_type: opts?.land_type,
                pointOptions: opts,
              })
            })
            Highcharts.addEvent(point, 'mouseOut', () => {
              onPointHover(null)
            })
          })
        })
      }
      attachHoverEvents()
      Highcharts.addEvent(chart, 'render', attachHoverEvents)
    }

  }

  const shouldRedraw = true
  const oneToOne = true
  const animation = !isMap

  const chartHeight = mutableChartOptions.chart?.height
  const shouldUseDefaultHeight = chartHeight === undefined

  const defaultContainerProps = {
    style: {
      height: shouldUseDefaultHeight ? '400px' : (chartHeight === null ? 'auto' : `${chartHeight}px`),
      width: '100%',
    },
  }

  const dataTable = effectiveShowDataTable ? {
    headers: chartOptions.data_table?.headers,
    rows: chartOptions.data_table?.rows,
    boldFirstColumn: chartOptions.data_table?.boldFirstColumn,
    boldLastColumn: chartOptions.data_table?.boldLastColumn,
    boldLastRow: chartOptions.data_table?.boldLastRow,
    formatFirstColumn: chartOptions.data_table?.formatFirstColumn,
  } : undefined

  // Titre du graphique dans l'intitulé de ses boutons : plusieurs graphiques se suivent dans une page (RGAA 6.1, 11.9)
  const chartTitle = toPlainText(mutableChartOptions.title?.text)
  const { departement } = (params ?? {}) as { departement?: string }
  const buttonContext = chartTitle ? (
    <span className="fr-sr-only">
      {` : ${chartTitle}${isMap ? ' (carte)' : ''}${departement ? `, département ${departement}` : ''}`}
    </span>
  ) : null

  const showFooter = !dataTableOnly && !hideDetails && (sources.length > 0 || effectiveShowDataTable);

  if (dataTableOnly && effectiveShowDataTable && dataTable) {
    return (
      <ChartCard style={cardStyle}>
        <ChartBody>
          {dataTableHeader}
          <ChartDataTable data={dataTable} title={toPlainText(mutableChartOptions.title?.text)} compact={compactDataTable} />
          {children}
        </ChartBody>
      </ChartCard>
    )
  }

  return (
    <ChartCard style={cardStyle}>
      <ChartBody>
        {showToolbar && (
          <Toolbar>
            <Button variant="secondary" size="sm" icon="fr-icon-download-line" onClick={handleDownloadPNG}>
              Télécharger en PNG{buttonContext}
            </Button>
            <Button variant="secondary" size="sm" icon="fr-icon-fullscreen-line" onClick={handleFullscreen}>
              Afficher en plein écran{buttonContext}
            </Button>
          </Toolbar>
        )}
        <HighchartsReact
          ref={chartRef}
          highcharts={Highcharts}
          options={mutableChartOptions}
          updateArgs={[shouldRedraw, oneToOne, animation]}
          containerProps={{ ...defaultContainerProps, ...containerProps }}
          constructorType={isMap ? 'mapChart' : 'chart'}
          callback={(pieSeries || onPointClick || onPointHover) ? handleChartCallback : undefined}
        />
      </ChartBody>

      {showFooter && (
        <>
          <ChartFooter>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {sources.length > 0 && (
                <ChartDataSource sources={sources} displayMode="tag" />
              )}
              {showMailleIndicator && <MailleIndicator />}
            </div>
            <Button variant="tertiary" size="sm" icon="fr-icon-arrow-right-s-line" iconPosition="right" onClick={() => setIsExplorerOpen(true)} type="button">
              Voir les données et calculs{buttonContext}
            </Button>
          </ChartFooter>
          <ChartExplorer
            isOpen={isExplorerOpen}
            onClose={() => setIsExplorerOpen(false)}
            chartTitle={chartTitle}
            chartOptions={chartOptions.highcharts_options}
            sources={sources}
            dataTable={dataTable}
            isMap={isMap}
          >
            {children}
          </ChartExplorer>
        </>
      )}
    </ChartCard>
  )
}

export default React.memo(GenericChart)
