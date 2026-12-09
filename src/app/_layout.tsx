import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Tabs } from 'expo-router/js-tabs';
import { getFocusedRouteNameFromRoute, type ParamListBase, type RouteProp } from 'expo-router/react-navigation';
import { useFonts } from 'expo-font';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useDatabaseMigrations } from '../hooks/useDatabaseMigrations';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Icon } from '../components/ui/Icon';
import { TabBar } from '../components/ui/TabBar';
import { colors } from '../theme/colors';

// Garde le splash natif jusqu'au chargement des polices et de la base
SplashScreen.preventAutoHideAsync();

// Écrans poussés (édition, lecteur) : affichés sans tab bar
const PUSHED_ROUTES = ['[id]', 'play/[id]'];
const hideTabBarOnPushed = (route: RouteProp<ParamListBase>) =>
    PUSHED_ROUTES.includes(getFocusedRouteNameFromRoute(route) ?? '') ? { display: 'none' as const } : undefined;

function AppTabs() {
    return (
        <Tabs
            tabBar={(props) => <TabBar {...props} />}
            screenOptions={{
                headerShown: false,
                sceneStyle: { backgroundColor: colors.bg },
            }}
        >
            <Tabs.Screen name="index" options={{ href: null }} />
            <Tabs.Screen
                name="exercises"
                options={({ route }) => ({
                    title: 'Exercices',
                    tabBarStyle: hideTabBarOnPushed(route),
                    tabBarIcon: ({ color, size }) => <Icon name="dumbbell" size={size} color={color} strokeWidth={1.8} />,
                })}
            />
            <Tabs.Screen
                name="programs"
                options={({ route }) => ({
                    title: 'Programmes',
                    tabBarStyle: hideTabBarOnPushed(route),
                    tabBarIcon: ({ color, size }) => <Icon name="list" size={size} color={color} strokeWidth={1.8} />,
                })}
            />
            <Tabs.Screen
                name="sessions"
                options={{
                    title: 'Séances',
                    tabBarIcon: ({ color, size }) => <Icon name="calendar" size={size} color={color} strokeWidth={1.8} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profil',
                    tabBarIcon: ({ color, size }) => <Icon name="user" size={size} color={color} strokeWidth={1.8} />,
                }}
            />
        </Tabs>
    );
}

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        BarlowCondensed_600SemiBold,
        BarlowCondensed_700Bold,
        Inter_400Regular,
        Inter_500Medium,
        Inter_600SemiBold,
    });
    const { isLoading, isSuccess, isError, error } = useDatabaseMigrations();
    const isReady = (fontsLoaded || !!fontError) && !isLoading;

    useEffect(() => {
        if (isReady) SplashScreen.hide();
    }, [isReady]);

    if (!isReady) return null;

    if (isError) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, paddingHorizontal: 16 }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: colors.danger, marginBottom: 8 }}>
                    Erreur d'initialisation
                </Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center' }}>
                    {error?.message}
                </Text>
            </View>
        );
    }

    if (!isSuccess) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
                <Text style={{ fontSize: 16, color: colors.textPrimary }}>Base de données non prête</Text>
            </View>
        );
    }

    return (
        <ErrorBoundary>
            <SafeAreaProvider>
                <AppTabs />
            </SafeAreaProvider>
        </ErrorBoundary>
    );
}
