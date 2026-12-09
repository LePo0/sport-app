import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { radius as radii } from '../../theme/layout';

interface SurfaceProps {
    children: React.ReactNode;
    /** Rayon : 18 (ligne), 20 (carte, défaut), 24 (carte héros). */
    radius?: number;
    style?: ViewStyle | ViewStyle[];
}

// Carte sans bordure : se distingue du fond par sa couleur
export function Surface({ children, radius = radii.card, style }: SurfaceProps) {
    return <View style={[styles.base, { borderRadius: radius }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
    base: { backgroundColor: colors.surface },
});
