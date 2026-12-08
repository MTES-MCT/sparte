import type * as HighchartsNS from 'highcharts';

/*
Habillage des graphiques Highcharts aligné sur le DSFR : police Marianne, couleurs de texte,
de grille et d'infobulle prises dans les jetons du DSFR (valeurs du thème clair, Highcharts
dessinant en SVG et ne lisant pas les variables CSS).
Les couleurs de séries déclarées par chaque graphique ne sont pas touchées : seules les
valeurs par défaut changent.
*/
const DSFR = {
  titleGrey: '#161616', // --text-title-grey
  defaultGrey: '#3a3a3a', // --text-default-grey
  mentionGrey: '#666666', // --text-mention-grey
  borderGrey: '#dddddd', // --border-default-grey
  backgroundDefault: '#ffffff', // --background-default-grey
};

const FONT = 'Marianne, arial, sans-serif';

export const applyDsfrChartTheme = (Highcharts: typeof HighchartsNS): void => {
  Highcharts.setOptions({
    // Format français des nombres (virgule décimale, espace des milliers) et boutons de zoom traduits
    lang: {
      decimalPoint: ',',
      thousandsSep: '\u202f',
      zoomIn: 'Zoomer',
      zoomOut: 'Dézoomer',
      // Principaux textes du module d'accessibilité, en français
      accessibility: {
        defaultChartTitle: 'Graphique',
        chartContainerLabel: '{title}. Graphique interactif.',
        svgContainerLabel: 'Graphique interactif',
        credits: 'Crédits : {creditsStr}',
        graphicContainerLabel: '',
        screenReaderSection: {
          beforeRegionLabel: '',
          afterRegionLabel: '',
          endOfChartMarker: 'Fin du graphique interactif.',
        },
        legend: {
          // le titre du graphique distingue les légendes de plusieurs graphiques d'une même page
          legendLabel: 'Légende du graphique {chartTitle} : {legendTitle}',
          legendLabelNoTitle: 'Afficher ou masquer les séries du graphique {chartTitle}',
          legendItem: 'Afficher {itemName}',
        },
        series: {
          xAxisDescription: 'Axe X, {name}',
          yAxisDescription: 'Axe Y, {name}',
          nullPointValue: 'Pas de valeur',
          summary: {
            default: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            defaultCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            line: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            lineCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            spline: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            splineCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            column: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            columnCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            bar: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            barCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            pie: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            pieCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            scatter: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            scatterCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            boxplot: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            boxplotCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            bubble: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            bubbleCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            map: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            mapCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            mapline: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            maplineCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            mapbubble: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
            mapbubbleCombination: '{series.name}, série {seriesNumber} sur {chart.series.length}, {series.points.length} valeurs.',
          },
        },
        zoom: {
          mapZoomIn: 'Zoomer sur la carte',
          mapZoomOut: 'Dézoomer la carte',
          resetZoomButton: 'Réinitialiser le zoom',
        },
        exporting: {
          chartMenuLabel: 'Menu du graphique',
          menuButtonLabel: 'Afficher le menu du graphique',
        },
      },
    },
    // une seule région ARIA par graphique (légende et séries ne créent plus de régions homonymes)
    accessibility: {
      landmarkVerbosity: 'one',
    },
    chart: {
      style: { fontFamily: FONT },
      backgroundColor: 'transparent',
    },
    title: {
      style: { color: DSFR.titleGrey, fontSize: '1.125rem', fontWeight: '700' },
    },
    subtitle: {
      style: { color: DSFR.mentionGrey, fontSize: '0.875rem' },
    },
    xAxis: {
      labels: { style: { color: DSFR.mentionGrey, fontSize: '0.75rem' } },
      title: { style: { color: DSFR.defaultGrey, fontSize: '0.75rem' } },
      lineColor: DSFR.borderGrey,
      tickColor: DSFR.borderGrey,
      gridLineColor: DSFR.borderGrey,
    },
    yAxis: {
      labels: { style: { color: DSFR.mentionGrey, fontSize: '0.75rem' } },
      title: { style: { color: DSFR.defaultGrey, fontSize: '0.75rem' } },
      lineColor: DSFR.borderGrey,
      tickColor: DSFR.borderGrey,
      gridLineColor: DSFR.borderGrey,
    },
    legend: {
      itemStyle: { color: DSFR.defaultGrey, fontSize: '0.75rem', fontWeight: '400' },
      itemHoverStyle: { color: DSFR.titleGrey },
    },
    tooltip: {
      backgroundColor: DSFR.backgroundDefault,
      borderColor: DSFR.borderGrey,
      borderRadius: 0,
      style: { color: DSFR.defaultGrey, fontSize: '0.75rem' },
    },
  });
};
