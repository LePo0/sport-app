import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { type } from '../../theme/typography';
import { radius, sizes, space } from '../../theme/layout';
import { Icon, IconName } from './Icon';

interface PrimaryButtonProps {
    label: string;
    onPress: () => void;
    /** `player` : 64 px, texte 18, pour le lecteur et l'écran de fin. */
    variant?: 'default' | 'player';
    iconLeft?: IconName;
    iconRight?: IconName;
    loading?: boolean;
    disabled?: boolean;
    style?: ViewStyle;
}

// Bouton principal : seul élément lumineux de l'écran
export function PrimaryButton({
    label,
    onPress,
    variant = 'default',
    iconLeft,
    iconRight,
    loading = false,
    disabled = false,
    style,
}: PrimaryButtonProps) {
    const isPlayer = variant === 'player';
    const inactive = disabled || loading;

    return (
        <Pressable
            onPress={onPress}
            disabled={inactive}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: inactive, busy: loading }}
            style={({ pressed }) => [
                styles.base,
                isPlayer ? styles.player : styles.default,
                !inactive && { boxShadow: isPlayer ? glow.player : glow.primary },
                disabled && styles.disabled,
                pressed && styles.pressed,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={colors.onAccent} />
            ) : (
                <View style={styles.content}>
                    {iconLeft && <Icon name={iconLeft} size={18} color={colors.onAccent} />}
                    <Text style={[styles.label, isPlayer && styles.labelPlayer]}>{label}</Text>
                    {iconRight && <Icon name={iconRight} size={20} color={colors.onAccent} strokeWidth={2.2} />}
                </View>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    default: { height: sizes.buttonPrimary, borderRadius: radius.lg },
    player: { height: sizes.buttonPlayer, borderRadius: radius.card },
    disabled: { backgroundColor: colors.surface2 },
    pressed: { opacity: 0.85 },
    content: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
    label: { ...type.button, color: colors.onAccent },
    labelPlayer: { fontSize: 18, lineHeight: 22 },
});
