import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { type } from '../theme/typography';
import { space } from '../theme/layout';

interface FullScreenMessageProps {
    title: string;
    message?: string;
}

// Écran plein de secours (erreur d'initialisation, erreur de rendu)
export function FullScreenMessage({ title, message }: FullScreenMessageProps) {
    return (
        <View style={s.root}>
            <Text style={s.title} accessibilityRole="header">{title}</Text>
            {message ? <Text style={s.message}>{message}</Text> : null}
        </View>
    );
}

const s = StyleSheet.create({
    root: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.sm, backgroundColor: colors.bg, paddingHorizontal: space.xxl },
    title: { ...type.cardTitle, color: colors.text, textAlign: 'center' },
    message: { ...type.meta, color: colors.text2, textAlign: 'center' },
});
