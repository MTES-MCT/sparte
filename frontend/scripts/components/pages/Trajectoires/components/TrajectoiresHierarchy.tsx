import React, { useState } from "react";
import styled from "styled-components";
import { TerritorialisationHierarchyItem } from "@services/types/land";
import GenericChart from "@components/charts/GenericChart";
import GuideContent from "@components/ui/GuideContent";
import BaseCard from "@components/ui/BaseCard";
import Button from "@components/ui/Button";
import { getLandTypeLabel } from "@utils/landUtils";

type TrajectoiresHierarchyProps = {
  hierarchy: TerritorialisationHierarchyItem[];
  land_id: string;
  land_type: string;
  land_name: string;
  has_children: boolean;
  is_from_parent: boolean;
  parent_land_name: string | null;
  objectif: number | null;
  child_land_types: string[];
};

const Container = styled.div`
  background-color: var(--background-alt-grey);
  border-radius: 0;
  padding: 1.5rem;
  margin-bottom: 1.5rem;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
`;

const Title = styled.h2`
  font-size: 1rem;
  font-weight: 700;
  margin: 0;
  color: var(--text-title-grey);
`;

const Subtitle = styled.p`
  font-size: 0.875rem;
  color: var(--text-mention-grey);
  margin: 0 0 1.5rem 0;
`;

const TimelineContainer = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  align-items: stretch;
  justify-content: flex-start;
  gap: 0;
  padding: 0.5rem 0;
  overflow-x: auto;
`;

const TimelineItem = styled.li`
  padding: 0;
  display: flex;
  align-items: center;
  flex-shrink: 0;
`;

const Connector = styled.div<{ $invisible?: boolean }>`
  width: 32px;
  height: 2px;
  background: ${(props) =>
    props.$invisible ? "transparent" : "var(--border-default-grey)"};
  position: relative;
  align-self: center;
  flex-shrink: 0;
  margin-right: 0;

  &::after {
    content: "";
    position: absolute;
    right: -4px;
    top: 50%;
    transform: translateY(-50%);
    width: 0;
    height: 0;
    border-left: 6px solid
      ${(props) =>
        props.$invisible ? "transparent" : "var(--border-default-grey)"};
    border-top: 4px solid transparent;
    border-bottom: 4px solid transparent;
  }
`;

const HierarchyCard = styled(BaseCard)<{ $isCurrent?: boolean }>`
  padding: 1rem 0.75rem;
  background: var(--background-default-grey);
  border: 1px solid var(--border-default-grey);
  gap: 0.35rem;
  width: 195px;
  display: flex;
  flex-direction: column;
  align-items: center;
  align-self: stretch;
  ${({ $isCurrent }) =>
    $isCurrent &&
    `
        border: 2px solid var(--border-action-high-blue-france);
    `}
`;

const EmptyHierarchyCard = styled(BaseCard)<{ $isCurrent?: boolean }>`
  padding: 1rem 0.75rem;
  background: var(--background-alt-grey);
  border: 2px dashed var(--border-default-grey);
  width: 195px;
  align-self: stretch;
  gap: 0.35rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  ${({ $isCurrent }) =>
    $isCurrent &&
    `
        border: 2px solid var(--border-action-high-blue-france);
    `}
`;

const TerritoryName = styled.span`
  font-size: 1rem;
  font-weight: 700;
  margin-bottom: 0.25rem;
  line-height: 1.3;
  word-wrap: break-word;
  text-align: center;
`;

const ObjectifValue = styled.span`
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text-action-high-blue-france);
  line-height: 1;
`;

const ObjectifLabel = styled.span`
  font-size: 0.75rem;
  color: var(--text-mention-grey);
  margin-top: auto;
  text-align: center;
  word-wrap: break-word;
`;

const SourceText = styled.span`
  font-size: 0.75rem;
  color: var(--text-mention-grey);
`;

const StatusBadge = styled.span<{ $status: "success" | "pending" | "waiting" }>`
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.75rem;
  font-weight: 500;
  padding: 0.25rem 0.5rem;
  border-radius: 0;
  margin: 0.5rem 0;
  flex-wrap: wrap;
  justify-content: center;
  background: ${(props) => {
    switch (props.$status) {
      case "success":
        return "var(--background-contrast-success)";
      case "pending":
        return "var(--background-contrast-warning)";
      case "waiting":
        return "var(--background-contrast-warning)";
    }
  }};
  color: ${(props) => {
    switch (props.$status) {
      case "success":
        return "var(--text-default-success)";
      case "pending":
        return "var(--text-default-warning)";
      case "waiting":
        return "var(--text-default-warning)";
    }
  }};
  width: fit-content;
`;

const ChildrenCard = styled.div<{ $isExpanded: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.75rem 1rem;
  background: ${(props) =>
    props.$isExpanded
      ? "var(--background-contrast-grey)"
      : "var(--background-default-grey)"};
  border: 1px dashed var(--border-default-grey);
  border-radius: 0;
  cursor: pointer;
  min-width: 180px;
  align-self: stretch;

  &:hover {
    background: var(--background-contrast-grey);
    border-color: var(--border-action-high-blue-france);
  }
`;

const ChildrenIcon = styled.div`
  font-size: 1.25rem;
  color: var(--text-action-high-blue-france);
  margin-bottom: 0.25rem;
`;

const ChildrenLabel = styled.span`
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--text-action-high-blue-france);
  text-align: center;
`;

const MapSection = styled.div<{ $isVisible: boolean }>`
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border-default-grey);
  display: ${(props) => (props.$isVisible ? "flex" : "none")};
  /* la lecture guidée passe sous la carte quand la largeur ne suffit plus aux deux */
  flex-flow: row wrap;
  gap: 1.5rem;
  align-items: flex-start;
`;

const MapContainer = styled.div`
  flex: 2 1 min(20rem, 100%);
  min-width: 0;
`;

const GuideContainer = styled.div`
  flex: 1 1 0;
  min-width: min(280px, 100%);
`;

const InheritedNotice = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--background-contrast-error);
  border-left: 0.25rem solid var(--border-plain-error);
  margin-top: 1rem;
  margin-bottom: 1rem;

  i {
    color: var(--text-default-error);
    font-size: 1rem;
    flex-shrink: 0;
    margin-top: 2px;
  }
`;

const NoticeText = styled.p`
  font-size: 0.875rem;
  color: var(--text-default-grey);
  margin: 0;
  line-height: 1.5;

  strong {
    color: var(--text-title-grey);
  }
`;

const MAP_SECTION_ID = "trajectoires-carte-territorialisation";

const LOI_CLIMAT_ITEM: TerritorialisationHierarchyItem = {
  land_id: "LOI_CLIMAT",
  land_type: "LOI",
  land_name: "Loi Climat et Résilience",
  objectif: 50,
  parent_name: null,
  nom_document: "Loi Climat et Résilience",
  document_url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000043956924",
  document_comment: "Article 194 de la loi n° 2021-1104 du 22 août 2021",
  is_in_document: true,
};

const FRANCE_ITEM: TerritorialisationHierarchyItem = {
  land_id: "NATION",
  land_type: "NATION",
  land_name: "France",
  objectif: 50,
  parent_name: null,
  nom_document: "Arrêté du 31/05/2024",
  document_url:
    "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000049676333#:~:text=Pour%20tenir%20compte,p%C3%A9riode%202011%2D2021.",
  document_comment: null,
  is_in_document: true,
};

export const TrajectoiresHierarchy: React.FC<TrajectoiresHierarchyProps> = ({
  hierarchy,
  land_id,
  land_type,
  land_name,
  has_children,
  is_from_parent,
  parent_land_name,
  objectif,
  child_land_types,
}) => {
  const [showMap, setShowMap] = useState(false);

  if (!hierarchy || hierarchy.length === 0) {
    return null;
  }

  const fullHierarchy =
    hierarchy[0]?.land_type === "NATION"
      ? [LOI_CLIMAT_ITEM, ...hierarchy]
      : [LOI_CLIMAT_ITEM, FRANCE_ITEM, ...hierarchy];

  return (
    <Container>
      <Header>
        <i
          aria-hidden="true"
          className="fr-icon-git-branch-line fr-icon--sm fr-text-title--blue-france"
          style={{ fontSize: "1.25rem" }}
        />
        <Title>Territorialisation des objectifs</Title>
      </Header>
      <Subtitle>
        Pour {land_name}, les objectifs de réduction de la consommation
        d'ENAF sont déclinés de la façon suivante :
      </Subtitle>
      <TimelineContainer>
        {fullHierarchy.map((item, index) => {
          if (index === 0) return null;
          const isLastInHierarchy = index === fullHierarchy.length - 1;
          const isCurrent = isLastInHierarchy && !is_from_parent;
          const parentItem = fullHierarchy[index - 1];
          return (
            <TimelineItem key={item.land_id} aria-current={isCurrent ? "true" : undefined}>
                {index > 1 && <Connector aria-hidden="true" />}
                <HierarchyCard $isCurrent={isCurrent}>
                  <TerritoryName>{item.land_name}</TerritoryName>
                  <ObjectifValue>-{item.objectif}%</ObjectifValue>
                  <ObjectifLabel>
                    <StatusBadge $status="success">
                      <i className="fr-icon-checkbox-circle-fill fr-icon--sm" aria-hidden="true" /> objectif fixé
                    </StatusBadge>
                    <br />
                    <SourceText>
                      par{" "}
                      {parentItem.document_url ? (
                        <a
                          href={parentItem.document_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`${parentItem.nom_document} - nouvelle fenêtre`}
                        >
                          {parentItem.nom_document}
                        </a>
                      ) : (
                        parentItem.nom_document
                      )}
                    </SourceText>
                  </ObjectifLabel>
                </HierarchyCard>
            </TimelineItem>
          );
        })}
        {is_from_parent && (
            <TimelineItem aria-current="true">
              <Connector aria-hidden="true" />
              <EmptyHierarchyCard $isCurrent>
                <TerritoryName>{land_name}</TerritoryName>
                <ObjectifLabel>
                  <StatusBadge $status="waiting">
                    <i className="fr-icon-time-line fr-icon--sm" aria-hidden="true" /> en attente
                  </StatusBadge>
                </ObjectifLabel>
              </EmptyHierarchyCard>
            </TimelineItem>
        )}
        {has_children && (
            <TimelineItem>
              <Connector aria-hidden="true" />
              <ChildrenCard
                $isExpanded={showMap}
                onClick={() => setShowMap(!showMap)}
              >
                <ChildrenIcon>
                  <i className={`${showMap ? "fr-icon-git-branch-fill" : "fr-icon-git-branch-line"} fr-icon--sm`} aria-hidden="true" />
                </ChildrenIcon>
                <ChildrenLabel>
                  {child_land_types
                    .map((type, index) => {
                      const label = getLandTypeLabel(type, true);
                      return index === 0
                        ? label.charAt(0).toUpperCase() + label.slice(1)
                        : label;
                    })
                    .join(" / ")}
                </ChildrenLabel>
                <Button variant="tertiary" noBackground noPadding size="sm" aria-expanded={showMap} aria-controls={MAP_SECTION_ID}>
                  {showMap ? "Masquer la carte" : "Voir la carte"}
                </Button>
              </ChildrenCard>
            </TimelineItem>
        )}
      </TimelineContainer>

      {is_from_parent && parent_land_name && objectif !== null && (
        <InheritedNotice>
          <i className="fr-icon-info-fill fr-icon--sm" aria-hidden="true" />
          <NoticeText>
            <strong>{land_name}</strong> ne dispose pas d'un objectif de
            réduction territorialisé propre. L'objectif affiché (
            <strong>-{objectif}%</strong>) est celui défini pour{" "}
            <strong>{parent_land_name}</strong>, le territoire de niveau
            supérieur dans la chaîne de territorialisation.
          </NoticeText>
        </InheritedNotice>
      )}

      {has_children && (
        <MapSection $isVisible={showMap} id={MAP_SECTION_ID}>
          <MapContainer>
            <BaseCard>
              <GenericChart
                id="territorialisation_map"
                isMap
                land_id={land_id}
                land_type={land_type}
                showDataTable
              />
            </BaseCard>
          </MapContainer>
          <GuideContainer>
            <GuideContent title="Lecture de la carte">
              <p>
                Chaque territoire est coloré selon son objectif de réduction de
                consommation d'espaces.
              </p>
              <p>
                Plus la couleur est foncée, plus l'objectif de réduction est
                ambitieux.
              </p>
              <p>
                Survolez un territoire pour consulter son objectif de réduction.
              </p>
            </GuideContent>
          </GuideContainer>
        </MapSection>
      )}
    </Container>
  );
};
