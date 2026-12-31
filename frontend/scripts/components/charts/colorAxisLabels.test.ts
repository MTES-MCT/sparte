import { applyFrenchColorAxisLabels, formatNumberFr } from './colorAxisLabels';

type Formatter = (this: { value: number | string }) => string;

describe('formatNumberFr', () => {
    it('écrit les décimales avec une virgule et les milliers avec une espace', () => {
        expect(formatNumberFr(1.2)).toBe('1,2');
        expect(formatNumberFr(12500)).toBe('12 500');
        expect(formatNumberFr(0)).toBe('0');
    });
});

describe('applyFrenchColorAxisLabels', () => {
    it("donne un formateur français à l'échelle de couleur", () => {
        const options: { colorAxis: { min: number; max: number; labels?: { formatter?: Formatter } } } = {
            colorAxis: { min: 0, max: 1.5 },
        };
        applyFrenchColorAxisLabels(options);
        const formatter = options.colorAxis.labels?.formatter as Formatter;
        expect(formatter.call({ value: 1.5 })).toBe('1,5');
    });

    it('garde le format, le formateur ou les classes fixés par le serveur', () => {
        const withFormat = { colorAxis: { labels: { format: '{value} %' } } };
        const withClasses = { colorAxis: { dataClasses: [{ from: 0, to: 1 }] } };
        applyFrenchColorAxisLabels(withFormat);
        applyFrenchColorAxisLabels(withClasses);
        expect(withFormat.colorAxis.labels).toEqual({ format: '{value} %' });
        expect(withClasses.colorAxis).toEqual({ dataClasses: [{ from: 0, to: 1 }] });
    });

    it('traite chaque échelle quand il y en a plusieurs et ignore leur absence', () => {
        const options: { colorAxis: { min: number; labels?: { formatter?: Formatter } }[] } = {
            colorAxis: [{ min: 0 }, { min: 1 }],
        };
        applyFrenchColorAxisLabels(options);
        expect(options.colorAxis.every((axis) => axis.labels)).toBe(true);
        expect(() => applyFrenchColorAxisLabels({})).not.toThrow();
    });
});
