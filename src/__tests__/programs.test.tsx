import React from 'react';
import { Text } from 'react-native';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import ProgramsLayout from '../app/programs/_layout';
import ProgramsListScreen from '../app/programs/index';
import { ProgramSummary, watchProgramSummaries } from '../db/queries/programDao';
import { getLastSession } from '../db/queries/sessionDao';

jest.mock('../db/queries/programDao', () => ({ watchProgramSummaries: jest.fn() }));
jest.mock('../db/queries/sessionDao', () => ({ getLastSession: jest.fn() }));

const mockWatch = jest.mocked(watchProgramSummaries);
const mockGetLastSession = jest.mocked(getLastSession);

const haut: ProgramSummary = { id: 'p1', name: 'Haut du corps', rounds: 3, restBetweenRoundsSeconds: 90, createdAt: 1, exerciseCount: 4 };
const jambes: ProgramSummary = { id: 'p2', name: 'Jambes', rounds: 1, restBetweenRoundsSeconds: 60, createdAt: 2, exerciseCount: 1 };

function givenPrograms(programs: ProgramSummary[], lastSession: Awaited<ReturnType<typeof getLastSession>> = null) {
    mockWatch.mockImplementation((callback) => {
        callback(programs);
        return () => {};
    });
    mockGetLastSession.mockResolvedValue(lastSession);
}

// Les écrans cibles sont remplacés par des repères : on vérifie la navigation, pas leur contenu
function renderPrograms() {
    return renderRouter(
        {
            'programs/_layout': ProgramsLayout,
            'programs/index': ProgramsListScreen,
            'programs/[id]': () => <Text>Éditeur</Text>,
            'programs/play/[id]': () => <Text>Lecteur</Text>,
        },
        { initialUrl: '/programs' }
    );
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Liste des programmes', () => {
    it('propose de créer un premier programme quand la liste est vide', async () => {
        givenPrograms([]);
        const router = await renderPrograms();

        expect(await screen.findByText('Aucun programme')).toBeOnTheScreen();
        await press('Créer un programme');
        expect(router.getPathname()).toBe('/programs/new');
    });

    it('met en avant le programme de la dernière séance', async () => {
        givenPrograms([haut, jambes], { programId: 'p2', date: new Date(2024, 0, 3).getTime(), totalDurationSeconds: 1500 });
        await renderPrograms();

        expect(await screen.findByText(/^Dernière fois .* · 25 min$/)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Modifier Jambes' })).toBeOnTheScreen();
        // L'autre programme passe dans « Tous les programmes »
        expect(screen.getByText('3 tours · 4 exercices')).toBeOnTheScreen();
    });

    it('met en avant le premier programme sans séance passée', async () => {
        givenPrograms([haut, jambes]);
        await renderPrograms();

        expect(await screen.findByText('Haut du corps')).toBeOnTheScreen();
        expect(screen.getByText('90 s')).toBeOnTheScreen();
        expect(screen.getByText('1 tour · 1 exercice')).toBeOnTheScreen();
        expect(screen.queryByText(/^Dernière fois/)).toBeNull();
    });

    it('lance la séance du programme mis en avant', async () => {
        givenPrograms([haut, jambes]);
        const router = await renderPrograms();

        await fireEvent.press(await screen.findByRole('button', { name: 'Lancer la séance' }));
        expect(router.getPathname()).toBe('/programs/play/p1');
        expect(screen.getByText('Lecteur')).toBeOnTheScreen();
    });

    it('lance ou modifie un autre programme depuis la liste', async () => {
        givenPrograms([haut, jambes]);
        const router = await renderPrograms();

        // Boutons frères : chacun est trouvable seul par son rôle (pas d'imbrication)
        await fireEvent.press(await screen.findByRole('button', { name: 'Lancer Jambes' }));
        expect(router.getPathname()).toBe('/programs/play/p2');

        await router.unmount();
        const second = await renderPrograms();
        await fireEvent.press(await screen.findByRole('button', { name: 'Modifier Jambes' }));
        expect(second.getPathname()).toBe('/programs/p2');
    });

    it('ouvre la création depuis le bouton +', async () => {
        givenPrograms([haut]);
        const router = await renderPrograms();

        await fireEvent.press(await screen.findByRole('button', { name: 'Nouveau programme' }));
        expect(router.getPathname()).toBe('/programs/new');
    });
});
