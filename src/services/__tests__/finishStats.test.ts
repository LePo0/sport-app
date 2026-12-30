import { computeFinishStats } from '../finishStats';
import { buildPlayerSequence, buildRoundActions } from '../programSequence';
import { MetricType } from '../../types/enums';
import { makeStep } from '../../test-utils/factories';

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
        expect(computeFinishStats(sequence, 1)).toEqual({ rounds: 1, exercisesPlayed: 2, totalReps: 36, rests: 0 });
    });

    it('compte 0 répétition quand reps est vide', () => {
        const sequence = buildPlayerSequence([makeStep({ reps: null, sets: 4 })], 1, 0);
        expect(computeFinishStats(sequence, 1).totalReps).toBe(0);
    });

    it('inclut les tours bonus ajoutés à la séquence', () => {
        const sequence = [...buildPlayerSequence([pompes, squats], 2, 90), ...buildRoundActions([pompes, squats], 3)];
        expect(computeFinishStats(sequence, 3)).toEqual({ rounds: 3, exercisesPlayed: 6, totalReps: 198, rests: 1 });
    });

    it('compte les repos entre séries, exercices et tours', () => {
        const withRests = [
            { ...pompes, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 },
            { ...squats, restAfterSetSeconds: 30 },
        ];
        // Par tour : 2 entre séries de pompes, 1 après les pompes, 1 entre séries de squats ; + 1 entre les 2 tours
        expect(computeFinishStats(buildPlayerSequence(withRests, 2, 90), 2).rests).toBe(9);
    });

    it('renvoie des zéros pour une séquence vide', () => {
        expect(computeFinishStats([], 0)).toEqual({ rounds: 0, exercisesPlayed: 0, totalReps: 0, rests: 0 });
    });
});
