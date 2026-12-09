import { Stack } from 'expo-router';
import { colors } from '../../theme/colors';

// Chaque écran dessine son propre en-tête (titre, retour)
export default function SessionsLayout() {
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" options={{ title: 'Séances' }} />
            <Stack.Screen name="[id]" options={{ title: 'Séance' }} />
        </Stack>
    );
}
