import { secondsUntil } from '../countdown';

describe('secondsUntil', () => {
    it('arrondit au-dessus et ne descend pas sous zéro', () => {
        expect(secondsUntil(10_000, 0)).toBe(10);
        expect(secondsUntil(10_000, 1)).toBe(10);
        expect(secondsUntil(10_000, 9_001)).toBe(1);
        expect(secondsUntil(10_000, 10_000)).toBe(0);
        expect(secondsUntil(10_000, 60_000)).toBe(0);
    });
});
