import React from 'react';
import { Alert, Text } from 'react-native';
import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import ProgramsLayout from '../app/programs/_layout';
import ProgramFormScreen from '../app/programs/[id]';
import { findAllExercises } from '../db/queries/exerciseDao';
import { createProgram, deleteProgram, getProgramById, updateProgram } from '../db/queries/programDao';
import { getStepsForProgram, replaceProgramSteps } from '../db/queries/programStepDao';
import { Exercise } from '../types/exercise';
import { MetricType } from '../types/enums';
import { makeStep } from '../test-utils/factories';

// Le glisser-déposer (PanResponder) n'est pas simulable : la vraie liste est rendue,
// mais on capture son onReorder pour déclencher directement le résultat d'un glisser.
const mockDraggable: { onReorder?: (from: number, to: number) => void } = {};
jest.mock('../components/ui/DraggableList', () => {
    const { createElement } = jest.requireActual('react');
    const actual = jest.requireActual('../components/ui/DraggableList');
    return {
        DraggableList: (props: { onReorder: (from: number, to: number) => void }) => {
            mockDraggable.onReorder = props.onReorder;
            return createElement(actual.DraggableList, props);
        },
    };
});
jest.mock('../db/queries/exerciseDao', () => ({ findAllExercises: jest.fn() }));
jest.mock('../db/queries/programDao', () => ({
    createProgram: jest.fn(),
    deleteProgram: jest.fn(),
    getProgramById: jest.fn(),
    updateProgram: jest.fn(),
}));
jest.mock('../db/queries/programStepDao', () => ({
    getStepsForProgram: jest.fn(),
    replaceProgramSteps: jest.fn(),
}));

const mockFindAllExercises = jest.mocked(findAllExercises);
const mockCreate = jest.mocked(createProgram);
const mockUpdate = jest.mocked(updateProgram);
const mockDelete = jest.mocked(deleteProgram);
const mockGetProgram = jest.mocked(getProgramById);
const mockGetSteps = jest.mocked(getStepsForProgram);
const mockReplaceSteps = jest.mocked(replaceProgramSteps);

const pompes: Exercise = { id: 'e1', name: 'Pompes', metricType: MetricType.REPS, mediaPath: null, mediaType: null };
const gainage: Exercise = { id: 'e2', name: 'Gainage', metricType: MetricType.TIME, mediaPath: null, mediaType: null };

// Programme existant : 3 tours, 60 s entre tours, deux étapes
const existingSteps = [
    makeStep({ id: 's1', programId: 'p1', exerciseId: 'e1', exerciseName: 'Pompes', orderIndex: 0, sets: 3, reps: 12, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 }),
    makeStep({ id: 's2', programId: 'p1', exerciseId: 'e2', exerciseName: 'Gainage', orderIndex: 1, reps: null, durationSeconds: 45, exerciseMetricType: MetricType.TIME, restAfterExerciseSeconds: 90 }),
];

function givenExistingProgram({ rounds = 3, rest = 60 } = {}) {
    mockGetProgram.mockResolvedValue({ id: 'p1', name: 'Haut du corps', rounds, restBetweenRoundsSeconds: rest, createdAt: 0 });
    mockGetSteps.mockResolvedValue(existingSteps);
}

// L'éditeur est poussé depuis la liste, comme dans l'app
async function openEditor(id: string) {
    const router = await renderRouter(
        {
            'programs/_layout': ProgramsLayout,
            'programs/index': () => <Text>Liste des programmes</Text>,
            'programs/[id]': ProgramFormScreen,
            'programs/play/[id]': () => <Text>Lecteur</Text>,
        },
        { initialUrl: '/programs' }
    );
    await testRouter.push(`/programs/${id}`);
    await act(async () => {});
    return router;
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const flush = () => act(async () => {});
const typeName = (text: string) => fireEvent.changeText(screen.getByLabelText('Nom du programme'), text);
const dialogTitle = (name: string) => screen.queryByRole('header', { name });

/** Ajoute une étape via la fenêtre « Ajouter un exercice ». */
async function addExercise(exerciseName: string, fields: Record<string, string>) {
    await press('+ Exercice');
    await fireEvent.press(screen.getByRole('radio', { name: new RegExp(`^${exerciseName}`) }));
    for (const [label, value] of Object.entries(fields)) {
        await fireEvent.changeText(screen.getByLabelText(label), value);
    }
    await press('Ajouter');
}

/** Étapes passées au dernier enregistrement, réduites à l'essentiel. */
const savedSteps = () =>
    mockReplaceSteps.mock.calls[mockReplaceSteps.mock.calls.length - 1][1].map(
        ({ programId, exerciseId, orderIndex, sets, reps, durationSeconds, restAfterSetSeconds, restAfterExerciseSeconds }) => ({
            programId, exerciseId, orderIndex, sets, reps, durationSeconds, restAfterSetSeconds, restAfterExerciseSeconds,
        })
    );

let alertSpy: jest.SpyInstance;

beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockFindAllExercises.mockResolvedValue([pompes, gainage]);
    mockCreate.mockResolvedValue('p-new');
    mockUpdate.mockResolvedValue();
    mockDelete.mockResolvedValue();
    mockReplaceSteps.mockResolvedValue();
});

afterEach(() => {
    alertSpy.mockRestore();
});

describe('Éditeur de programme', () => {
    describe('création', () => {
        it('démarre vide : 1 tour, pas de repos, aucune étape', async () => {
            await openEditor('new');

            expect(screen.getByLabelText('Nom du programme')).toHaveDisplayValue('');
            expect(screen.getByText('1')).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Retirer un tour' })).toBeDisabled();
            expect(screen.getByText('0 s')).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Moins 15 secondes' })).toBeDisabled();
            expect(screen.getByText("Aucune étape pour l'instant : ajoutez un exercice.")).toBeOnTheScreen();
            expect(screen.queryByRole('button', { name: 'Supprimer le programme' })).toBeNull();
            expect(mockGetProgram).not.toHaveBeenCalled();
        });

        it('exige un nom', async () => {
            await openEditor('new');

            await typeName('   ');
            await press('Enregistrer');
            await flush();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Le nom du programme est obligatoire');
            expect(mockCreate).not.toHaveBeenCalled();
        });

        it('crée le programme avec ses réglages et ses étapes', async () => {
            const router = await openEditor('new');

            await typeName('  Full body  ');
            await press('Ajouter un tour');
            await press('Ajouter un tour');
            await press('Plus 15 secondes');
            await press('Plus 15 secondes');
            expect(screen.getByText('3')).toBeOnTheScreen();
            expect(screen.getByText('30 s')).toBeOnTheScreen();

            await addExercise('Pompes', { Séries: '3', Répétitions: '12', 'Repos entre séries (s)': '30', 'Repos après (s)': '60' });
            await addExercise('Gainage', { 'Durée (s)': '45' });
            await press('Enregistrer');
            await flush();

            expect(mockCreate).toHaveBeenCalledWith('Full body', 3, 30);
            expect(mockReplaceSteps).toHaveBeenCalledWith('p-new', expect.any(Array));
            expect(savedSteps()).toEqual([
                { programId: 'p-new', exerciseId: 'e1', orderIndex: 0, sets: 3, reps: 12, durationSeconds: null, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 },
                { programId: 'p-new', exerciseId: 'e2', orderIndex: 1, sets: null, reps: null, durationSeconds: 45, restAfterSetSeconds: 0, restAfterExerciseSeconds: 0 },
            ]);
            expect(router.getPathname()).toBe('/programs');
        });

        it("reste sur l'écran si l'enregistrement échoue", async () => {
            const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            mockCreate.mockRejectedValue(new Error('disque plein'));
            const router = await openEditor('new');

            await typeName('Full body');
            await press('Enregistrer');
            await flush();

            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Impossible de sauvegarder le programme');
            expect(router.getPathname()).toBe('/programs/new');
            errorSpy.mockRestore();
        });
    });

    describe('fenêtre « Ajouter un exercice »', () => {
        it("n'active « Ajouter » qu'avec un exercice et une valeur", async () => {
            await openEditor('new');
            await press('+ Exercice');

            expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
            await fireEvent.press(screen.getByRole('radio', { name: /^Pompes/ }));
            expect(screen.getByRole('radio', { name: /^Pompes/, selected: true })).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();

            await fireEvent.changeText(screen.getByLabelText('Répétitions'), '0');
            expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
            await fireEvent.changeText(screen.getByLabelText('Répétitions'), '10');
            expect(screen.getByRole('button', { name: 'Ajouter' })).toBeEnabled();
        });

        it('demande une durée pour un exercice au temps', async () => {
            await openEditor('new');
            await press('+ Exercice');

            await fireEvent.press(screen.getByRole('radio', { name: /^Gainage/ }));

            expect(screen.getByLabelText('Durée (s)')).toBeOnTheScreen();
            expect(screen.queryByLabelText('Répétitions')).toBeNull();
            expect(screen.queryByLabelText('Séries')).toBeNull();
        });

        it("n'ajoute rien si on annule, et repart d'un formulaire vide", async () => {
            await openEditor('new');
            await press('+ Exercice');
            await fireEvent.press(screen.getByRole('radio', { name: /^Pompes/ }));
            await fireEvent.changeText(screen.getByLabelText('Répétitions'), '10');
            expect(screen.getByRole('header', { name: 'Ajouter un exercice' })).toBeOnTheScreen();

            await press('Annuler');
            expect(screen.queryByRole('header', { name: 'Ajouter un exercice' })).toBeNull();
            expect(screen.getByText("Aucune étape pour l'instant : ajoutez un exercice.")).toBeOnTheScreen();

            await press('+ Exercice');
            expect(screen.getByRole('radio', { name: /^Pompes/, selected: false })).toBeOnTheScreen();
            expect(screen.queryByLabelText('Répétitions')).toBeNull();
        });

        it("invite à créer un exercice quand il n'y en a aucun", async () => {
            mockFindAllExercises.mockResolvedValue([]);
            await openEditor('new');

            await press('+ Exercice');

            expect(screen.getByText("Aucun exercice : créez-en un dans l'onglet Exercices.")).toBeOnTheScreen();
        });
    });

    describe('séquence', () => {
        it('affiche les étapes avec leurs valeurs, détails et repos entre étapes', async () => {
            givenExistingProgram();
            await openEditor('p1');

            expect(screen.getByText('01')).toBeOnTheScreen();
            expect(screen.getByText('12 rép.')).toBeOnTheScreen();
            expect(screen.getByText('3 séries · repos 30 s entre séries')).toBeOnTheScreen();
            expect(screen.getByText('02')).toBeOnTheScreen();
            expect(screen.getByText('45 s')).toBeOnTheScreen();
            // Repos après Pompes affiché ; celui de Gainage (dernière étape) ne sera jamais joué
            expect(screen.getByText('Repos 1 min')).toBeOnTheScreen();
            expect(screen.queryByText('Repos 1 min 30')).toBeNull();
            expect(screen.getByText('Glisser pour réordonner')).toBeOnTheScreen();
        });

        it("retire une étape après confirmation et renumérote", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent(screen.getByText('Pompes'), 'longPress');
            expect(screen.getByText('« Pompes » sera retiré de la séquence.')).toBeOnTheScreen();
            await press('Retirer');

            expect(screen.queryByText('Pompes')).toBeNull();
            expect(screen.getByText('01')).toBeOnTheScreen();
            expect(screen.queryByText('02')).toBeNull();
            // Une seule étape : plus rien à réordonner
            expect(screen.queryByText('Glisser pour réordonner')).toBeNull();

            await press('Enregistrer');
            await flush();
            expect(savedSteps()).toEqual([expect.objectContaining({ exerciseId: 'e2', orderIndex: 0 })]);
        });

        it("garde l'étape si on annule le retrait", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent(screen.getByText('Pompes'), 'longPress');
            await press('Annuler');

            expect(screen.getByText('Pompes')).toBeOnTheScreen();
            expect(dialogTitle("Retirer l'étape ?")).toBeNull();
        });

        it('enregistre le nouvel ordre après un réordonnancement', async () => {
            givenExistingProgram();
            await openEditor('p1');

            await act(() => mockDraggable.onReorder!(1, 0));

            const names = screen.getAllByText(/^(Pompes|Gainage)$/).map((node) => node.props.children);
            expect(names).toEqual(['Gainage', 'Pompes']);
            // Gainage n'est plus le dernier : son repos de 1 min 30 s devient visible
            expect(screen.getByText('Repos 1 min 30')).toBeOnTheScreen();

            await press('Enregistrer');
            await flush();
            expect(savedSteps().map(({ exerciseId, orderIndex }) => [exerciseId, orderIndex])).toEqual([
                ['e2', 0],
                ['e1', 1],
            ]);
        });
    });

    describe("modification d'une étape", () => {
        const fieldValue = (label: string) => screen.getByLabelText(label).props.value;

        it("rouvre la fenêtre préremplie avec les valeurs de l'étape", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent.press(screen.getByText('Pompes'));

            expect(dialogTitle("Modifier l'exercice")).toBeOnTheScreen();
            expect(screen.getByRole('radio', { name: /^Pompes/, selected: true })).toBeOnTheScreen();
            expect(fieldValue('Séries')).toBe('3');
            expect(fieldValue('Répétitions')).toBe('12');
            expect(fieldValue('Repos entre séries (s)')).toBe('30');
            expect(fieldValue('Repos après (s)')).toBe('60');
        });

        it("remplace l'étape à sa place avec les nouvelles valeurs", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent.press(screen.getByText('Pompes'));
            await fireEvent.changeText(screen.getByLabelText('Répétitions'), '15');
            await press('Valider');

            expect(dialogTitle("Modifier l'exercice")).toBeNull();
            expect(screen.getByText('15 rép.')).toBeOnTheScreen();
            expect(screen.queryByText('12 rép.')).toBeNull();

            await press('Enregistrer');
            await flush();
            expect(savedSteps()).toEqual([
                { programId: 'p1', exerciseId: 'e1', orderIndex: 0, sets: 3, reps: 15, durationSeconds: null, restAfterSetSeconds: 30, restAfterExerciseSeconds: 60 },
                expect.objectContaining({ exerciseId: 'e2', orderIndex: 1 }),
            ]);
        });

        it("permet de changer d'exercice, sans garder les valeurs de l'ancien type", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent.press(screen.getByText('Pompes'));
            await fireEvent.press(screen.getByRole('radio', { name: /^Gainage/ }));
            await fireEvent.changeText(screen.getByLabelText('Durée (s)'), '40');
            await press('Valider');

            expect(screen.getAllByText(/^(Pompes|Gainage)$/).map((node) => node.props.children)).toEqual(['Gainage', 'Gainage']);
            expect(screen.getByText('40 s')).toBeOnTheScreen();

            await press('Enregistrer');
            await flush();
            expect(savedSteps()[0]).toEqual(expect.objectContaining({
                exerciseId: 'e2', orderIndex: 0, sets: null, reps: null, durationSeconds: 40,
            }));
        });

        it("ne change rien si on annule, et l'ajout repart d'un formulaire vide", async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent.press(screen.getByText('Pompes'));
            await fireEvent.changeText(screen.getByLabelText('Répétitions'), '99');
            await press('Annuler');

            expect(screen.getByText('12 rép.')).toBeOnTheScreen();

            await press('+ Exercice');
            expect(dialogTitle('Ajouter un exercice')).toBeOnTheScreen();
            expect(screen.queryByRole('radio', { selected: true })).toBeNull();
        });
    });

    describe('modification', () => {
        it('charge le programme existant', async () => {
            givenExistingProgram();
            await openEditor('p1');

            expect(mockGetProgram).toHaveBeenCalledWith('p1');
            expect(screen.getByLabelText('Nom du programme')).toHaveDisplayValue('Haut du corps');
            expect(screen.getByText('3')).toBeOnTheScreen();
            expect(screen.getByText('60 s')).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Supprimer le programme' })).toBeOnTheScreen();
        });

        it('enregistre les modifications sur le même programme', async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await typeName('Haut du corps v2');
            await press('Retirer un tour');
            await press('Moins 15 secondes');
            await press('Enregistrer');
            await flush();

            expect(mockUpdate).toHaveBeenCalledWith('p1', 'Haut du corps v2', 2, 45);
            expect(mockCreate).not.toHaveBeenCalled();
            expect(savedSteps().map(({ programId, orderIndex }) => [programId, orderIndex])).toEqual([
                ['p1', 0],
                ['p1', 1],
            ]);
            expect(router.getPathname()).toBe('/programs');
        });

        it('borne les tours à 99 et le repos à 10 min', async () => {
            givenExistingProgram({ rounds: 99, rest: 600 });
            await openEditor('p1');

            expect(screen.getByRole('button', { name: 'Ajouter un tour' })).toBeDisabled();
            expect(screen.getByRole('button', { name: 'Plus 15 secondes' })).toBeDisabled();
            expect(screen.getByRole('button', { name: 'Retirer un tour' })).toBeEnabled();
        });

        it("supprime le programme et son historique après confirmation", async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await press('Supprimer le programme');
            expect(
                screen.getByText("« Haut du corps » et l'historique de ses séances seront supprimés. Cette action est irréversible.")
            ).toBeOnTheScreen();
            await press('Supprimer');
            await flush();

            expect(mockDelete).toHaveBeenCalledWith('p1');
            expect(router.getPathname()).toBe('/programs');
        });

        it('ne supprime rien si on annule', async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await press('Supprimer le programme');
            await press('Annuler');

            expect(mockDelete).not.toHaveBeenCalled();
            expect(router.getPathname()).toBe('/programs/p1');
        });
    });

    describe('modifications non enregistrées', () => {
        it('quitte directement sans modification', async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await press('Retour');

            expect(dialogTitle('Quitter sans enregistrer ?')).toBeNull();
            expect(router.getPathname()).toBe('/programs');
        });

        it('demande confirmation avant de perdre des modifications', async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await press('Ajouter un tour');
            await press('Retour');
            expect(dialogTitle('Quitter sans enregistrer ?')).toBeOnTheScreen();

            await press('Annuler');
            expect(router.getPathname()).toBe('/programs/p1');
            expect(screen.getByText('4')).toBeOnTheScreen();

            await press('Retour');
            await press('Quitter');
            expect(router.getPathname()).toBe('/programs');
            expect(mockUpdate).not.toHaveBeenCalled();
            expect(mockReplaceSteps).not.toHaveBeenCalled();
        });

        it('détecte aussi un changement dans la séquence', async () => {
            givenExistingProgram();
            await openEditor('p1');

            await fireEvent(screen.getByText('Gainage'), 'longPress');
            await press('Retirer');
            await press('Retour');

            expect(dialogTitle('Quitter sans enregistrer ?')).toBeOnTheScreen();
        });

        it("ne demande rien si on revient à l'état initial", async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await press('Ajouter un tour');
            await press('Retirer un tour');
            await press('Retour');

            expect(router.getPathname()).toBe('/programs');
        });

        it('intercepte aussi le retour système (bouton Android, geste)', async () => {
            givenExistingProgram();
            const router = await openEditor('p1');

            await typeName('Brouillon');
            await testRouter.back();

            expect(router.getPathname()).toBe('/programs/p1');
            expect(dialogTitle('Quitter sans enregistrer ?')).toBeOnTheScreen();
        });

        it("n'interrompt pas la sortie après un enregistrement", async () => {
            const router = await openEditor('new');

            await typeName('Full body');
            await press('Enregistrer');
            await flush();

            expect(dialogTitle('Quitter sans enregistrer ?')).toBeNull();
            expect(router.getPathname()).toBe('/programs');
        });
    });
});
