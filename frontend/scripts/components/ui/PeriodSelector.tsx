import React, { useId } from "react";
import styled from "styled-components";

interface PeriodSelectorProps {
  startYear: number;
  endYear: number;
  minYear: number;
  maxYear: number;
  onStartYearChange: (year: number) => void;
  onEndYearChange: (year: number) => void;
  /**
   * Décalage appliqué à l'année de fin affichée (pas à la valeur transmise).
   * Avec 1, une fin en 2024 s'affiche 2025 : la période s'arrête au 1er janvier 2025.
   */
  endYearOffset?: number;
  /** Préfixe des dates affichées, par ex. « 1er janv. ». */
  datePrefix?: string;
  /** Conservé pour compatibilité : les listes déroulantes DSFR affichent la date complète. */
  dropdownCaption?: React.ReactNode;
}

/*
Choix d'une période : deux listes déroulantes du DSFR (fr-select), début et fin.
Les années impossibles (fin avant début) sont désactivées, comme dans l'ancien sélecteur.
*/
/* listes déroulantes du DSFR sans retouche de taille ; elles passent l'une sous l'autre si la place manque (320 px) */
const Wrapper = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  max-width: 100%;

  .fr-select-group {
    margin-bottom: 0;
  }

  .fr-select {
    width: auto;
    max-width: 100%;
    margin-top: 0;
  }
`;

const PeriodSelector: React.FC<PeriodSelectorProps> = ({
  startYear,
  endYear,
  minYear,
  maxYear,
  onStartYearChange,
  onEndYearChange,
  endYearOffset = 0,
  datePrefix,
}) => {
  const id = useId();
  const format = (year: number) => (datePrefix ? `${datePrefix} ${year}` : String(year));
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);

  return (
    <Wrapper>
      <div className="fr-select-group">
        <label className="fr-label fr-sr-only" htmlFor={`${id}-debut`}>
          Début de la période
        </label>
        <select
          className="fr-select"
          id={`${id}-debut`}
          title="Début de la période"
          value={startYear}
          onChange={(e) => onStartYearChange(Number(e.target.value))}
        >
          {years.map((year) => (
            <option key={year} value={year} disabled={year >= endYear}>
              {format(year)}
            </option>
          ))}
        </select>
      </div>
      <span aria-hidden="true">–</span>
      <div className="fr-select-group">
        <label className="fr-label fr-sr-only" htmlFor={`${id}-fin`}>
          Fin de la période
        </label>
        <select
          className="fr-select"
          id={`${id}-fin`}
          title="Fin de la période"
          value={endYear}
          onChange={(e) => onEndYearChange(Number(e.target.value))}
        >
          {years.map((year) => (
            <option key={year} value={year} disabled={year <= startYear}>
              {format(year + endYearOffset)}
            </option>
          ))}
        </select>
      </div>
    </Wrapper>
  );
};

export default PeriodSelector;
