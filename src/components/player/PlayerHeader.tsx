import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { sizes } from '../../theme/layout';
import { IconButton } from '../ui/IconButton';
import { SegmentedProgress } from '../ui/SegmentedProgress';

interface PlayerHeaderProps {
    /** Libellé central, ex. « Fullbody · Tour 1/2 ». */
    label?: string;
    onClose: () => void;
    progress: { total: number; current: number; tone?: 'accent' | 'rest' };
}

// Fermer (= Quitter avec confirmation) + libellé + progression du tour
export function PlayerHeader({ label, onClose, progress }: PlayerHeaderProps) {
    return (
        <View style={styles.root}>
            <View style={styles.row}>
                <IconButton
                    icon="close"
                    variant="ghost"
                    color={colors.text2}
                    iconSize={22}
                    onPress={onClose}
                    accessibilityLabel="Quitter la séance"
                />
                {label ? <Text style={styles.label} numberOfLines={1}>{label}</Text> : null}
                <View style={styles.spacer} />
            </View>
            <SegmentedProgress total={progress.total} current={progress.current} currentTone={progress.tone} />
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: 14 },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 },
    label: {
        flex: 1,
        textAlign: 'center',
        fontFamily: fonts.bodySemi,
        fontSize: 13,
        lineHeight: 18,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: colors.text2,
    },
    spacer: { width: sizes.touch },
});
