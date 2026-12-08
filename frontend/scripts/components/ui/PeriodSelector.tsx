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
const Wrapper = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;

  .fr-select-group {
    margin-bottom: 0;
  }

  .fr-select {
    width: auto;
    min-width: 9.5rem;
    margin-top: 0;
    padding-top: 0.25rem;
    padding-bottom: 0.25rem;
    font-size: 0.875rem;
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
