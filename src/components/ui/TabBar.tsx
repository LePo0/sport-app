import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { fonts } from '../../theme/typography';
import { space } from '../../theme/layout';

// tabBarStyle peut être un style animé : on ne lit que `display`
const isHidden = (style: unknown) =>
    StyleSheet.flatten(style as StyleProp<ViewStyle>)?.display === 'none';

/**
 * Barre d'onglets : icône trait 24 px, inactif text2, actif accent
 * + barre lumineuse 28×3 au-dessus de l'icône.
 * Un écran la masque via `tabBarStyle: { display: 'none' }`.
 */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
    const insets = useSafeAreaInsets();
    const focusedOptions = descriptors[state.routes[state.index].key].options;
    if (isHidden(focusedOptions.tabBarStyle)) return null;

    return (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]} accessibilityRole="tablist">
            {state.routes.map((route, index) => {
                const { options } = descriptors[route.key];
                if (isHidden(options.tabBarItemStyle)) return null;

                const focused = state.index === index;
                const color = focused ? colors.accent : colors.text2;
                const label = options.title ?? route.name;

                const onPress = () => {
                    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                    if (!focused && !event.defaultPrevented) {
                        navigation.navigate(route.name, route.params);
                    }
                };

                return (
                    <Pressable
                        key={route.key}
                        onPress={onPress}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: focused }}
                        accessibilityLabel={label}
                        style={styles.item}
                    >
                        <View style={[styles.indicator, focused && styles.indicatorActive]} />
                        <View style={styles.icon}>
                            {options.tabBarIcon?.({ focused, color, size: 24 })}
                        </View>
                        <Text style={[styles.label, { color, fontFamily: focused ? fonts.bodySemi : fonts.bodyMedium }]}>
                            {label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        paddingHorizontal: space.sm,
        backgroundColor: colors.tabBar,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
    },
    item: { flex: 1, alignItems: 'center', gap: 6, minHeight: 60 },
    indicator: {
        width: 28,
        height: 3,
        borderBottomLeftRadius: 3,
        borderBottomRightRadius: 3,
    },
    indicatorActive: { backgroundColor: colors.accent, boxShadow: glow.active },
    icon: { marginTop: 6, height: 24, justifyContent: 'center' },
    label: { fontSize: 11, lineHeight: 14 },
});
