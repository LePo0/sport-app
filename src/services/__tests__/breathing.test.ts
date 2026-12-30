import { breathingPhaseAt } from '../breathing';

describe('breathingPhaseAt', () => {
    it('inspire 4 s puis expire 6 s, en boucle', () => {
        expect(breathingPhaseAt(0)).toEqual({ phase: 'inhale', secondsLeft: 4 });
        expect(breathingPhaseAt(3)).toEqual({ phase: 'inhale', secondsLeft: 1 });
        expect(breathingPhaseAt(4)).toEqual({ phase: 'exhale', secondsLeft: 6 });
        expect(breathingPhaseAt(9)).toEqual({ phase: 'exhale', secondsLeft: 1 });
        expect(breathingPhaseAt(10)).toEqual({ phase: 'inhale', secondsLeft: 4 });
        expect(breathingPhaseAt(57)).toEqual({ phase: 'exhale', secondsLeft: 3 });
    });
});
