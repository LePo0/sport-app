import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { colors } from '../../../theme/colors';
import { type } from '../../../theme/typography';
import { space } from '../../../theme/layout';
import { getProgramById } from '../../../db/queries/programDao';
import { getStepsForProgram } from '../../../db/queries/programStepDao';
import { createSession } from '../../../db/queries/sessionDao';
import { MetricType } from '../../../types/enums';
import { StepWithExercise } from '../../../types/program';
import { buildRoundActions, buildPlayerSequence, PlayerAction } from '../../../services/programSequence';
import { Screen } from '../../../components/ui/Screen';
import { SecondaryButton } from '../../../components/ui/SecondaryButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { PlayerHeader } from '../../../components/player/PlayerHeader';
import { ExerciseStepView, NextInfo } from '../../../components/player/ExerciseStepView';
import { RestStepView } from '../../../components/player/RestStepView';
import { FinishView, FinishStats } from '../../../components/player/FinishView';

type ExerciseSet = Extract<PlayerAction, { kind: 'exercise-set' }>;

const PLACEMENT_SECONDS = 10;

export default function ProgramPlayerScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const router = useRouter();
    const sessionStartTimeRef = useRef(Date.now());
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const [programId, setProgramId] = useState<string | null>(id ?? null);
    const [programName, setProgramName] = useState('');
    const [restBetweenRoundsSeconds, setRestBetweenRoundsSeconds] = useState(0);
    const [playedRounds, setPlayedRounds] = useState(1);
    const [baseSteps, setBaseSteps] = useState<StepWithExercise[]>([]);
    const [sequence, setSequence] = useState<PlayerAction[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
    const [isPlacementPhase, setIsPlacementPhase] = useState(false);
    const [placementTargetIndex, setPlacementTargetIndex] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSavingSession, setIsSavingSession] = useState(false);
    const [isQuitDialogVisible, setIsQuitDialogVisible] = useState(false);
    const whistlePlayer = useAudioPlayer(require('../../../../assets/sounds/whistle.mp3'));
    // WAV et non MP3 : le MP3 ajoute un delai d'encodage qui cree un trou au rebouclage
    const clockTicPlayer = useAudioPlayer(require('../../../../assets/sounds/clock-ticking.wav'));

    const currentAction = sequence[currentIndex] ?? null;
    const isSequenceFinished = sequence.length > 0 && currentIndex >= sequence.length;

    useEffect(() => {
        let isMounted = true;

        async function loadPlayerData() {
            if (!id) return;
            try {
                const [program, steps] = await Promise.all([
                    getProgramById(id),
                    getStepsForProgram(id),
                ]);

                if (!isMounted) return;
                if (program) {
                    setProgramId(program.id);
                    setProgramName(program.name);
                    setRestBetweenRoundsSeconds(program.restBetweenRoundsSeconds);
                    setPlayedRounds(program.rounds);
                    setBaseSteps(steps);
                    setSequence(buildPlayerSequence(steps, program.rounds, program.restBetweenRoundsSeconds));
                }
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        loadPlayerData().catch(console.error);

        return () => {
            isMounted = false;
            clearTimer();
        };
    }, [id]);

    useEffect(() => {
        clearTimer();
        stopClockTicLoop();

        if (isPlacementPhase) {
            setRemainingSeconds(PLACEMENT_SECONDS);
            intervalRef.current = setInterval(() => {
                setRemainingSeconds((prev) => {
                    if (prev === null) return null;
                    if (prev <= 1) {
                        clearTimer();
                        setIsPlacementPhase(false);
                        if (placementTargetIndex !== null) {
                            setCurrentIndex(placementTargetIndex);
                            setPlacementTargetIndex(null);
                        }
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

            return () => {
                clearTimer();
            };
        }

        if (!currentAction || isSequenceFinished) {
            setRemainingSeconds(null);
            return;
        }

        const isTimedExerciseSet = currentAction.kind === 'exercise-set'
            && currentAction.step.exerciseMetricType === MetricType.TIME;
        const isRest = currentAction.kind === 'rest';

        if (!isTimedExerciseSet && !isRest) {
            setRemainingSeconds(null);
            return;
        }

        const duration = currentAction.kind === 'exercise-set'
            ? currentAction.step.durationSeconds ?? 0
            : currentAction.durationSeconds;

        setRemainingSeconds(duration);

        if (isTimedExerciseSet) {
            playWhistle();
            startClockTicLoop();
        }

        // Le compte à rebours est piloté par une variable locale : les effets sonores
        // ne doivent pas vivre dans un updater de state (rejoué en dev/StrictMode)
        let secondsLeft = duration;
        intervalRef.current = setInterval(() => {
            secondsLeft = secondsLeft > 0 ? secondsLeft - 1 : 0;
            setRemainingSeconds(secondsLeft);
            if (secondsLeft === 0) {
                clearTimer();
                stopClockTicLoop();
                playWhistle();
            }
        }, 1000);

        return () => {
            clearTimer();
            stopClockTicLoop();
        };
    }, [currentIndex, currentAction, isSequenceFinished, isPlacementPhase, placementTargetIndex]);

    const elapsedSeconds = useMemo(
        () => Math.round((Date.now() - sessionStartTimeRef.current) / 1000),
        [currentIndex, isSequenceFinished, isSavingSession]
    );

    // Bouton retour Android : même confirmation que le bouton fermer (pas de sortie silencieuse).
    // Sans séquence (chargement, programme vide ou introuvable), le retour reste normal.
    const hasSequence = sequence.length > 0;
    useFocusEffect(
        useCallback(() => {
            if (!hasSequence) return;
            const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
                if (!isSavingSession) setIsQuitDialogVisible(true);
                return true; // consommé : la navigation par défaut n'a pas lieu
            });
            return () => subscription.remove();
        }, [hasSequence, isSavingSession])
    );

    function clearTimer() {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }

    // Le player natif peut déjà être libéré si l'écran a été quitté entre-temps
    function safeAudioCall(fn: () => void) {
        try {
            fn();
        } catch {
            // ignoré
        }
    }

    function playWhistle() {
        safeAudioCall(() => { whistlePlayer.seekTo(0); whistlePlayer.play(); });
    }

    // Bouclage natif : le moteur audio enchaîne les répétitions sans timer JS, donc sans dérive
    function startClockTicLoop() {
        safeAudioCall(() => {
            clockTicPlayer.loop = true;
            clockTicPlayer.seekTo(0);
            clockTicPlayer.play();
        });
    }

    function stopClockTicLoop() {
        safeAudioCall(() => {
            clockTicPlayer.pause();
            clockTicPlayer.seekTo(0);
        });
    }

    function handleNext() {
        clearTimer();
        const nextIndex = currentIndex + 1;
        if (nextIndex >= sequence.length) {
            setCurrentIndex(nextIndex);
            return;
        }

        const nextAction = sequence[nextIndex];
        if (nextAction.kind === 'exercise-set') {
            setPlacementTargetIndex(nextIndex);
            setIsPlacementPhase(true);
        } else {
            setCurrentIndex(nextIndex);
        }
    }

    function handleSkipPlacement() {
        clearTimer();
        setIsPlacementPhase(false);
        if (placementTargetIndex !== null) {
            setCurrentIndex(placementTargetIndex);
            setPlacementTargetIndex(null);
        }
    }

    function goBack() {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/programs');
        }
    }

    function handleQuit() {
        setIsQuitDialogVisible(true);
    }

    function confirmQuit() {
        setIsQuitDialogVisible(false);
        clearTimer();
        stopClockTicLoop();
        goBack();
    }

    async function handleFinish() {
        if (!programId) return;
        setIsSavingSession(true);
        try {
            await createSession(
                programId,
                programName,
                new Date(),
                elapsedSeconds,
                playedRounds,
                restBetweenRoundsSeconds,
                baseSteps.map((step, index) => ({
                    stepType: step.stepType,
                    exerciseName: step.exerciseName,
                    orderIndex: index,
                    sets: step.sets,
                    reps: step.reps,
                    durationSeconds: step.durationSeconds,
                    restAfterSetSeconds: step.restAfterSetSeconds,
                    restAfterExerciseSeconds: step.restAfterExerciseSeconds,
                }))
            );
            clearTimer();
            goBack();
        } catch (error) {
            Alert.alert('Erreur', 'Impossible de sauvegarder la session');
            console.error(error);
        } finally {
            setIsSavingSession(false);
        }
    }

    function handleAddAnotherRound() {
        if (baseSteps.length === 0) return;
        setSequence((prev) => [...prev, ...buildRoundActions(baseSteps, playedRounds + 1)]);
        setPlayedRounds((prev) => prev + 1);
    }

    // Stats de fin calculées depuis la séquence jouée (pas de nouvelle table)
    const finishStats = useMemo<FinishStats>(() => {
        const sets = sequence.filter((a): a is ExerciseSet => a.kind === 'exercise-set');
        return {
            rounds: playedRounds,
            exercisesPlayed: sets.filter((a) => a.setIndex === 0).length,
            totalReps: sets.reduce(
                (sum, a) => sum + (a.step.exerciseMetricType === MetricType.REPS ? a.step.reps ?? 0 : 0),
                0
            ),
        };
    }, [sequence, playedRounds]);

    const quitDialog = (
        <ConfirmDialog
            visible={isQuitDialogVisible}
            title="Quitter la séance ?"
            message="La séance en cours ne sera pas enregistrée."
            confirmLabel="Quitter"
            onConfirm={confirmQuit}
            onCancel={() => setIsQuitDialogVisible(false)}
        />
    );

    if (isLoading) {
        return (
            <Screen style={s.center}>
                <ActivityIndicator size="large" color={colors.accent} />
            </Screen>
        );
    }

    if (!programId || !programName || sequence.length === 0) {
        return (
            <Screen style={s.center}>
                <Text style={s.emptyTitle}>{programName || 'Programme introuvable'}</Text>
                {programName ? <Text style={s.emptyText}>Ce programme ne contient aucune étape.</Text> : null}
                <SecondaryButton label="Retour" onPress={goBack} style={s.emptyButton} />
            </Screen>
        );
    }

    if (isSequenceFinished) {
        const lastRound = sequence[sequence.length - 1].round;
        const lastRoundLength = sequence.filter((a) => a.round === lastRound).length;
        return (
            <Screen gap={0}>
                <PlayerHeader onClose={handleQuit} progress={{ total: lastRoundLength, current: lastRoundLength }} />
                <FinishView
                    programName={programName}
                    elapsedSeconds={elapsedSeconds}
                    stats={finishStats}
                    isSaving={isSavingSession}
                    onSave={handleFinish}
                    onBonusRound={handleAddAnotherRound}
                />
                {quitDialog}
            </Screen>
        );
    }

    // Étape affichée dans la progression : la cible du placement, sinon l'étape courante
    const displayedIndex = isPlacementPhase && placementTargetIndex !== null ? placementTargetIndex : currentIndex;
    const displayedRound = sequence[displayedIndex]?.round ?? 1;
    const roundIndexes = sequence.flatMap((a, i) => (a.round === displayedRound ? [i] : []));
    const isRestLike = isPlacementPhase || currentAction?.kind === 'rest';
    const header = (
        <PlayerHeader
            label={`${programName} · Tour ${displayedRound}/${playedRounds}`}
            onClose={handleQuit}
            progress={{
                total: roundIndexes.length,
                current: roundIndexes.indexOf(displayedIndex),
                tone: isRestLike ? 'rest' : 'accent',
            }}
        />
    );

    let body: React.ReactNode = null;
    if (isPlacementPhase) {
        const target = placementTargetIndex !== null ? (sequence[placementTargetIndex] as ExerciseSet) : null;
        body = (
            <RestStepView
                label="Placement"
                remainingSeconds={remainingSeconds ?? PLACEMENT_SECONDS}
                totalSeconds={PLACEMENT_SECONDS}
                upcoming={target}
                skipLabel="Passer"
                onSkip={handleSkipPlacement}
            />
        );
    } else if (currentAction?.kind === 'rest') {
        body = (
            <RestStepView
                label="Repos"
                remainingSeconds={remainingSeconds ?? currentAction.durationSeconds}
                totalSeconds={currentAction.durationSeconds}
                upcoming={findNextExerciseSet(sequence, currentIndex)}
                skipLabel="Passer le repos"
                onSkip={handleNext}
            />
        );
    } else if (currentAction?.kind === 'exercise-set') {
        body = (
            <ExerciseStepView
                action={currentAction}
                remainingSeconds={remainingSeconds}
                next={describeNext(sequence, currentIndex)}
                onNext={handleNext}
            />
        );
    }

    return (
        <Screen gap={0}>
            {header}
            {body}
            {quitDialog}
        </Screen>
    );
}

function findNextExerciseSet(sequence: PlayerAction[], fromIndex: number): ExerciseSet | null {
    for (let i = fromIndex + 1; i < sequence.length; i++) {
        const action = sequence[i];
        if (action.kind === 'exercise-set') return action;
    }
    return null;
}

// « Ensuite · Repos 20 s puis X » ou « Ensuite · X » ; null en fin de séquence
function describeNext(sequence: PlayerAction[], index: number): NextInfo | null {
    const next = sequence[index + 1];
    if (!next) return null;
    if (next.kind === 'rest') {
        return { restSeconds: next.durationSeconds, exerciseName: next.nextExerciseName };
    }
    return { restSeconds: null, exerciseName: next.step.exerciseName };
}

const s = StyleSheet.create({
    center: { justifyContent: 'center', alignItems: 'center' },
    emptyTitle: { ...type.screenTitle, color: colors.text, textAlign: 'center' },
    emptyText: { ...type.body, color: colors.text2, textAlign: 'center', marginTop: space.sm },
    emptyButton: { alignSelf: 'stretch', marginTop: space.xxl },
});
