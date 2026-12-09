import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { type } from '../../theme/typography';
import { formatClock } from '../../services/format';

interface RestRingProps {
    label: string;
    remainingSeconds: number;
    totalSeconds: number;
    size?: number;
}

const STROKE = 8;

// Anneau de compte à rebours ambre : l'élément lumineux de l'écran de repos
export function RestRing({ label, remainingSeconds, totalSeconds, size = 250 }: RestRingProps) {
    const r = (size - STROKE) / 2;
    const circumference = 2 * Math.PI * r;
    const progress = totalSeconds > 0 ? Math.min(1, Math.max(0, remainingSeconds / totalSeconds)) : 0;

    return (
        <View
            style={[styles.root, { width: size, height: size, borderRadius: size / 2 }]}
            accessible
            accessibilityRole="timer"
            accessibilityLabel={`${label}, ${remainingSeconds} secondes restantes`}
        >
            <Svg width={size} height={size} style={styles.svg}>
                <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface2} strokeWidth={STROKE} fill="none" />
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={colors.rest}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={circumference * (1 - progress)}
                />
            </Svg>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.time} numberOfLines={1} adjustsFontSizeToFit>
                {formatClock(remainingSeconds)}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { alignItems: 'center', justifyContent: 'center', boxShadow: glow.rest },
    // Départ en haut, sens horaire
    svg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
    label: { ...type.sectionLabel, fontSize: 13, color: colors.rest },
    time: { ...type.displayM, color: colors.text, maxWidth: '80%', textAlign: 'center' },
});
