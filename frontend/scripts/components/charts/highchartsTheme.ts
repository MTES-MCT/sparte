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

/** Texte brut d'une bulle ou d'un titre Highcharts : sans balises, espaces resserrées, sans puce de couleur. */
export const toPlainText = (html: unknown): string => (
  new DOMParser().parseFromString(String(html ?? '').replace(/<br\s*\/?>/gi, '. '), 'text/html').body.textContent ?? ''
)
  .replace(/[●\u200b]/g, '')
  .replace(/\s+/g, ' ')
  .replace(/(\s*\.)+(\s|$)/g, '.$2')
  .trim();

/*
Nom accessible d'un point des cartes, bulles et aires : contenu de sa bulle d'aide. Le libellé par défaut de
Highcharts ne donne que le nom du territoire, la valeur étant portée par un champ propre au graphique.
*/
const TYPES_DECRITS_PAR_LA_BULLE = new Set(['map', 'mapbubble', 'treemap', 'bubble', 'pie']);

const describePoint = (point: any): string => {
  const series = point?.series;
  if (!series || !TYPES_DECRITS_PAR_LA_BULLE.has(series.type) || typeof point.tooltipFormatter !== 'function') return '';
  try {
    const pointFormat = series.tooltipOptions?.pointFormat;
    const texte = pointFormat ? toPlainText(point.tooltipFormatter(pointFormat)) : '';
    if (!texte) return '';
    return point.name && !texte.includes(point.name) ? `${point.name}. ${texte}` : texte;
  } catch {
    return '';
  }
};

/*
Le module d'accessibilité nomme la racine SVG sans lui donner de rôle : un SVG porteur d'information doit être
une image pour les technologies d'assistance (RGAA 1.1.5). Les points restent atteignables au clavier et nommés.
Une carte zoomable contient de vrais boutons, qu'un rôle image ferait disparaître : c'est un groupe.
*/
const exposeSvgRole = (chart: any): void => {
  const svg: SVGElement | undefined = chart?.renderer?.box;
  svg?.setAttribute('role', svg.querySelector('.highcharts-map-navigation') ? 'group' : 'img');
  // description lue par les lecteurs d'écran, écrite en anglais par Highcharts (RGAA 8.7)
  const description = svg?.querySelector(':scope > desc');
  if (description?.textContent?.startsWith('Created with')) {
    description.textContent = description.textContent.replace('Created with', 'Créé avec');
  }
};

/*
Highcharts superpose à chaque légende un bouton invisible, atteignable au clavier. La version 11.4.9 calcule sa
place en mélangeant une position dans la fenêtre et une position dans la page : si la page est défilée au moment
du rendu, le bouton part à des milliers de pixels de sa légende et le focus devient invisible (RGAA 10.7).
On refait le calcul avec les deux positions prises dans la fenêtre.
*/
const placeKeyboardProxies = (chart: any): void => {
  const { pointer, container, accessibility } = chart;
  if (!pointer || !container || !accessibility?.proxyProvider) return;
  const { scaleX, scaleY } = pointer.getChartPosition();
  const { left, top } = container.getBoundingClientRect();
  pointer.chartPosition = { left, top, scaleX, scaleY };
  accessibility.proxyProvider.updateProxyElementPositions();
  // position dans la page, recalculée par Highcharts au prochain survol
  pointer.chartPosition = undefined;
};

export const applyDsfrChartTheme = (Highcharts: typeof HighchartsNS): void => {
  Highcharts.addEvent(Highcharts.Chart, 'load', function onLoad(this: any) {
    // le défilement d'une légende paginée déplace aussi ses boutons
    Highcharts.addEvent(this.renderTo, 'focusin', () => placeKeyboardProxies(this));
  });
  // au rendu : à la création du graphique, Highcharts retire un role="img" posé plus tôt
  Highcharts.addEvent(Highcharts.Chart, 'render', function onRender(this: any) {
    exposeSvgRole(this);
    placeKeyboardProxies(this);
  });
  Highcharts.setOptions({
    // Format français des nombres (virgule décimale, espace des milliers) et boutons de zoom traduits
    lang: {
      decimalPoint: ',',
      thousandsSep: '\u202f',
      zoomIn: 'Zoomer',
      zoomOut: 'Dézoomer',
      // Principaux textes du module d'accessibilité, en français
      accessibility: {
        thousandsSep: '\u202f',
        defaultChartTitle: 'Graphique',
        chartContainerLabel: '{title}. Graphique interactif.',
        svgContainerLabel: 'Graphique : {chartTitle}',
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
      // titre, période et accès au tableau ; les descriptions automatiques de Highcharts sont en anglais
      screenReaderSection: {
        beforeChartFormat: '<p>{chartTitle}</p><p>{chartSubtitle}</p><p>{chartLongdesc}</p>',
      },
      point: { descriptionFormatter: describePoint },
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
      // la bulle reste affichée quand le pointeur passe dessus (RGAA 10.13) ; Échap la masque
      stickOnContact: true,
      style: { color: DSFR.defaultGrey, fontSize: '0.75rem' },
    },
  });
};
