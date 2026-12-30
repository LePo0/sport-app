import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { type } from '../../theme/typography';
import { formatClock } from '../../services/format';
import { breathingPhaseAt } from '../../services/breathing';
import { BreathingGuide } from './BreathingGuide';

interface RestRingProps {
    label: string;
    remainingSeconds: number;
    totalSeconds: number;
    /** Au-delà de la fin : l'anneau, vide, affiche « +0:47 » sous « Repos dépassé ». */
    overtimeSeconds?: number | null;
    /** Guide de respiration dans l'anneau (repos uniquement, pas une fois le repos dépassé). */
    breathing?: boolean;
    size?: number;
}

const STROKE = 8;
const TICK_MS = 1000;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const ratio = (seconds: number, total: number) => (total > 0 ? Math.min(1, Math.max(0, seconds / total)) : 0);

// Anneau de compte à rebours ambre : l'élément lumineux de l'écran de repos
export function RestRing({ label, remainingSeconds, totalSeconds, overtimeSeconds, breathing = false, size = 250 }: RestRingProps) {
    const isOvertime = !!overtimeSeconds && overtimeSeconds > 0;
    const breath = breathing && !isOvertime && remainingSeconds > 0 ? breathingPhaseAt(totalSeconds - remainingSeconds) : null;
    const r = (size - STROKE) / 2;
    const circumference = 2 * Math.PI * r;

    // L'anneau se vide en continu : à chaque seconde affichée, il glisse linéairement
    // jusqu'à la valeur de la seconde suivante, qu'il atteint au moment du tic
    const progress = useRef(new Animated.Value(ratio(remainingSeconds, totalSeconds))).current;
    const previousRef = useRef({ remainingSeconds, totalSeconds });

    useEffect(() => {
        const previous = previousRef.current;
        previousRef.current = { remainingSeconds, totalSeconds };
        // Nouveau compte à rebours (autre durée, ou temps qui remonte) : repart du plein
        if (totalSeconds !== previous.totalSeconds || remainingSeconds > previous.remainingSeconds) {
            progress.setValue(ratio(remainingSeconds, totalSeconds));
        }
        const animation = Animated.timing(progress, {
            toValue: ratio(remainingSeconds - 1, totalSeconds),
            duration: remainingSeconds > 0 ? TICK_MS : 0,
            easing: Easing.linear,
            useNativeDriver: false,
        });
        animation.start();
        return () => animation.stop();
    }, [remainingSeconds, totalSeconds, progress]);

    const strokeDashoffset = progress.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });

    return (
        <View
            style={[styles.root, { width: size, height: size, borderRadius: size / 2 }]}
            accessible
            accessibilityRole="timer"
            accessibilityLabel={
                isOvertime
                    ? `Repos dépassé de ${overtimeSeconds} secondes`
                    : `${label}, ${remainingSeconds} secondes restantes`
            }
        >
            <Svg width={size} height={size} style={styles.svg}>
                <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surface2} strokeWidth={STROKE} fill="none" />
                <AnimatedCircle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={colors.rest}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                />
            </Svg>
            {breath ? <BreathingGuide phase={breath.phase} secondsLeft={breath.secondsLeft} size={size - STROKE * 6} /> : null}
            <Text style={styles.label}>{isOvertime ? 'Repos dépassé' : label}</Text>
            <Text style={[styles.time, isOvertime && styles.timeOver]} numberOfLines={1} adjustsFontSizeToFit>
                {isOvertime ? `+${formatClock(overtimeSeconds)}` : formatClock(remainingSeconds)}
            </Text>
            {/* Consigne visuelle : déjà portée par le libellé du minuteur, pas annoncée à chaque phase */}
            {breath ? (
                <Text style={styles.breath} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    {breath.phase === 'inhale' ? 'Inspire…' : 'Expire…'}
                </Text>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { alignItems: 'center', justifyContent: 'center', boxShadow: glow.rest },
    // Départ en haut, sens horaire
    svg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
    label: { ...type.sectionLabel, fontSize: 13, color: colors.rest },
    // Chiffres à chasse fixe : le compte à rebours ne bouge pas d'une seconde à l'autre
    time: { ...type.displayM, fontVariant: ['tabular-nums'], color: colors.text, maxWidth: '80%', textAlign: 'center' },
    timeOver: { color: colors.rest },
    breath: { ...type.bodyMedium, color: colors.text2, marginTop: 2 },
});
