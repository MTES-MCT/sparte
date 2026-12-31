import React, { useEffect, ChangeEvent, FocusEvent, KeyboardEvent, useState, useRef, useMemo, useId } from 'react';
import styled from 'styled-components';
import { useSearchTerritoryQuery } from '@services/api';

import useDebounce from '@hooks/useDebounce';
import useTypewriterAnimation from '@hooks/useTypewriterAnimation';
import Loader from '@components/ui/Loader';
import { LandDetailResultType } from '@services/types/land';

const ANIMATED_PLACEHOLDER_TEXTS = [
    'SCOT de l\'Artois',
    'SCOT du Pays d\'Apt',
    'CA du Grand Angoulême',
    'CC Coeur de Savoie',
    'Blanquefort',
    'Ajaccio',
    'Normandie',
    'Occitanie',
    'Aveyron',
    'Gironde',
];

const GPU_URL = 'https://www.geoportail-urbanisme.gouv.fr/';

const DEFAULT_LABEL = 'Rechercher un territoire';
/** Durée maximale du texte d'aide animé, en millisecondes. */
export const MAX_ANIMATION_DURATION = 5000;

interface SearchBarProps {
    onTerritorySelect?: (territory: LandDetailResultType) => void;
    excludeTerritories?: LandDetailResultType[];
    // Plan d'empilement bas, pour une barre placée dans un panneau ou une modale
    useLowZIndex?: boolean;
    label?: string;
    // Étiquette déjà présente dans la page (label for=inputId) : le champ n'en reçoit pas d'autre
    hasExternalLabel?: boolean;
    describedBy?: string;
    isInvalid?: boolean;
    dropdownPosition?: "below" | "above";
    animatedPlaceholder?: boolean;
    inputId?: string;
    // Barre de recherche du DSFR (fr-search-bar, taille md ou lg) avec bouton « Rechercher », au lieu du champ compact
    searchBarSize?: "md" | "lg";
}

const defaultBehavior = (territory: LandDetailResultType) => {
    window.location.href = `/diagnostic/${territory.land_type_slug}/${territory.slug}`
}


// Jetons DSFR : texte, texte actif (bleu France), mention, couleur de focus
const primaryColor = 'var(--text-default-grey)';
const activeColor = 'var(--text-action-high-blue-france)';
const secondaryColor = 'var(--text-mention-grey)';
const focusColor = '#0a76f6';

const SearchContainer = styled.div<{ $useHighZIndex: boolean }>`
    display: flex;
    align-items: center;
    width: 100%;
    /* habillage du champ de saisie DSFR (fr-input) */
    border-radius: 0.25rem 0.25rem 0 0;
    padding: 0.5rem;
    background: var(--background-contrast-grey);
    box-shadow: inset 0 -2px 0 0 var(--border-plain-grey);
    position: relative;
    z-index: ${({ $useHighZIndex }) => ($useHighZIndex ? '1001' : '10')};

    &:focus-within {
        outline: 2px solid ${focusColor};
        outline-offset: 2px;
    }
`;

const Icon = styled.span`
    color: ${primaryColor};
    margin: 0 0.5rem;
`;

const InputWrapper = styled.div`
    position: relative;
    flex-grow: 1;
    display: flex;
    align-items: center;
`;

const Input = styled.input`
    flex-grow: 1;
    border: none;
    font-size: 1rem;
    color: ${primaryColor};
    background: transparent;
    width: 100%;

    &:focus {
        outline: none;
    }

    /* Texte d'aide plus long que le champ de recherche de l'en-tête DSFR (24rem) : points de suspension */
    text-overflow: ellipsis;

    &::placeholder {
        color: var(--text-mention-grey);
    }
`;

const AnimatedPlaceholder = styled.span<{ $visible: boolean }>`
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    font-size: 1rem;
    color: var(--text-mention-grey);
    pointer-events: none;
    white-space: nowrap;
    overflow: hidden;
    display: ${({ $visible }) => ($visible ? 'block' : 'none')};
`;

const Cursor = styled.span<{ $blinking: boolean }>`
    display: inline-block;
    width: 2px;
    height: 1em;
    background-color: ${primaryColor};
    margin-left: 1px;
    vertical-align: middle;
    animation: ${({ $blinking }) => ($blinking ? 'blink 1s step-end infinite' : 'none')};

    @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
    }
`;

const ResultsContainer = styled.div<{ $useHighZIndex: boolean; $position: "below" | "above" }>`
    position: absolute;
    ${({ $position }) => $position === "above" ? "bottom: 120%;" : "top: 120%;"}
    left: 0;
    right: 0;
    background: var(--background-default-grey);
    border: 1px solid var(--border-default-grey);
    border-radius: 0;
    max-height: 30vh;
    overflow-y: auto;
    z-index: ${({ $useHighZIndex }) => ($useHighZIndex ? '1002' : '11')};
`;

const ResultItem = styled.div<{ $disabled: boolean; $active: boolean }>`
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
    cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'pointer')};
    transition: background 0.3s ease, color 0.3s ease;
    color: ${({ $active }) => ($active ? activeColor : primaryColor)};
    background: ${({ $active }) => ($active ? 'var(--background-alt-blue-france)' : 'transparent')};

    &:not(:last-child) {
        border-bottom: 1px solid var(--border-default-grey);
    }

    &:hover {
        background: var(--background-alt-blue-france);
        color: ${activeColor};
    }
`;

const TerritoryTitle = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-weight: 500;
`;

const TerritoryDetails = styled.div`
    font-size: 0.75rem;
    color: ${secondaryColor};
    display: flex;
    justify-content: space-between;
    width: 100%;
`;

const NoResultsMessage = styled.div`
    padding: 0.5rem;
    font-size: 0.875rem;
    color: ${secondaryColor};
    text-align: center;
`;

const ScotHint = styled.p`
    margin: 0;
    padding: 0.5rem;
    font-size: 0.75rem;
    line-height: 1.25rem;
    color: var(--text-mention-grey);
`;

// Barre de recherche DSFR : la liste de résultats s'ouvre sous le champ, sans déplacer la page
const DsfrSearchWrapper = styled.div`
    position: relative;
`;

const DsfrInputWrapper = styled.div`
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0;

    .fr-input {
        text-overflow: ellipsis;
    }
`;

const DsfrAnimatedPlaceholder = styled(AnimatedPlaceholder)`
    left: 1rem;
    right: 1rem;
    font-style: italic;
`;

const DsfrLoader = styled.span`
    position: absolute;
    right: 0.5rem;
    top: 50%;
    transform: translateY(-50%);
`;

const Label = styled.label`
    margin-bottom: 0.5rem;
`;

const SearchBar: React.FC<SearchBarProps> = ({
    onTerritorySelect,
    excludeTerritories = [],
    useLowZIndex = false,
    label = "",
    hasExternalLabel = false,
    describedBy,
    isInvalid = false,
    dropdownPosition = "below",
    animatedPlaceholder = false,
    inputId,
    searchBarSize,
}) => {
    const searchContainerRef = useRef<HTMLDivElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    // Identifiants propres à chaque instance : plusieurs barres peuvent coexister sur une page
    const reactId = useId();
    const resolvedInputId = inputId ?? `${reactId}search-bar`;
    const listboxId = `${reactId}search-bar-results`;
    const getOptionId = (index: number) => `${reactId}search-bar-option-${index}`;
    const [query, setQuery] = useState<string>('');
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const [data, setData] = useState<LandDetailResultType[] | undefined>(undefined);
    // Liste refermée par Échap : elle se rouvre à la prochaine saisie ou avec les flèches
    const [isListOpen, setIsListOpen] = useState<boolean>(false);
    const [activeIndex, setActiveIndex] = useState<number>(-1);
    const minimumCharCountForSearch = 2;
    // La requête est différée pour ne pas dépasser le throttle de l'API (429) pendant la frappe
    const debouncedQuery = useDebounce(query, 200);
    const isQueryTooShort = query.length < minimumCharCountForSearch;
    const shouldQueryBeSkipped = debouncedQuery.length < minimumCharCountForSearch;
    const { data: queryData, isFetching } = useSearchTerritoryQuery(debouncedQuery, {
        skip: shouldQueryBeSkipped,
    });
    // Recherche en cours : requête en vol ou saisie en attente du debounce
    const isSearching = isFetching || (!isQueryTooShort && query !== debouncedQuery);
    // Le message SCoT/GPU ne concerne que les recherches de SCoT
    const shouldShowScotHint = /scot/i.test(query);

    const results = isListOpen ? data : undefined;
    const hasResults = results !== undefined && results.length > 0;
    const activeOptionId = hasResults && activeIndex >= 0 ? getOptionId(activeIndex) : undefined;

    // Texte d'aide animé (machine à écrire) désactivé si l'usager réduit les animations (RGAA 13.8)
    const prefersReducedMotion = useMemo(
        () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
        []
    );
    // Mouvement limité à 5 secondes, puis texte d'aide fixe (RGAA 13.8)
    const [isAnimationOver, setIsAnimationOver] = useState<boolean>(false);
    useEffect(() => {
        if (!animatedPlaceholder || prefersReducedMotion) {
            return;
        }
        const timeout = setTimeout(() => setIsAnimationOver(true), MAX_ANIMATION_DURATION);
        return () => clearTimeout(timeout);
    }, [animatedPlaceholder, prefersReducedMotion]);
    const shouldShowAnimatedPlaceholder = animatedPlaceholder && !prefersReducedMotion && !isAnimationOver && !isFocused && query === '';
    const { displayText, isTyping } = useTypewriterAnimation({
        texts: ANIMATED_PLACEHOLDER_TEXTS,
        enabled: shouldShowAnimatedPlaceholder,
        typingSpeed: 70,
        deletingSpeed: 35,
        pauseBeforeDelete: 1800,
        pauseBeforeNext: 400,
    });

    const stableExcludeTerritories = useMemo(() => excludeTerritories, 
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [JSON.stringify(excludeTerritories)]
    );

    const shouldExcludeTerritoryFromResults = (territory: LandDetailResultType): boolean => {
        if (stableExcludeTerritories.length === 0) {
            return false;
        }
        return stableExcludeTerritories.some(
            (excludedTerritory: LandDetailResultType) =>
                territory.land_id === excludedTerritory.land_id &&
                territory.land_type === excludedTerritory.land_type
        );
    };

    useEffect(() => {
        if (isQueryTooShort || shouldQueryBeSkipped || isSearching) {
            setData(undefined);
        } else {
            const filteredData = queryData
                ? queryData.filter((territory: LandDetailResultType) => !shouldExcludeTerritoryFromResults(territory))
                : undefined;
            setData(filteredData);
            setIsListOpen(true);
        }
        setActiveIndex(-1);
    }, [isSearching, queryData, query, isQueryTooShort, shouldQueryBeSkipped, stableExcludeTerritories]);

    // Garde le résultat actif visible dans la liste (qui peut défiler)
    useEffect(() => {
        if (activeIndex < 0) {
            return;
        }
        const activeOption = listboxRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
        activeOption?.scrollIntoView?.({ block: 'nearest' });
    }, [activeIndex]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
                setIsFocused(false);
                setData(undefined);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        const newQuery = event.target.value;
        setQuery(newQuery);
    };

    const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
        // Le focus passe au lien du message SCoT (Tab) : la liste reste ouverte
        if (searchContainerRef.current?.contains(event.relatedTarget)) {
            return;
        }
        setTimeout(handleReset, 150);
    };

    const handleReset = () => {
        setQuery('');
        setIsFocused(false);
        setData(undefined);
        setIsListOpen(false);
        setActiveIndex(-1);
    };

    const handleTerritoryClick = (territory: LandDetailResultType) => {
        onTerritorySelect ? onTerritorySelect(territory) : defaultBehavior(territory);
        handleReset();
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        const options = data ?? [];
        switch (event.key) {
            case 'ArrowDown':
                if (options.length === 0) {
                    return;
                }
                event.preventDefault();
                setIsListOpen(true);
                setActiveIndex((index) => (index + 1) % options.length);
                break;
            case 'ArrowUp':
                if (options.length === 0) {
                    return;
                }
                event.preventDefault();
                setIsListOpen(true);
                setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
                break;
            case 'Enter':
                if (hasResults && activeIndex >= 0) {
                    event.preventDefault();
                    handleTerritoryClick(options[activeIndex]);
                }
                break;
            case 'Escape':
                if (results !== undefined) {
                    event.preventDefault();
                    setIsListOpen(false);
                    setActiveIndex(-1);
                } else if (query !== '') {
                    event.preventDefault();
                    setQuery('');
                }
                break;
            default:
                break;
        }
    };

    // Bouton « Rechercher » de la barre DSFR : ouvre le résultat actif, ou le premier résultat ; sinon garde le focus sur le champ
    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const options = (data ?? []).filter((territory) => territory.surface !== 0);
        const target = hasResults && activeIndex >= 0 ? data?.[activeIndex] : options[0];
        if (target) {
            handleTerritoryClick(target);
            return;
        }
        document.getElementById(resolvedInputId)?.focus();
    };

    // Message d'état lu par les lecteurs d'écran : la région est toujours présente, seul son texte change (RGAA 7.5)
    let searchStatus = '';
    if (results !== undefined && !isSearching) {
        if (results.length === 0) searchStatus = 'Aucun résultat trouvé pour votre recherche.';
        else searchStatus = results.length === 1 ? '1 résultat trouvé.' : `${results.length} résultats trouvés.`;
    }
    const renderStatus = () => <div role="status" className="fr-sr-only">{searchStatus}</div>;

    const renderResults = () => results && (
        <ResultsContainer $useHighZIndex={!useLowZIndex} $position={dropdownPosition}>
            {results.length > 0 ? (
                <div ref={listboxRef} role="listbox" id={listboxId} aria-label="Résultats de la recherche">
                    {results.map((territory: LandDetailResultType, index: number) => {
                        const isDisabled = territory.surface === 0;
                        const isActive = index === activeIndex;
                        return (
                            <ResultItem
                                key={territory.land_id}
                                id={getOptionId(index)}
                                role="option"
                                aria-selected={isActive}
                                $disabled={isDisabled}
                                $active={isActive}
                                onMouseDown={(e) => e.preventDefault()}
                                onMouseMove={() => setActiveIndex(index)}
                                onClick={() => handleTerritoryClick(territory)}
                            >
                                <div>
                                    <TerritoryTitle>
                                        <div>{territory.name}</div>
                                        <p className="fr-badge fr-badge--sm fr-mb-0">{territory.land_type_label}</p>
                                    </TerritoryTitle>
                                    <TerritoryDetails>
                                        <div>Code INSEE : {territory.land_id}</div>
                                        {isDisabled && 
                                            <div><i className="fr-icon-info-line fr-icon--sm fr-mr-1w" aria-hidden="true"></i>Données indisponibles : territoire supprimé en 2024</div>
                                        }
                                    </TerritoryDetails>
                                </div>
                            </ResultItem>
                        );
                    })}
                </div>
            ) : (
                <NoResultsMessage aria-hidden="true">
                    Aucun résultat trouvé pour votre recherche.
                </NoResultsMessage>
            )}
            {shouldShowScotHint && (
                <ScotHint onMouseDown={(e) => e.preventDefault()}>
                    Vous ne trouvez pas un SCoT ? Les SCoT sont intégrés automatiquement à partir des documents
                    publiés sur le{' '}
                    <a href={GPU_URL} target="_blank" rel="noopener noreferrer" title="Géoportail de l’urbanisme - nouvelle fenêtre">Géoportail de l’urbanisme</a>.
                    Si un SCoT n’y est pas encore publié, rapprochez-vous de sa structure porteuse : il sera ajouté
                    à Mon Diag Artif lors de la prochaine mise à jour des données.
                </ScotHint>
            )}
        </ResultsContainer>
    );

    const comboboxProps = {
        id: resolvedInputId,
        role: 'combobox',
        autoComplete: 'off',
        'aria-autocomplete': 'list' as const,
        'aria-expanded': hasResults,
        'aria-controls': hasResults ? listboxId : undefined,
        'aria-activedescendant': activeOptionId,
        'aria-describedby': describedBy,
        'aria-invalid': isInvalid || undefined,
        value: query,
        onChange: handleInputChange,
        onKeyDown: handleKeyDown,
        onFocus: () => setIsFocused(true),
    };

    if (searchBarSize) {
        return (
            <DsfrSearchWrapper ref={searchContainerRef} onBlur={handleBlur}>
                <form onSubmit={handleSubmit}>
                    <div
                        className={`fr-search-bar${searchBarSize === 'lg' ? ' fr-search-bar--lg' : ''}${label ? ' fr-search-bar--labelled' : ''}`}
                        role="search"
                        aria-label={DEFAULT_LABEL}
                    >
                        <label className="fr-label" htmlFor={resolvedInputId}>{label || DEFAULT_LABEL}</label>
                        <DsfrInputWrapper>
                            <input
                                {...comboboxProps}
                                className="fr-input"
                                type="search"
                                // étiquette masquée dans la barre de recherche du DSFR : même texte en title (RGAA 11.1.3)
                                title={label ? undefined : DEFAULT_LABEL}
                                placeholder={shouldShowAnimatedPlaceholder ? '' : 'Rechercher un territoire (Commune, EPCI, Département, Région...)'}
                            />
                            <DsfrAnimatedPlaceholder $visible={shouldShowAnimatedPlaceholder} aria-hidden="true">
                                {displayText}
                                <Cursor $blinking={!isTyping} />
                            </DsfrAnimatedPlaceholder>
                            {isSearching && <DsfrLoader><Loader size={25} wrap={false} /></DsfrLoader>}
                        </DsfrInputWrapper>
                        <button className="fr-btn" title="Rechercher" type="submit">
                            Rechercher
                        </button>
                    </div>
                </form>
                {renderStatus()}
                {renderResults()}
            </DsfrSearchWrapper>
        );
    }

    return (
        <>
            {label && <Label className="fr-label" htmlFor={resolvedInputId}>{label}</Label>}
            <SearchContainer ref={searchContainerRef} $useHighZIndex={!useLowZIndex} onBlur={handleBlur}>
                <Icon className="fr-icon-search-line" aria-hidden="true" />
                <InputWrapper>
                    <Input
                        {...comboboxProps}
                        type="text"
                        placeholder={shouldShowAnimatedPlaceholder ? '' : 'Rechercher un territoire (Commune, EPCI, Département, Région...)'}
                        // avec une étiquette visible, c'est elle qui nomme le champ
                        aria-label={label || hasExternalLabel ? undefined : DEFAULT_LABEL}
                        title={label || hasExternalLabel ? undefined : DEFAULT_LABEL}
                    />
                    <AnimatedPlaceholder $visible={shouldShowAnimatedPlaceholder} aria-hidden="true">
                        {displayText}
                        <Cursor $blinking={!isTyping} />
                    </AnimatedPlaceholder>
                </InputWrapper>
                {isSearching && <Loader size={25} wrap={false} />}
                {renderStatus()}
                {renderResults()}
            </SearchContainer>
        </>
    );
};

export default SearchBar;
