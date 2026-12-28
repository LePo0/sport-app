import { countedRestOverrun, secondsSince, secondsUntil } from '../countdown';

describe('secondsUntil', () => {
    it('arrondit au-dessus et ne descend pas sous zéro', () => {
        expect(secondsUntil(10_000, 0)).toBe(10);
        expect(secondsUntil(10_000, 1)).toBe(10);
        expect(secondsUntil(10_000, 9_001)).toBe(1);
        expect(secondsUntil(10_000, 10_000)).toBe(0);
        expect(secondsUntil(10_000, 60_000)).toBe(0);
    });
});

describe('repos dépassé', () => {
    it('compte les secondes écoulées depuis la fin', () => {
        expect(secondsSince(10_000, 5_000)).toBe(0);
        expect(secondsSince(10_000, 10_999)).toBe(0);
        expect(secondsSince(10_000, 57_400)).toBe(47);
    });

    it('ignore un petit retard et compte tout le dépassement au-delà', () => {
        expect(countedRestOverrun(10_000, 9_000)).toBe(0);
        expect(countedRestOverrun(10_000, 15_900)).toBe(0);
        expect(countedRestOverrun(10_000, 16_000)).toBe(6);
        expect(countedRestOverrun(10_000, 130_000)).toBe(120);
    });
});
