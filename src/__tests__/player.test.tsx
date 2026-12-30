import React from 'react';
import { BackHandler, Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import ProgramsLayout from '../app/programs/_layout';
import ProgramPlayerScreen from '../app/programs/play/[id]';
import { getProgramById } from '../db/queries/programDao';
import { getStepsForProgram } from '../db/queries/programStepDao';
import { createSession } from '../db/queries/sessionDao';
import { MetricType } from '../types/enums';
import { StepWithExercise } from '../types/program';
import { makeStep } from '../test-utils/factories';
import { cancelRestAlarms, scheduleRestAlarms } from '../services/restAlarm';
import { getPlayerSettings } from '../db/queries/profileDao';

// Les DAO ouvrent la base SQLite native : on les remplace entièrement
jest.mock('../db/queries/programDao', () => ({ getProgramById: jest.fn() }));
jest.mock('../db/queries/programStepDao', () => ({ getStepsForProgram: jest.fn() }));
jest.mock('../db/queries/sessionDao', () => ({ createSession: jest.fn() }));
jest.mock('../db/queries/profileDao', () => ({
    getPlayerSettings: jest.fn(async () => ({ restAlarmSound: true, breathingGuide: true })),
}));
jest.mock('expo-audio', () => ({
    useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), loop: false }),
}));
jest.mock('../components/ExerciseMedia', () => ({ ExerciseMedia: () => null }));
jest.mock('../services/restAlarm', () => ({
    prepareRestAlarms: jest.fn(async () => true),
    scheduleRestAlarms: jest.fn(async () => ['fin', 'relance']),
    cancelRestAlarms: jest.fn(async () => undefined),
}));

const mockScheduleRestAlarms = jest.mocked(scheduleRestAlarms);
const mockCancelRestAlarms = jest.mocked(cancelRestAlarms);

const mockGetProgramById = jest.mocked(getProgramById);
const mockGetSteps = jest.mocked(getStepsForProgram);
const mockCreateSession = jest.mocked(createSession);

function givenProgram(steps: StepWithExercise[], { rounds = 1, restBetweenRoundsSeconds = 0 } = {}) {
    mockGetProgramById.mockResolvedValue({ id: 'p1', name: 'Haut du corps', rounds, restBetweenRoundsSeconds, createdAt: 0 });
    mockGetSteps.mockResolvedValue(steps);
}

// La liste sert d'écran précédent : le lecteur est poussé dessus, comme dans l'app
function renderPlayer() {
    return renderRouter(
        {
            'programs/_layout': ProgramsLayout,
            'programs/index': () => <Text>Liste des programmes</Text>,
            'programs/[id]': () => <Text>Éditeur</Text>,
            'programs/play/[id]': ProgramPlayerScreen,
        },
        { initialUrl: '/programs' }
    );
}

async function openPlayer() {
    const router = await renderPlayer();
    await testRouter.push('/programs/play/p1');
    await screen.findByText('Haut du corps · Tour 1/1', { exact: false });
    return router;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockCreateSession.mockResolvedValue(undefined as never);
});

afterEach(() => {
    jest.useRealTimers();
});

describe('Lecteur de séance', () => {
    it('affiche le premier exercice avec ses répétitions', async () => {
        givenProgram([makeStep({ exerciseName: 'Pompes', reps: 12, sets: 3 })]);
        await openPlayer();
        expect(screen.getByText('Pompes')).toBeOnTheScreen();
        expect(screen.getByText('12')).toBeOnTheScreen();
        expect(screen.getByText('répétitions · série 1 sur 3')).toBeOnTheScreen();
    });

    it('affiche un chronomètre pendant une série en répétitions, remis à zéro à chaque série', async () => {
        givenProgram([makeStep({ exerciseName: 'Pompes', reps: 12, sets: 2, restAfterSetSeconds: 0 })]);
        await openPlayer();

        expect(screen.getByLabelText('Chronomètre 0:00')).toBeOnTheScreen();
        await act(() => jest.advanceTimersByTime(23000));
        expect(screen.getByLabelText('Chronomètre 0:23')).toBeOnTheScreen();

        await press('Suivant');
        await press('Passer');
        expect(screen.getByText('répétitions · série 2 sur 2')).toBeOnTheScreen();
        expect(screen.getByLabelText('Chronomètre 0:00')).toBeOnTheScreen();
    });

    it("n'affiche pas de chronomètre pour un exercice chronométré", async () => {
        givenProgram([makeStep({ exerciseName: 'Gainage', exerciseMetricType: MetricType.TIME, reps: null, durationSeconds: 30 })]);
        await openPlayer();
        expect(screen.queryByLabelText(/Chronomètre/)).toBeNull();
    });

    it('enchaîne repos entre séries, placement puis série suivante', async () => {
        givenProgram([makeStep({ exerciseName: 'Pompes', sets: 2, restAfterSetSeconds: 20 })]);
        await openPlayer();

        await press('Suivant');
        expect(screen.getByLabelText('Repos, 20 secondes restantes')).toBeOnTheScreen();
        await act(() => jest.advanceTimersByTime(5000));
        expect(screen.getByLabelText('Repos, 15 secondes restantes')).toBeOnTheScreen();

        await press('Passer le repos');
        expect(screen.getByLabelText('Placement, 10 secondes restantes')).toBeOnTheScreen();

        // Le placement se termine seul au bout de 10 s
        await act(() => jest.advanceTimersByTime(10000));
        expect(screen.getByText('répétitions · série 2 sur 2')).toBeOnTheScreen();
    });

    describe('repos hors de l’app', () => {
        const pompes = () => makeStep({ exerciseName: 'Pompes', sets: 3, restAfterSetSeconds: 60 });

        it('programme la fin du repos avec l’exercice qui suit', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            const before = Date.now();
            await press('Suivant');

            expect(mockScheduleRestAlarms).toHaveBeenCalledTimes(1);
            expect(mockScheduleRestAlarms).toHaveBeenCalledWith({
                endsAt: before + 60_000,
                upNext: 'Pompes · série 2 sur 3',
                sound: true,
            });
        });

        it('respecte le son coupé dans le profil', async () => {
            jest.mocked(getPlayerSettings).mockResolvedValueOnce({ restAlarmSound: false, breathingGuide: true });
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            expect(mockScheduleRestAlarms).toHaveBeenCalledWith(expect.objectContaining({ sound: false }));
        });

        it('annule les alarmes quand on passe le repos', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            await press('Passer le repos');
            await act(async () => {});

            expect(mockCancelRestAlarms).toHaveBeenCalledWith(['fin', 'relance']);
        });

        it('annule les alarmes quand on quitte la séance pendant le repos', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            await press('Quitter la séance');
            await press('Quitter');
            await act(async () => {});

            expect(mockCancelRestAlarms).toHaveBeenCalledWith(['fin', 'relance']);
        });

        it('garde un décompte juste après un passage en arrière-plan', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            // Arrière-plan : l'heure avance mais aucun tic n'est exécuté
            jest.setSystemTime(Date.now() + 45_000);
            await act(() => jest.advanceTimersByTime(250));

            expect(screen.getByLabelText('Repos, 15 secondes restantes')).toBeOnTheScreen();
        });

        it('ne programme rien pour un repos nul', async () => {
            givenProgram([makeStep({ exerciseName: 'Pompes', sets: 2, restAfterSetSeconds: 0 })]);
            await openPlayer();

            await press('Suivant');
            expect(mockScheduleRestAlarms).not.toHaveBeenCalled();
        });
    });

    describe('guide de respiration', () => {
        const pompes = () => makeStep({ exerciseName: 'Pompes', sets: 2, restAfterSetSeconds: 30 });

        it('rythme le repos : inspire 4 s, expire 6 s', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            expect(screen.getByText('Inspire…', { includeHiddenElements: true })).toBeTruthy();
            await act(() => jest.advanceTimersByTime(4_000));
            expect(screen.getByText('Expire…', { includeHiddenElements: true })).toBeTruthy();
            await act(() => jest.advanceTimersByTime(6_000));
            expect(screen.getByText('Inspire…', { includeHiddenElements: true })).toBeTruthy();
        });

        it('s’arrête une fois le repos dépassé', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            await act(() => jest.advanceTimersByTime(40_000));
            expect(screen.getByLabelText('Repos dépassé de 10 secondes')).toBeOnTheScreen();
            expect(screen.queryByText(/Inspire…|Expire…/, { includeHiddenElements: true })).toBeNull();
        });

        it('n’apparaît pas pendant le placement', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            await press('Passer le repos');
            expect(screen.queryByText(/Inspire…|Expire…/, { includeHiddenElements: true })).toBeNull();
        });

        it('respecte la désactivation dans le profil', async () => {
            jest.mocked(getPlayerSettings).mockResolvedValueOnce({ restAlarmSound: true, breathingGuide: false });
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            expect(screen.queryByText(/Inspire…|Expire…/, { includeHiddenElements: true })).toBeNull();
        });
    });

    describe('repos dépassé', () => {
        // 2 séries de pompes, 20 s de repos entre les deux
        const pompes = () => makeStep({ exerciseName: 'Pompes', sets: 2, restAfterSetSeconds: 20 });

        async function restThenWait(extraMs: number) {
            await press('Suivant');
            await act(() => jest.advanceTimersByTime(20_000 + extraMs));
        }

        // Reprend la série, la termine et enregistre ; renvoie le dépassement enregistré
        async function resumeFinishAndSave(resumeLabel: string) {
            await press(resumeLabel);
            await press('Passer');
            await press('Suivant');
            await press('Enregistrer la séance');
            await act(async () => {});
            return mockCreateSession.mock.calls[0][7];
        }

        it('fait défiler le temps dépassé une fois le repos fini', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await restThenWait(47_000);

            expect(screen.getByLabelText('Repos dépassé de 47 secondes')).toBeOnTheScreen();
            expect(screen.getByText('+0:47')).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Reprendre la séance' })).toBeOnTheScreen();
        });

        it('compte aussi le temps passé hors de l’app', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            jest.setSystemTime(Date.now() + 20_000 + 90_000);
            await act(() => jest.advanceTimersByTime(250));

            expect(screen.getByLabelText('Repos dépassé de 90 secondes')).toBeOnTheScreen();
        });

        it('enregistre le dépassement et l’affiche en fin de séance', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await restThenWait(40_000);
            await press('Reprendre la séance');
            await press('Passer');
            await press('Suivant');

            expect(screen.getByText('Repos dépassés de 40 s au total')).toBeOnTheScreen();
            await press('Enregistrer la séance');
            await act(async () => {});
            expect(mockCreateSession.mock.calls[0][7]).toBe(40);
        });

        it('tolère quelques secondes pour revenir appuyer', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await restThenWait(4_000);
            expect(await resumeFinishAndSave('Reprendre la séance')).toBe(0);
        });

        it('félicite quand tous les repos sont respectés', async () => {
            givenProgram([pompes()]);
            await openPlayer();

            await press('Suivant');
            await act(() => jest.advanceTimersByTime(10_000));
            await press('Passer le repos');
            await press('Passer');
            await press('Suivant');

            expect(screen.getByText('Tous les repos respectés')).toBeOnTheScreen();
        });
    });

    it('décompte un exercice au temps', async () => {
        givenProgram([makeStep({ exerciseName: 'Gainage', exerciseMetricType: MetricType.TIME, reps: null, durationSeconds: 45 })]);
        await openPlayer();
        expect(screen.getByText('0:45')).toBeOnTheScreen();
        await act(() => jest.advanceTimersByTime(3000));
        expect(screen.getByText('0:42')).toBeOnTheScreen();
        // Chiffres de largeur fixe : le chrono ne se décale pas d'une seconde à l'autre
        expect(screen.getByText('0:42')).toHaveStyle({ fontVariant: ['tabular-nums'] });
    });

    describe('fin de séance', () => {
        async function finishSession() {
            givenProgram([makeStep({ exerciseName: 'Pompes', reps: 12 })]);
            const router = await openPlayer();
            await act(() => jest.advanceTimersByTime(90_000));
            await press('Suivant');
            return router;
        }

        it('affiche les stats et enregistre la séance avec un instantané des étapes', async () => {
            const router = await finishSession();
            expect(screen.getByText('exercices joués')).toBeOnTheScreen();
            expect(screen.getByText('1:30')).toBeOnTheScreen(); // chrono global révélé à la fin

            await press('Enregistrer la séance');
            await act(async () => {});

            expect(mockCreateSession).toHaveBeenCalledTimes(1);
            const [programId, programName, , elapsed, rounds, rest, steps] = mockCreateSession.mock.calls[0];
            expect({ programId, programName, elapsed, rounds, rest }).toEqual({
                programId: 'p1',
                programName: 'Haut du corps',
                elapsed: 90,
                rounds: 1,
                rest: 0,
            });
            expect(steps).toEqual([expect.objectContaining({ exerciseName: 'Pompes', reps: 12, orderIndex: 0 })]);
            expect(router.getPathname()).toBe('/programs');
        });

        it("garde le temps total affiché pendant l'enregistrement", async () => {
            let endSave!: () => void;
            mockCreateSession.mockReturnValue(new Promise<void>((resolve) => { endSave = resolve; }) as never);
            await finishSession();
            await act(() => jest.advanceTimersByTime(8000));

            // fireEvent attendrait la fin de l'enregistrement : on veut voir l'écran pendant qu'il dure
            const save = screen.getByRole('button', { name: 'Enregistrer la séance' });
            await act(() => { save.props.onClick({ stopPropagation: () => {} }); });
            expect(mockCreateSession.mock.calls[0][3]).toBe(90);
            expect(screen.getByText('1:30')).toBeOnTheScreen();

            await act(async () => endSave());
        });

        it('ajoute un tour bonus et le compte dans les tours enregistrés', async () => {
            await finishSession();
            await press('Faire un tour bonus');
            expect(screen.getByText('Haut du corps · Tour 2/2')).toBeOnTheScreen();
            expect(screen.getByText('Pompes')).toBeOnTheScreen();

            await press('Suivant');
            await press('Enregistrer la séance');
            await act(async () => {});
            expect(mockCreateSession.mock.calls[0][4]).toBe(2);
        });
    });

    describe('quitter', () => {
        it('demande confirmation et permet de continuer', async () => {
            givenProgram([makeStep({ exerciseName: 'Pompes' })]);
            const router = await openPlayer();

            await press('Quitter la séance');
            expect(screen.getByRole('header', { name: 'Quitter la séance ?' })).toBeOnTheScreen();
            await press('Annuler');

            expect(screen.queryByRole('header', { name: 'Quitter la séance ?' })).toBeNull();
            expect(router.getPathname()).toBe('/programs/play/p1');
        });

        it("revient en arrière sans rien enregistrer", async () => {
            givenProgram([makeStep({ exerciseName: 'Pompes' })]);
            const router = await openPlayer();

            await press('Quitter la séance');
            await press('Quitter');

            expect(router.getPathname()).toBe('/programs');
            expect(mockCreateSession).not.toHaveBeenCalled();
        });

        it('intercepte le bouton retour Android pour afficher la confirmation', async () => {
            const addListener = jest.spyOn(BackHandler, 'addEventListener');
            givenProgram([makeStep({ exerciseName: 'Pompes' })]);
            const router = await openPlayer();

            const call = addListener.mock.calls.findLast(([event]) => event === 'hardwareBackPress');
            expect(call).toBeDefined();
            let consumed: boolean | null | undefined;
            await act(() => {
                consumed = call![1]({ type: 'hardwareBackPress', timeStamp: Date.now() });
            });

            expect(consumed).toBe(true);
            expect(screen.getByRole('header', { name: 'Quitter la séance ?' })).toBeOnTheScreen();
            expect(router.getPathname()).toBe('/programs/play/p1');
        });
    });

    it('signale un programme sans étape', async () => {
        givenProgram([]);
        await renderPlayer();
        await testRouter.push('/programs/play/p1');
        expect(await screen.findByText('Ce programme ne contient aucune étape.')).toBeOnTheScreen();
    });
});
