import { Stack } from 'expo-router';
import { colors } from '../../theme/colors';

// Chaque écran dessine son propre en-tête (titre, retour, fermer)
export default function ProgramsLayout() {
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" options={{ title: 'Programmes' }} />
            <Stack.Screen
                name="[id]"
                options={({ route }) => {
                    const id = (route.params as { id?: string })?.id;
                    return { title: id && id !== 'new' ? 'Modifier' : 'Nouveau programme' };
                }}
            />
            {/* Pas de geste retour : quitter la séance passe par la confirmation */}
            <Stack.Screen name="play/[id]" options={{ title: 'Séance', gestureEnabled: false }} />
        </Stack>
    );
}
