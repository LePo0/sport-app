import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { colors } from '../../../theme/colors';
import { type } from '../../../theme/typography';
import { space } from '../../../theme/layout';
import { getProgramById } from '../../../db/queries/programDao';
import { getStepsForProgram } from '../../../db/queries/programStepDao';
import { getPlayerSettings } from '../../../db/queries/profileDao';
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
import { FinishView } from '../../../components/player/FinishView';
import { computeFinishStats } from '../../../services/finishStats';
import { countedRestOverrun, LATE_END_TOLERANCE_MS, secondsSince, secondsUntil } from '../../../services/countdown';
import { cancelRestAlarms, prepareRestAlarms, scheduleRestAlarms } from '../../../services/restAlarm';

type ExerciseSet = Extract<PlayerAction, { kind: 'exercise-set' }>;

const PLACEMENT_SECONDS = 10;
// Rafraîchissement de l'affichage ; la valeur vient toujours de l'heure de fin
const TICK_MS = 250;

export default function ProgramPlayerScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const router = useRouter();
    const sessionStartTimeRef = useRef(Date.now());
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    // Réglage du profil, lu à l'ouverture ; sifflet par défaut
    const restAlarmSoundRef = useRef(true);
    // Fin du repos en cours (null hors repos) et total des repos dépassés de la séance
    const restEndsAtRef = useRef<number | null>(null);
    const restOverrunRef = useRef(0);

    const [programId, setProgramId] = useState<string | null>(id ?? null);
    const [programName, setProgramName] = useState('');
    const [restBetweenRoundsSeconds, setRestBetweenRoundsSeconds] = useState(0);
    const [playedRounds, setPlayedRounds] = useState(1);
    const [baseSteps, setBaseSteps] = useState<StepWithExercise[]>([]);
    const [sequence, setSequence] = useState<PlayerAction[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
    // Repos fini mais pas repris : secondes au-delà de la fin (« +0:47 »)
    const [overtimeSeconds, setOvertimeSeconds] = useState<number | null>(null);
    const [breathingGuide, setBreathingGuide] = useState(true);
    const [isPlacementPhase, setIsPlacementPhase] = useState(false);
    const [placementTargetIndex, setPlacementTargetIndex] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSavingSession, setIsSavingSession] = useState(false);
    const [isQuitDialogVisible, setIsQuitDialogVisible] = useState(false);
    const whistlePlayer = useAudioPlayer(require('../../../../assets/sounds/whistle.mp3'));
    // WAV et non MP3 : le MP3 ajoute un delai d'encodage qui cree un trou au rebouclage
    const clockTicPlayer = useAudioPlayer(require('../../../../assets/sounds/tic-tac.wav'));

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
        // Demande l'autorisation des notifications dès l'ouverture, pas au premier repos
        prepareRestAlarms().catch(console.error);
        getPlayerSettings()
            .then((settings) => {
                if (!isMounted) return;
                restAlarmSoundRef.current = settings.restAlarmSound;
                setBreathingGuide(settings.breathingGuide);
            })
            .catch(console.error);

        return () => {
            isMounted = false;
            clearTimer();
        };
    }, [id]);

    useEffect(() => {
        clearTimer();
        stopClockTicLoop();
        restEndsAtRef.current = null;
        setOvertimeSeconds(null);

        if (isPlacementPhase) {
            const endsAt = Date.now() + PLACEMENT_SECONDS * 1000;
            setRemainingSeconds(PLACEMENT_SECONDS);
            intervalRef.current = setInterval(() => {
                const left = secondsUntil(endsAt, Date.now());
                setRemainingSeconds(left);
                if (left === 0) {
                    clearTimer();
                    setIsPlacementPhase(false);
                    if (placementTargetIndex !== null) {
                        setCurrentIndex(placementTargetIndex);
                        setPlacementTargetIndex(null);
                    }
                }
            }, TICK_MS);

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
        // Heure de fin fixée au départ : le décompte reste juste si l'app passe en arrière-plan
        // (Android y suspend les timers JS) ; au retour, il reprend à la bonne valeur
        const endsAt = Date.now() + duration * 1000;

        setRemainingSeconds(duration);

        if (isTimedExerciseSet) {
            playWhistle();
            startClockTicLoop();
        }

        // Repos : la fin et une relance sonnent aussi hors de l'app (téléphone verrouillé, scroll…)
        let alarmIds: Promise<string[]> | null = null;
        if (isRest && duration > 0) {
            alarmIds = scheduleRestAlarms({
                endsAt,
                upNext: describeUpNext(sequence, currentIndex),
                sound: restAlarmSoundRef.current,
            });
        }

        if (isRest) restEndsAtRef.current = endsAt;

        // Les effets sonores ne vivent pas dans un updater de state (rejoué en dev/StrictMode)
        let lastShown = duration;
        let lastOvertime = 0;
        intervalRef.current = setInterval(() => {
            const now = Date.now();
            const left = secondsUntil(endsAt, now);
            if (left !== lastShown) {
                lastShown = left;
                setRemainingSeconds(left);
                if (left === 0) {
                    stopClockTicLoop();
                    // Fin atteinte hors de l'app : la notification a déjà sonné, pas de sifflet en retard
                    if (now - endsAt < LATE_END_TOLERANCE_MS) playWhistle();
                    // Exercice au temps : terminé ; repos : le temps dépassé continue de défiler
                    if (!isRest) clearTimer();
                }
            }
            if (isRest && left === 0) {
                const overtime = secondsSince(endsAt, now);
                if (overtime !== lastOvertime) {
                    lastOvertime = overtime;
                    setOvertimeSeconds(overtime);
                }
            }
        }, TICK_MS);

        return () => {
            clearTimer();
            stopClockTicLoop();
            alarmIds?.then(cancelRestAlarms).catch(console.error);
        };
    }, [currentIndex, currentAction, isSequenceFinished, isPlacementPhase, placementTargetIndex]);

    const elapsedSeconds = useMemo(
        () => Math.round((Date.now() - sessionStartTimeRef.current) / 1000),
        [currentIndex, isSequenceFinished]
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
        if (currentAction?.kind === 'rest' && restEndsAtRef.current !== null) {
            restOverrunRef.current += countedRestOverrun(restEndsAtRef.current, Date.now());
            restEndsAtRef.current = null;
        }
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
                })),
                restOverrunRef.current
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

    const finishStats = useMemo(() => computeFinishStats(sequence, playedRounds), [sequence, playedRounds]);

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
                    restOverrunSeconds={restOverrunRef.current}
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
                overtimeSeconds={overtimeSeconds}
                breathing={breathingGuide}
                upcoming={findNextExerciseSet(sequence, currentIndex)}
                skipLabel={overtimeSeconds ? 'Reprendre la séance' : 'Passer le repos'}
                onSkip={handleNext}
            />
        );
    } else if (currentAction?.kind === 'exercise-set') {
        body = (
            <ExerciseStepView
                key={currentIndex}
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

// « Pompes · série 2 sur 4 » pour la notification de fin de repos
function describeUpNext(sequence: PlayerAction[], fromIndex: number): string | null {
    const next = findNextExerciseSet(sequence, fromIndex);
    if (!next?.step.exerciseName) return null;
    return `${next.step.exerciseName} · série ${next.setIndex + 1} sur ${next.totalSets}`;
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
