import React from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import ExercisesLayout from '../app/exercises/_layout';
import ExerciseEditScreen from '../app/exercises/[id]';
import { findExerciseById, getProgramsUsingExercise, insertExercise, updateExercise } from '../db/queries/exerciseDao';
import { Exercise } from '../types/exercise';
import { MediaType, MetricType } from '../types/enums';

jest.mock('../db/queries/exerciseDao', () => ({
    findExerciseById: jest.fn(),
    insertExercise: jest.fn(),
    updateExercise: jest.fn(),
    getProgramsUsingExercise: jest.fn(),
}));
jest.mock('../components/ExerciseMedia', () => ({ ExerciseMedia: () => null }));
jest.mock('expo-image-picker', () => ({
    requestMediaLibraryPermissionsAsync: jest.fn(),
    launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-file-system/legacy', () => ({
    documentDirectory: 'file:///docs/',
    makeDirectoryAsync: jest.fn(),
    getInfoAsync: jest.fn(),
    deleteAsync: jest.fn(),
    copyAsync: jest.fn(),
}));

const mockFind = jest.mocked(findExerciseById);
const mockInsert = jest.mocked(insertExercise);
const mockUpdate = jest.mocked(updateExercise);
const mockUsage = jest.mocked(getProgramsUsingExercise);
const mockPermission = jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync);
const mockLaunch = jest.mocked(ImagePicker.launchImageLibraryAsync);
const fs = jest.mocked(FileSystem);

const MEDIA_DIR = 'file:///docs/exercise-media/';

const pompes: Exercise = {
    id: 'e1',
    name: 'Pompes',
    metricType: MetricType.REPS,
    mediaPath: `${MEDIA_DIR}exercise_e1.jpg`,
    mediaType: MediaType.IMAGE,
};

// L'éditeur est poussé depuis la liste, comme dans l'app
async function openEditor(id: string) {
    const result = await renderRouter(
        {
            'exercises/_layout': ExercisesLayout,
            'exercises/index': () => <Text>Liste des exercices</Text>,
            'exercises/[id]': ExerciseEditScreen,
        },
        { initialUrl: '/exercises' }
    );
    // Pas testRouter.push : son assertion de chemin s'exécute après le chargement,
    // or un exercice introuvable a déjà fait revenir à la liste
    await act(() => router.push(`/exercises/${id}`));
    await act(async () => {});
    return result;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const typeName = (text: string) => fireEvent.changeText(screen.getByLabelText("Nom de l'exercice"), text);
const flush = () => act(async () => {});

type PickerResult = Awaited<ReturnType<typeof ImagePicker.launchImageLibraryAsync>>;
function givenPickedAsset(asset: Partial<ImagePicker.ImagePickerAsset>) {
    mockPermission.mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof ImagePicker.requestMediaLibraryPermissionsAsync>>);
    mockLaunch.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file:///cache/picked', width: 100, height: 100, ...asset } as ImagePicker.ImagePickerAsset],
    } as PickerResult);
}

let alertSpy: jest.SpyInstance;

beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockInsert.mockResolvedValue('new-id');
    mockUpdate.mockResolvedValue();
    mockUsage.mockResolvedValue([]);
    fs.getInfoAsync.mockResolvedValue({ exists: true } as Awaited<ReturnType<typeof FileSystem.getInfoAsync>>);
});

afterEach(() => {
    alertSpy.mockRestore();
});

describe("Édition d'exercice", () => {
    describe('création', () => {
        it('démarre avec un formulaire vide en répétitions', async () => {
            await openEditor('new');

            expect(screen.getByLabelText("Nom de l'exercice")).toHaveDisplayValue('');
            expect(screen.getByRole('button', { name: 'Répétitions', selected: true })).toBeOnTheScreen();
            expect(screen.getByText('Mesuré en répétitions.')).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Créer' })).toBeOnTheScreen();
            expect(mockFind).not.toHaveBeenCalled();
        });

        it('crée un exercice au temps puis revient à la liste', async () => {
            const router = await openEditor('new');

            await typeName('Gainage');
            await press('Durée');
            expect(screen.getByText('Mesuré en secondes.')).toBeOnTheScreen();
            await press('Créer');
            await flush();

            expect(mockInsert).toHaveBeenCalledWith(
                { name: 'Gainage', metricType: MetricType.TIME, mediaPath: null, mediaType: null },
                expect.any(String)
            );
            expect(alertSpy).toHaveBeenCalledWith('Succès', 'Exercice créé');
            expect(router.getPathname()).toBe('/exercises');
        });

        it.each(['', '   '])('exige un nom (%j)', async (name) => {
            const router = await openEditor('new');

            await typeName(name);
            await press('Créer');
            await flush();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', "Le nom de l'exercice est obligatoire");
            expect(mockInsert).not.toHaveBeenCalled();
            expect(router.getPathname()).toBe('/exercises/new');
        });

        it("reste sur l'écran si l'enregistrement échoue", async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockInsert.mockRejectedValue(new Error('disque plein'));
            const router = await openEditor('new');

            await typeName('Gainage');
            await press('Créer');
            await flush();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', "Impossible de sauvegarder l'exercice");
            expect(router.getPathname()).toBe('/exercises/new');
            expect(screen.getByLabelText("Nom de l'exercice")).toHaveDisplayValue('Gainage');
            errorSpy.mockRestore();
        });
    });

    describe('modification', () => {
        it("charge l'exercice existant", async () => {
            mockFind.mockResolvedValue(pompes);
            await openEditor('e1');

            expect(mockFind).toHaveBeenCalledWith('e1');
            expect(screen.getByLabelText("Nom de l'exercice")).toHaveDisplayValue('Pompes');
            expect(screen.getByRole('button', { name: 'Répétitions', selected: true })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Remplacer' })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeOnTheScreen();
        });

        it('enregistre les modifications puis revient à la liste', async () => {
            mockFind.mockResolvedValue(pompes);
            const router = await openEditor('e1');

            await typeName('Pompes diamant');
            await press('Enregistrer');
            await flush();

            expect(mockUpdate).toHaveBeenCalledWith('e1', {
                name: 'Pompes diamant',
                metricType: MetricType.REPS,
                mediaPath: pompes.mediaPath,
                mediaType: MediaType.IMAGE,
            });
            expect(alertSpy).toHaveBeenCalledWith('Succès', 'Exercice mis à jour');
            expect(router.getPathname()).toBe('/exercises');
        });

        it('refuse de changer le type d’un exercice utilisé dans des programmes', async () => {
            mockFind.mockResolvedValue(pompes);
            mockUsage.mockResolvedValue([
                { programId: 'p1', programName: 'Haut du corps' },
                { programId: 'p2', programName: 'Full body' },
            ]);
            const router = await openEditor('e1');

            await press('Durée');
            await press('Enregistrer');
            await flush();

            expect(mockUsage).toHaveBeenCalledWith('e1');
            expect(alertSpy).toHaveBeenCalledWith(
                'Modification impossible',
                "Impossible de changer le type de cet exercice : il est utilisé dans Haut du corps, Full body.\nRetirez-le de ces programmes d'abord."
            );
            expect(mockUpdate).not.toHaveBeenCalled();
            expect(router.getPathname()).toBe('/exercises/e1');
        });

        it("autorise le changement de type d'un exercice inutilisé", async () => {
            mockFind.mockResolvedValue(pompes);
            await openEditor('e1');

            await press('Durée');
            await press('Enregistrer');
            await flush();

            expect(mockUpdate).toHaveBeenCalledWith('e1', expect.objectContaining({ metricType: MetricType.TIME }));
        });

        it('ne vérifie pas les programmes quand le type ne change pas', async () => {
            mockFind.mockResolvedValue(pompes);
            await openEditor('e1');

            await press('Enregistrer');
            await flush();

            expect(mockUsage).not.toHaveBeenCalled();
            expect(mockUpdate).toHaveBeenCalled();
        });

        it('revient à la liste si l’exercice est introuvable', async () => {
            mockFind.mockResolvedValue(null);
            const router = await openEditor('e9');

            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Exercice introuvable');
            expect(router.getPathname()).toBe('/exercises');
        });
    });

    describe('média', () => {
        const pick = async (label = 'Choisir un média') => {
            await press(label);
            await flush();
        };
        const save = async (label: string) => {
            await press(label);
            await flush();
        };
        /** Chemin de la dernière copie faite dans le dossier des médias. */
        const lastCopyPath = () => fs.copyAsync.mock.calls[fs.copyAsync.mock.calls.length - 1][0].to;
        const deletedPaths = () => fs.deleteAsync.mock.calls.map(([uri]) => uri);

        it('demande la permission et ne fait rien si elle est refusée', async () => {
            mockPermission.mockResolvedValue({ granted: false } as Awaited<ReturnType<typeof ImagePicker.requestMediaLibraryPermissionsAsync>>);
            await openEditor('new');

            await pick();

            expect(alertSpy).toHaveBeenCalledWith(
                'Permission requise',
                "L'accès à la bibliothèque est nécessaire pour choisir un média."
            );
            expect(mockLaunch).not.toHaveBeenCalled();
        });

        it("ne change rien si l'utilisateur annule la sélection", async () => {
            mockPermission.mockResolvedValue({ granted: true } as Awaited<ReturnType<typeof ImagePicker.requestMediaLibraryPermissionsAsync>>);
            mockLaunch.mockResolvedValue({ canceled: true, assets: null } as PickerResult);
            await openEditor('new');

            await pick();

            expect(fs.copyAsync).not.toHaveBeenCalled();
            expect(screen.getByRole('button', { name: 'Choisir un média' })).toBeOnTheScreen();
        });

        it('refuse un type de média non pris en charge', async () => {
            givenPickedAsset({ uri: 'file:///cache/doc.pdf', type: undefined, mimeType: 'application/pdf' });
            await openEditor('new');

            await pick();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Type de média non pris en charge.');
            expect(fs.copyAsync).not.toHaveBeenCalled();
        });

        it("copie la vidéo choisie dans l'app et l'enregistre avec le même identifiant", async () => {
            givenPickedAsset({ uri: 'file:///cache/clip.MOV', fileName: 'clip.MOV', type: 'video', mimeType: 'video/quicktime' });
            await openEditor('new');

            await pick();

            const copied = lastCopyPath();
            expect(fs.copyAsync).toHaveBeenCalledWith({ from: 'file:///cache/clip.MOV', to: copied });
            expect(copied).toMatch(new RegExp(`^${MEDIA_DIR}exercise_.+_\\d+\\.mov$`));
            expect(screen.getByRole('button', { name: 'Remplacer' })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Retirer' })).toBeOnTheScreen();

            await typeName('Burpees');
            await save('Créer');

            const [data, id] = mockInsert.mock.calls[0];
            expect(data).toEqual({ name: 'Burpees', metricType: MetricType.REPS, mediaPath: copied, mediaType: MediaType.VIDEO });
            // Le fichier porte l'identifiant que recevra l'exercice
            expect(copied.startsWith(`${MEDIA_DIR}exercise_${id}_`)).toBe(true);
            // Enregistré : la copie n'est pas nettoyée en quittant l'écran
            expect(deletedPaths()).not.toContain(copied);
        });

        it("déduit l'extension du type MIME quand l'URI n'en a pas", async () => {
            givenPickedAsset({ uri: 'content://media/external/images/42', type: 'image', mimeType: 'image/png' });
            await openEditor('new');

            await pick();

            expect(lastCopyPath()).toMatch(/\.png$/);
        });

        describe("sur un exercice qui a déjà un média", () => {
            beforeEach(() => {
                mockFind.mockResolvedValue(pompes);
            });

            it("garde l'ancien fichier jusqu'à l'enregistrement, puis le supprime", async () => {
                givenPickedAsset({ uri: 'file:///cache/new.png', fileName: 'new.png', type: 'image', mimeType: 'image/png' });
                await openEditor('e1');

                await pick('Remplacer');
                const copied = lastCopyPath();
                expect(copied).toMatch(new RegExp(`^${MEDIA_DIR}exercise_e1_\\d+\\.png$`));
                expect(deletedPaths()).toEqual([]);

                await save('Enregistrer');

                expect(mockUpdate).toHaveBeenCalledWith('e1', expect.objectContaining({ mediaPath: copied, mediaType: MediaType.IMAGE }));
                expect(deletedPaths()).toEqual([pompes.mediaPath]);
            });

            it("conserve le média enregistré si on remplace puis quitte sans enregistrer", async () => {
                givenPickedAsset({ uri: 'file:///cache/new.png', fileName: 'new.png', type: 'image', mimeType: 'image/png' });
                const router = await openEditor('e1');

                await pick('Remplacer');
                const copied = lastCopyPath();
                await press('Retour');
                await flush();

                expect(router.getPathname()).toBe('/exercises');
                expect(mockUpdate).not.toHaveBeenCalled();
                // Seule la copie en attente est nettoyée ; le fichier enregistré reste intact
                expect(deletedPaths()).toEqual([copied]);
            });

            it("conserve le média enregistré si on le retire puis quitte sans enregistrer", async () => {
                await openEditor('e1');

                await press('Retirer');
                await flush();
                expect(screen.getByRole('button', { name: 'Choisir un média' })).toBeOnTheScreen();
                expect(deletedPaths()).toEqual([]);

                await press('Retour');
                await flush();
                expect(deletedPaths()).toEqual([]);
            });

            it("supprime le fichier quand le retrait est enregistré", async () => {
                await openEditor('e1');

                await press('Retirer');
                await flush();
                await save('Enregistrer');

                expect(mockUpdate).toHaveBeenCalledWith('e1', expect.objectContaining({ mediaPath: null, mediaType: null }));
                expect(deletedPaths()).toEqual([pompes.mediaPath]);
            });

            it("ne supprime rien si l'enregistrement échoue", async () => {
                const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
                mockUpdate.mockRejectedValue(new Error('verrou'));
                givenPickedAsset({ uri: 'file:///cache/new.png', fileName: 'new.png', type: 'image', mimeType: 'image/png' });
                await openEditor('e1');

                await pick('Remplacer');
                await save('Enregistrer');

                expect(alertSpy).toHaveBeenCalledWith('Erreur', "Impossible de sauvegarder l'exercice");
                expect(deletedPaths()).toEqual([]);
                errorSpy.mockRestore();
            });
        });

        it('supprime la copie précédente quand on choisit un autre média avant d’enregistrer', async () => {
            givenPickedAsset({ uri: 'file:///cache/a.jpg', fileName: 'a.jpg', type: 'image' });
            await openEditor('new');
            await pick();
            const first = lastCopyPath();

            givenPickedAsset({ uri: 'file:///cache/b.mp4', fileName: 'b.mp4', type: 'video' });
            await pick('Remplacer');

            expect(deletedPaths()).toEqual([first]);
            expect(lastCopyPath()).not.toBe(first);
        });

        it("ne laisse pas de fichier orphelin si on abandonne la création", async () => {
            givenPickedAsset({ uri: 'file:///cache/clip.mp4', type: 'video' });
            await openEditor('new');

            await pick();
            const copied = lastCopyPath();
            await press('Retour');
            await flush();

            expect(mockInsert).not.toHaveBeenCalled();
            expect(deletedPaths()).toEqual([copied]);
        });

        it('prévient si la copie du média échoue et nettoie la copie partielle', async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            givenPickedAsset({ uri: 'file:///cache/clip.mp4', type: 'video' });
            fs.copyAsync.mockRejectedValueOnce(new Error('espace insuffisant'));
            await openEditor('new');

            await pick();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Impossible de copier le média sélectionné.');
            expect(screen.getByRole('button', { name: 'Choisir un média' })).toBeOnTheScreen();
            expect(deletedPaths()).toEqual([lastCopyPath()]);
            errorSpy.mockRestore();
        });
    });

    it('revient à la liste avec le bouton retour', async () => {
        const router = await openEditor('new');

        await press('Retour');
        expect(router.getPathname()).toBe('/exercises');
    });
});
