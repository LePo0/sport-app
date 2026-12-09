import React, { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Tabs } from 'expo-router/js-tabs';
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation';
import { useFonts } from 'expo-font';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useDatabaseMigrations } from '../hooks/useDatabaseMigrations';
import { findAllExercises } from '../db/queries/exerciseDao';
import { deleteOrphanMediaFiles } from '../services/mediaFiles';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { FullScreenMessage } from '../components/FullScreenMessage';
import { Icon } from '../components/ui/Icon';
import { TabBar } from '../components/ui/TabBar';
import { colors } from '../theme/colors';

// Onglet initial : Programmes (la route `index`, masquée, redirige vers lui)
export const unstable_settings = { anchor: 'programs' };

// Garde le splash natif jusqu'au chargement des polices et de la base
SplashScreen.preventAutoHideAsync();

// Écrans poussés (édition, lecteur) : affichés sans tab bar
const PUSHED_ROUTES = ['[id]', 'play/[id]'];
const hideTabBarOnPushed = (route: Parameters<typeof getFocusedRouteNameFromRoute>[0]) =>
    PUSHED_ROUTES.includes(getFocusedRouteNameFromRoute(route) ?? '') ? { display: 'none' as const } : undefined;

function AppTabs() {
    return (
        <Tabs
            tabBar={(props) => <TabBar {...props} />}
            // Retour Android depuis un onglet : vers Programmes (l'anchor), pas le premier onglet
            backBehavior="initialRoute"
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
                options={({ route }) => ({
                    title: 'Séances',
                    tabBarStyle: hideTabBarOnPushed(route),
                    tabBarIcon: ({ color, size }) => <Icon name="calendar" size={size} color={color} strokeWidth={1.8} />,
                })}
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

    // Ménage en arrière-plan, une fois la base prête : médias qu'aucun exercice ne référence
    useEffect(() => {
        if (!isSuccess) return;
        deleteOrphanMediaFiles(async () => (await findAllExercises()).map((exercise) => exercise.mediaPath)).catch(
            console.error
        );
    }, [isSuccess]);

    if (!isReady) return null;

    if (isError) {
        return <FullScreenMessage title="Erreur d'initialisation" message={error?.message} />;
    }

    if (!isSuccess) {
        return <FullScreenMessage title="Base de données non prête" />;
    }

    return (
        <ErrorBoundary>
            <SafeAreaProvider>
                <AppTabs />
            </SafeAreaProvider>
        </ErrorBoundary>
    );
}
