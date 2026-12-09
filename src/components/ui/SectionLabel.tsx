import React from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';

interface SectionLabelProps {
    children: string;
    /** Indication secondaire alignée à droite (ex. « Glisser pour réordonner »). */
    hint?: string;
    style?: TextStyle;
}

// Titre de section : gris, majuscules, espacé — jamais en cyan
export function SectionLabel({ children, hint, style }: SectionLabelProps) {
    const label = <Text style={[styles.label, style]} accessibilityRole="header">{children}</Text>;
    if (!hint) return label;

    return (
        <View style={styles.row}>
            {label}
            <Text style={styles.hint}>{hint}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    label: { ...type.sectionLabel, color: colors.text2 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    hint: { ...type.caption, color: colors.text2 },
});
