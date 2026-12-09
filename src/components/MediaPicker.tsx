import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { type } from '../theme/typography';
import { radius, space } from '../theme/layout';
import { MediaType } from '../types/enums';
import { ExerciseMedia } from './ExerciseMedia';
import { SecondaryButton } from './ui/SecondaryButton';
import { SectionLabel } from './ui/SectionLabel';
import { Surface } from './ui/Surface';

interface MediaPickerProps {
    mediaPath: string | null;
    mediaType: MediaType | null;
    isBusy?: boolean;
    onPick: () => void;
    onRemove: () => void;
}

export function MediaPicker({ mediaPath, mediaType, isBusy = false, onPick, onRemove }: MediaPickerProps) {
    return (
        <View style={styles.root}>
            <SectionLabel>Média (optionnel)</SectionLabel>
            <Surface style={styles.card}>
                <ExerciseMedia mediaPath={mediaPath} mediaType={mediaType} fit="contain" style={styles.preview} />
                <View style={styles.actions}>
                    <SecondaryButton
                        label={mediaPath ? 'Remplacer' : 'Choisir un média'}
                        onPress={onPick}
                        loading={isBusy}
                        style={styles.action}
                    />
                    {mediaPath ? (
                        <SecondaryButton label="Retirer" onPress={onRemove} disabled={isBusy} style={styles.action} />
                    ) : null}
                </View>
            </Surface>
            <Text style={styles.helper}>Un seul média par exercice, image ou vidéo, stocké sur l'appareil.</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: { gap: space.md },
    card: { padding: space.sm, gap: space.sm },
    preview: { height: 220, borderRadius: radius.sm },
    actions: { flexDirection: 'row', gap: space.sm },
    action: { flex: 1 },
    helper: { ...type.caption, color: colors.text2 },
});
