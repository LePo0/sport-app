import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { space } from '../../theme/layout';
import { getSessionDetail, getSessionSteps } from '../../db/queries/sessionDao';
import { getStepsForProgram } from '../../db/queries/programStepDao';
import { StepType } from '../../types/enums';
import { Session, SessionStep } from '../../types/session';
import { StepWithExercise } from '../../types/program';
import { formatClock, formatSeconds } from '../../services/format';
import { Screen } from '../../components/ui/Screen';
import { IconButton } from '../../components/ui/IconButton';
import { SectionLabel } from '../../components/ui/SectionLabel';
import { Stat } from '../../components/ui/Stat';
import { StepRow, RestRow } from '../../components/ui/StepRow';

type SessionDetail = Awaited<ReturnType<typeof getSessionDetail>>;

/** Champs communs au snapshot (SessionStep) et aux étapes actuelles du programme. */
interface StepLike {
    stepType: StepType;
    exerciseName: string | null;
    sets: number | null;
    reps: number | null;
    durationSeconds: number | null;
    restAfterSetSeconds: number | null;
    restAfterExerciseSeconds: number | null;
}

function formatSessionDate(timestamp: number): string {
    const date = new Date(timestamp);
    const day = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    return `${day} · ${time}`;
}

// Répétitions totales jouées : reps × séries × tours (même calcul que l'écran de fin)
function totalReps(steps: SessionStep[], rounds: number): number {
    return steps.reduce(
        (sum, step) => sum + (step.stepType === StepType.EXERCISE && step.reps !== null ? step.reps * (step.sets ?? 1) : 0),
        0
    ) * rounds;
}

export default function SessionDetailScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const router = useRouter();
    const [session, setSession] = useState<SessionDetail>(null);
    const [playedSteps, setPlayedSteps] = useState<SessionStep[]>([]);
    const [programCurrentSteps, setProgramCurrentSteps] = useState<StepWithExercise[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        async function load() {
            if (!id) return;
            try {
                const [sessionData, stepsData] = await Promise.all([getSessionDetail(id), getSessionSteps(id)]);
                const currentStepsData = sessionData ? await getStepsForProgram(sessionData.programId) : [];

                if (!isMounted) return;
                setSession(sessionData);
                setPlayedSteps(stepsData);
                setProgramCurrentSteps(currentStepsData);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        }

        load().catch(console.error);
        return () => {
            isMounted = false;
        };
    }, [id]);

    const back = (
        <View style={s.nav}>
            <IconButton icon="back" variant="ghost" iconSize={22} onPress={() => router.back()} accessibilityLabel="Retour" />
        </View>
    );

    if (isLoading) {
        return (
            <Screen>
                {back}
                <ActivityIndicator color={colors.accent} style={s.loader} />
            </Screen>
        );
    }

    if (!session) {
        return (
            <Screen>
                {back}
                <Text style={s.title}>Séance introuvable</Text>
            </Screen>
        );
    }

    return (
        <Screen scroll gap={22}>
            {back}

            <View style={s.head}>
                <SectionLabel>{formatSessionDate(session.date)}</SectionLabel>
                <Text style={s.title}>{session.programName}</Text>
                {session.restBetweenRoundsSeconds > 0 ? (
                    <Text style={s.meta}>Repos entre tours {formatSeconds(session.restBetweenRoundsSeconds)}</Text>
                ) : null}
            </View>

            <View style={s.stats}>
                <Stat value={formatClock(session.totalDurationSeconds)} label="durée" />
                <Stat value={session.rounds} label={session.rounds > 1 ? 'tours' : 'tour'} />
                <Stat value={totalReps(playedSteps, session.rounds)} label="répétitions" />
            </View>

            {/* 0 aussi pour les séances d'avant la mesure : rien n'est affiché */}
            {session.restOverrunSeconds > 0 ? (
                <Text style={s.restOverrun}>Repos dépassés de {formatSeconds(session.restOverrunSeconds)} au total</Text>
            ) : null}

            <View style={s.section}>
                <SectionLabel>Séquence jouée</SectionLabel>
                <StepList steps={playedSteps} keyOf={(step) => String(step.id)} />
            </View>

            {programCurrentSteps.length > 0 ? (
                <View style={s.section}>
                    <SectionLabel>Structure actuelle du programme</SectionLabel>
                    <Text style={s.meta}>
                        Version actuelle du programme, pas forcément celle jouée lors de cette séance.
                    </Text>
                    <StepList steps={programCurrentSteps} keyOf={(step) => step.id} />
                </View>
            ) : null}
        </Screen>
    );
}

// Étapes numérotées, repos après exercice en ligne ambre entre deux étapes
function StepList<T extends StepLike>({ steps, keyOf }: { steps: T[]; keyOf: (step: T) => string }) {
    if (steps.length === 0) return <Text style={s.meta}>Aucune étape.</Text>;

    return (
        <View>
            {steps.map((step, index) => {
                const isLast = index === steps.length - 1;
                const restAfter = step.stepType === StepType.EXERCISE ? step.restAfterExerciseSeconds ?? 0 : 0;
                return (
                    <View key={keyOf(step)}>
                        <StepRow index={index + 1} {...describeStep(step)} />
                        {!isLast && restAfter > 0 ? (
                            <RestRow label={`Repos ${formatSeconds(restAfter)}`} />
                        ) : (
                            <View style={s.stepGap} />
                        )}
                    </View>
                );
            })}
        </View>
    );
}

function describeStep(step: StepLike): { name: string; value: string; unit: string; detail?: string } {
    if (step.stepType !== StepType.EXERCISE) {
        return { name: 'Pause', value: String(step.durationSeconds ?? '?'), unit: 's' };
    }
    const isReps = step.reps !== null;
    const details: string[] = [];
    if ((step.sets ?? 1) > 1) details.push(`${step.sets} séries`);
    if (step.restAfterSetSeconds) details.push(`repos ${formatSeconds(step.restAfterSetSeconds)} entre séries`);

    return {
        name: step.exerciseName ?? 'Exercice supprimé',
        value: String((isReps ? step.reps : step.durationSeconds) ?? '?'),
        unit: isReps ? 'rép.' : 's',
        detail: details.length > 0 ? details.join(' · ') : undefined,
    };
}

const s = StyleSheet.create({
    nav: { flexDirection: 'row', marginHorizontal: -10, marginBottom: -6 },
    loader: { marginTop: space.xxxl },
    head: { gap: space.sm },
    title: { ...type.screenTitle, color: colors.text },
    meta: { ...type.meta, color: colors.text2 },
    stats: { flexDirection: 'row', gap: space.sm },
    restOverrun: { ...type.meta, fontFamily: fonts.bodySemi, color: colors.rest, marginTop: -space.sm },
    section: { gap: 10 },
    stepGap: { height: space.sm },
});
