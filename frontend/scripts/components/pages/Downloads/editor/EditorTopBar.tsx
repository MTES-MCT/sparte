import React, { useState, useRef, useEffect } from 'react';
import styled from 'styled-components';
import { Badge } from "@codegouvfr/react-dsfr/Badge";
import Button from '@components/ui/Button';
import Loader from '@components/ui/Loader';

interface EditorTopBarProps {
    name: string;
    typeLabel: string;
    saveStatus: 'saved' | 'saving' | 'error';
    lastSavedTime: Date | null;
    isPdfLoading: boolean;
    onBack: () => void;
    onExport: () => void;
    onRename: (newName: string) => void;
    onDelete: () => void;
    onSettingsClick?: () => void;
    exportDisabled?: boolean;
}

const TopBar = styled.div`
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    /* fond par défaut du DSFR (aussi en thème sombre), sans transparence ni flou */
    background: var(--background-default-grey);
    border: 1px solid var(--border-default-grey);
    position: sticky;
    top: 5.4rem;
    z-index: 100;
`;

const NameSection = styled.div`
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1;
    min-width: 0;
`;

const NameButton = styled(Button)`
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--text-title-grey);
    background: transparent;
    max-width: 300px;
    
    span:first-child {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    &:hover:not(:disabled) {
        background: var(--background-alt-grey);
    }
`;

/* Champ de saisie du DSFR (fr-input), en taille réduite ; focus DSFR conservé */
const NameInput = styled.input.attrs({ className: 'fr-input' })`
    font-size: 0.875rem;
    font-weight: 700;
    padding: 0.25rem 0.5rem;
    min-width: 200px;
    max-width: 300px;
`;

const StatusText = styled.span<{ $status: 'saved' | 'saving' | 'error' }>`
    font-size: 0.75rem;
    color: ${({ $status }) => 
        $status === 'saved' ? 'var(--text-default-success)' :
        $status === 'error' ? 'var(--text-default-error)' :
        'var(--text-mention-grey)'
    };
    display: flex;
    align-items: center;
    gap: 0.25rem;
    white-space: nowrap;
`;

const Actions = styled.div`
    display: flex;
    align-items: center;
    gap: 0.8rem;
`;

const LoaderWrapper = styled.span`
    display: inline-flex;
    align-items: center;
    margin-right: 0.5rem;
`;

const EditorTopBar: React.FC<EditorTopBarProps> = ({
    name,
    typeLabel,
    saveStatus,
    lastSavedTime,
    isPdfLoading,
    onBack,
    onExport,
    onRename,
    onDelete,
    onSettingsClick,
    exportDisabled = false,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedName, setEditedName] = useState(name);
    const inputRef = useRef<HTMLInputElement>(null);
    const nameButtonRef = useRef<HTMLButtonElement>(null);
    const shouldRestoreFocus = useRef(false);

    useEffect(() => {
        setEditedName(name);
    }, [name]);

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        } else if (shouldRestoreFocus.current) {
            // fin de saisie au clavier : le champ disparaît, le focus revient au bouton (RGAA 12.8)
            shouldRestoreFocus.current = false;
            nameButtonRef.current?.focus();
        }
    }, [isEditing]);

    const handleSave = () => {
        const trimmedName = editedName.trim();
        if (trimmedName && trimmedName !== name) {
            onRename(trimmedName);
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            shouldRestoreFocus.current = true;
            handleSave();
        }
        if (e.key === 'Escape') {
            shouldRestoreFocus.current = true;
            setEditedName(name);
            setIsEditing(false);
        }
    };

    const statusLabel = saveStatus === 'saving' ? 'Enregistrement...' :
        saveStatus === 'error' ? "Erreur : enregistrement impossible" :
        lastSavedTime ? lastSavedTime.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';

    return (
        <TopBar>
            <Button
                variant="tertiary"
                size="sm"
                icon="fr-icon-arrow-left-line"
                onClick={onBack}
                title="Retour à la liste"
            >
                Retour
            </Button>
            <NameSection>
                {isEditing ? (
                    <NameInput
                        ref={inputRef}
                        type="text"
                        aria-label="Nom du rapport"
                        title="Nom du rapport"
                        value={editedName}
                        onChange={(e) => setEditedName(e.target.value)}
                        onBlur={handleSave}
                        onKeyDown={handleKeyDown}
                    />
                ) : (
                    <NameButton ref={nameButtonRef} variant="tertiary" onClick={() => setIsEditing(true)} title={`${name} - modifier le nom`}>
                        <span>{name}</span>
                        <i className="fr-icon-pencil-line fr-icon--sm" aria-hidden="true" />
                    </NameButton>
                )}
                <Badge small noIcon>{typeLabel}</Badge>
                <StatusText $status={saveStatus} role="status">
                    {statusLabel && (
                        <>
                            <i className={`${saveStatus === 'error' ? 'fr-icon-error-warning-line' : 'fr-icon-checkbox-circle-line'} fr-icon--sm`} aria-hidden="true" />
                            {saveStatus === 'saved' && <span className="fr-sr-only">Enregistré à </span>}
                            {statusLabel}
                        </>
                    )}
                </StatusText>
            </NameSection>

            <Actions>
                {onSettingsClick && (
                    <Button
                        variant="tertiary"
                        size="sm"
                        icon="fr-icon-settings-5-line"
                        onClick={onSettingsClick}
                        title="Paramètres du rapport"
                    >
                        <span className="fr-sr-only">Paramètres du rapport</span>
                    </Button>
                )}
                <Button
                    size="sm"
                    icon={isPdfLoading ? undefined : "fr-icon-download-line"}
                    onClick={onExport}
                    disabled={isPdfLoading || exportDisabled}
                >
                    {isPdfLoading && (
                        <LoaderWrapper>
                            <Loader size={16} wrap={false} />
                        </LoaderWrapper>
                    )}
                    {isPdfLoading ? 'Génération...' : 'Télécharger'}
                </Button>
                <Button
                    variant="tertiary"
                    size="sm"
                    icon="fr-icon-delete-line"
                    onClick={onDelete}
                    title="Supprimer le rapport"
                >
                    <span className="fr-sr-only">Supprimer le rapport</span>
                </Button>
            </Actions>
        </TopBar>
    );
};

export default EditorTopBar;

