import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { textGlow } from '../../theme/glow';
import { fonts, type } from '../../theme/typography';
import { space } from '../../theme/layout';
import { formatClock, formatSeconds } from '../../services/format';
import { FinishStats } from '../../services/finishStats';
import { PrimaryButton } from '../ui/PrimaryButton';
import { SecondaryButton } from '../ui/SecondaryButton';
import { Stat } from '../ui/Stat';
import { Surface } from '../ui/Surface';

interface FinishViewProps {
    programName: string;
    elapsedSeconds: number;
    stats: FinishStats;
    /** Total des repos dépassés (au-delà de la marge de tolérance). */
    restOverrunSeconds: number;
    isSaving: boolean;
    onSave: () => void;
    onBonusRound: () => void;
}

// Fin de séance : le temps total est le héros (seul moment où le chrono est visible)
export function FinishView({ programName, elapsedSeconds, stats, restOverrunSeconds, isSaving, onSave, onBonusRound }: FinishViewProps) {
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

                {restOverrunSeconds > 0 ? (
                    <View style={styles.restLine}>
                        <View style={styles.restDot} />
                        <Text style={styles.restText}>Repos dépassés de {formatSeconds(restOverrunSeconds)} au total</Text>
                    </View>
                ) : stats.rests > 0 ? (
                    <View style={styles.restLine}>
                        <View style={styles.restDot} />
                        <Text style={styles.restText}>Tous les repos respectés</Text>
                    </View>
                ) : null}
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
    restLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
    restDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.rest },
    restText: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20, color: colors.rest },
    bottom: { gap: 10, paddingBottom: space.xxxl },
});
