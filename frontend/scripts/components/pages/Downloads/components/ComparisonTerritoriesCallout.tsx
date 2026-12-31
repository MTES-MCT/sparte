import React from 'react';
import { LandDetailResultType } from '@services/types/land';
import { ContentZoneMode } from '../editor/ContentZone';
import { CalloutEditInfo } from '../styles';
import Button from '@components/ui/Button';

interface ComparisonTerritoriesCalloutProps {
    territories: LandDetailResultType[];
    landName: string;
    isDefaultSelection: boolean;
    mode: ContentZoneMode;
    onSettingsClick: () => void;
}

const ComparisonTerritoriesCallout: React.FC<ComparisonTerritoriesCalloutProps> = ({
    territories,
    landName,
    isDefaultSelection,
    mode,
    onSettingsClick,
}) => {
    return (
        <div className="fr-callout">
            <p className="fr-callout__text">
                {isDefaultSelection ? (
                    <>
                        <i className="fr-icon-info-line fr-icon--sm fr-mr-1w" aria-hidden="true" /> Les <strong>territoires de comparaison</strong> ont été automatiquement sélectionnés en fonction de leur proximité géographique avec le territoire de <strong>{landName}</strong>.
                    </>
                ) : (
                    <>
                        <i className="fr-icon-checkbox-circle-line fr-icon--sm fr-text-default--success fr-mr-1w" aria-hidden="true" /> Territoires de comparaison sélectionnés : <strong>{territories.map(t => t.name).join(', ') || 'Aucun'}</strong>
                    </>
                )}
            </p>
            {mode === 'edit' && (
                <CalloutEditInfo>
                    <div className="fr-mb-0">
                        Les territoires de comparaison peuvent être modifiés dans les paramètres du rapport.
                    </div>
                    <Button
                        onClick={onSettingsClick}
                        title="Modifier les territoires"
                    >
                        Modifier
                    </Button>
                </CalloutEditInfo>
            )}
        </div>
    );
};

export default ComparisonTerritoriesCallout;
