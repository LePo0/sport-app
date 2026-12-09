import React from 'react';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { sizes } from '../../theme/layout';
import { Icon, IconName } from './Icon';

interface IconButtonProps {
    icon: IconName;
    onPress: () => void;
    /** Obligatoire : décrit l'action pour les lecteurs d'écran. */
    accessibilityLabel: string;
    /** `filled` : rond surface2 ; `ghost` : transparent. */
    variant?: 'filled' | 'ghost';
    color?: string;
    iconSize?: number;
    disabled?: boolean;
    style?: ViewStyle;
}

// Bouton rond 44 px
export function IconButton({
    icon,
    onPress,
    accessibilityLabel,
    variant = 'filled',
    color = colors.text,
    iconSize = 20,
    disabled = false,
    style,
}: IconButtonProps) {
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ disabled }}
            hitSlop={4}
            style={({ pressed }) => [
                styles.base,
                variant === 'filled' && styles.filled,
                (pressed || disabled) && styles.dimmed,
                style,
            ]}
        >
            <Icon name={icon} size={iconSize} color={color} strokeWidth={icon === 'edit' || icon === 'trash' ? 1.8 : 2} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: {
        width: sizes.touch,
        height: sizes.touch,
        borderRadius: sizes.touch / 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    filled: { backgroundColor: colors.surface2 },
    dimmed: { opacity: 0.6 },
});
