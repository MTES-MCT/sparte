import React, { useState, useEffect, useId, useRef } from 'react';
import styled from 'styled-components';
import { theme } from '@theme';
import Button from '@components/ui/Button';
import BaseCard from '@components/ui/BaseCard';
import { useSubmitFeedbackMutation, useGetAntispamTokenQuery } from '@services/api';

declare global {
  interface Window {
    $crisp?: {
      get?: (key: string) => unknown;
    };
  }
}

/*
Bloc « Cette page vous a-t-elle été utile ? » aux composants du DSFR : note en groupe de boutons radio
en ligne (fr-fieldset, fr-radio-group, flèches du clavier natives), champ de saisie long étiqueté,
bouton fr-btn, message d'erreur du groupe (fr-fieldset--error, fr-messages-group) relié par
aria-describedby. Fond bleu France clair et filet gris, angles droits, hauteur selon le contenu.
*/
const Wrapper = styled(BaseCard)`
  background: ${theme.colors.primaryBg};
`;

const RATINGS = [1, 2, 3, 4, 5];

export interface FeedbackContext {
  pageName: string;
  landType: string;
  landId: string;
  landName: string;
}

interface FeedbackProps {
  context?: FeedbackContext;
}

function getCrispSessionId(): string {
  try {
    const sessionId = window.$crisp?.get?.('session:identifier');
    return typeof sessionId === 'string' ? sessionId : '';
  } catch {
    return '';
  }
}

const Feedback: React.FC<FeedbackProps> = ({ context }) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [showRatingError, setShowRatingError] = useState(false);
  const [submitFeedback, { isLoading }] = useSubmitFeedbackMutation();
  const { data: tokenData, refetch: refetchToken } = useGetAntispamTokenQuery();
  const ratingGroupRef = useRef<HTMLFieldSetElement>(null);
  const confirmationRef = useRef<HTMLHeadingElement>(null);

  const id = useId();
  const legendId = `${id}-note-legende`;
  const messagesId = `${id}-note-messages`;
  const commentId = `${id}-commentaire`;

  useEffect(() => {
    setRating(0);
    setComment('');
    setSubmitted(false);
    setShowRatingError(false);
  }, [context?.pageName, context?.landId]);

  // Le bouton « Envoyer » disparaît avec le formulaire : le focus va au message de confirmation (RGAA 12.8)
  useEffect(() => {
    if (submitted) confirmationRef.current?.focus();
  }, [submitted]);

  const handleRatingChange = (value: number) => {
    setRating(value);
    setShowRatingError(false);
  };

  const handleSubmit = async () => {
    if (isLoading) return;

    if (rating === 0) {
      // Pas de note : message d'erreur du groupe et focus sur la première option
      setShowRatingError(true);
      ratingGroupRef.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus();
      return;
    }

    if (!tokenData?.token) return;

    try {
      const payload = {
        rating,
        comment,
        page_url: window.location.pathname,
        land_type: context?.landType ?? '',
        land_id: context?.landId ?? '',
        land_name: context?.landName ?? '',
        page_name: context?.pageName ?? '',
        crisp_session_id: getCrispSessionId(),
        _token: tokenData.token,
      };

      await submitFeedback(payload).unwrap();

      setSubmitted(true);
    } catch {
      setSubmitted(true);
    }
    refetchToken();
  };

  return (
    <Wrapper className="fr-p-3w">
      {submitted ? (
        <div role="status">
          <h2 ref={confirmationRef} tabIndex={-1} className="fr-h4 fr-mb-1w">Votre avis a bien été envoyé !</h2>
          <p className="fr-text--sm fr-text-mention--grey fr-mb-0">Merci de contribuer à l'amélioration de l'outil.</p>
        </div>
      ) : (
        <>
          <h2 className="fr-h4 fr-mb-1w">Cette page vous a-t-elle été utile ?</h2>
          <p className="fr-text--sm fr-text-mention--grey fr-mb-2w">Aidez-nous à améliorer l'outil en partageant votre expérience.</p>

          <fieldset
            ref={ratingGroupRef}
            className={`fr-fieldset${showRatingError ? ' fr-fieldset--error' : ''}`}
            role={showRatingError ? 'group' : undefined}
            aria-labelledby={showRatingError ? `${legendId} ${messagesId}` : legendId}
          >
            <legend className="fr-fieldset__legend fr-fieldset__legend--regular" id={legendId}>
              Note
            </legend>
            {RATINGS.map((value) => (
              <div className="fr-fieldset__element fr-fieldset__element--inline" key={value}>
                <div className="fr-radio-group">
                  <input
                    type="radio"
                    id={`${id}-note-${value}`}
                    name={`${id}-note`}
                    value={value}
                    checked={rating === value}
                    onChange={() => handleRatingChange(value)}
                  />
                  <label className="fr-label" htmlFor={`${id}-note-${value}`}>
                    {value}
                    <span className="fr-sr-only"> sur 5</span>
                  </label>
                </div>
              </div>
            ))}
            <div className="fr-messages-group" id={messagesId} aria-live="polite">
              {showRatingError && (
                <p className="fr-message fr-message--error">Choisissez une note avant d'envoyer votre avis.</p>
              )}
            </div>
          </fieldset>

          <div className="fr-input-group">
            <label className="fr-label" htmlFor={commentId}>
              Un commentaire ? Une suggestion ? (facultatif)
            </label>
            <textarea
              id={commentId}
              className="fr-input"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <Button variant="primary" icon="fr-icon-send-plane-line" iconPosition="right" onClick={handleSubmit}>
            {isLoading ? 'Envoi…' : 'Envoyer'}
          </Button>
        </>
      )}
    </Wrapper>
  );
};

export default Feedback;
