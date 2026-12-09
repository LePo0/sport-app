import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, TextInput, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';
import { radius, space } from '../../theme/layout';
import { StepType, MetricType } from '../../types/enums';
import { StepWithExercise } from '../../types/program';
import { Exercise } from '../../types/exercise';
import { findAllExercises } from '../../db/queries/exerciseDao';
import { createProgram, deleteProgram, getProgramById, updateProgram } from '../../db/queries/programDao';
import { getStepsForProgram, replaceProgramSteps } from '../../db/queries/programStepDao';
import { formatSeconds } from '../../services/format';
import { AddExerciseStepModal } from '../../components/AddExerciseStepModal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DraggableList } from '../../components/ui/DraggableList';
import { Screen } from '../../components/ui/Screen';
import { IconButton } from '../../components/ui/IconButton';
import { Icon } from '../../components/ui/Icon';
import { SectionLabel } from '../../components/ui/SectionLabel';
import { Surface } from '../../components/ui/Surface';
import { Stepper } from '../../components/ui/Stepper';
import { StepRow, RestRow } from '../../components/ui/StepRow';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { SecondaryButton } from '../../components/ui/SecondaryButton';

const ROUNDS_MIN = 1;
const ROUNDS_MAX = 99;
const REST_STEP_SECONDS = 15;
const REST_MAX_SECONDS = 600;

type Dialog =
    | { kind: 'discard'; targetPath: string }
    | { kind: 'deleteProgram' }
    | { kind: 'deleteStep'; step: StepWithExercise }
    | null;

export default function ProgramFormScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const router = useRouter();
    const isEditMode = !!id && id !== 'new';
    const isInternalNavigationRef = useRef(false);

    const [name, setName] = useState('');
    const [rounds, setRounds] = useState('1');
    const [restBetweenRounds, setRestBetweenRounds] = useState('');
    const [programId, setProgramId] = useState<string | null>(isEditMode ? id! : null);
    const [steps, setSteps] = useState<StepWithExercise[]>([]);
    const [allExercises, setAllExercises] = useState<Exercise[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [showExerciseModal, setShowExerciseModal] = useState(false);
    const [editingStep, setEditingStep] = useState<StepWithExercise | null>(null);
    const [dialog, setDialog] = useState<Dialog>(null);
    const [initialName, setInitialName] = useState('');
    const [initialRounds, setInitialRounds] = useState('1');
    const [initialRestBetweenRounds, setInitialRestBetweenRounds] = useState('');
    const [initialSteps, setInitialSteps] = useState<StepWithExercise[]>([]);
    const [isDraggingStep, setIsDraggingStep] = useState(false);

    const loadSteps = useCallback(async (pid: string) => {
        const data = await getStepsForProgram(pid);
        setSteps(data);
    }, []);

    useEffect(() => {
        findAllExercises().then(setAllExercises).catch(console.error);
        if (isEditMode && id) loadSteps(id);
    }, [id, isEditMode, loadSteps]);

    useEffect(() => {
        if (!isEditMode || !id) return;

        getProgramById(id)
            .then((program) => {
                if (!program) return;
                setName(program.name);
                setRounds(String(program.rounds));
                setRestBetweenRounds(String(program.restBetweenRoundsSeconds));
                setInitialName(program.name);
                setInitialRounds(String(program.rounds));
                setInitialRestBetweenRounds(String(program.restBetweenRoundsSeconds));
            })
            .catch(console.error);
    }, [id, isEditMode]);

    useEffect(() => {
        if (!isEditMode || !id) return;

        getStepsForProgram(id)
            .then((items) => {
                setInitialSteps(items);
            })
            .catch(console.error);
    }, [id, isEditMode]);

    useEffect(() => {
        if (isEditMode && id) return;
        setInitialSteps([]);
    }, [id, isEditMode]);

    const serializeSteps = (items: StepWithExercise[]) => JSON.stringify(
        items.map((step) => ({
            id: step.id,
            stepType: step.stepType,
            exerciseId: step.exerciseId,
            orderIndex: step.orderIndex,
            sets: step.sets,
            reps: step.reps,
            durationSeconds: step.durationSeconds,
            restAfterSetSeconds: step.restAfterSetSeconds,
            restAfterExerciseSeconds: step.restAfterExerciseSeconds,
        }))
    );

    const persistableSteps = (pid: string) => steps.map((step, index) => ({
        ...step,
        programId: pid,
        orderIndex: index,
    }));

    const navigateAway = (targetPath: string) => {
        isInternalNavigationRef.current = true;
        disablePrevention();
        router.replace(targetPath);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            Alert.alert('Erreur', 'Le nom du programme est obligatoire');
            return;
        }
        const r = parseInt(rounds);
        if (!r || r < 1) {
            Alert.alert('Erreur', 'Le nombre de tours doit être supérieur à 0');
            return;
        }
        const restBetween = parseInt(restBetweenRounds) || 0;
        setIsSaving(true);
        try {
            if (isEditMode && id) {
                await updateProgram(id, name.trim(), r, restBetween);
                await replaceProgramSteps(id, persistableSteps(id));
            } else {
                const newId = await createProgram(name.trim(), r, restBetween);
                setProgramId(newId);
                await replaceProgramSteps(newId, persistableSteps(newId));
            }
            navigateAway('/programs');
        } catch (e) {
            Alert.alert('Erreur', 'Impossible de sauvegarder le programme');
            console.error(e);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteProgram = async () => {
        setDialog(null);
        if (!isEditMode || !id) return;
        try {
            await deleteProgram(id);
            navigateAway('/programs');
        } catch (e) {
            Alert.alert('Erreur', 'Impossible de supprimer le programme');
            console.error(e);
        }
    };

    const handleAddExercise = async (
        exerciseId: string, sets: number | null, reps: number | null, durationSeconds: number | null,
        restAfterSetSeconds: number, restAfterExerciseSeconds: number
    ) => {
        setShowExerciseModal(false);
        const exercise = allExercises.find((item) => item.id === exerciseId);
        if (!exercise) return;

        setSteps((prev) => [
            ...prev,
            {
                id: `local_step_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                programId: programId ?? 'draft_program',
                stepType: StepType.EXERCISE,
                exerciseId,
                orderIndex: prev.length,
                sets,
                reps,
                durationSeconds,
                restAfterSetSeconds,
                restAfterExerciseSeconds,
                exerciseName: exercise.name,
                exerciseMetricType: exercise.metricType,
                mediaPath: exercise.mediaPath ?? null,
                mediaType: exercise.mediaType ?? null,
            },
        ]);
    };

    const handleUpdateStep = (
        exerciseId: string, sets: number | null, reps: number | null, durationSeconds: number | null,
        restAfterSetSeconds: number, restAfterExerciseSeconds: number
    ) => {
        const stepId = editingStep?.id;
        setEditingStep(null);
        const exercise = allExercises.find((item) => item.id === exerciseId);
        setSteps((prev) => prev.map((item) => (item.id !== stepId ? item : {
            ...item,
            exerciseId,
            sets,
            reps,
            durationSeconds,
            restAfterSetSeconds,
            restAfterExerciseSeconds,
            // Exercice supprimé de la bibliothèque : on garde ce que l'étape en savait
            ...(exercise ? {
                exerciseName: exercise.name,
                exerciseMetricType: exercise.metricType,
                mediaPath: exercise.mediaPath ?? null,
                mediaType: exercise.mediaType ?? null,
            } : {}),
        })));
    };

    const closeStepModal = () => {
        setShowExerciseModal(false);
        setEditingStep(null);
    };

    const handleReorder = (from: number, to: number) => {
        setSteps((prev) => {
            if (from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev;
            const next = [...prev];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next.map((item, index) => ({ ...item, orderIndex: index }));
        });
    };

    const handleDeleteStep = (stepId: string) => {
        setDialog(null);
        setSteps((prev) => prev
            .filter((item) => item.id !== stepId)
            .map((item, index) => ({ ...item, orderIndex: index }))
        );
    };

    const hasStepChanges = serializeSteps(steps) !== serializeSteps(initialSteps);
    const hasMetadataChanges = name !== initialName || rounds !== initialRounds || restBetweenRounds !== initialRestBetweenRounds;
    const hasUnsavedChanges = hasStepChanges || hasMetadataChanges;

    const handleCancel = (targetPath = '/programs') => {
        if (!hasUnsavedChanges) {
            navigateAway(targetPath);
            return;
        }
        setDialog({ kind: 'discard', targetPath });
    };

    // Retour système (bouton Android, geste) : même dialogue que le bouton Retour
    // s'il y a des modifications non enregistrées. Pas de garde sur les onglets :
    // la barre d'onglets est masquée dans l'éditeur.
    const disablePrevention = usePreventRemove(
        hasUnsavedChanges && !isSaving && !isInternalNavigationRef.current,
        () => handleCancel('/programs'),
    );

    const roundsValue = parseInt(rounds) || ROUNDS_MIN;
    const restValue = parseInt(restBetweenRounds) || 0;

    return (
        <Screen
            scroll
            gap={22}
            scrollEnabled={!isDraggingStep}
            footer={<PrimaryButton label="Enregistrer" onPress={handleSave} loading={isSaving} />}
        >
            {/* En-tête : retour (avec garde des modifications) + suppression */}
            <View style={s.nav}>
                <IconButton icon="back" variant="ghost" iconSize={22} onPress={() => handleCancel()} accessibilityLabel="Retour" />
                {isEditMode ? (
                    <IconButton
                        icon="trash"
                        variant="ghost"
                        color={colors.text2}
                        onPress={() => setDialog({ kind: 'deleteProgram' })}
                        accessibilityLabel="Supprimer le programme"
                    />
                ) : null}
            </View>

            <View style={s.nameField}>
                <SectionLabel>Nom du programme</SectionLabel>
                <TextInput
                    style={s.nameInput}
                    value={name}
                    onChangeText={setName}
                    placeholder="Nouveau programme"
                    placeholderTextColor={colors.text2}
                    accessibilityLabel="Nom du programme"
                />
            </View>

            <Surface style={s.settings}>
                <Stepper
                    label="Tours"
                    value={String(roundsValue)}
                    onDecrement={() => setRounds(String(Math.max(ROUNDS_MIN, roundsValue - 1)))}
                    onIncrement={() => setRounds(String(Math.min(ROUNDS_MAX, roundsValue + 1)))}
                    canDecrement={roundsValue > ROUNDS_MIN}
                    canIncrement={roundsValue < ROUNDS_MAX}
                    decrementLabel="Retirer un tour"
                    incrementLabel="Ajouter un tour"
                />
                <View style={s.hairline} />
                <Stepper
                    label="Repos entre tours"
                    value={`${restValue} s`}
                    tone="rest"
                    onDecrement={() => setRestBetweenRounds(String(Math.max(0, restValue - REST_STEP_SECONDS)))}
                    onIncrement={() => setRestBetweenRounds(String(Math.min(REST_MAX_SECONDS, restValue + REST_STEP_SECONDS)))}
                    canDecrement={restValue > 0}
                    canIncrement={restValue < REST_MAX_SECONDS}
                    decrementLabel={`Moins ${REST_STEP_SECONDS} secondes`}
                    incrementLabel={`Plus ${REST_STEP_SECONDS} secondes`}
                />
            </Surface>

            <View style={s.sequence}>
                <SectionLabel hint={steps.length > 1 ? 'Glisser pour réordonner' : undefined}>Séquence</SectionLabel>
                {steps.length === 0 ? (
                    <Text style={s.emptyHint}>Aucune étape pour l'instant : ajoutez un exercice.</Text>
                ) : (
                    <DraggableList
                        data={steps}
                        keyExtractor={(step) => step.id}
                        onReorder={handleReorder}
                        onDragStateChange={setIsDraggingStep}
                        renderItem={(step, idx, dragHandlers, isDragging) => {
                            const isLast = idx === steps.length - 1;
                            const restAfter = step.stepType === StepType.EXERCISE ? step.restAfterExerciseSeconds : 0;
                            return (
                                <View>
                                    <StepRow
                                        index={idx + 1}
                                        {...describeStep(step)}
                                        onPress={() => setEditingStep(step)}
                                        onLongPress={() => setDialog({ kind: 'deleteStep', step })}
                                        style={isDragging ? s.stepDragging : undefined}
                                        trailing={
                                            <View
                                                style={s.handle}
                                                {...dragHandlers}
                                                accessible
                                                accessibilityLabel="Poignée de réordonnancement"
                                            >
                                                <Icon name="drag" size={18} color={colors.textDecor} />
                                            </View>
                                        }
                                    />
                                    {/* Repos après l'exercice : joué seulement entre deux étapes */}
                                    {!isLast && restAfter > 0 ? (
                                        <RestRow label={`Repos ${formatSeconds(restAfter)}`} />
                                    ) : (
                                        <View style={s.stepGap} />
                                    )}
                                </View>
                            );
                        }}
                    />
                )}
                <SecondaryButton label="+ Exercice" onPress={() => setShowExerciseModal(true)} style={s.addButton} />
                {steps.length > 0 ? (
                    <Text style={s.hint}>Touchez une étape pour la modifier, appui long pour la retirer.</Text>
                ) : null}
            </View>

            <AddExerciseStepModal
                visible={showExerciseModal || !!editingStep}
                exercises={allExercises}
                initialStep={editingStep}
                onAdd={editingStep ? handleUpdateStep : handleAddExercise}
                onCancel={closeStepModal}
            />

            <ConfirmDialog
                visible={dialog?.kind === 'discard'}
                title="Quitter sans enregistrer ?"
                message="Les changements non sauvegardés seront perdus."
                confirmLabel="Quitter"
                onCancel={() => setDialog(null)}
                onConfirm={() => {
                    if (dialog?.kind === 'discard') navigateAway(dialog.targetPath);
                    setDialog(null);
                }}
            />
            <ConfirmDialog
                visible={dialog?.kind === 'deleteProgram'}
                title="Supprimer le programme ?"
                message={`« ${name || 'Ce programme'} » et l'historique de ses séances seront supprimés. Cette action est irréversible.`}
                confirmLabel="Supprimer"
                onCancel={() => setDialog(null)}
                onConfirm={handleDeleteProgram}
            />
            <ConfirmDialog
                visible={dialog?.kind === 'deleteStep'}
                title="Retirer l'étape ?"
                message={
                    dialog?.kind === 'deleteStep'
                        ? `« ${dialog.step.exerciseName ?? 'Exercice supprimé'} » sera retiré de la séquence.`
                        : ''
                }
                confirmLabel="Retirer"
                onCancel={() => setDialog(null)}
                onConfirm={() => dialog?.kind === 'deleteStep' && handleDeleteStep(dialog.step.id)}
            />
        </Screen>
    );
}

// Nom, valeur héros et détail (séries, repos entre séries) d'une étape
function describeStep(step: StepWithExercise): { name: string; value: string; unit: string; detail?: string } {
    if (step.stepType !== StepType.EXERCISE) {
        return { name: 'Pause', value: String(step.durationSeconds ?? '?'), unit: 's' };
    }
    const isReps = step.exerciseMetricType === MetricType.REPS;
    const details: string[] = [];
    if ((step.sets ?? 1) > 1) details.push(`${step.sets} séries`);
    if (step.restAfterSetSeconds > 0) details.push(`repos ${formatSeconds(step.restAfterSetSeconds)} entre séries`);

    return {
        name: step.exerciseName ?? 'Exercice supprimé',
        value: String((isReps ? step.reps : step.durationSeconds) ?? '?'),
        unit: isReps ? 'rép.' : 's',
        detail: details.length > 0 ? details.join(' · ') : undefined,
    };
}

const s = StyleSheet.create({
    nav: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -10 },
    nameField: { gap: 6 },
    nameInput: {
        ...type.screenTitle,
        color: colors.text,
        paddingVertical: 0,
        paddingBottom: space.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    settings: { paddingVertical: 6, paddingLeft: 18, paddingRight: space.sm },
    hairline: { height: 1, backgroundColor: colors.hairline },
    sequence: { gap: 10 },
    emptyHint: { ...type.meta, color: colors.text2 },
    stepDragging: { backgroundColor: colors.surface2 },
    stepGap: { height: space.sm },
    handle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    addButton: { borderRadius: radius.md },
    hint: { ...type.caption, color: colors.text2, textAlign: 'center' },
});
