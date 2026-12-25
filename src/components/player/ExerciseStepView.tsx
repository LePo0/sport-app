import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { screenPadding, space } from '../../theme/layout';
import { MetricType } from '../../types/enums';
import { PlayerAction } from '../../services/programSequence';
import { formatClock, formatSeconds } from '../../services/format';
import { ExerciseMedia } from '../ExerciseMedia';
import { PrimaryButton } from '../ui/PrimaryButton';

type ExerciseSet = Extract<PlayerAction, { kind: 'exercise-set' }>;

export interface NextInfo {
    restSeconds: number | null;
    exerciseName: string | null;
}

interface ExerciseStepViewProps {
    action: ExerciseSet;
    remainingSeconds: number | null;
    next: NextInfo | null;
    onNext: () => void;
}

// Lecteur — exercice : média sur bg, nom, valeur héros, « Ensuite », Suivant
export function ExerciseStepView({ action, remainingSeconds, next, onNext }: ExerciseStepViewProps) {
    const { step, setIndex, totalSets } = action;
    const isTimed = step.exerciseMetricType === MetricType.TIME;
    const hasMedia = !!step.mediaPath;
    const setLabel = `série ${setIndex + 1} sur ${totalSets}`;
    // Série en répétitions : chronomètre qui démarre avec la série (le parent remonte la vue à chaque série)
    const stopwatchSeconds = useStopwatch(!isTimed && !!step.exerciseName);

    return (
        <View style={styles.root}>
            {hasMedia ? (
                <ExerciseMedia
                    key={step.id}
                    mediaPath={step.mediaPath}
                    mediaType={step.mediaType}
                    fit="contain"
                    style={styles.media}
                />
            ) : null}

            <View style={[styles.center, !hasMedia && styles.centerNoMedia]}>
                {step.exerciseName ? (
                    <>
                        <Text style={styles.name} numberOfLines={2}>{step.exerciseName}</Text>
                        <Text
                            style={styles.value}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            accessibilityLiveRegion={isTimed ? 'polite' : 'none'}
                        >
                            {isTimed ? formatClock(remainingSeconds ?? 0) : String(step.reps ?? '?')}
                        </Text>
                        <Text style={styles.legend}>
                            {isTimed ? 'restant' : 'répétitions'} · {setLabel}
                        </Text>
                        {stopwatchSeconds !== null ? (
                            <View
                                style={styles.stopwatch}
                                accessible
                                accessibilityLabel={`Chronomètre ${formatClock(stopwatchSeconds)}`}
                            >
                                <Text style={styles.stopwatchValue}>{formatClock(stopwatchSeconds)}</Text>
                                <Text style={styles.stopwatchLabel}>chrono</Text>
                            </View>
                        ) : null}
                    </>
                ) : (
                    <>
                        <Text style={styles.name}>Exercice supprimé</Text>
                        <Text style={[styles.legend, styles.legendSpaced]}>
                            Étape conservée pour laisser le programme se dérouler normalement.
                        </Text>
                    </>
                )}
            </View>

            <View style={styles.bottom}>
                <NextLine next={next} />
                <PrimaryButton label="Suivant" variant="player" iconRight="arrowRight" onPress={onNext} />
            </View>
        </View>
    );
}

// Secondes écoulées depuis le montage ; null si désactivé
function useStopwatch(enabled: boolean): number | null {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        if (!enabled) return;
        const startedAt = Date.now();
        setSeconds(0);
        // Calculé depuis l'heure de départ : pas de dérive si un tick est retardé
        const interval = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 250);
        return () => clearInterval(interval);
    }, [enabled]);
    return enabled ? seconds : null;
}

function NextLine({ next }: { next: NextInfo | null }) {
    if (!next) {
        return <Text style={[styles.next, styles.nextEnd]}>Ensuite · fin du tour</Text>;
    }
    return (
        <View style={styles.nextRow}>
            <Text style={[styles.next, styles.nextFixed]}>Ensuite</Text>
            {next.restSeconds !== null ? (
                <>
                    <View style={styles.restDot} />
                    <Text style={[styles.next, styles.nextFixed, styles.nextRest]}>Repos {formatSeconds(next.restSeconds)}</Text>
                    {next.exerciseName ? (
                        <Text style={[styles.next, styles.nextName]} numberOfLines={1} ellipsizeMode="tail">
                            puis {next.exerciseName}
                        </Text>
                    ) : null}
                </>
            ) : (
                <Text style={[styles.next, styles.nextName]} numberOfLines={1} ellipsizeMode="tail">
                    · {next.exerciseName ?? 'Exercice supprimé'}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    // Le média cède sa hauteur (300 au plus, 120 au moins) pour que le nom, la valeur
    // et le chrono ne débordent jamais sur la ligne « Ensuite » et le bouton
    media: { flexBasis: 300, flexShrink: 1, minHeight: 120, marginTop: space.lg, marginHorizontal: -screenPadding, width: 'auto' },
    center: { flexGrow: 1, flexShrink: 0, alignItems: 'center', paddingTop: space.sm, paddingBottom: space.lg },
    centerNoMedia: { justifyContent: 'center' },
    name: { ...type.exerciseTitle, color: colors.text, textAlign: 'center' },
    // Chiffres à chasse fixe : le chrono ne bouge pas d'une seconde à l'autre
    value: { ...type.displayXL, fontVariant: ['tabular-nums'], letterSpacing: -3, color: colors.text, marginTop: space.sm, textAlign: 'center' },
    legend: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.text2, textAlign: 'center' },
    legendSpaced: { marginTop: space.md },
    stopwatch: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: space.sm,
        marginTop: space.lg,
        paddingVertical: space.sm,
        paddingHorizontal: space.lg,
        borderRadius: 999,
        backgroundColor: colors.surface,
    },
    stopwatchValue: { ...type.stat, fontVariant: ['tabular-nums'], color: colors.accent },
    stopwatchLabel: { ...type.meta, color: colors.text2 },
    bottom: { gap: 14, paddingBottom: space.xxxl },
    nextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
    next: { ...type.meta, color: colors.text2 },
    // Seul le nom de l'exercice suivant se raccourcit (« puis Pompes dia… »), le reste reste entier
    nextFixed: { flexShrink: 0 },
    nextName: { flexShrink: 1 },
    nextEnd: { textAlign: 'center' },
    nextRest: { fontFamily: fonts.bodySemi, color: colors.rest },
    restDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.rest },
});
