import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { textGlow } from '../../theme/glow';
import { fonts, type } from '../../theme/typography';
import { space } from '../../theme/layout';
import { formatClock } from '../../services/format';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { Stat } from '../ui/Stat';
import { Surface } from '../ui/Surface';

export interface FinishStats {
    rounds: number;
    exercisesPlayed: number;
    totalReps: number;
}

interface FinishViewProps {
    programName: string;
    elapsedSeconds: number;
    stats: FinishStats;
    isSaving: boolean;
    onSave: () => void;
    onBonusRound: () => void;
}

// Fin de séance : le temps total est le héros (seul moment où le chrono est visible)
export function FinishView({ programName, elapsedSeconds, stats, isSaving, onSave, onBonusRound }: FinishViewProps) {
    return (
        <View style={styles.root}>
            <View style={styles.center}>
                <Text style={styles.eyebrow}>Séance terminée</Text>
                <Text style={styles.name} numberOfLines={2}>{programName}</Text>
                <Text style={styles.time} numberOfLines={1} adjustsFontSizeToFit>
                    {formatClock(elapsedSeconds)}
                </Text>
                <Text style={styles.timeLabel}>temps total</Text>

                <Surface style={styles.stats}>
                    <Stat value={stats.rounds} label="tours" style={styles.stat} />
                    <Stat value={stats.exercisesPlayed} label="exercices joués" style={styles.stat} />
                    <Stat value={stats.totalReps} label="répétitions" style={styles.stat} />
                </Surface>
            </View>

            <View style={styles.bottom}>
                <PrimaryButton label="Enregistrer la séance" variant="player" onPress={onSave} loading={isSaving} />
                <SecondaryButton label="Faire un tour bonus" onPress={onBonusRound} disabled={isSaving} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
    eyebrow: {
        fontFamily: fonts.bodySemi,
        fontSize: 13,
        lineHeight: 18,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: colors.text2,
    },
    name: { ...type.exerciseTitle, color: colors.text, textAlign: 'center' },
    time: { ...type.displayL, ...textGlow, letterSpacing: -2.6, color: colors.accent, marginTop: space.xl, textAlign: 'center' },
    timeLabel: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text2 },
    stats: { flexDirection: 'row', alignSelf: 'stretch', marginTop: 40, paddingVertical: space.xl, paddingHorizontal: space.sm, gap: space.sm },
    stat: { alignItems: 'center' },
    bottom: { gap: 10, paddingBottom: space.xxxl },
});
