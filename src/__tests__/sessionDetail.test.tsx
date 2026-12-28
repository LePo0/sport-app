import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import SessionsLayout from '../app/sessions/_layout';
import SessionDetailScreen from '../app/sessions/[id]';
import { getSessionDetail, getSessionSteps } from '../db/queries/sessionDao';
import { getStepsForProgram } from '../db/queries/programStepDao';
import { MetricType, StepType } from '../types/enums';
import { SessionStep } from '../types/session';
import { computeFinishStats } from '../services/finishStats';
import { buildPlayerSequence } from '../services/programSequence';
import { makeStep } from '../test-utils/factories';

jest.mock('../db/queries/sessionDao', () => ({ getSessionDetail: jest.fn(), getSessionSteps: jest.fn() }));
jest.mock('../db/queries/programStepDao', () => ({ getStepsForProgram: jest.fn() }));

const mockGetDetail = jest.mocked(getSessionDetail);
const mockGetSessionSteps = jest.mocked(getSessionSteps);
const mockGetProgramSteps = jest.mocked(getStepsForProgram);

type Detail = NonNullable<Awaited<ReturnType<typeof getSessionDetail>>>;

const session: Detail = {
    id: 's1',
    programId: 'p1',
    programName: 'Haut du corps',
    date: new Date(2024, 0, 10, 18, 30).getTime(),
    totalDurationSeconds: 1837,
    rounds: 3,
    restBetweenRoundsSeconds: 90,
    restOverrunSeconds: 0,
};

let nextId = 1;
function playedStep(overrides: Partial<SessionStep>): SessionStep {
    return {
        id: nextId++,
        sessionId: 's1',
        stepType: StepType.EXERCISE,
        exerciseName: 'Exercice',
        orderIndex: 0,
        sets: 1,
        reps: 10,
        durationSeconds: null,
        restAfterSetSeconds: 0,
        restAfterExerciseSeconds: 0,
        ...overrides,
    };
}

// Instantané enregistré en fin de séance
const played: SessionStep[] = [
    playedStep({ exerciseName: 'Pompes', orderIndex: 0, sets: 3, reps: 12, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 }),
    playedStep({ exerciseName: 'Gainage', orderIndex: 1, sets: 1, reps: null, durationSeconds: 45 }),
    playedStep({ exerciseName: 'Squats', orderIndex: 2, sets: 2, reps: 15, restAfterExerciseSeconds: 90 }),
];

function given({ detail = session as Detail | null, steps = played, current = [] as ReturnType<typeof makeStep>[] } = {}) {
    mockGetDetail.mockResolvedValue(detail);
    mockGetSessionSteps.mockResolvedValue(steps);
    mockGetProgramSteps.mockResolvedValue(current);
}

// Le détail est poussé depuis la liste des séances, comme dans l'app
async function openDetail() {
    const router = await renderRouter(
        {
            'sessions/_layout': SessionsLayout,
            'sessions/index': () => <Text>Calendrier</Text>,
            'sessions/[id]': SessionDetailScreen,
        },
        { initialUrl: '/sessions' }
    );
    await testRouter.push('/sessions/s1');
    await act(async () => {});
    return router;
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Détail de séance', () => {
    describe('en-tête', () => {
        it('affiche la date, l’heure, le programme et le repos entre tours', async () => {
            given();
            await openDetail();

            expect(screen.getByText('mercredi 10 janvier 2024 · 18:30')).toBeOnTheScreen();
            expect(screen.getByText('Haut du corps')).toBeOnTheScreen();
            expect(screen.getByText('Repos entre tours 1 min 30')).toBeOnTheScreen();
        });

        it('masque le repos entre tours quand il est nul', async () => {
            given({ detail: { ...session, restBetweenRoundsSeconds: 0 } });
            await openDetail();

            expect(screen.queryByText(/^Repos entre tours/)).toBeNull();
        });

        it('revient au calendrier avec le bouton retour', async () => {
            given();
            const router = await openDetail();

            await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
            expect(router.getPathname()).toBe('/sessions');
        });
    });

    describe('statistiques', () => {
        it('affiche la durée, les tours et les répétitions jouées', async () => {
            given();
            await openDetail();

            expect(screen.getByLabelText('30:37 durée')).toBeOnTheScreen();
            expect(screen.getByLabelText('3 tours')).toBeOnTheScreen();
            // (3 × 12 + 2 × 15) × 3 tours ; le gainage au temps ne compte pas
            expect(screen.getByLabelText('198 répétitions')).toBeOnTheScreen();
        });

        it('affiche le total des repos dépassés', async () => {
            given({ detail: { ...session, restOverrunSeconds: 252 } });
            await openDetail();

            expect(screen.getByText('Repos dépassés de 4 min 12 au total')).toBeOnTheScreen();
        });

        it('n’affiche rien sans repos dépassé (ni pour les séances d’avant la mesure)', async () => {
            given();
            await openDetail();

            expect(screen.queryByText(/Repos dépassés/)).toBeNull();
        });

        it('accorde « tour » au singulier', async () => {
            given({ detail: { ...session, rounds: 1 } });
            await openDetail();

            expect(screen.getByLabelText('1 tour')).toBeOnTheScreen();
            expect(screen.getByLabelText('66 répétitions')).toBeOnTheScreen();
        });

        it("compte les mêmes répétitions que l'écran de fin de séance", async () => {
            given();
            await openDetail();

            // Mêmes étapes, rejouées par le lecteur puis comptées par l'écran de fin
            const steps = played.map((step) =>
                makeStep({
                    exerciseName: step.exerciseName,
                    sets: step.sets,
                    reps: step.reps,
                    durationSeconds: step.durationSeconds,
                    exerciseMetricType: step.reps === null ? MetricType.TIME : MetricType.REPS,
                })
            );
            const { totalReps } = computeFinishStats(buildPlayerSequence(steps, session.rounds, 90), session.rounds);

            expect(screen.getByLabelText(`${totalReps} répétitions`)).toBeOnTheScreen();
        });
    });

    describe('séquence jouée', () => {
        it('liste les étapes numérotées avec leurs valeurs et détails', async () => {
            given();
            await openDetail();

            expect(screen.getByText('01')).toBeOnTheScreen();
            expect(screen.getByText('Pompes')).toBeOnTheScreen();
            expect(screen.getByText('12 rép.')).toBeOnTheScreen();
            expect(screen.getByText('3 séries · repos 30 s entre séries')).toBeOnTheScreen();
            expect(screen.getByText('Gainage')).toBeOnTheScreen();
            expect(screen.getByText('45 s')).toBeOnTheScreen();
            expect(screen.getByText('03')).toBeOnTheScreen();
            expect(screen.getByText('2 séries')).toBeOnTheScreen();
        });

        it("affiche le repos après exercice entre deux étapes, jamais après la dernière", async () => {
            given();
            await openDetail();

            expect(screen.getByText('Repos 1 min')).toBeOnTheScreen();
            // Gainage : pas de repos ; Squats : dernier exercice, ses 90 s ne s'affichent pas
            // (« Repos entre tours » de l'en-tête exclu)
            expect(screen.getAllByText(/^Repos \d/)).toHaveLength(1);
        });

        it('affiche les exercices supprimés et les anciennes pauses', async () => {
            given({
                steps: [
                    playedStep({ exerciseName: null, reps: 8 }),
                    playedStep({ stepType: StepType.REST, exerciseName: null, reps: null, durationSeconds: 20 }),
                ],
            });
            await openDetail();

            expect(screen.getByText('Exercice supprimé')).toBeOnTheScreen();
            expect(screen.getByText('Pause')).toBeOnTheScreen();
            expect(screen.getByText('20 s')).toBeOnTheScreen();
        });

        it('indique une séquence vide', async () => {
            given({ steps: [] });
            await openDetail();

            expect(screen.getByText('Aucune étape.')).toBeOnTheScreen();
            expect(screen.getByLabelText('0 répétitions')).toBeOnTheScreen();
        });
    });

    describe('structure actuelle du programme', () => {
        it('affiche la version actuelle du programme, distincte de la séquence jouée', async () => {
            given({
                current: [
                    makeStep({ id: 'c1', exerciseName: 'Pompes', sets: 4, reps: 20 }),
                    makeStep({ id: 'c2', exerciseName: 'Dips', reps: 10 }),
                ],
            });
            await openDetail();

            expect(mockGetProgramSteps).toHaveBeenCalledWith('p1');
            expect(screen.getByText('Version actuelle du programme, pas forcément celle jouée lors de cette séance.')).toBeOnTheScreen();
            expect(screen.getByRole('header', { name: 'Structure actuelle du programme' })).toBeOnTheScreen();
            expect(screen.getByText('Dips')).toBeOnTheScreen();
            expect(screen.getByText('20 rép.')).toBeOnTheScreen();
            expect(screen.getByText('4 séries')).toBeOnTheScreen();
            // La séquence jouée reste celle de l'instantané : Pompes y figure avec ses 12 rép.
            expect(screen.getAllByText('Pompes')).toHaveLength(2);
            expect(screen.getByText('12 rép.')).toBeOnTheScreen();
        });

        it('est masquée quand le programme n’a plus d’étape', async () => {
            given({ current: [] });
            await openDetail();

            expect(screen.queryByRole('header', { name: 'Structure actuelle du programme' })).toBeNull();
        });
    });

    it('signale une séance introuvable', async () => {
        given({ detail: null, steps: [] });
        await openDetail();

        expect(screen.getByText('Séance introuvable')).toBeOnTheScreen();
        expect(mockGetProgramSteps).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Retour' })).toBeOnTheScreen();
    });
});
