import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import SessionsLayout from '../app/sessions/_layout';
import SessionsScreen from '../app/sessions/index';
import {
    getCurrentMonthStats,
    getExerciseTotalsForDate,
    getSessionDates,
    getSessionsForDate,
    getWeekStreak,
    SessionForDateItem,
} from '../db/queries/sessionDao';
import { ExerciseDayTotal } from '../services/dailyTotals';
import { MetricType } from '../types/enums';

jest.mock('../db/queries/sessionDao', () => ({
    getSessionDates: jest.fn(),
    getCurrentMonthStats: jest.fn(),
    getWeekStreak: jest.fn(),
    getSessionsForDate: jest.fn(),
    getExerciseTotalsForDate: jest.fn(),
}));

const mockGetDates = jest.mocked(getSessionDates);
const mockGetMonthStats = jest.mocked(getCurrentMonthStats);
const mockGetStreak = jest.mocked(getWeekStreak);
const mockGetSessionsForDate = jest.mocked(getSessionsForDate);
const mockGetTotalsForDate = jest.mocked(getExerciseTotalsForDate);

const hautDuCorps: SessionForDateItem = {
    id: 's1',
    programId: 'p1',
    programName: 'Haut du corps',
    totalDurationSeconds: 1837,
    rounds: 3,
    exerciseCount: 4,
};
const jambes: SessionForDateItem = {
    id: 's2',
    programId: 'p2',
    programName: 'Jambes',
    totalDurationSeconds: 600,
    rounds: 1,
    exerciseCount: 1,
};

// Séances les 3 et 10 janvier 2024 (dates triées, comme getSessionDates)
function givenSessions({
    dates = ['2024-01-03', '2024-01-10'],
    byDate = { '2024-01-03': [jambes], '2024-01-10': [hautDuCorps] } as Record<string, SessionForDateItem[]>,
    month = { count: 2, totalSeconds: 2437 },
    streak = 2,
    totalsByDate = {} as Record<string, ExerciseDayTotal[]>,
} = {}) {
    mockGetTotalsForDate.mockImplementation(async (date) => totalsByDate[date] ?? []);
    mockGetDates.mockResolvedValue(dates);
    mockGetMonthStats.mockResolvedValue(month);
    mockGetStreak.mockResolvedValue(streak);
    mockGetSessionsForDate.mockImplementation(async (date) => byDate[date] ?? []);
}

function renderSessions() {
    return renderRouter(
        {
            'sessions/_layout': SessionsLayout,
            'sessions/index': SessionsScreen,
            'sessions/[id]': () => <Text>Détail de séance</Text>,
        },
        { initialUrl: '/sessions' }
    );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const pressDay = press;
const flush = () => act(async () => {});

// Attend la fin du chargement (stats, calendrier, séances du jour sélectionné)
async function openSessions() {
    const router = await renderSessions();
    await screen.findByText('ce mois-ci');
    await flush();
    return router;
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Séances', () => {
    describe('statistiques', () => {
        it('affiche le nombre de séances, la série et la durée du mois', async () => {
            givenSessions();
            await openSessions();

            expect(screen.getByLabelText('2 ce mois-ci')).toBeOnTheScreen();
            expect(screen.getByLabelText("2 semaines d'affilée")).toBeOnTheScreen();
            expect(screen.getByLabelText('40 min au total ce mois')).toBeOnTheScreen();
        });

        it('accorde « semaine » au singulier', async () => {
            givenSessions({ streak: 1, month: { count: 5, totalSeconds: 0 } });
            await openSessions();

            expect(screen.getByLabelText("1 semaine d'affilée")).toBeOnTheScreen();
        });
    });

    describe('calendrier', () => {
        it('sélectionne par défaut le dernier jour avec une séance', async () => {
            givenSessions();
            await openSessions();

            expect(screen.getByText('mercredi 10 janvier')).toBeOnTheScreen();
            expect(mockGetSessionsForDate).toHaveBeenCalledWith('2024-01-10');
            // Mois affiché : celui du jour sélectionné
            expect(screen.getByRole('header', { name: 'Janvier 2024' })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: '10, séance', selected: true })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: '3, séance', selected: false })).toBeOnTheScreen();
        });

        it('annonce le mois et change de mois avec des boutons nommés', async () => {
            givenSessions();
            await openSessions();

            await press('Mois suivant');
            expect(screen.getByRole('header', { name: 'Février 2024' })).toBeOnTheScreen();
            expect(screen.queryByRole('button', { name: '10, séance' })).toBeNull();

            await press('Mois précédent');
            await press('Mois précédent');
            expect(screen.getByRole('header', { name: 'Décembre 2023' })).toBeOnTheScreen();

            await press('Mois suivant');
            expect(screen.getByRole('button', { name: '10, séance' })).toBeOnTheScreen();
        });

        it('masque les initiales des jours aux lecteurs d’écran', async () => {
            givenSessions();
            await openSessions();

            // Visibles à l'écran (lundi en premier), mais pas annoncées une à une
            const initials = screen.getAllByText(/^[LMJVSD]$/, { includeHiddenElements: true });
            expect(initials.map((node) => node.props.children)).toEqual(['L', 'M', 'M', 'J', 'V', 'S', 'D']);
            expect(screen.queryAllByText(/^[LMJVSD]$/)).toHaveLength(0);
        });

        it('liste les séances du jour choisi', async () => {
            givenSessions();
            await openSessions();

            await pressDay('3, séance');
            await flush();

            expect(mockGetSessionsForDate).toHaveBeenLastCalledWith('2024-01-03');
            expect(screen.getByText('mercredi 3 janvier')).toBeOnTheScreen();
            expect(screen.getByText('Jambes')).toBeOnTheScreen();
            expect(screen.queryByText('Haut du corps')).toBeNull();
        });

        it('indique un jour sans séance', async () => {
            givenSessions();
            await openSessions();

            await pressDay('15');
            await flush();

            expect(screen.getByText('lundi 15 janvier')).toBeOnTheScreen();
            expect(screen.getByText('Aucune séance ce jour-là.')).toBeOnTheScreen();
        });

        it("ne sélectionne aucun jour quand il n'y a encore aucune séance", async () => {
            givenSessions({ dates: [], byDate: {}, month: { count: 0, totalSeconds: 0 }, streak: 0 });
            await openSessions();

            expect(mockGetSessionsForDate).not.toHaveBeenCalled();
            expect(screen.queryByText('Aucune séance ce jour-là.')).toBeNull();
        });
    });

    describe('séance du jour', () => {
        it('résume les tours, les exercices joués et la durée', async () => {
            givenSessions();
            await openSessions();

            // 4 exercices × 3 tours
            expect(screen.getByText('3 tours · 12 exercices')).toBeOnTheScreen();
            expect(screen.getByText('30:37')).toBeOnTheScreen();
        });

        it('ouvre le détail de la séance', async () => {
            givenSessions();
            const router = await openSessions();

            await fireEvent.press(screen.getByRole('button', { name: 'Haut du corps, 30:37' }));

            expect(router.getPathname()).toBe('/sessions/s1');
            expect(screen.getByText('Détail de séance')).toBeOnTheScreen();
        });

        it('garde le jour choisi et recharge les données au retour sur l’écran', async () => {
            givenSessions();
            const router = await openSessions();

            await pressDay('3, séance');
            await flush();
            await fireEvent.press(screen.getByRole('button', { name: 'Jambes, 10:00' }));
            expect(router.getPathname()).toBe('/sessions/s2');

            // Une séance a pu être enregistrée entre-temps : les stats sont relues
            jest.clearAllMocks();
            mockGetMonthStats.mockResolvedValue({ count: 3, totalSeconds: 3037 });
            await testRouter.back('/sessions');
            await flush();

            expect(mockGetDates).toHaveBeenCalledTimes(1);
            expect(mockGetSessionsForDate).toHaveBeenCalledWith('2024-01-03');
            expect(mockGetSessionsForDate).not.toHaveBeenCalledWith('2024-01-10');
            expect(screen.getByText('mercredi 3 janvier')).toBeOnTheScreen();
            expect(screen.getByText('50 min')).toBeOnTheScreen();
        });
    });

    describe('total du jour', () => {
        const pompes: ExerciseDayTotal = {
            exerciseName: 'Pompes',
            metricType: MetricType.REPS,
            total: 135,
            breakdown: [{ sets: 5, value: 12 }, { sets: 5, value: 15 }],
        };
        const gainage: ExerciseDayTotal = {
            exerciseName: 'Gainage',
            metricType: MetricType.TIME,
            total: 270,
            breakdown: [{ sets: 6, value: 45 }],
        };

        it('affiche le total de répétitions et de temps par exercice', async () => {
            givenSessions({ totalsByDate: { '2024-01-10': [pompes, gainage] } });
            await openSessions();

            expect(mockGetTotalsForDate).toHaveBeenCalledWith('2024-01-10');
            expect(screen.getByText('Total du jour')).toBeOnTheScreen();
            expect(screen.getByLabelText('Pompes : 135 répétitions au total (5 × 12 + 5 × 15)')).toBeOnTheScreen();
            expect(screen.getByLabelText('Gainage : 4 min au total (6 × 45 s)')).toBeOnTheScreen();
        });

        it('suit le jour sélectionné et disparaît sans séance', async () => {
            givenSessions({ totalsByDate: { '2024-01-10': [pompes] } });
            await openSessions();

            await pressDay('3, séance');
            await flush();
            expect(screen.queryByText('Total du jour')).toBeNull();
        });
    });
});
