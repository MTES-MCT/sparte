import * as Highcharts from 'highcharts';

/**
 * Nombre au format français : virgule décimale et espace des milliers
 * (« 1,2 », « 12 500 »), sans arrondi supplémentaire.
 */
export const formatNumberFr = (value: number): string =>
    Highcharts.numberFormat(value, -1, ',', ' ');

type ColorAxisOptions = {
    dataClasses?: unknown;
    labels?: { format?: string; formatter?: unknown; [key: string]: unknown };
    [key: string]: unknown;
};

/**
 * Highcharts n'applique aux graduations que les séparateurs globaux, restés
 * en anglais : les échelles de couleur des cartes affichaient « 1.5 ». Cette
 * fonction leur donne un formateur français, sauf quand le serveur a déjà
 * fixé un format, un formateur ou des classes de couleur.
 */
export const applyFrenchColorAxisLabels = (options: { colorAxis?: ColorAxisOptions | ColorAxisOptions[] }): void => {
    const axes = Array.isArray(options.colorAxis) ? options.colorAxis : [options.colorAxis];
    axes.forEach((axis) => {
        if (!axis || axis.dataClasses || axis.labels?.format || axis.labels?.formatter) {
            return;
        }
        axis.labels = {
            ...axis.labels,
            formatter: function frenchColorAxisLabel(this: { value: number | string }) {
                return formatNumberFr(Number(this.value));
            },
        };
    });
};
