import React, { useEffect } from "react";
import styled from "styled-components";
import { createModal } from "@codegouvfr/react-dsfr/Modal";
import { useIsModalOpen } from "@codegouvfr/react-dsfr/Modal/useIsModalOpen";
import { useTrajectoiresContext } from "../context/TrajectoiresContext";
import { openModalWithFocusReturn } from "@utils/dsfrModal";

/*
Composant Modale du DSFR (react-dsfr) : piège du focus, fermeture par Échap, bouton « Fermer »,
boutons d'action en pied de modale. L'état d'ouverture reste piloté par le contexte de la page.
*/
const modal = createModal({
  id: "trajectoires-objectif-personnalise",
  isOpenedByDefault: false,
});

const CustomTargetInput = styled.input`
  width: 7.5rem;
  text-align: center;
`;

export const TrajectoiresCustomTargetModal: React.FC = () => {
  const {
    showCustomTargetModal,
    setShowCustomTargetModal,
    modalTargetInput,
    setModalTargetInput,
    handleSaveCustomTarget,
    isUpdating,
  } = useTrajectoiresContext();

  const isOpen = useIsModalOpen(modal, {
    onConceal: () => setShowCustomTargetModal(false),
  });

  // La modale DSFR n'existe dans le DOM qu'après le premier rendu : on ne la pilote que sur changement réel
  useEffect(() => {
    if (showCustomTargetModal && !isOpen) {
      // focus rendu au bouton « Définir un objectif personnalisé » à la fermeture
      openModalWithFocusReturn(modal);
    } else if (!showCustomTargetModal && isOpen) {
      modal.close();
    }
  }, [showCustomTargetModal, isOpen]);

  return (
    <modal.Component
      title="Définir un objectif personnalisé"
      size="small"
      buttons={[
        {
          children: "Annuler",
          priority: "tertiary",
          doClosesModal: true,
          type: "button",
        },
        {
          children: "Enregistrer",
          doClosesModal: false,
          onClick: handleSaveCustomTarget,
          disabled: isUpdating,
          type: "button",
        },
      ]}
    >
        <div className="fr-input-group">
          <label className="fr-label" htmlFor="custom-target-modal">
            Taux de réduction (en %)
            <span className="fr-hint-text">
              Entrez un taux entre 0 et 100 pour simuler un objectif de réduction
              personnalisé.
            </span>
          </label>
          <div className="d-flex align-items-center gap-2 fr-mt-1w">
            <CustomTargetInput
              id="custom-target-modal"
              type="number"
              min="0"
              max="100"
              step="1"
              value={modalTargetInput}
              onChange={(e) => setModalTargetInput(e.target.value)}
              disabled={isUpdating}
              className="fr-input"
            />
            <span aria-hidden="true">%</span>
          </div>
        </div>
    </modal.Component>
  );
};
