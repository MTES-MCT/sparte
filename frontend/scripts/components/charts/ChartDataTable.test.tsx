import React from 'react';
import { render, screen } from '@testing-library/react';
import ChartDataTable, { formatCellContent } from './ChartDataTable';

/**
 * Tests for formatCellContent function
 *
 * This function formats cell values for display in data tables.
 * It should format numeric values using formatNumber() and leave non-numeric values unchanged.
 */

describe('formatCellContent', () => {
    describe('Numeric inputs', () => {
        it('should format integer numbers', () => {
            const result = formatCellContent(1234);
            // formatNumber returns French-formatted numbers (space as thousands separator)
            expect(typeof result).toBe('string');
        });

        it('should format decimal numbers', () => {
            const result = formatCellContent(1234.56);
            expect(typeof result).toBe('string');
        });

        it('should format zero', () => {
            const result = formatCellContent(0);
            expect(typeof result).toBe('string');
        });

        it('should format negative numbers', () => {
            const result = formatCellContent(-1234.56);
            expect(typeof result).toBe('string');
        });
    });

    describe('String inputs that represent numbers', () => {
        it('should format numeric strings', () => {
            const result = formatCellContent('1234');
            expect(typeof result).toBe('string');
        });

        it('should format decimal numeric strings', () => {
            const result = formatCellContent('1234.56');
            expect(typeof result).toBe('string');
        });

        it('should format string zero', () => {
            const result = formatCellContent('0');
            expect(typeof result).toBe('string');
        });
    });

    describe('Non-numeric inputs', () => {
        it('should return text strings unchanged', () => {
            const input = 'Paris';
            const result = formatCellContent(input);
            expect(result).toBe(input);
        });

        it('should return null unchanged', () => {
            const result = formatCellContent(null);
            expect(result).toBe(null);
        });

        it('should return undefined unchanged', () => {
            const result = formatCellContent(undefined);
            expect(result).toBe(undefined);
        });

        it('should format empty string as zero', () => {
            // Empty string is converted to 0 by Number('')
            const result = formatCellContent('');
            expect(typeof result).toBe('string');
            // The formatted result will be "0" (or French formatted zero)
        });

        it('should return non-numeric strings unchanged', () => {
            const input = 'Not a number';
            const result = formatCellContent(input);
            expect(result).toBe(input);
        });

        it('should return objects unchanged', () => {
            const input = { value: 123 };
            const result = formatCellContent(input);
            expect(result).toBe(input);
        });

        it('should return arrays unchanged', () => {
            const input = [1, 2, 3];
            const result = formatCellContent(input);
            expect(result).toBe(input);
        });
    });

    describe('Edge cases', () => {
        it('should handle NaN', () => {
            const result = formatCellContent(Number.NaN);
            // NaN gets converted to "0" when passed through Number() and formatNumber()
            expect(typeof result).toBe('string');
        });

        it('should handle Infinity', () => {
            const result = formatCellContent(Infinity);
            // Infinity is a number type but may be handled specially by formatNumber
            expect(typeof result).toBe('string');
        });

        it('should handle very large numbers', () => {
            const result = formatCellContent(999999999999);
            expect(typeof result).toBe('string');
        });

        it('should handle very small numbers', () => {
            const result = formatCellContent(0.000001);
            expect(typeof result).toBe('string');
        });
    });
});

/**
 * Cellules déjà mises en forme par le serveur (« 13 », « 26 280 », « 7,9 ») : avec formatCells à
 * false, le tableau les affiche telles quelles au lieu d'écrire « 13,00 ».
 */
describe('ChartDataTable formatCells', () => {
    const data = {
        headers: ['Recensement', 'Logements vacants', 'Part (%)'],
        rows: [{ name: '2022', data: ['2022', '13', '3,7'] }],
    };

    it('formats numeric cells by default', () => {
        render(<ChartDataTable data={data} title="Tableau" />);

        expect(screen.getByText('13,00')).toBeInTheDocument();
    });

    it('shows pre-formatted cells as they are when formatCells is false', () => {
        render(<ChartDataTable data={{ ...data, formatCells: false }} title="Tableau" />);

        expect(screen.getByText('13')).toBeInTheDocument();
        expect(screen.queryByText('13,00')).toBeNull();
        expect(screen.getByText('3,7')).toBeInTheDocument();
    });
});
