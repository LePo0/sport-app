import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';
import { sizes } from '../../theme/layout';

interface ScreenTitleProps {
    title: string;
    /** Slot d'action à droite (typiquement un IconButton 44 px). */
    action?: React.ReactNode;
}

export function ScreenTitle({ title, action }: ScreenTitleProps) {
    return (
        <View style={styles.row}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
                {title}
            </Text>
            {action}
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: sizes.touch,
    },
    title: { ...type.screenTitle, color: colors.text, flexShrink: 1 },
});
