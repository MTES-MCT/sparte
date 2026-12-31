import React from "react";
import SegmentedButtons from "@components/ui/SegmentedButtons";
import { getLandTypeLabel } from "@utils/landUtils";
import { useArtificialisationContext } from "../context/ArtificialisationContext";

export const ArtifControls: React.FC = () => {
	const {
		childLandTypes,
		childLandType,
		setChildLandType,
	} = useArtificialisationContext();

	if (!childLandTypes || childLandTypes.length <= 1) return null;

	return (
		<SegmentedButtons
			legend={<><span className="fr-icon-grid-line fr-icon--sm fr-mr-1v" aria-hidden="true" />Maille d'analyse</>}
			inlineLegend
			value={childLandType}
			onChange={setChildLandType}
			options={childLandTypes.map((type) => ({ value: type, label: getLandTypeLabel(type) }))}
		/>
	);
};
