import React from "react";
import styled from "styled-components";

export const artifColor = "#F4D0C4";
export const nonArtifColor = "#CDE3CE";
export const nonArtifDarkColor = "#486B5D";

/* carré qui se réduit avec sa colonne (au plus 8,125rem), en gardant ses proportions */
export const SquareBase = styled.div`
	flex: 1 1 0;
	min-width: 0;
	max-width: 8.125rem;
	aspect-ratio: 1;
	position: relative;

	/* clignotement des schémas limité à 5 secondes, et supprimé si l'usager réduit les animations (RGAA 13.8) */
	@media (prefers-reduced-motion: reduce) {
		&::after {
			animation: none !important;
		}
	}

	@keyframes blinkRed {
		0% {
			background-color: ${artifColor};
		}
		50% {
			background-color: #edb2a1;
		}
		100% {
			background-color: ${artifColor};
		}
	}

	@keyframes blinkGreen {
		0% {
			background-color: ${nonArtifColor};
		}
		50% {
			background-color: #b8d7b9;
		}
		100% {
			background-color: ${nonArtifColor};
		}
	}
`;

export const ArtificializedSquare = styled(SquareBase)`
	background-color: ${artifColor};

	&::after {
		content: "< 2500m²";
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 66.67%;
		height: 66.67%;
		border: 1px solid ${nonArtifDarkColor};
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.75em;
		color: ${nonArtifDarkColor};
	}

	&.without-threshold::after {
		background-color: ${nonArtifColor};
	}

	&.with-threshold::after {
		animation: blinkRed 1s 5;
	}
`;

export const NonArtificializedSquare = styled(SquareBase)`
	background-color: ${nonArtifColor};

	&::after {
		content: "< 2500m²";
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 66.67%;
		height: 66.67%;
		border: 1px solid ${nonArtifDarkColor};
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.75em;
		color: ${nonArtifDarkColor};
	}

	&.without-threshold::after {
		background-color: ${artifColor};
	}

	&.with-threshold::after {
		animation: blinkGreen 1s 5;
	}
`;

export const ConstructionSquare = styled(SquareBase)`
	background-color: ${nonArtifColor};

	&::after {
		content: "> 50m²";
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 35%;
		height: 35%;
		border: 1px solid ${nonArtifDarkColor};
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.65em;
		color: ${nonArtifDarkColor};
	}

	&.without-threshold::after {
		background-color: ${artifColor};
	}

	&.with-threshold::after {
		animation: blinkRed 1s 5;
	}
`;

const SchemaPair = styled.div`
	display: flex;
	align-items: center;
	flex-direction: column;
	gap: 1rem;
	margin-bottom: 2rem;
`;

const Arrow = styled.div`
	flex: 0 0 auto;
	font-size: 1rem;
	display: flex;
	align-items: center;
	&::after {
		content: "→";
	}
`;



export const SeuilsSchemas = () => {
	return (
		<div className="fr-grid-row fr-grid-row--gutters">
			<SchemaPair className="fr-col-12 fr-col-lg-4">
				<span className="fr-badge">1</span>
				<div className="d-flex align-items-center justify-content-center gap-2 w-100" aria-hidden="true">
					<ArtificializedSquare className="without-threshold" />
					<Arrow />
					<ArtificializedSquare className="with-threshold" />
				</div>
				<p className="fr-text--sm text-center fr-mt-2w fr-mb-0 fr-text--bold">
					Une surface non artificialisée de moins de 2500 m² enclavée dans une surface
					artificialisée devient artificialisée.
				</p>
			</SchemaPair>

			<SchemaPair className="fr-col-12 fr-col-lg-4">
				<span className="fr-badge">2</span>
				<div className="d-flex align-items-center justify-content-center gap-2 w-100" aria-hidden="true">
					<NonArtificializedSquare className="without-threshold" />
					<Arrow />
					<NonArtificializedSquare className="with-threshold" />
				</div>
				<p className="fr-text--sm text-center fr-mt-2w fr-mb-0 fr-text--bold">
					Une surface artificialisée de moins de 2500 m² enclavée dans une surface
					non artificialisée devient non artificialisée.
				</p>
			</SchemaPair>

			<SchemaPair className="fr-col-12 fr-col-lg-4">
				<span className="fr-badge">3</span>
				<div className="d-flex align-items-center justify-content-center gap-2 w-100" aria-hidden="true">
					<ConstructionSquare className="without-threshold" />
					<Arrow />
					<ConstructionSquare className="with-threshold" />
				</div>
				<p className="fr-text--sm text-center fr-mt-2w fr-mb-0 fr-text--bold">
					Une surface bâtie de plus de 50 m² enclavée dans une surface
					non artificialisée est toujours artificialisée.
				</p>
			</SchemaPair>
			
		</div>
	);
};
