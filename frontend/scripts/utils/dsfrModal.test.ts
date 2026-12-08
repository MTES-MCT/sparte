import { openModalWithFocusReturn } from './dsfrModal';

describe('openModalWithFocusReturn', () => {
    beforeEach(() => {
        document.body.innerHTML = '<button id="declencheur">Ouvrir</button><dialog id="ma-modale"><button>Fermer</button></dialog>';
        jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => { cb(0); return 0; });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("ouvre la modale et rend le focus au déclencheur quand le DSFR la referme", () => {
        const trigger = document.getElementById('declencheur') as HTMLButtonElement;
        trigger.focus();
        const open = jest.fn(() => (document.querySelector('#ma-modale button') as HTMLButtonElement).focus());

        openModalWithFocusReturn({ id: 'ma-modale', open });
        expect(open).toHaveBeenCalledTimes(1);
        expect(trigger).not.toHaveFocus();

        document.getElementById('ma-modale')!.dispatchEvent(new Event('dsfr.conceal'));
        expect(trigger).toHaveFocus();
    });
});
