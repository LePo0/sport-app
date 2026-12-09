import React from 'react';
import { ScrollView, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { screenPadding, space } from '../../theme/layout';

interface ScreenProps {
    children: React.ReactNode;
    /** Contenu défilant (ScrollView) ; sinon View en flex: 1. */
    scroll?: boolean;
    /** Espace vertical entre les blocs enfants. */
    gap?: number;
    /** Contenu fixe sous la zone défilante (ex. bouton « Enregistrer »). */
    footer?: React.ReactNode;
    style?: ViewStyle;
}

// Fond bg, padding horizontal 20, padding haut sous la status bar
export function Screen({ children, scroll = false, gap = space.xxl, footer, style }: ScreenProps) {
    const insets = useSafeAreaInsets();
    const content = { paddingTop: insets.top + space.lg, gap };

    return (
        <View style={styles.root}>
            {scroll ? (
                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={[styles.padded, content, styles.scrollContent, style]}
                    keyboardShouldPersistTaps="handled"
                >
                    {children}
                </ScrollView>
            ) : (
                <View style={[styles.flex, styles.padded, content, style]}>{children}</View>
            )}
            {footer ? <View style={[styles.padded, styles.footer]}>{footer}</View> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    padded: { paddingHorizontal: screenPadding },
    scrollContent: { paddingBottom: space.xxxl },
    footer: { paddingTop: space.lg, paddingBottom: space.xxl, backgroundColor: colors.bg },
});
