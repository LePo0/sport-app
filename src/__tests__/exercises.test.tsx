import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import ExercisesLayout from '../app/exercises/_layout';
import ExercisesListScreen from '../app/exercises/index';
import { deleteExerciseById, getProgramsUsingExercise, watchExercises } from '../db/queries/exerciseDao';
import { deleteFileIfExists } from '../services/mediaFiles';
import { Exercise } from '../types/exercise';
import { MediaType, MetricType } from '../types/enums';

jest.mock('../db/queries/exerciseDao', () => ({
    watchExercises: jest.fn(),
    deleteExerciseById: jest.fn(),
    getProgramsUsingExercise: jest.fn(),
}));
// expo-video / expo-image : le média n'est pas l'objet de ces tests
jest.mock('../components/ExerciseMedia', () => ({ ExerciseMedia: () => null }));
jest.mock('../services/mediaFiles', () => ({ deleteFileIfExists: jest.fn() }));

const mockWatch = jest.mocked(watchExercises);
const mockDelete = jest.mocked(deleteExerciseById);
const mockUsage = jest.mocked(getProgramsUsingExercise);
const mockDeleteFile = jest.mocked(deleteFileIfExists);

const pompes: Exercise = { id: 'e1', name: 'Pompes', metricType: MetricType.REPS, mediaPath: 'file:///pompes.mp4', mediaType: MediaType.VIDEO };
const gainage: Exercise = { id: 'e2', name: 'Gainage', metricType: MetricType.TIME, mediaPath: null, mediaType: null };
const elevations: Exercise = { id: 'e3', name: 'Élévations latérales', metricType: MetricType.REPS, mediaPath: null, mediaType: null };
const all = [pompes, gainage, elevations];

/** Simule la base : `emit` rejoue le listener comme après une écriture SQLite. */
let emit: (exercises: Exercise[]) => Promise<void>;

function givenExercises(exercises: Exercise[]) {
    mockWatch.mockImplementation((callback) => {
        emit = (data) => act(() => callback(data));
        callback(exercises);
        return () => {};
    });
}

async function openExercises() {
    const router = await renderRouter(
        {
            'exercises/_layout': ExercisesLayout,
            'exercises/index': ExercisesListScreen,
            'exercises/[id]': () => <Text>Fiche exercice</Text>,
        },
        { initialUrl: '/exercises' }
    );
    await screen.findByRole('header', { name: 'Exercices' });
    return router;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
// Les puces de filtre exposent un état « sélectionné », pas les cartes (dont le texte
// « Répétitions » correspondrait aussi au nom de la puce)
const pressChip = async (name: string) => {
    const chip = screen.getAllByRole('button', { name }).find((node) => node.props.accessibilityState?.selected !== undefined);
    await fireEvent.press(chip!);
};
// Carte d'exercice : son libellé commence par le nom (« Pompes, répétitions »)
const cardButton = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) });
const card = (name: string) => within(cardButton(name));
const search = (text: string) => fireEvent.changeText(screen.getByLabelText('Rechercher un exercice'), text);
const visibleNames = () =>
    screen
        .queryAllByRole('button', { name: /^(Pompes|Gainage|Élévations latérales),/ })
        .map((node) => node.props.accessibilityLabel.split(',')[0]);

beforeEach(() => {
    jest.clearAllMocks();
    mockDelete.mockResolvedValue();
    mockUsage.mockResolvedValue([]);
    mockDeleteFile.mockResolvedValue();
});

describe('Exercices', () => {
    describe('liste vide', () => {
        it('propose de créer un premier exercice', async () => {
            givenExercises([]);
            const router = await openExercises();

            expect(screen.getByText('Aucun exercice')).toBeOnTheScreen();
            expect(screen.queryByLabelText('Rechercher un exercice')).toBeNull();
            await press('Créer un exercice');
            expect(router.getPathname()).toBe('/exercises/new');
        });
    });

    describe('grille', () => {
        it('affiche chaque exercice avec son type et l’absence de média', async () => {
            givenExercises(all);
            await openExercises();

            expect(visibleNames()).toEqual(['Pompes', 'Gainage', 'Élévations latérales']);
            expect(card('Pompes').getByText('Répétitions')).toBeOnTheScreen();
            expect(card('Gainage').getByText('Durée · sans média')).toBeOnTheScreen();
            expect(card('Élévations latérales').getByText('Répétitions · sans média')).toBeOnTheScreen();
        });

        it('annonce le nom, le type et l’absence de média aux lecteurs d’écran', async () => {
            givenExercises(all);
            await openExercises();

            expect(screen.getByRole('button', { name: 'Pompes, répétitions' })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Gainage, durée, sans média' })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Élévations latérales, répétitions, sans média' })).toBeOnTheScreen();
        });

        it('ouvre la fiche d’un exercice', async () => {
            givenExercises(all);
            const router = await openExercises();

            await fireEvent.press(cardButton('Gainage'));
            expect(router.getPathname()).toBe('/exercises/e2');
            expect(screen.getByText('Fiche exercice')).toBeOnTheScreen();
        });

        it('ouvre la création depuis le bouton +', async () => {
            givenExercises(all);
            const router = await openExercises();

            await press('Nouvel exercice');
            expect(router.getPathname()).toBe('/exercises/new');
        });

        it('se met à jour quand la base change', async () => {
            givenExercises([pompes]);
            await openExercises();

            await emit([pompes, gainage]);

            expect(visibleNames()).toEqual(['Pompes', 'Gainage']);
            expect(screen.getByRole('button', { name: 'Tous · 2' })).toBeOnTheScreen();
        });
    });

    describe('recherche', () => {
        it('ignore la casse et les accents', async () => {
            givenExercises(all);
            await openExercises();

            await search('ELEV');
            expect(visibleNames()).toEqual(['Élévations latérales']);

            await search('latérale');
            expect(visibleNames()).toEqual(['Élévations latérales']);
        });

        it('ignore les espaces autour de la recherche', async () => {
            givenExercises(all);
            await openExercises();

            await search('  pomp  ');
            expect(visibleNames()).toEqual(['Pompes']);
        });

        it('indique quand rien ne correspond', async () => {
            givenExercises(all);
            await openExercises();

            await search('burpees');
            expect(visibleNames()).toEqual([]);
            expect(screen.getByText('Aucun exercice ne correspond.')).toBeOnTheScreen();
        });
    });

    describe('filtres', () => {
        it('filtre par type et indique le filtre actif', async () => {
            givenExercises(all);
            await openExercises();

            expect(screen.getByRole('button', { name: 'Tous · 3', selected: true })).toBeOnTheScreen();

            await pressChip('Durée');
            expect(visibleNames()).toEqual(['Gainage']);
            expect(screen.getByRole('button', { name: 'Durée', selected: true })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Tous · 3', selected: false })).toBeOnTheScreen();

            await pressChip('Répétitions');
            expect(visibleNames()).toEqual(['Pompes', 'Élévations latérales']);

            await pressChip('Tous · 3');
            expect(visibleNames()).toHaveLength(3);
        });

        it('combine le filtre et la recherche', async () => {
            givenExercises(all);
            await openExercises();

            await pressChip('Répétitions');
            await search('a');

            // « Gainage » contient un « a » mais n'est pas un exercice à répétitions
            expect(visibleNames()).toEqual(['Élévations latérales']);
        });
    });

    describe('suppression', () => {
        async function longPress(name: string) {
            await fireEvent(cardButton(name), 'longPress');
            await act(async () => {});
            expect(screen.getByRole('header', { name: "Supprimer l'exercice ?" })).toBeOnTheScreen();
        }

        it('confirme puis supprime un exercice inutilisé', async () => {
            givenExercises(all);
            await openExercises();

            await longPress('Gainage');
            expect(mockUsage).toHaveBeenCalledWith('e2');
            expect(screen.getByText('« Gainage » sera supprimé. Cette action est irréversible.')).toBeOnTheScreen();

            await press('Supprimer');
            await act(async () => {});
            expect(mockDelete).toHaveBeenCalledWith('e2');
            expect(screen.queryByRole('header', { name: "Supprimer l'exercice ?" })).toBeNull();

            // La liste se rafraîchit via l'écoute de la base
            await emit([pompes, elevations]);
            expect(visibleNames()).toEqual(['Pompes', 'Élévations latérales']);
        });

        it('supprime aussi le fichier média de l’exercice', async () => {
            givenExercises(all);
            await openExercises();

            await longPress('Pompes');
            await press('Supprimer');
            await act(async () => {});

            expect(mockDelete).toHaveBeenCalledWith('e1');
            expect(mockDeleteFile).toHaveBeenCalledWith('file:///pompes.mp4');
            // Le fichier ne part qu'une fois l'exercice supprimé de la base
            expect(mockDelete.mock.invocationCallOrder[0]).toBeLessThan(mockDeleteFile.mock.invocationCallOrder[0]);
        });

        it('ne touche à aucun fichier pour un exercice sans média', async () => {
            givenExercises(all);
            await openExercises();

            await longPress('Gainage');
            await press('Supprimer');
            await act(async () => {});

            expect(mockDelete).toHaveBeenCalledWith('e2');
            expect(mockDeleteFile).not.toHaveBeenCalled();
        });

        it('prévient quand l’exercice est utilisé dans des programmes', async () => {
            givenExercises(all);
            mockUsage.mockResolvedValue([
                { programId: 'p1', programName: 'Haut du corps' },
                { programId: 'p2', programName: 'Full body' },
            ]);
            await openExercises();

            await longPress('Pompes');

            expect(
                screen.getByText(
                    '« Pompes » est utilisé dans : Haut du corps, Full body.\nLe supprimer laissera ces étapes sans exercice associé.'
                )
            ).toBeOnTheScreen();
        });

        it('ne supprime rien si on annule', async () => {
            givenExercises(all);
            await openExercises();

            await longPress('Pompes');
            await press('Annuler');

            expect(mockDelete).not.toHaveBeenCalled();
            expect(mockDeleteFile).not.toHaveBeenCalled();
            expect(screen.queryByRole('header', { name: "Supprimer l'exercice ?" })).toBeNull();
        });

        it('referme la confirmation même si la suppression échoue', async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            givenExercises(all);
            mockDelete.mockRejectedValue(new Error('verrou'));
            await openExercises();

            await longPress('Pompes');
            await press('Supprimer');
            await act(async () => {});

            expect(errorSpy).toHaveBeenCalled();
            expect(screen.queryByRole('header', { name: "Supprimer l'exercice ?" })).toBeNull();
            // L'exercice existe toujours : son média doit rester
            expect(mockDeleteFile).not.toHaveBeenCalled();
            errorSpy.mockRestore();
        });
    });
});
