import { buildPlayerSequence, buildRoundActions, PlayerAction } from '../programSequence';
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
        restAfterSetSeconds: 0,
        restAfterExerciseSeconds: 0,
        exerciseName: 'Exercice',
        exerciseMetricType: MetricType.REPS,
        mediaPath: null,
        mediaType: null,
        ...overrides,
    };
}

/** Résumé compact d'une séquence : « Pompes#1 », « rest:set:30 »… */
function summarize(actions: PlayerAction[]): string[] {
    return actions.map((a) =>
        a.kind === 'exercise-set' ? `${a.step.exerciseName}#${a.setIndex + 1}` : `rest:${a.restKind}:${a.durationSeconds}`
    );
}

const pompes = makeStep({ id: 'a', exerciseName: 'Pompes', sets: 3, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 });
const squats = makeStep({ id: 'b', exerciseName: 'Squats', sets: 2, restAfterSetSeconds: 20, restAfterExerciseSeconds: 45 });

describe('buildRoundActions', () => {
    it('enchaîne séries, repos entre séries et repos entre exercices', () => {
        expect(summarize(buildRoundActions([pompes, squats], 1))).toEqual([
            'Pompes#1', 'rest:set:30', 'Pompes#2', 'rest:set:30', 'Pompes#3',
            'rest:exercise:60',
            'Squats#1', 'rest:set:20', 'Squats#2',
        ]);
    });

    it("n'ajoute pas de repos d'exercice après le dernier exercice du tour", () => {
        const actions = buildRoundActions([pompes, squats], 1);
        expect(actions[actions.length - 1]).toMatchObject({ kind: 'exercise-set', setIndex: 1 });
    });

    it('ignore les repos à 0 seconde', () => {
        const step = makeStep({ exerciseName: 'Gainage', sets: 2, restAfterSetSeconds: 0, restAfterExerciseSeconds: 0 });
        expect(summarize(buildRoundActions([step, squats], 1))).toEqual(['Gainage#1', 'Gainage#2', 'Squats#1', 'rest:set:20', 'Squats#2']);
    });

    it('considère une série unique quand sets est null', () => {
        expect(summarize(buildRoundActions([makeStep({ sets: null })], 1))).toEqual(['Exercice#1']);
    });

    it('renseigne la position, le total et le tour', () => {
        const actions = buildRoundActions([pompes, squats], 4);
        expect(actions[0]).toMatchObject({ round: 4, exerciseIndex: 1, totalExercises: 2, totalSets: 3 });
        expect(actions.find((a) => a.kind === 'exercise-set' && a.step.id === 'b')).toMatchObject({ exerciseIndex: 2, totalSets: 2 });
        expect(actions.every((a) => a.round === 4)).toBe(true);
    });

    it("annonce l'exercice suivant pendant les repos", () => {
        const rests = buildRoundActions([pompes, squats], 1).filter((a) => a.kind === 'rest');
        expect(rests.map((a) => a.kind === 'rest' && [a.restKind, a.nextExerciseName])).toEqual([
            ['set', 'Pompes'], ['set', 'Pompes'], ['exercise', 'Squats'], ['set', 'Squats'],
        ]);
    });

    it('renvoie une liste vide sans étape', () => {
        expect(buildRoundActions([], 1)).toEqual([]);
    });
});

describe('buildPlayerSequence', () => {
    it('répète les tours avec un repos entre tours, sauf après le dernier', () => {
        const a = makeStep({ exerciseName: 'A' });
        const b = makeStep({ exerciseName: 'B', restAfterExerciseSeconds: 10 });
        const sequence = buildPlayerSequence([b, a], 3, 90);
        expect(summarize(sequence)).toEqual([
            'B#1', 'rest:exercise:10', 'A#1', 'rest:round:90',
            'B#1', 'rest:exercise:10', 'A#1', 'rest:round:90',
            'B#1', 'rest:exercise:10', 'A#1',
        ]);
    });

    it('annonce le premier exercice pendant le repos entre tours', () => {
        const sequence = buildPlayerSequence([pompes, squats], 2, 120);
        const roundRest = sequence.find((a) => a.kind === 'rest' && a.restKind === 'round');
        expect(roundRest).toMatchObject({ nextExerciseName: 'Pompes', round: 1, durationSeconds: 120 });
    });

    it('omet le repos entre tours quand il vaut 0', () => {
        const sequence = buildPlayerSequence([makeStep()], 3, 0);
        expect(summarize(sequence)).toEqual(['Exercice#1', 'Exercice#1', 'Exercice#1']);
    });

    it('numérote les tours', () => {
        const sequence = buildPlayerSequence([makeStep()], 3, 0);
        expect(sequence.map((a) => a.round)).toEqual([1, 2, 3]);
    });

    it('est cohérent avec buildRoundActions pour un tour bonus', () => {
        const sequence = buildPlayerSequence([pompes, squats], 2, 60);
        const bonus = buildRoundActions([pompes, squats], 3);
        expect(bonus.every((a) => a.round === 3)).toBe(true);
        expect(summarize(bonus)).toEqual(summarize(sequence.filter((a) => a.round === 2)));
    });
});
