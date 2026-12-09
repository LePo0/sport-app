import React from 'react';
import { Text } from 'react-native';
import { router as expoRouter } from 'expo-router';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import RootLayout, { unstable_settings } from '../app/_layout';
import Index from '../app/index';
import ProgramsLayout from '../app/programs/_layout';
import ExercisesLayout from '../app/exercises/_layout';
import SessionsLayout from '../app/sessions/_layout';
import { useDatabaseMigrations } from '../hooks/useDatabaseMigrations';
import { findAllExercises } from '../db/queries/exerciseDao';
import { deleteOrphanMediaFiles } from '../services/mediaFiles';
import { Exercise } from '../types/exercise';
import { MetricType } from '../types/enums';

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(), hide: jest.fn() }));
jest.mock('expo-font', () => ({ useFonts: jest.fn() }));
jest.mock('../hooks/useDatabaseMigrations', () => ({ useDatabaseMigrations: jest.fn() }));
jest.mock('../db/queries/exerciseDao', () => ({ findAllExercises: jest.fn() }));
jest.mock('../services/mediaFiles', () => ({ deleteOrphanMediaFiles: jest.fn() }));

// Appelé au chargement du module, avant tout test (beforeEach remet les compteurs à zéro)
const preventAutoHideCallsAtImport = jest.mocked(SplashScreen.preventAutoHideAsync).mock.calls.length;

const mockHide = jest.mocked(SplashScreen.hide);
const mockUseFonts = jest.mocked(useFonts);
const mockMigrations = jest.mocked(useDatabaseMigrations);
const mockFindAllExercises = jest.mocked(findAllExercises);
const mockCleanup = jest.mocked(deleteOrphanMediaFiles);

type MigrationState = ReturnType<typeof useDatabaseMigrations>;
const MIGRATIONS = {
    pending: { isLoading: true, isSuccess: false, isError: false, error: undefined },
    done: { isLoading: false, isSuccess: true, isError: false, error: undefined },
    failed: { isLoading: false, isSuccess: false, isError: true, error: new Error('migration 0004 invalide') },
} satisfies Record<string, MigrationState>;

function given({ fonts = [true, null] as [boolean, Error | null], migrations = MIGRATIONS.done as MigrationState } = {}) {
    mockUseFonts.mockReturnValue(fonts);
    mockMigrations.mockReturnValue(migrations);
}

const placeholder = (label: string) => () => <Text>{label}</Text>;

/** L'app entière : vraie mise en page racine et vraies piles, écrans remplacés par des repères. */
function renderApp(initialUrl = '/', extraRoutes: Record<string, () => React.ReactElement> = {}) {
    return renderRouter(
        {
            _layout: { default: RootLayout, unstable_settings },
            index: Index,
            'exercises/_layout': ExercisesLayout,
            'exercises/index': placeholder('Écran exercices'),
            'exercises/[id]': placeholder('Fiche exercice'),
            'programs/_layout': ProgramsLayout,
            'programs/index': placeholder('Écran programmes'),
            'programs/[id]': placeholder('Éditeur de programme'),
            'programs/play/[id]': placeholder('Lecteur'),
            'sessions/_layout': SessionsLayout,
            'sessions/index': placeholder('Écran séances'),
            'sessions/[id]': placeholder('Détail de séance'),
            profile: placeholder('Écran profil'),
            ...extraRoutes,
        },
        { initialUrl }
    );
}

// Les onglets eux-mêmes : le conteneur « tablist » n'est pas un élément accessible, RNTL ne le trouve pas
const visibleTabs = () => screen.queryAllByRole('tab');
const tab = (name: string, selected?: boolean) => screen.getByRole('tab', { name, selected });

beforeEach(() => {
    jest.clearAllMocks();
    mockFindAllExercises.mockResolvedValue([]);
    mockCleanup.mockResolvedValue([]);
});

describe('Mise en page racine', () => {
    describe('démarrage', () => {
        it("garde l'écran de démarrage natif dès le chargement du module", () => {
            expect(preventAutoHideCallsAtImport).toBe(1);
        });

        it.each([
            ['les polices ne sont pas chargées', { fonts: [false, null] as [boolean, Error | null] }],
            ["la base n'est pas migrée", { migrations: MIGRATIONS.pending }],
        ])("n'affiche rien tant que %s", async (_, state) => {
            given(state);
            await renderApp();

            expect(screen.queryByText('Écran programmes')).toBeNull();
            expect(visibleTabs()).toHaveLength(0);
            expect(mockHide).not.toHaveBeenCalled();
        });

        it("masque l'écran de démarrage et ouvre l'onglet Programmes", async () => {
            given();
            const router = await renderApp();

            expect(mockHide).toHaveBeenCalled();
            expect(router.getPathname()).toBe('/programs');
            expect(screen.getByText('Écran programmes')).toBeOnTheScreen();
        });

        it('démarre quand même si une police ne se charge pas', async () => {
            given({ fonts: [false, new Error('police introuvable')] });
            await renderApp();

            expect(mockHide).toHaveBeenCalled();
            expect(screen.getByText('Écran programmes')).toBeOnTheScreen();
        });

        it("affiche l'erreur si les migrations échouent", async () => {
            given({ migrations: MIGRATIONS.failed });
            await renderApp();

            expect(mockHide).toHaveBeenCalled();
            expect(screen.getByText("Erreur d'initialisation")).toBeOnTheScreen();
            expect(screen.getByText('migration 0004 invalide')).toBeOnTheScreen();
            expect(visibleTabs()).toHaveLength(0);
        });
    });

    describe('nettoyage des médias orphelins', () => {
        it('se lance une fois la base prête, avec les médias des exercices', async () => {
            const exercises: Exercise[] = [
                { id: 'e1', name: 'Pompes', metricType: MetricType.REPS, mediaPath: 'file:///m/e1.jpg', mediaType: null },
                { id: 'e2', name: 'Gainage', metricType: MetricType.TIME, mediaPath: null, mediaType: null },
            ];
            mockFindAllExercises.mockResolvedValue(exercises);
            given();
            await renderApp();

            expect(mockCleanup).toHaveBeenCalledTimes(1);
            const getReferencedPaths = mockCleanup.mock.calls[0][0];
            await expect(getReferencedPaths()).resolves.toEqual(['file:///m/e1.jpg', null]);
        });

        it.each([
            ['tant que la base migre', MIGRATIONS.pending],
            ['si les migrations ont échoué', MIGRATIONS.failed],
        ])('ne se lance pas %s', async (_, migrations) => {
            given({ migrations });
            await renderApp();

            expect(mockCleanup).not.toHaveBeenCalled();
        });

        it("n'empêche pas l'app de fonctionner s'il échoue", async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockCleanup.mockRejectedValue(new Error('disque illisible'));
            given();
            await renderApp();
            await act(async () => {});

            expect(errorSpy).toHaveBeenCalled();
            expect(screen.getByText('Écran programmes')).toBeOnTheScreen();
            errorSpy.mockRestore();
        });
    });

    describe("barre d'onglets", () => {
        it('affiche les quatre onglets, sans la redirection racine', async () => {
            given();
            await renderApp();

            const names = screen.getAllByRole('tab').map((node) => node.props.accessibilityLabel);
            expect(names).toEqual(['Exercices', 'Programmes', 'Séances', 'Profil']);
            expect(tab('Programmes', true)).toBeOnTheScreen();
        });

        it('le retour Android depuis un autre onglet ramène à Programmes', async () => {
            given();
            const router = await renderApp();

            await fireEvent.press(tab('Séances'));
            await fireEvent.press(tab('Profil'));
            await act(() => expoRouter.back());

            expect(router.getPathname()).toBe('/programs');
            expect(tab('Programmes', true)).toBeOnTheScreen();
        });

        it("change d'onglet", async () => {
            given();
            const router = await renderApp();

            await fireEvent.press(tab('Séances'));
            expect(router.getPathname()).toBe('/sessions');
            expect(screen.getByText('Écran séances')).toBeOnTheScreen();
            expect(tab('Séances', true)).toBeOnTheScreen();
            expect(tab('Programmes', false)).toBeOnTheScreen();

            await fireEvent.press(tab('Profil'));
            expect(router.getPathname()).toBe('/profile');
        });

        it.each([
            ["l'éditeur de programme", '/programs/p1'],
            ['le lecteur de séance', '/programs/play/p1'],
            ["la fiche d'exercice", '/exercises/e1'],
            ['le détail de séance', '/sessions/s1'],
        ])('est masquée sur %s', async (_, path) => {
            given();
            await renderApp();

            expect(visibleTabs()).toHaveLength(4);
            await testRouter.push(path);

            expect(visibleTabs()).toHaveLength(0);
        });

        it('réapparaît en revenant à la liste', async () => {
            given();
            await renderApp();

            await testRouter.push('/programs/p1');
            expect(visibleTabs()).toHaveLength(0);
            await testRouter.back('/programs');

            expect(visibleTabs()).toHaveLength(4);
        });
    });

    it('affiche un message au lieu de planter sur une erreur de rendu', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        given();
        const Broken = () => {
            throw new Error('rendu impossible');
        };
        await renderApp('/profile', { profile: Broken });

        expect(screen.getByText('Une erreur est survenue')).toBeOnTheScreen();
        expect(screen.getByText('rendu impossible')).toBeOnTheScreen();
        errorSpy.mockRestore();
    });
});
