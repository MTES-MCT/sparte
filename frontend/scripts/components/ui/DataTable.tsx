import React from 'react';
import styled from 'styled-components';
import { Tooltip } from "@codegouvfr/react-dsfr/Tooltip";

interface Column<T> {
    key: keyof T;
    label: string;
    sortable?: boolean;
    render?: (value: any, item: T) => React.ReactNode;
}

interface DataTableProps<T> {
    data: T[];
    columns: Column<T>[];
    sortField?: keyof T;
    sortDirection?: 'asc' | 'desc';
    onSort?: (field: keyof T) => void;
    caption?: string;
    className?: string;
    keyField?: keyof T;
    tooltipFields?: (keyof T)[];
}

const HeaderCell = styled.th`
    white-space: nowrap;
`;

/* tableau par défaut du DSFR : cellules sur une seule ligne, sans troncature ; le tableau défile
   horizontalement dans fr-table__container (table/_part/doc/code, l. 194) */
const TableCell = styled.td`
    white-space: nowrap;
`;

const NoDataMessage = styled.div`
    text-align: center;
    padding: 2rem;
    color: var(--text-mention-grey);
    font-style: italic;
`;

export function DataTable<T>({
    data,
    columns,
    sortField,
    sortDirection,
    onSort,
    caption,
    className = "",
    keyField,
    tooltipFields
}: DataTableProps<T>) {
    const renderTableStructure = (children: React.ReactNode) => (
        <div className={`fr-table fr-table--sm fr-table--bordered fr-table--no-caption ${className}`}>
            <div className="fr-table__wrapper">
                <div className="fr-table__container" tabIndex={0}>
                    <div className="fr-table__content">
                        <table>
                            {caption && <caption>{caption}</caption>}
                            <thead>
                                <tr>
                                    {columns.map((column) => {
                                        const direction = sortField === column.key ? sortDirection : undefined;
                                        return (
                                            <HeaderCell
                                                key={String(column.key)}
                                                scope="col"
                                                aria-sort={column.sortable ? (direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : 'none') : undefined}
                                                className={column.key === 'actions' ? 'fr-cell--fixed' : undefined}
                                            >
                                                {column.sortable ? (
                                                    <div className="fr-cell--sort">
                                                        <span className="fr-cell__title">{column.label}</span>
                                                        <button
                                                            type="button"
                                                            className={`${direction ? `fr-btn--sort-${direction}` : 'fr-btn--sort'} fr-btn fr-btn--sm`}
                                                            onClick={() => onSort?.(column.key)}
                                                        >
                                                            Trier
                                                        </button>
                                                    </div>
                                                ) : (
                                                    // Colonne d'actions sans intitulé visible : intitulé pour les lecteurs d'écran
                                                    column.label || (column.key === 'actions' ? <span className="fr-sr-only">Actions</span> : column.label)
                                                )}
                                            </HeaderCell>
                                        );
                                    })}
                                </tr>
                            </thead>
                            <tbody>
                                {children}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );

    if (data.length === 0) {
        return renderTableStructure(
            <tr>
                <td colSpan={columns.length}>
                    <NoDataMessage>
                        Il n'y a aucun résultat pour votre recherche.
                    </NoDataMessage>
                </td>
            </tr>
        );
    }

    return renderTableStructure(
        data.map((item) => (
            <tr key={String(item[keyField])}>
                {columns.map((column) => (
                    <TableCell 
                        key={String(column.key)}
                        className={column.key === 'actions' ? 'fr-cell--fixed' : undefined}
                    >
                        {tooltipFields?.includes(column.key) ? (
                            <>
                                <Tooltip
                                    kind="hover"
                                    title={String(item[column.key])}
                                />
                                <span className="fr-ml-1w">
                                    {column.render 
                                        ? column.render(item[column.key], item)
                                        : String(item[column.key])
                                    }
                                </span>
                            </>
                        ) : (
                            column.render 
                                ? column.render(item[column.key], item)
                                : String(item[column.key])
                        )}
                    </TableCell>
                ))}
            </tr>
        ))
    );
}