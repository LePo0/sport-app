import { computeExerciseDayTotals, PlayedExerciseStep } from '../dailyTotals';
import { MetricType } from '../../types/enums';

const step = (overrides: Partial<PlayedExerciseStep>): PlayedExerciseStep => ({
    exerciseName: 'Pompes',
    sets: 1,
    reps: null,
    durationSeconds: null,
    rounds: 1,
    ...overrides,
});

describe('computeExerciseDayTotals', () => {
    it('additionne les répétitions de toutes les séries d’un même exercice', () => {
        const totals = computeExerciseDayTotals([
            step({ sets: 5, reps: 12 }),
            step({ sets: 5, reps: 15 }),
        ]);
        expect(totals).toEqual([
            {
                exerciseName: 'Pompes',
                metricType: MetricType.REPS,
                total: 135,
                breakdown: [{ sets: 5, value: 12 }, { sets: 5, value: 15 }],
            },
        ]);
    });

    it('multiplie par le nombre de tours et regroupe les séries identiques', () => {
        const totals = computeExerciseDayTotals([
            step({ sets: 3, reps: 10, rounds: 2 }),
            step({ sets: 4, reps: 10 }),
        ]);
        expect(totals[0].total).toBe(100);
        expect(totals[0].breakdown).toEqual([{ sets: 10, value: 10 }]);
    });

    it('cumule le temps des exercices chronométrés, séparément par exercice', () => {
        const totals = computeExerciseDayTotals([
            step({ exerciseName: 'Gainage', sets: 3, durationSeconds: 45 }),
            step({ exerciseName: 'Pompes', sets: 2, reps: 20 }),
            step({ exerciseName: 'Gainage', sets: 1, durationSeconds: 60, rounds: 2 }),
        ]);
        expect(totals.map((t) => [t.exerciseName, t.metricType, t.total])).toEqual([
            ['Gainage', MetricType.TIME, 255],
            ['Pompes', MetricType.REPS, 40],
        ]);
    });

    it('ignore les étapes sans exercice ni valeur', () => {
        expect(computeExerciseDayTotals([step({ exerciseName: null, reps: 10 }), step({})])).toEqual([]);
    });
});
