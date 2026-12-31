import React, { useState, useEffect, useId, useRef } from "react";
import styled from "styled-components";
import { Button } from "@codegouvfr/react-dsfr/Button";
import { ControlsGroup } from "./ControlsGroup";
import type { ControlsConfig } from "../../types/controls";
import type { ControlsManager } from "../../controls/ControlsManager";

const ToggleButton = styled(Button)`
    position: absolute;
    bottom: 1.75rem;
    left: 1vw;
    z-index: 3;
`;

const ControlPanel = styled.div<{ $isOpen: boolean }>`
    position: absolute;
    bottom: 1.75rem;
    left: 1vw;
	top: 1vw;
	/* largeur bornée par la carte (25vw rognait le panneau dans une carte étroite) */
	width: min(22.5rem, calc(100% - 2vw));
    z-index: 2;
    background: var(--background-default-grey);
    overflow: hidden;
	opacity: ${props => props.$isOpen ? 1 : 0};
	visibility: ${props => props.$isOpen ? 'visible' : 'hidden'};
	transition: opacity 0.1s ease, visibility 0.1s ease;
	padding-bottom: 2rem;
	box-shadow: var(--overlap-shadow);
`;

const SlidingContainer = styled.div<{ $showDetails: boolean }>`
    width: 200%;
	height: 100%;
	display: flex;
    /* passage liste / détail sans glissade, comme les panneaux du DSFR */
    transform: translateX(${props => props.$showDetails ? '-50%' : '0'});
`;

const SlidingContainerSection = styled.div<{ $isShown: boolean }>`
    /* volet hors champ : retiré aussi du clavier et des lecteurs d'écran */
    visibility: ${props => props.$isShown ? 'inherit' : 'hidden'};
    display: flex;
	flex-direction: column;
    width: 50%;
	height: 100%;
`;

const SectionHeader = styled.div`
	padding: 1rem 1.25rem;
	border-bottom: 1px solid var(--border-default-grey);
	background: var(--background-alt-blue-france);
`;

const SectionContent = styled.div`
	flex-grow: 1;
	overflow-y: auto;
`;

const SectionTitle = styled.p`
	margin: 0.5rem 0 0.25rem;
	font-weight: 700;
	color: var(--text-title-grey);
`;

const SectionSubtitle = styled.p`
	font-size: 0.75rem;
	line-height: 1.25rem;
	color: var(--text-mention-grey);
	margin-bottom: 0;
`;

/* Groupe de calques : vrai bouton (atteignable au clavier), à l'habillage d'une liste DSFR */
const GroupItem = styled.button`
    width: 100%;
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--border-default-grey);
    cursor: pointer;
	display: flex;
	align-items: center;
	text-align: left;
	font: inherit;
	color: inherit;
    
    /* survol des éléments de liste du DSFR (menus, menu latéral) */
    &:hover {
        background: var(--background-default-grey-hover);
    }
    
    &:last-child {
        border-bottom: none;
    }
`;

const GroupName = styled.span`
	flex: 1;
`;

const GroupVisibilityIcons = styled.span`
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-mention-grey);
`;

const GroupLabel = styled.span`
	font-size: 0.875rem;
	font-weight: 500;
	color: var(--text-title-grey);
`;

const ControlsContainer = styled.div`
	overflow-y: auto;
`;

interface ControlsPanelProps {
	config: ControlsConfig;
	manager: ControlsManager;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
	config,
	manager,
}) => {
	const [isOpen, setIsOpen] = useState(false);
	const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
	const [, setForceUpdate] = useState(0);
	const panelId = useId();
	const listRef = useRef<HTMLDivElement>(null);
	const detailsRef = useRef<HTMLDivElement>(null);
	const lastGroupId = useRef<string | null>(null);

	// Passage liste / détail : le focus suit le volet affiché (RGAA 12.8)
	useEffect(() => {
		if (selectedGroupId) {
			lastGroupId.current = selectedGroupId;
			detailsRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
		} else if (lastGroupId.current) {
			listRef.current?.querySelector<HTMLElement>(`[data-group-id="${lastGroupId.current}"]`)?.focus({ preventScroll: true });
			lastGroupId.current = null;
		}
	}, [selectedGroupId]);

	useEffect(() => {
		const unsubscribe = manager.subscribe(() => {
			setForceUpdate(prev => prev + 1);
		});
		
		return unsubscribe;
	}, [manager]);

	if (!config.groups?.length) {
		return null;
	}

	const groups = manager.getGroups();
	const selectedGroup = selectedGroupId ? groups.find(g => g.id === selectedGroupId) : null;

	return (
		<>
			<ToggleButton
				iconId="fr-icon-stack-fill"
				iconPosition="left"
				onClick={() => setIsOpen(!isOpen)}
				size="small"
				nativeButtonProps={{ "aria-expanded": isOpen, "aria-controls": panelId }}
			>
				Calques
			</ToggleButton>
			<ControlPanel $isOpen={isOpen} id={panelId} role="group" aria-label="Paramètres de la carte">
				<SlidingContainer $showDetails={!!selectedGroupId}>
					<SlidingContainerSection ref={listRef} $isShown={!selectedGroupId}>
						<SectionHeader>
							<SectionTitle>Paramètres de la carte</SectionTitle>
							<SectionSubtitle>Sélectionnez un groupe pour configurer ses paramètres.</SectionSubtitle>
						</SectionHeader>
						
						<SectionContent>
							{groups.map((group) => {
								const isGroupActive = manager.isGroupVisible(group.id);

								return (
									<GroupItem
										key={group.id}
										type="button"
										data-group-id={group.id}
										onClick={() => setSelectedGroupId(group.id)}
									>
										<GroupName>
											<GroupLabel>
												{group.label}
												<span className="fr-sr-only">{isGroupActive ? ' (affiché)' : ' (masqué)'}</span>
											</GroupLabel>
										</GroupName>
										<GroupVisibilityIcons>
											<span
												className={isGroupActive ? 'fr-icon-eye-line fr-icon--sm' : 'fr-icon-eye-off-line fr-icon--sm'}
												aria-hidden="true"
											/>
											<span className="fr-icon-arrow-right-s-line fr-icon--sm" aria-hidden="true" />
										</GroupVisibilityIcons>
									</GroupItem>
								);
							})}
						</SectionContent>
					</SlidingContainerSection>

					<SlidingContainerSection ref={detailsRef} $isShown={!!selectedGroupId}>
						{selectedGroup && (
							<>
								<SectionHeader>
									<div>
										<Button
											iconId="fr-icon-arrow-left-line"
											priority="tertiary no outline"
											size="small"
											onClick={() => setSelectedGroupId(null)}
										>
											Retour à la liste
										</Button>
										<div>
											<SectionTitle>{selectedGroup.label}</SectionTitle>
											<SectionSubtitle>{selectedGroup.description}</SectionSubtitle>
										</div>
									</div>
								</SectionHeader>
								
								<SectionContent>
									<ControlsContainer>
										<ControlsGroup
											group={selectedGroup}
											manager={manager}
										/>
									</ControlsContainer>
								</SectionContent>
							</>
						)}
					</SlidingContainerSection>
				</SlidingContainer>				
			</ControlPanel>
		</>
	);
};
