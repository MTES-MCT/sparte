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
          legendLabel: 'Légende du graphique : {legendTitle}',
          legendLabelNoTitle: 'Afficher ou masquer les séries',
          legendItem: 'Afficher {itemName}',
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
