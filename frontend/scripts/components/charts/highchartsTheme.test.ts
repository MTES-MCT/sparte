import { toPlainText } from './highchartsTheme';

describe('toPlainText', () => {
    it('réduit une bulle Highcharts à une phrase lisible par un lecteur d\'écran', () => {
        expect(toPlainText('<span style="color:#f00">●</span> <b>Bonneville</b><br/>Consommation&nbsp;: <b>12,3 ha</b><br/>'))
            .toBe('Bonneville. Consommation : 12,3 ha.');
    });

    it('accepte une valeur absente', () => {
        expect(toPlainText(undefined)).toBe('');
    });
});
