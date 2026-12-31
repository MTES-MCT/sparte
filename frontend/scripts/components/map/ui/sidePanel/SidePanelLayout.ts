import styled from "styled-components";
import { theme } from "@theme";
import BaseCard from "@components/ui/BaseCard";

export const MapWithSidePanel = styled.div`
	.maplibregl-ctrl-top-right {
		right: calc(33% + ${theme.spacing.lg});
	}

	/* panneau en bas de la carte sur écran étroit : les boutons reprennent leur place au bord droit */
	@media (max-width: 768px) {
		.maplibregl-ctrl-top-right {
			right: 0;
		}
	}
`;

export const SidePanel = styled(BaseCard)`
	position: absolute;
	top: ${theme.spacing.sm};
	right: ${theme.spacing.sm};
	bottom: calc(${theme.spacing.sm} + 18px);
	width: calc(33% - ${theme.spacing.sm});
	display: flex;
	flex-direction: column;
	z-index: 1;
	box-sizing: border-box;

	@media (max-width: 768px) {
		/* moitié basse seulement : la carte reste visible et utilisable au-dessus */
		top: auto;
		width: calc(100% - ${theme.spacing.md});
		left: ${theme.spacing.sm};
		height: 40%;
		overflow-y: auto;
	}
`;
