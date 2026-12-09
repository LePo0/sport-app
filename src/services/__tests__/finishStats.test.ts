import { computeFinishStats } from '../finishStats';
import { buildPlayerSequence, buildRoundActions } from '../programSequence';
import { StepWithExercise } from '../../types/program';
import { MetricType, StepType } from '../../types/enums';

function makeStep(overrides: Partial<StepWithExercise> = {}): StepWithExercise {
    return {
        id: 'step',
        programId: 'program',
        stepType: StepType.EXERCISE,
        exerciseId: 'exercise',
        orderIndex: 0,
        sets: 1,
        reps: 10,
        durationSeconds: null,
        restAfterSetSeconds: 30,
        restAfterExerciseSeconds: 60,
        exerciseName: 'Exercice',
        exerciseMetricType: MetricType.REPS,
        mediaPath: null,
        mediaType: null,
        ...overrides,
    };
}

const pompes = makeStep({ id: 'a', exerciseName: 'Pompes', sets: 3, reps: 12 });
const squats = makeStep({ id: 'b', exerciseName: 'Squats', sets: 2, reps: 15 });
const gainage = makeStep({
    id: 'c',
    exerciseName: 'Gainage',
    sets: 2,
    reps: null,
    durationSeconds: 45,
    exerciseMetricType: MetricType.TIME,
});

describe('computeFinishStats', () => {
    it('reprend le nombre de tours fourni', () => {
        expect(computeFinishStats(buildPlayerSequence([pompes], 2, 0), 2).rounds).toBe(2);
    });

    it('compte un exercice par tour, quel que soit le nombre de séries', () => {
        const sequence = buildPlayerSequence([pompes, squats, gainage], 3, 90);
        expect(computeFinishStats(sequence, 3).exercisesPlayed).toBe(9);
    });

    it('additionne les répétitions de chaque série', () => {
        // 3 × 12 + 2 × 15 = 66 par tour
        const sequence = buildPlayerSequence([pompes, squats], 2, 90);
        expect(computeFinishStats(sequence, 2).totalReps).toBe(132);
    });

    it('ignore les exercices au temps dans le total de répétitions', () => {
        // reps renseigné par erreur sur un exercice au temps : ne doit pas compter
        const timedWithReps = { ...gainage, reps: 99 };
        const sequence = buildPlayerSequence([pompes, timedWithReps], 1, 0);
        expect(computeFinishStats(sequence, 1)).toEqual({ rounds: 1, exercisesPlayed: 2, totalReps: 36 });
    });

    it('compte 0 répétition quand reps est vide', () => {
        const sequence = buildPlayerSequence([makeStep({ reps: null, sets: 4 })], 1, 0);
        expect(computeFinishStats(sequence, 1).totalReps).toBe(0);
    });

    it('inclut les tours bonus ajoutés à la séquence', () => {
        const sequence = [...buildPlayerSequence([pompes, squats], 2, 90), ...buildRoundActions([pompes, squats], 3)];
        expect(computeFinishStats(sequence, 3)).toEqual({ rounds: 3, exercisesPlayed: 6, totalReps: 198 });
    });

    it('renvoie des zéros pour une séquence vide', () => {
        expect(computeFinishStats([], 0)).toEqual({ rounds: 0, exercisesPlayed: 0, totalReps: 0 });
    });
});
