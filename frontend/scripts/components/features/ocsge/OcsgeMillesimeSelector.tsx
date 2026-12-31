import React from "react";
import SegmentedButtons from "@components/ui/SegmentedButtons";
import { MillesimeByIndex } from "@services/types/land";

interface OcsgeMillesimeSelectorProps {
	index: number;
	setIndex: (index: number) => void;
	millesimes_by_index: MillesimeByIndex[];
	isDepartemental?: boolean;
}

export const OcsgeMillesimeSelector: React.FC<OcsgeMillesimeSelectorProps> = ({
	index,
	setIndex,
	millesimes_by_index,
	isDepartemental = false,
}) => (
	<SegmentedButtons
		legend="Millésime"
		hideLegend
		value={index}
		onChange={setIndex}
		options={millesimes_by_index.map((m) => ({
			value: m.index,
			label: isDepartemental ? `Millésime n°${m.index}` : m.years,
			title: m.years,
		}))}
	/>
);