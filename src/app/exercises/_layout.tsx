import { Stack } from 'expo-router';
import { colors } from '../../theme/colors';

// Chaque écran dessine son propre en-tête (titre, retour)
export default function ExercisesLayout() {
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" options={{ title: 'Exercices' }} />
            <Stack.Screen
                name="[id]"
                options={({ route }) => {
                    const id = (route.params as { id?: string })?.id;
                    return { title: id && id !== 'new' ? 'Modifier' : 'Nouvel exercice' };
                }}
            />
        </Stack>
    );
}
