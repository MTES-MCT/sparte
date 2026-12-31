import React, { useId } from "react";
import Button from "@components/ui/Button";

interface DepartmentSelectorProps {
	byDepartement: boolean;
	setByDepartement: (byDepartement: boolean) => void;
}

export const DepartmentSelector: React.FC<DepartmentSelectorProps> = ({
	byDepartement,
	setByDepartement,
}) => {
	const tooltipId = `tooltip-multi-dpt-${useId().replace(/:/g, "")}`;

	return (
		<div>
			{/* infobulle du DSFR portée par le bouton : affichée au survol et au focus, masquée par Échap (RGAA 10.13) */}
			<Button
				aria-describedby={tooltipId}
				onClick={() => setByDepartement(!byDepartement)}
				type="button"
				variant="secondary"
				size="sm"
			>
				<span>
					{byDepartement
						? "Afficher par groupe de millésime"
						: "Afficher par département"}
				</span>
				&nbsp;
				<i className="fr-icon-info-line fr-icon--sm" aria-hidden="true" />
			</Button>
			<span id={tooltipId} className="fr-tooltip fr-placement" role="tooltip">
				{byDepartement
					? "Ce mode rassemble les données par groupe d'années, ce qui permet d'afficher une vue d'ensemble"
					: "Ce mode distingue les données par département, ce qui permet de ne pas mélanger les données issues d'années différentes"
				}
			</span>
		</div>
	);
};
