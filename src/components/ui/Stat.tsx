import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';

interface StatProps {
    value: string | number;
    label: string;
    style?: ViewStyle;
}

// Gros chiffre (héros) + légende grise
export function Stat({ value, label, style }: StatProps) {
    return (
        <View style={[styles.root, style]} accessible accessibilityLabel={`${value} ${label}`}>
            <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
            <Text style={styles.label}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, gap: 6 },
    value: { ...type.stat, color: colors.text },
    label: { ...type.caption, color: colors.text2 },
});
