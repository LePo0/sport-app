import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { radius, space } from '../../theme/layout';

interface ChipProps {
    label: string;
    /** `accent` / `rest` : fond atténué + texte coloré. */
    tone?: 'neutral' | 'accent' | 'rest';
    /** Chip de filtre active : fond `text`, texte `bg`. */
    selected?: boolean;
    onPress?: () => void;
}

const toneStyles = {
    neutral: { backgroundColor: colors.surface2, color: colors.text },
    accent: { backgroundColor: colors.accentSoft, color: colors.accent },
    rest: { backgroundColor: colors.restSoft, color: colors.rest },
} as const;

export function Chip({ label, tone = 'neutral', selected = false, onPress }: ChipProps) {
    const { backgroundColor, color } = selected
        ? { backgroundColor: colors.text, color: colors.bg }
        : toneStyles[tone];
    const textStyle = [styles.label, { color, fontFamily: selected ? fonts.bodySemi : fonts.bodyMedium }];

    if (!onPress) {
        return (
            <View style={[styles.base, { backgroundColor }]}>
                <Text style={textStyle}>{label}</Text>
            </View>
        );
    }

    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [styles.base, { backgroundColor }, pressed && styles.pressed]}
        >
            <Text style={textStyle}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: {
        height: 36,
        paddingHorizontal: space.md + 2,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: { fontSize: 14, lineHeight: 18 },
    pressed: { opacity: 0.7 },
});
