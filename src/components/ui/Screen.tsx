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
    /** Désactive le défilement (ex. pendant un glisser-déposer). */
    scrollEnabled?: boolean;
    style?: ViewStyle;
}

// Fond bg, padding horizontal 20, padding haut sous la status bar
export function Screen({ children, scroll = false, gap = space.xxl, footer, scrollEnabled = true, style }: ScreenProps) {
    const insets = useSafeAreaInsets();
    const content = { paddingTop: insets.top + space.lg, gap };

    return (
        <View style={styles.root}>
            {scroll ? (
                <ScrollView
                    style={styles.flex}
                    contentContainerStyle={[styles.padded, content, styles.scrollContent, style]}
                    keyboardShouldPersistTaps="handled"
                    scrollEnabled={scrollEnabled}
                >
                    {children}
                </ScrollView>
            ) : (
                <View style={[styles.flex, styles.padded, content, style]}>{children}</View>
            )}
            {footer ? (
                <View style={[styles.padded, styles.footer, { paddingBottom: space.xxl + insets.bottom }]}>{footer}</View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    padded: { paddingHorizontal: screenPadding },
    scrollContent: { paddingBottom: space.xxxl },
    // Écrans poussés sans tab bar : le pied de page fixe recouvre le contenu défilant
    footer: { paddingTop: space.lg, backgroundColor: colors.bg, boxShadow: '0 -24px 24px ' + colors.bg },
});
