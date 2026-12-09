import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';
import { radius, sizes, space } from '../../theme/layout';
import { Icon, IconName } from './Icon';

interface SecondaryButtonProps {
    label: string;
    onPress: () => void;
    /** `rest` : texte ambre (actions liées aux repos). */
    tone?: 'default' | 'rest';
    /** `player` : 64 px (« Passer le repos »). */
    size?: 'default' | 'player';
    iconRight?: IconName;
    loading?: boolean;
    disabled?: boolean;
    style?: ViewStyle;
}

// Bouton secondaire : fond surface2, jamais de glow
export function SecondaryButton({
    label,
    onPress,
    tone = 'default',
    size = 'default',
    iconRight,
    loading = false,
    disabled = false,
    style,
}: SecondaryButtonProps) {
    const color = tone === 'rest' ? colors.rest : colors.text;
    const isPlayer = size === 'player';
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
                disabled && styles.disabled,
                pressed && styles.pressed,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={color} />
            ) : (
                <View style={styles.content}>
                    <Text style={[styles.label, { color }, isPlayer && styles.labelPlayer]}>{label}</Text>
                    {iconRight && <Icon name={iconRight} size={18} color={color} strokeWidth={2.2} />}
                </View>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: { backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
    default: { height: sizes.buttonSecondary, borderRadius: radius.md },
    player: { height: sizes.buttonPlayer, borderRadius: radius.card },
    disabled: { opacity: 0.5 },
    pressed: { opacity: 0.7 },
    content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    label: { ...type.bodyMedium, fontSize: 15 },
    labelPlayer: { ...type.button, fontSize: 17 },
});
