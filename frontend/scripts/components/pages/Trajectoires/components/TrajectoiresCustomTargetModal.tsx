import React from "react";
import styled from "styled-components";
import Button from "@components/ui/Button";
import { formatNumber } from "@utils/formatUtils";
import { useTrajectoiresContext } from "../context/TrajectoiresContext";
import {
  TargetUnit,
  hectaresToReductionPercent,
  reductionPercentToHectares,
} from "../context/targetConversion";

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
`;

const ModalContent = styled.div`
  background: white;
  border-radius: 8px;
  padding: 2rem;
  max-width: 400px;
  width: 90%;
`;

const ModalTitle = styled.h4`
  margin: 0 0 1.5rem 0;
  font-size: 1.25rem;
`;

const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 1.5rem;
`;

const CustomTargetInput = styled.input`
  width: 120px;
  text-align: center;
`;

const UnitChoice = styled.div`
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
`;

const UNIT_OPTIONS: { value: TargetUnit; label: string }[] = [
  { value: "percent", label: "En %" },
  { value: "hectares", label: "En hectares" },
];

/** Équivalent de la valeur saisie dans l'autre unité, ou null si la saisie est vide ou hors bornes. */
const getEquivalentText = (
  input: string,
  unit: TargetUnit,
  reference: number
): string | null => {
  if (input === "" || !Number.isFinite(reference) || reference <= 0) return null;
  const value = Number.parseFloat(input);
  if (Number.isNaN(value)) return null;
  if (unit === "percent") {
    if (value < 0 || value > 100) return null;
    const hectares = reductionPercentToHectares(value, reference);
    return `Soit ${formatNumber({ number: hectares })} ha de consommation d'espaces autorisés sur 2021-2030.`;
  }
  const percent = hectaresToReductionPercent(value, reference);
  if (percent == null) return null;
  return `Soit une réduction de ${formatNumber({ number: percent, decimals: 1 })} % par rapport à 2011-2020.`;
};

export const TrajectoiresCustomTargetModal: React.FC = () => {
  const {
    showCustomTargetModal,
    setShowCustomTargetModal,
    modalTargetInput,
    setModalTargetInput,
    modalTargetUnit,
    setModalTargetUnit,
    handleSaveCustomTarget,
    isUpdating,
    conso2011_2020,
  } = useTrajectoiresContext();

  if (!showCustomTargetModal) return null;

  const isHectares = modalTargetUnit === "hectares";
  const hasReference = conso2011_2020 > 0;
  const equivalentText = getEquivalentText(modalTargetInput, modalTargetUnit, conso2011_2020);

  return (
    <ModalOverlay onClick={() => setShowCustomTargetModal(false)}>
      <ModalContent onClick={(e) => e.stopPropagation()}>
        <ModalTitle>Définir un objectif personnalisé</ModalTitle>
        <UnitChoice role="group" aria-label="Unité de l'objectif">
          {UNIT_OPTIONS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={modalTargetUnit === value ? "primary" : "secondary"}
              aria-pressed={modalTargetUnit === value}
              onClick={() => setModalTargetUnit(value)}
              disabled={isUpdating || (value === "hectares" && !hasReference)}
            >
              {label}
            </Button>
          ))}
        </UnitChoice>
        <div className="fr-input-group">
          <label className="fr-label" htmlFor="custom-target-modal">
            {isHectares ? "Consommation maximale autorisée 2021-2030" : "Taux de réduction"}
          </label>
          <div className="d-flex align-items-center gap-2">
            <CustomTargetInput
              id="custom-target-modal"
              type="number"
              min="0"
              max={isHectares ? String(Math.round(conso2011_2020 * 10) / 10) : "100"}
              step="0.1"
              value={modalTargetInput}
              onChange={(e) => setModalTargetInput(e.target.value)}
              disabled={isUpdating}
              className="fr-input"
            />
            <span>{isHectares ? "ha" : "%"}</span>
          </div>
          {equivalentText && <p className="fr-text--sm fr-mt-1w fr-mb-0">{equivalentText}</p>}
          <p className="fr-hint-text">
            {isHectares
              ? `Entrez la consommation d'espaces maximale autorisée entre 2021 et 2030, entre 0 et ${formatNumber({ number: conso2011_2020 })} ha (consommation d'espaces 2011-2020).`
              : "Entrez un taux entre 0 et 100 pour simuler un objectif de réduction personnalisé."}
          </p>
        </div>
        <ModalActions>
          <Button
            type="button"
            variant="tertiary"
            onClick={() => setShowCustomTargetModal(false)}
          >
            Annuler
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSaveCustomTarget}
            disabled={isUpdating}
          >
            Enregistrer
          </Button>
        </ModalActions>
      </ModalContent>
    </ModalOverlay>
  );
};
