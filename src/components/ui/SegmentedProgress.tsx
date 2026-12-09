import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { sizes, space } from '../../theme/layout';

interface SegmentedProgressProps {
    /** Nombre d'étapes (un segment par étape). */
    total: number;
    /** Index de l'étape courante ; `total` = séquence terminée. */
    current: number;
    /** `rest` : le segment courant est un repos (ambre). */
    currentTone?: 'accent' | 'rest';
}

// Fait = accent, courant = accent + glow (ou ambre si repos), à venir = surface2
export function SegmentedProgress({ total, current, currentTone = 'accent' }: SegmentedProgressProps) {
    const label = current >= total ? 'Séquence terminée' : `Étape ${current + 1} sur ${total}`;

    return (
        <View style={styles.row} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
            {Array.from({ length: total }, (_, i) => {
                const isDone = i < current;
                const isCurrent = i === current;
                const isRest = isCurrent && currentTone === 'rest';
                return (
                    <View
                        key={i}
                        style={[
                            styles.segment,
                            isDone && styles.done,
                            isCurrent && (isRest ? styles.currentRest : styles.current),
                        ]}
                    />
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', gap: space.xs },
    segment: {
        flex: 1,
        height: sizes.progressSegment,
        borderRadius: sizes.progressSegment / 2,
        backgroundColor: colors.surface2,
    },
    done: { backgroundColor: colors.accent },
    current: { backgroundColor: colors.accent, boxShadow: glow.active },
    currentRest: { backgroundColor: colors.rest, boxShadow: glow.rest },
});
