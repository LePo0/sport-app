import React from 'react';
import { View, ViewStyle } from 'react-native';
import { glow } from '../../theme/glow';

interface GlowRingProps {
    children: React.ReactNode;
    borderRadius: number;
    style?: ViewStyle;
}

// Halo néon via boxShadow (nouvelle architecture : rendu coloré sur Android)
export function GlowRing({ children, borderRadius, style }: GlowRingProps) {
    return (
        <View style={[{ borderRadius, boxShadow: glow.primary }, style]}>
            {children}
        </View>
    );
}
