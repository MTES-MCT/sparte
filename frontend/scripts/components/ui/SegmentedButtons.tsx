import React, { useId } from "react";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  title?: string;
  onMouseEnter?: () => void;
}

interface SegmentedButtonsProps<T extends string | number> {
  /** Légende obligatoire du contrôle segmenté (masquée visuellement avec hideLegend) */
  legend: React.ReactNode;
  hideLegend?: boolean;
  /** Légende sur la même ligne que les segments */
  inlineLegend?: boolean;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  small?: boolean;
  className?: string;
}

/**
 * Choix exclusif entre quelques options : composant Contrôle segmenté du DSFR (fr-segmented),
 * à la place des groupes de boutons primaire/secondaire.
 */
function SegmentedButtons<T extends string | number>({
  legend,
  hideLegend = false,
  inlineLegend = false,
  options,
  value,
  onChange,
  small = true,
  className,
}: SegmentedButtonsProps<T>) {
  const id = useId();
  const classes = [
    "fr-segmented",
    small ? "fr-segmented--sm" : "",
    hideLegend ? "fr-segmented--no-legend" : "",
    className ?? "",
  ].filter(Boolean).join(" ");

  return (
    <fieldset className={classes}>
      <legend className={`fr-segmented__legend${inlineLegend ? " fr-segmented__legend--inline" : ""}`}>
        {legend}
      </legend>
      <div className="fr-segmented__elements">
        {options.map((option, index) => {
          const inputId = `${id}-${index}`;
          return (
            <div className="fr-segmented__element" key={String(option.value)} onMouseEnter={option.onMouseEnter}>
              <input
                type="radio"
                id={inputId}
                name={id}
                value={String(option.value)}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
              />
              <label className="fr-label" htmlFor={inputId} title={option.title}>
                {option.label}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

export default SegmentedButtons;
