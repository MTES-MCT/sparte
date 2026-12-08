import React from "react";
import styled from "styled-components";

export const ZONE_TYPE_COLORS: Record<string, string> = {
	U: "#E63946",
	AU: "#F4A261",
	N: "#2A9D8F",
	A: "#E9C46A",
};

const Badge = styled.span<{ $color: string }>`
	display: inline-block;
	padding: 0 0.5rem;
	border-radius: 0.25rem;
	background-color: ${({ $color }) => $color};
	/* texte foncé fixe : contraste suffisant (RGAA) sur les quatre couleurs de zones, en thème clair comme sombre */
	color: #161616;
	font-weight: 700;
	font-size: 0.75rem;
`;

interface ZoneTypeBadgeProps {
	type: string;
	className?: string;
}

export const ZoneTypeBadge: React.FC<ZoneTypeBadgeProps> = ({ type, className }) => (
	<Badge $color={ZONE_TYPE_COLORS[type] || "#999"} className={className}>
		{type}
	</Badge>
);
