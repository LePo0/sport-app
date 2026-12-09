import { computeWeekStreak, toDateKey } from '../weekStreak';

// Dates construites en heure locale, comme la clé SQLite ('localtime').
// Repères : lundi 1er janvier 2024, lundi 25 mars 2024 (passage à l'heure d'été en France le 31).
const wednesday = new Date(2024, 0, 3, 9, 30);

describe('toDateKey', () => {
    it('formate en AAAA-MM-JJ avec zéros', () => {
        expect(toDateKey(new Date(2024, 0, 7))).toBe('2024-01-07');
        expect(toDateKey(new Date(2023, 11, 25))).toBe('2023-12-25');
    });
});

describe('computeWeekStreak', () => {
    it('vaut 0 sans aucune séance', () => {
        expect(computeWeekStreak([], wednesday)).toBe(0);
    });

    it('compte la semaine en cours', () => {
        expect(computeWeekStreak(['2024-01-01'], wednesday)).toBe(1);
    });

    it('compte les semaines consécutives, à travers le changement d\'année', () => {
        expect(computeWeekStreak(['2024-01-01', '2023-12-25', '2023-12-18'], wednesday)).toBe(3);
    });

    it("ne casse pas la série si la semaine en cours n'a pas encore de séance", () => {
        expect(computeWeekStreak(['2023-12-25', '2023-12-18'], wednesday)).toBe(2);
    });

    it("s'arrête à la première semaine manquante", () => {
        expect(computeWeekStreak(['2024-01-01', '2023-12-25', '2023-12-11', '2023-12-04'], wednesday)).toBe(2);
    });

    it('vaut 0 si la semaine précédente est vide aussi', () => {
        expect(computeWeekStreak(['2023-12-18', '2023-12-11'], wednesday)).toBe(0);
    });

    it('ignore les semaines futures', () => {
        expect(computeWeekStreak(['2024-01-08', '2024-01-01'], wednesday)).toBe(1);
    });

    it('rattache le dimanche à la semaine commencée le lundi précédent', () => {
        const sunday = new Date(2024, 0, 7, 23, 59);
        expect(computeWeekStreak(['2024-01-01'], sunday)).toBe(1);
    });

    it('rattache le lundi à sa propre semaine', () => {
        const monday = new Date(2024, 0, 8, 0, 5);
        expect(computeWeekStreak(['2024-01-08', '2024-01-01'], monday)).toBe(2);
        expect(computeWeekStreak(['2024-01-01'], monday)).toBe(1);
    });

    it("traverse le passage à l'heure d'été sans perdre de semaine", () => {
        const after = new Date(2024, 3, 3, 8, 0); // mercredi 3 avril
        expect(computeWeekStreak(['2024-04-01', '2024-03-25', '2024-03-18'], after)).toBe(3);
    });

    it('accepte des doublons', () => {
        expect(computeWeekStreak(['2024-01-01', '2024-01-01'], wednesday)).toBe(1);
    });
});
