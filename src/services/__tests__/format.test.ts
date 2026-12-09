import { formatClock, formatDurationShort, formatSeconds } from '../format';

describe('formatClock', () => {
    it.each([
        [0, '0:00'],
        [14, '0:14'],
        [60, '1:00'],
        [637, '10:37'],
        [3600, '1:00:00'],
        [3757, '1:02:37'],
    ])('%i s → %s', (input, expected) => {
        expect(formatClock(input)).toBe(expected);
    });

    it('arrondit et borne à zéro', () => {
        expect(formatClock(14.6)).toBe('0:15');
        expect(formatClock(-5)).toBe('0:00');
    });
});

describe('formatDurationShort', () => {
    it.each([
        [0, '0 s'],
        [45, '45 s'],
        [60, '1 min'],
        [719, '11 min'],
        [3600, '1 h'],
        [13200, '3 h 40'],
        [3900, '1 h 05'],
    ])('%i s → %s', (input, expected) => {
        expect(formatDurationShort(input)).toBe(expected);
    });

    it('borne à zéro', () => {
        expect(formatDurationShort(-30)).toBe('0 s');
    });
});

describe('formatSeconds', () => {
    it.each([
        [20, '20 s'],
        [60, '1 min'],
        [90, '1 min 30'],
        [125, '2 min 05'],
    ])('%i s → %s', (input, expected) => {
        expect(formatSeconds(input)).toBe(expected);
    });

    it('arrondit et borne à zéro', () => {
        expect(formatSeconds(59.6)).toBe('1 min');
        expect(formatSeconds(-1)).toBe('0 s');
    });
});
