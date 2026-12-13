import { MetricType } from '../types/enums';

/** Une étape d'exercice jouée, telle qu'enregistrée dans une séance (avec le nombre de tours de la séance). */
export interface PlayedExerciseStep {
    exerciseName: string | null;
    sets: number | null;
    reps: number | null;
    durationSeconds: number | null;
    rounds: number;
}

export interface ExerciseDayTotal {
    exerciseName: string;
    metricType: MetricType;
    /** Répétitions totales, ou secondes totales pour un exercice chronométré. */
    total: number;
    /** Détail par valeur, dans l'ordre d'apparition : 10 séries de 12, 5 séries de 15… */
    breakdown: { sets: number; value: number }[];
}

// Totaux par exercice d'une journée : séries × valeur × tours, toutes séances confondues.
// Ex. 5 × 12 pompes + 5 × 15 pompes = 135 pompes.
export function computeExerciseDayTotals(steps: PlayedExerciseStep[]): ExerciseDayTotal[] {
    const totals = new Map<string, ExerciseDayTotal>();

    for (const step of steps) {
        if (!step.exerciseName) continue;
        const isReps = step.reps !== null;
        const value = isReps ? step.reps : step.durationSeconds;
        if (value === null || value <= 0) continue;

        const metricType = isReps ? MetricType.REPS : MetricType.TIME;
        const sets = Math.max(1, step.sets ?? 1) * Math.max(1, step.rounds);
        const key = `${metricType}:${step.exerciseName}`;

        let entry = totals.get(key);
        if (!entry) {
            entry = { exerciseName: step.exerciseName, metricType, total: 0, breakdown: [] };
            totals.set(key, entry);
        }
        entry.total += sets * value;
        const same = entry.breakdown.find((part) => part.value === value);
        if (same) same.sets += sets;
        else entry.breakdown.push({ sets, value });
    }

    return [...totals.values()];
}
