/**
 * L'objectif personnalisé est enregistré comme un taux de réduction (en %, une décimale) de la
 * consommation d'espaces 2011-2020. Il peut aussi être saisi comme une consommation maximale
 * autorisée 2021-2030 en hectares, alors enregistrée telle quelle avec son équivalent en % :
 * ces fonctions passent de l'un à l'autre.
 */

export type TargetUnit = "percent" | "hectares";

export const roundOneDecimal = (value: number): number => Math.round(value * 10) / 10;

/** Taux de réduction exact correspondant à une consommation maximale autorisée, ou null s'il sort de 0-100 %. */
export const hectaresToReductionPercent = (hectares: number, reference: number): number | null => {
  if (!Number.isFinite(reference) || reference <= 0) return null;
  if (!Number.isFinite(hectares) || hectares < 0 || hectares > reference) return null;
  return (1 - hectares / reference) * 100;
};

/** Consommation maximale autorisée correspondant à un taux de réduction. */
export const reductionPercentToHectares = (percent: number, reference: number): number =>
  reference * (1 - percent / 100);
