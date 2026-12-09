import { calculateBmi, getBmiCategory } from '../bmi';

describe('calculateBmi', () => {
    it('calcule poids / taille² arrondi au dixième', () => {
        expect(calculateBmi(180, 75)).toBe(23.1);
        expect(calculateBmi(165, 58.5)).toBe(21.5);
        expect(calculateBmi(200, 100)).toBe(25);
    });
});

describe('getBmiCategory', () => {
    it.each([
        [16, 'Insuffisance pondérale'],
        [18.4, 'Insuffisance pondérale'],
        [18.5, 'Poids normal'],
        [24.9, 'Poids normal'],
        [25, 'Surpoids'],
        [29.9, 'Surpoids'],
        [30, 'Obésité'],
        [42, 'Obésité'],
    ])('IMC %f → %s', (bmi, expected) => {
        expect(getBmiCategory(bmi)).toBe(expected);
    });
});
