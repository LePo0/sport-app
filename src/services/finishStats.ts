import { MetricType } from '../types/enums';
import { PlayerAction } from './programSequence';

export interface FinishStats {
    rounds: number;
    /** Passages d'exercice (un par exercice et par tour, quel que soit le nombre de séries). */
    exercisesPlayed: number;
    /** Somme des répétitions de toutes les séries ; les exercices au temps ne comptent pas. */
    totalReps: number;
    /** Repos joués (entre séries, exercices et tours). */
    rests: number;
}

// Stats de fin calculées depuis la séquence jouée (pas de nouvelle table)
export function computeFinishStats(sequence: PlayerAction[], rounds: number): FinishStats {
    let exercisesPlayed = 0;
    let totalReps = 0;
    let rests = 0;

    for (const action of sequence) {
        if (action.kind === 'rest') rests += 1;
        if (action.kind !== 'exercise-set') continue;
        if (action.setIndex === 0) exercisesPlayed += 1;
        if (action.step.exerciseMetricType === MetricType.REPS) totalReps += action.step.reps ?? 0;
    }

    return { rounds, exercisesPlayed, totalReps, rests };
}
