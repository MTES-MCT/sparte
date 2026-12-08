import React from "react";
import styled from "styled-components";
import Button from "@components/ui/Button";
import { getLandTypeLabel } from "@utils/landUtils";
import { useImpermeabilisationContext } from "../context/ImpermeabilisationContext";

const ControlLabel = styled.span`
	font-weight: 500;
	font-size: 0.75rem;
	flex-shrink: 0;

	@media (max-width: 1280px) {
		display: none;
	}
`;

export const ImperControls: React.FC = () => {
	const {
		childLandTypes,
		childLandType,
		setChildLandType,
	} = useImpermeabilisationContext();

	if (!childLandTypes || childLandTypes.length <= 1) return null;

	return (
		<div className="d-flex align-items-center gap-2">
			<ControlLabel>
				<i className="fr-icon-grid-line fr-icon--sm fr-mr-1v" aria-hidden="true" />
				Maille d'analyse
			</ControlLabel>
			{childLandTypes.map((type) => (
				<Button
					key={type}
					variant={childLandType === type ? "primary" : "secondary"}
					size="sm"
					onClick={() => setChildLandType(type)}
				>
					{getLandTypeLabel(type)}
				</Button>
			))}
		</div>
	);
};
