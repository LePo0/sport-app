import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import { BreathingPhase } from '../../services/breathing';

interface BreathingGuideProps {
    phase: BreathingPhase;
    /** Secondes restantes dans la phase : durée de l'animation jusqu'au plein / au creux. */
    secondsLeft: number;
    size: number;
}

const EMPTY_SCALE = 0.55;
const FULL_SCALE = 1;

// Disque ambre doux derrière le décompte : il gonfle à l'inspiration, se vide à l'expiration
export function BreathingGuide({ phase, secondsLeft, size }: BreathingGuideProps) {
    const scale = useRef(new Animated.Value(phase === 'inhale' ? EMPTY_SCALE : FULL_SCALE)).current;

    useEffect(() => {
        const animation = Animated.timing(scale, {
            toValue: phase === 'inhale' ? FULL_SCALE : EMPTY_SCALE,
            duration: secondsLeft * 1000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
        });
        animation.start();
        return () => animation.stop();
        // Relancée à chaque changement de phase seulement : une animation par phase, sans à-coups
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase]);

    return (
        <View pointerEvents="none" style={[styles.wrap, { width: size, height: size }]}>
            <Animated.View
                style={[styles.disc, { width: size, height: size, borderRadius: size / 2, transform: [{ scale }] }]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    disc: { backgroundColor: colors.restSoft },
});
