import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { radius, sizes, space } from '../../theme/layout';

interface ConfirmDialogProps {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    /** `danger` : seul endroit de l'app où le rouge est utilisé. */
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmDialog({
    visible,
    title,
    message,
    confirmLabel = 'Confirmer',
    cancelLabel = 'Annuler',
    variant = 'danger',
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const confirmBg = variant === 'danger' ? colors.danger : colors.accent;

    return (
        <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel} statusBarTranslucent>
            <View style={styles.overlay}>
                <View style={styles.dialog} accessibilityViewIsModal>
                    <Text style={styles.title} accessibilityRole="header">{title}</Text>
                    <Text style={styles.message}>{message}</Text>
                    <View style={styles.actions}>
                        <Pressable
                            style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}
                            onPress={onCancel}
                            accessibilityRole="button"
                        >
                            <Text style={styles.cancelLabel}>{cancelLabel}</Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [styles.button, { backgroundColor: confirmBg }, pressed && styles.pressed]}
                            onPress={onConfirm}
                            accessibilityRole="button"
                        >
                            <Text style={styles.confirmLabel}>{confirmLabel}</Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: colors.overlay,
        justifyContent: 'center',
        padding: space.xxl,
    },
    dialog: {
        backgroundColor: colors.surface,
        borderRadius: radius.hero,
        padding: space.xxl,
        gap: space.md,
    },
    title: { ...type.cardTitle, color: colors.text },
    message: { ...type.body, fontSize: 15, color: colors.text2 },
    actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
    button: {
        flex: 1,
        height: sizes.buttonSecondary,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancel: { backgroundColor: colors.surface2 },
    pressed: { opacity: 0.8 },
    cancelLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
    confirmLabel: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.onAccent },
});
