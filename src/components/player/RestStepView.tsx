import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { radius, space } from '../../theme/layout';
import { MetricType } from '../../types/enums';
import { PlayerAction } from '../../services/programSequence';
import { formatSeconds } from '../../services/format';
import { ExerciseMedia } from '../ExerciseMedia';
import { SecondaryButton } from '../ui/SecondaryButton';
import { SectionLabel } from '../ui/SectionLabel';
import { Surface } from '../ui/Surface';
import { RestRing } from './RestRing';

type ExerciseSet = Extract<PlayerAction, { kind: 'exercise-set' }>;

interface RestStepViewProps {
    /** « Repos » ou « Placement ». */
    label: string;
    remainingSeconds: number;
    totalSeconds: number;
    /** Repos fini mais pas repris : secondes au-delà de la fin. */
    overtimeSeconds?: number | null;
    /** Guide de respiration (réglage du profil) ; jamais pendant le placement. */
    breathing?: boolean;
    upcoming: ExerciseSet | null;
    skipLabel: string;
    onSkip: () => void;
}

// Lecteur — repos / placement : anneau ambre, carte « À suivre », bouton passer
export function RestStepView({ label, remainingSeconds, totalSeconds, overtimeSeconds, breathing, upcoming, skipLabel, onSkip }: RestStepViewProps) {
    return (
        <View style={styles.root}>
            <View style={styles.center}>
                <RestRing
                    label={label}
                    remainingSeconds={remainingSeconds}
                    totalSeconds={totalSeconds}
                    overtimeSeconds={overtimeSeconds}
                    breathing={breathing}
                />
            </View>

            <View style={styles.bottom}>
                {upcoming ? <UpNextCard action={upcoming} /> : null}
                <SecondaryButton label={skipLabel} size="player" iconRight="skip" onPress={onSkip} />
            </View>
        </View>
    );
}

function UpNextCard({ action }: { action: ExerciseSet }) {
    const { step } = action;
    const isTimed = step.exerciseMetricType === MetricType.TIME;
    const value = isTimed ? formatSeconds(step.durationSeconds ?? 0) : String(step.reps ?? '?');

    return (
        <Surface style={styles.card}>
            <ExerciseMedia
                key={step.id}
                mediaPath={step.mediaPath}
                mediaType={step.mediaType}
                paused
                placeholderIconSize={22}
                style={styles.thumb}
            />
            <View style={styles.cardBody}>
                <SectionLabel>À suivre</SectionLabel>
                <Text style={styles.cardName} numberOfLines={2}>{step.exerciseName ?? 'Exercice supprimé'}</Text>
            </View>
            <Text style={styles.cardValue}>
                {value}
                {!isTimed ? <Text style={styles.cardUnit}> rép.</Text> : null}
            </Text>
        </Surface>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    bottom: { gap: 14, paddingBottom: space.xxxl },
    card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: 14, paddingRight: space.xl },
    thumb: { width: 56, height: 56, borderRadius: radius.sm },
    cardBody: { flex: 1, gap: space.xs },
    cardName: { ...type.bodyMedium, fontSize: 17, color: colors.text },
    cardValue: { ...type.stat, color: colors.text },
    cardUnit: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text2 },
});
