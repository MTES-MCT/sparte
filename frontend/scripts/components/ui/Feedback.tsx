import React, { useState, useEffect, useRef } from 'react';
import styled, { keyframes, css } from 'styled-components';
import Lottie, { LottieRefCurrentProps } from 'lottie-react';
import { theme } from '@theme';
import Button from '@components/ui/Button';
import BaseCard from '@components/ui/BaseCard';
import { useSubmitFeedbackMutation, useGetAntispamTokenQuery } from '@services/api';

import animation from '@animations/cup.json';

declare global {
  interface Window {
    $crisp?: {
      get?: (key: string) => unknown;
    };
  }
}


const starPop = keyframes`
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.2);
  }
  100% {
    transform: scale(1);
  }
`;

const Wrapper = styled(BaseCard)`
  display: flex;
  align-items: stretch;
  background: ${theme.colors.primaryBg};
`;

const AnimationSide = styled.div`
  position: relative;
  flex: 0 0 220px;
  overflow: visible;

  @media (max-width: 768px) {
    display: none;
  }
`;

const AnimationBackground = styled.div`
  position: absolute;
  inset: 0;
  background: ${theme.colors.primary};
  clip-path: ellipse(48% 40% at 26% 85%);
  z-index: 0;
  max-width: 300px;
`;

const AnimationSideInner = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  z-index: 1;
`;

const AnimationWrapper = styled.div`
  position: absolute;
  bottom: -7%;
  left: -5%;
  width: 115%;
  max-width: 300px;
  height: auto;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const ContentSide = styled.div`
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 320px;

  @media (max-width: 768px) {
    padding: 6% 5%;
    height: 300px;
  }
`;

const Title = styled.h3`
  margin: 0 0 ${theme.spacing.xs} 0;
`;

const Subtitle = styled.p`
  color: ${theme.colors.textLight};
  margin: 0 0 ${theme.spacing.md} 0;
`;

const StarsContainer = styled.div`
  display: flex;
  gap: clamp(0.4rem, 2vw, 0.75rem);
  margin-bottom: ${theme.spacing.md};
`;

const Star = styled.button<{ $active: boolean; $animated: boolean }>`
  background: ${({ $active }) => ($active ? theme.colors.accentBg : theme.colors.backgroundAlt)};
  border: 1px solid ${({ $active }) => ($active ? theme.colors.star : theme.colors.border)};
  width: 2.5rem;
  height: 2.5rem;
  cursor: pointer;
  color: ${({ $active }) => ($active ? theme.colors.star : theme.colors.textMuted)};
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  
  ${({ $animated }) =>
    $animated &&
    css`
      animation: ${starPop} 0.3s ease;
    `}

  &:hover {
    transform: scale(1.1);
    background: ${theme.colors.accentBg};
    border-color: ${theme.colors.star};
    color: ${theme.colors.star};
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing.sm};
  align-items: flex-start;
`;

const TextArea = styled.textarea`
  resize: none;
`;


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
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [animatedStar, setAnimatedStar] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitFeedback, { isLoading }] = useSubmitFeedbackMutation();
  const { data: tokenData, refetch: refetchToken } = useGetAntispamTokenQuery();
  const lottieRef = useRef<LottieRefCurrentProps>(null);

  useEffect(() => {
    lottieRef.current?.goToAndPlay(0);
  }, []);

  useEffect(() => {
    setRating(0);
    setComment('');
    setSubmitted(false);
  }, [context?.pageName, context?.landId]);

  const handleStarClick = (star: number) => {
    setRating(star);
    setAnimatedStar(star);
    setTimeout(() => setAnimatedStar(null), 300);
  };

  const handleSubmit = async () => {
    if (rating === 0 || isLoading || !tokenData?.token) return;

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

      lottieRef.current?.goToAndPlay(0);
      setSubmitted(true);
    } catch {
      setSubmitted(true);
    }
    refetchToken();
  };

  const displayRating = hoveredRating || rating;

  return (
    <Wrapper>
      <AnimationSide>
        <AnimationBackground />
        <AnimationSideInner>
          <AnimationWrapper>
            <Lottie
              lottieRef={lottieRef}
              animationData={animation}
              loop={false}
              autoplay={false}
              style={{ width: '100%', height: '100%' }}
            />
          </AnimationWrapper>
        </AnimationSideInner>
      </AnimationSide>
      <ContentSide className="fr-p-3w">
        {submitted ? (
          <>
            <Title className="fr-h4">Votre avis a bien été envoyé !</Title>
            <Subtitle className="fr-text--sm">Merci de contribuer à l'amélioration de l'outil.</Subtitle>
          </>
        ) : (
          <>
            <Title className="fr-h4">Cette page vous a-t-elle été utile ?</Title>
            <Subtitle className="fr-text--sm">Aidez-nous à améliorer l'outil en partageant votre expérience.</Subtitle>

            <StarsContainer>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  type="button"
                  $active={star <= displayRating}
                  $animated={star === animatedStar}
                  onClick={() => handleStarClick(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  aria-label={`${star} étoile${star > 1 ? 's' : ''}`}
                  aria-pressed={star <= rating}
                >
                  <i className={star <= displayRating ? 'fr-icon-star-fill fr-icon--sm' : 'fr-icon-star-line fr-icon--sm'} />
                </Star>
              ))}
            </StarsContainer>

            <FormGroup className="fr-input-group">
              <label className="fr-label fr-sr-only" htmlFor="feedback-comment">Un commentaire ? Une suggestion ?</label>
              <TextArea
                id="feedback-comment"
                className="fr-input"
                rows={2}
                placeholder="Un commentaire ? Une suggestion ?"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <Button variant="primary" icon="fr-icon-send-plane-line" iconPosition="right" onClick={handleSubmit} disabled={rating === 0 || isLoading}>
                {isLoading ? 'Envoi…' : 'Envoyer'}
              </Button>
            </FormGroup>
          </>
        )}
      </ContentSide>
    </Wrapper>
  );
};

export default Feedback;
