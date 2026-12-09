import { StepWithExercise } from '../types/program';
import { MetricType, StepType } from '../types/enums';

/** Étape d'exercice par défaut : 1 série de 10 répétitions, sans repos. */
export function makeStep(overrides: Partial<StepWithExercise> = {}): StepWithExercise {
    return {
        id: 'step',
        programId: 'program',
        stepType: StepType.EXERCISE,
        exerciseId: 'exercise',
        orderIndex: 0,
        sets: 1,
        reps: 10,
        durationSeconds: null,
        restAfterSetSeconds: 0,
        restAfterExerciseSeconds: 0,
        exerciseName: 'Exercice',
        exerciseMetricType: MetricType.REPS,
        mediaPath: null,
        mediaType: null,
        ...overrides,
    };
}
