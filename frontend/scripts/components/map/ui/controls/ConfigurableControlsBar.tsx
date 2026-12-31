import React, { useState, useEffect } from "react";
import styled from "styled-components";
import type { Control } from "../../types/controls";
import type { ControlsManager } from "../../controls/ControlsManager";

const Bar = styled.div`
	position: absolute;
	top: 0.5rem;
	left: 0.5rem;
	z-index: 2;
	display: flex;
	flex-wrap: wrap;
	/* laisse la place des boutons de navigation de la carte sur écran étroit (320 px) */
	max-width: calc(100% - 4rem);
	align-items: center;
	gap: 0.5rem;
	padding: 0.25rem 0.75rem;
	padding-top: 0;
	/* fond et élévation des blocs DSFR posés sur la carte (aussi en thème sombre), sans flou */
	background: var(--background-default-grey);
	border-radius: 0;
	box-shadow: var(--raised-shadow);

	.fr-select-group {
		margin-bottom: 0;
		display: flex;
		flex-direction: row;
		align-items: baseline;
		gap: 0.5rem;
		min-width: 0;
		max-width: 100%;

		/* écran étroit : intitulé au-dessus de la liste, qui garde assez de largeur pour sa valeur */
		@media (max-width: 36em) {
			flex: 1 1 100%;
			flex-direction: column;
			align-items: stretch;
			gap: 0;
		}

		label {
			margin-bottom: 0;
			white-space: nowrap;
			padding: 0;
		}

		select {
			width: auto;
			min-width: 0;
			padding-top: 0.25rem;
			padding-bottom: 0.25rem;
		}
	}
`;

interface ConfigurableControlsBarProps {
	controls: Control[];
	manager: ControlsManager;
}

export const ConfigurableControlsBar: React.FC<ConfigurableControlsBarProps> = ({
	controls,
	manager,
}) => {
	const [, setTick] = useState(0);

	useEffect(() => {
		const unsubscribe = manager.subscribe(() => {
			setTick(prev => prev + 1);
		});
		return unsubscribe;
	}, [manager]);

	return (
		<Bar>
			{controls.map((control) => {
				const controlInstance = manager.getControlInstance(control.id);
				if (!controlInstance) return null;

				const value = manager.getControlValue(control.id);

				return (
					<React.Fragment key={control.id}>
						{controlInstance.createUI({
							control,
							value,
							disabled: false,
							onChange: (newValue) => {
								manager.applyControl(control.id, newValue);
							},
							layerId: control.targetLayers[0],
							context: manager.getControlContext(control.id),
						})}
					</React.Fragment>
				);
			})}
		</Bar>
	);
};
