import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { sizes, space } from '../../theme/layout';

interface StepperProps {
    label: string;
    /** Valeur affichée (déjà formatée, ex. « 60 s »). */
    value: string;
    onDecrement: () => void;
    onIncrement: () => void;
    /** Libellés accessibles des boutons (ex. « Retirer un tour »). */
    decrementLabel: string;
    incrementLabel: string;
    canDecrement?: boolean;
    canIncrement?: boolean;
    /** `rest` : valeur en ambre (durées de repos). */
    tone?: 'default' | 'rest';
}

// Ligne « libellé  − valeur + »
export function Stepper({
    label,
    value,
    onDecrement,
    onIncrement,
    decrementLabel,
    incrementLabel,
    canDecrement = true,
    canIncrement = true,
    tone = 'default',
}: StepperProps) {
    return (
        <View style={styles.row}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.controls}>
                <RoundButton symbol="−" onPress={onDecrement} label={decrementLabel} disabled={!canDecrement} />
                <Text
                    style={[styles.value, tone === 'rest' && { color: colors.rest }]}
                    accessibilityLiveRegion="polite"
                >
                    {value}
                </Text>
                <RoundButton symbol="+" onPress={onIncrement} label={incrementLabel} disabled={!canIncrement} />
            </View>
        </View>
    );
}

function RoundButton({ symbol, onPress, label, disabled }: { symbol: string; onPress: () => void; label: string; disabled: boolean }) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled }}
            style={({ pressed }) => [styles.round, (pressed || disabled) && styles.dimmed]}
        >
            <Text style={styles.symbol}>{symbol}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
    label: { ...type.bodyMedium, fontSize: 15, color: colors.text, flexShrink: 1 },
    controls: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
    value: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, minWidth: 48, textAlign: 'center', color: colors.text },
    round: {
        width: sizes.touch,
        height: sizes.touch,
        borderRadius: sizes.touch / 2,
        backgroundColor: colors.surface2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    symbol: { fontFamily: fonts.body, fontSize: 20, lineHeight: 24, color: colors.text },
    dimmed: { opacity: 0.4 },
});
