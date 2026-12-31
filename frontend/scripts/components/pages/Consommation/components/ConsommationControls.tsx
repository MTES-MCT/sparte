import React from "react";
import styled from "styled-components";
import Button from "@components/ui/Button";
import PeriodSelector from "@components/ui/PeriodSelector";
import SegmentedButtons from "@components/ui/SegmentedButtons";
import { formatConsoPeriodLong } from "@utils/formatUtils";
import { useConsommationControls } from "../context/ConsommationControlsContext";

const ControlLabel = styled.span`
	font-size: 0.875rem;
	flex-shrink: 0;

	@media (max-width: 1280px) {
		display: none;
	}
`;

export const ConsommationControls: React.FC = () => {
	const {
		startYear,
		endYear,
		setStartYear,
		setEndYear,
		minYear,
		maxYear,
		defaultStartYear,
		defaultEndYear,
		childLandTypes,
		childType,
		setChildType,
		landTypeLabels,
	} = useConsommationControls();

	const hasChangedFromDefault = startYear !== defaultStartYear || endYear !== defaultEndYear;

	const handleReset = () => {
		setStartYear(defaultStartYear);
		setEndYear(defaultEndYear);
	};

	return (
		<div className="d-flex align-items-center gap-3" style={{ flexWrap: "wrap" }}>
			<ControlLabel>
				Période d'analyse
			</ControlLabel>

			<div className="d-flex align-items-center gap-2" style={{ flexWrap: "wrap" }} role="group" aria-label="Période et maille d'analyse">
				<PeriodSelector
					startYear={startYear}
					endYear={endYear}
					minYear={minYear}
					maxYear={maxYear}
					onStartYearChange={setStartYear}
					onEndYearChange={setEndYear}
					endYearOffset={1}
					datePrefix="1er janv."
					dropdownCaption={<>Au 1<sup>er</sup> janvier</>}
				/>

				{hasChangedFromDefault && (
					<Button
						onClick={handleReset}
						variant="secondary"
						size="sm"
						icon="fr-icon-refresh-line"
						title={`Réinitialiser à la période ${formatConsoPeriodLong(defaultStartYear, defaultEndYear)}`}
					>
						<span className="fr-sr-only">Réinitialiser à la période {formatConsoPeriodLong(defaultStartYear, defaultEndYear)}</span>
					</Button>
				)}

				{childLandTypes && childLandTypes.length > 1 && (
					<SegmentedButtons
						legend={<><span className="fr-icon-grid-line fr-icon--sm fr-mr-1v" aria-hidden="true" />Maille d'analyse</>}
						inlineLegend
						value={childType}
						onChange={setChildType}
						options={childLandTypes.map((type) => ({ value: type, label: landTypeLabels[type] || type }))}
					/>
				)}
			</div>
		</div>
	);
};
