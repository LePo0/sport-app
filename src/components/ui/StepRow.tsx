import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { radius, space } from '../../theme/layout';

interface StepRowProps {
    /** Position affichée (1 → « 01 »). */
    index: number;
    name: string;
    /** Valeur héros à droite (ex. « 10 »). */
    value?: string;
    /** Unité grise après la valeur (ex. « rép. », « s »). */
    unit?: string;
    /** Détail secondaire sous le nom (ex. « 3 séries · repos 30 s »). */
    detail?: string;
    onPress?: () => void;
    /** Appui long → dialogue (ex. suppression). */
    onLongPress?: () => void;
    /** Élément à droite (ex. poignée de réordonnancement). */
    trailing?: React.ReactNode;
    style?: ViewStyle;
}

// Ligne d'étape numérotée (01, 02…) avec valeur à droite
export function StepRow({ index, name, value, unit, detail, onPress, onLongPress, trailing, style }: StepRowProps) {
    const interactive = !!(onPress || onLongPress);

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            disabled={!interactive}
            accessibilityRole={interactive ? 'button' : undefined}
            accessibilityHint={onLongPress ? 'Appui long pour plus d’actions' : undefined}
            style={({ pressed }) => [styles.row, !trailing && styles.rowNoTrailing, pressed && styles.pressed, style]}
        >
            <Text style={styles.index}>{String(index).padStart(2, '0')}</Text>
            <View style={styles.body}>
                <Text style={styles.name} numberOfLines={2}>{name}</Text>
                {detail ? <Text style={styles.detail}>{detail}</Text> : null}
            </View>
            {value ? (
                <Text style={styles.value}>
                    {value}
                    {unit ? <Text style={styles.unit}> {unit}</Text> : null}
                </Text>
            ) : null}
            {trailing}
        </Pressable>
    );
}

interface RestRowProps {
    label: string;
}

// Ligne de repos ambre fine entre deux étapes
export function RestRow({ label }: RestRowProps) {
    return (
        <View style={styles.restRow}>
            <View style={styles.restMarkerSlot}>
                <View style={styles.restMarker} />
            </View>
            <Text style={styles.restLabel}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 56,
        paddingVertical: space.md,
        paddingLeft: space.lg,
        paddingRight: 6,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    rowNoTrailing: { paddingRight: space.lg },
    pressed: { opacity: 0.8 },
    index: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 22, color: colors.text2, width: 22 },
    body: { flex: 1, gap: 2 },
    name: { ...type.bodyMedium, color: colors.text },
    detail: { ...type.meta, color: colors.text2 },
    value: { ...type.number, color: colors.text },
    unit: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text2 },
    restRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: space.sm, paddingHorizontal: space.lg },
    restMarkerSlot: { width: 22, alignItems: 'center' },
    restMarker: { width: 2, height: 14, borderRadius: 1, backgroundColor: colors.rest },
    restLabel: { ...type.meta, color: colors.rest },
});
