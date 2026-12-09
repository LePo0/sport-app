import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MetricType } from '../types/enums';
import { colors } from '../theme/colors';
import { type } from '../theme/typography';
import { space } from '../theme/layout';
import { Chip } from './ui/Chip';
import { SectionLabel } from './ui/SectionLabel';

interface MetricTypeToggleProps {
    value: MetricType;
    onChange: (value: MetricType) => void;
}

export function MetricTypeToggle({ value, onChange }: MetricTypeToggleProps) {
    return (
        <View style={styles.root}>
            <SectionLabel>Type de mesure</SectionLabel>
            <View style={styles.row} accessibilityRole="radiogroup">
                <Chip label="Répétitions" selected={value === MetricType.REPS} onPress={() => onChange(MetricType.REPS)} />
                <Chip label="Durée" selected={value === MetricType.TIME} onPress={() => onChange(MetricType.TIME)} />
            </View>
            <Text style={styles.helper}>
                {value === MetricType.REPS ? 'Mesuré en répétitions.' : 'Mesuré en secondes.'}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: space.md },
    row: { flexDirection: 'row', gap: space.sm },
    helper: { ...type.caption, color: colors.text2 },
});
