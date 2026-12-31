import { hectaresToReductionPercent, reductionPercentToHectares, roundOneDecimal } from './targetConversion';

describe('hectaresToReductionPercent', () => {
    it('convertit une consommation maximale autorisée en taux de réduction', () => {
        expect(hectaresToReductionPercent(100, 200)).toBe(50);
        expect(hectaresToReductionPercent(0, 200)).toBe(100);
        expect(hectaresToReductionPercent(200, 200)).toBe(0);
    });

    it("renvoie le taux exact, sans l'arrondir", () => {
        // 1 - 123 / 456 = 73,026… %
        expect(hectaresToReductionPercent(123, 456)).toBeCloseTo(73.026, 3);
        expect(roundOneDecimal(hectaresToReductionPercent(123, 456) as number)).toBe(73);
        // 1 - 57 / 200 = 71,5 %
        expect(hectaresToReductionPercent(57, 200)).toBeCloseTo(71.5);
    });

    it('refuse une valeur hors bornes ou une référence nulle', () => {
        expect(hectaresToReductionPercent(-1, 200)).toBeNull();
        expect(hectaresToReductionPercent(201, 200)).toBeNull();
        expect(hectaresToReductionPercent(Number.NaN, 200)).toBeNull();
        expect(hectaresToReductionPercent(10, 0)).toBeNull();
    });
});

describe('reductionPercentToHectares', () => {
    it('convertit un taux de réduction en consommation maximale autorisée', () => {
        expect(reductionPercentToHectares(50, 200)).toBe(100);
        expect(reductionPercentToHectares(0, 200)).toBe(200);
        expect(reductionPercentToHectares(100, 200)).toBe(0);
    });

    it("revient au même taux après un aller-retour", () => {
        const hectares = reductionPercentToHectares(42.5, 1234);
        expect(hectaresToReductionPercent(hectares, 1234)).toBeCloseTo(42.5);
    });

    it('redonne exactement les hectares saisis à partir du taux exact', () => {
        const percent = hectaresToReductionPercent(123, 456) as number;
        expect(reductionPercentToHectares(percent, 456)).toBeCloseTo(123, 9);
    });
});
