import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useFonts } from 'expo-font';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDatabaseMigrations } from '../hooks/useDatabaseMigrations';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { colors } from '../theme/colors';

// Garde le splash natif jusqu'au chargement des polices et de la base
SplashScreen.preventAutoHideAsync();

function AppTabs() {
    const insets = useSafeAreaInsets();

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarStyle: {
                    backgroundColor: colors.surfaceElevated,
                    borderTopColor: colors.border,
                    borderTopWidth: 1,
                    height: 60 + insets.bottom,
                    paddingTop: 8,
                    paddingBottom: Math.max(insets.bottom, 8),
                },
                tabBarActiveTintColor: colors.accentPrimary,
                tabBarInactiveTintColor: colors.textSecondary,
                tabBarLabelStyle: {
                    fontSize: 12,
                    fontWeight: '700',
                },
                sceneStyle: {
                    backgroundColor: colors.background,
                },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="exercises"
                options={{
                    title: 'Exercices',
                    tabBarIcon: ({ color }) => (
                        <MaterialCommunityIcons name="arm-flex" size={22} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="programs"
                options={{
                    title: 'Programmes',
                    tabBarIcon: ({ color }) => (
                        <MaterialCommunityIcons name="clipboard-list-outline" size={22} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="sessions"
                options={{
                    title: 'Séances',
                    tabBarIcon: ({ color }) => (
                        <MaterialCommunityIcons name="calendar-month-outline" size={22} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profil',
                    tabBarIcon: ({ color }) => (
                        <MaterialCommunityIcons name="account-circle-outline" size={22} color={color} />
                    ),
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
