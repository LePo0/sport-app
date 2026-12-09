import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';
import { radius, space } from '../../theme/layout';
import { ProgramSummary, watchProgramSummaries } from '../../db/queries/programDao';
import { getLastSession } from '../../db/queries/sessionDao';
import { formatDurationShort } from '../../services/format';
import { Screen } from '../../components/ui/Screen';
import { ScreenTitle } from '../../components/ui/ScreenTitle';
import { SectionLabel } from '../../components/ui/SectionLabel';
import { Surface } from '../../components/ui/Surface';
import { IconButton } from '../../components/ui/IconButton';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { Stat } from '../../components/ui/Stat';

type LastSession = Awaited<ReturnType<typeof getLastSession>>;

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

function formatLastTime(session: NonNullable<LastSession>): string {
    const day = new Date(session.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' });
    return `Dernière fois ${day} · ${formatDurationShort(session.totalDurationSeconds)}`;
}

export default function ProgramsListScreen() {
    const router = useRouter();
    const [programs, setPrograms] = useState<ProgramSummary[]>([]);
    const [lastSession, setLastSession] = useState<LastSession>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        return watchProgramSummaries((data) => {
            setPrograms(data);
            setIsLoading(false);
        });
    }, []);

    // Une séance a pu être enregistrée depuis le lecteur : on relit au retour sur l'écran
    useFocusEffect(
        useCallback(() => {
            getLastSession().then(setLastSession).catch(console.error);
        }, [])
    );

    const openEditor = (id: string) => router.push(`/programs/${id}`);
    const play = (id: string) => router.push(`/programs/play/${id}`);

    const header = (
        <ScreenTitle
            title="Programmes"
            action={
                <IconButton icon="plus" onPress={() => router.push('/programs/new')} accessibilityLabel="Nouveau programme" />
            }
        />
    );

    if (isLoading) {
        return (
            <Screen>
                {header}
                <ActivityIndicator color={colors.accent} style={s.loader} />
            </Screen>
        );
    }

    if (programs.length === 0) {
        return (
            <Screen>
                {header}
                <View style={s.empty}>
                    <Text style={s.emptyTitle}>Aucun programme</Text>
                    <Text style={s.emptyText}>Créez votre premier programme pour lancer une séance.</Text>
                    <PrimaryButton label="Créer un programme" iconLeft="plus" onPress={() => router.push('/programs/new')} />
                </View>
            </Screen>
        );
    }

    // Programme de la dernière séance, sinon le premier programme
    const resumed = programs.find((p) => p.id === lastSession?.programId) ?? programs[0];
    const isFromLastSession = !!lastSession && resumed.id === lastSession.programId;
    const others = programs.filter((p) => p.id !== resumed.id);

    return (
        <Screen scroll gap={28}>
            {header}

            <View style={s.section}>
                <SectionLabel>Reprendre</SectionLabel>
                <Surface radius={radius.hero} style={s.hero}>
                    <View style={s.heroHead}>
                        <View style={s.heroTitles}>
                            <Text style={s.heroName} numberOfLines={2}>{resumed.name}</Text>
                            {isFromLastSession && lastSession ? (
                                <Text style={s.meta}>{formatLastTime(lastSession)}</Text>
                            ) : null}
                        </View>
                        <IconButton
                            icon="edit"
                            variant="ghost"
                            color={colors.text2}
                            onPress={() => openEditor(resumed.id)}
                            accessibilityLabel={`Modifier ${resumed.name}`}
                            style={s.heroEdit}
                        />
                    </View>
                    <View style={s.stats}>
                        <Stat value={resumed.rounds} label={resumed.rounds > 1 ? 'tours' : 'tour'} />
                        <Stat value={resumed.exerciseCount} label={resumed.exerciseCount > 1 ? 'exercices' : 'exercice'} />
                        <Stat value={`${resumed.restBetweenRoundsSeconds} s`} label="entre tours" />
                    </View>
                    <PrimaryButton label="Lancer la séance" iconLeft="play" onPress={() => play(resumed.id)} />
                </Surface>
            </View>

            {others.length > 0 ? (
                <View style={s.section}>
                    <SectionLabel>Tous les programmes</SectionLabel>
                    <View style={s.list}>
                        {others.map((program) => (
                            // Deux boutons frères, pas imbriqués : un bouton dans un bouton n'est pas
                            // atteignable séparément avec TalkBack / VoiceOver
                            <View key={program.id} style={s.row}>
                                <Pressable
                                    onPress={() => openEditor(program.id)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Modifier ${program.name}`}
                                    style={({ pressed }) => [s.rowBody, pressed && s.pressed]}
                                >
                                    <Text style={s.rowName} numberOfLines={1}>{program.name}</Text>
                                    <Text style={s.meta}>
                                        {plural(program.rounds, 'tour')} · {plural(program.exerciseCount, 'exercice')}
                                    </Text>
                                </Pressable>
                                {/* Bouton play : icône cyan, sans glow (le seul glow est « Lancer la séance ») */}
                                <IconButton
                                    icon="play"
                                    color={colors.accent}
                                    iconSize={16}
                                    onPress={() => play(program.id)}
                                    accessibilityLabel={`Lancer ${program.name}`}
                                />
                            </View>
                        ))}
                    </View>
                </View>
            ) : null}
        </Screen>
    );
}

const s = StyleSheet.create({
    loader: { marginTop: space.xxxl },
    empty: { flex: 1, justifyContent: 'center', gap: space.md, paddingBottom: space.xxxl * 2 },
    emptyTitle: { ...type.cardTitle, color: colors.text, textAlign: 'center' },
    emptyText: { ...type.body, color: colors.text2, textAlign: 'center', marginBottom: space.md },
    section: { gap: space.md },
    hero: { padding: 22, gap: space.xl },
    heroHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
    heroTitles: { flex: 1, gap: 6 },
    heroName: { ...type.stat, color: colors.text },
    heroEdit: { marginTop: -8, marginRight: -8 },
    meta: { ...type.meta, color: colors.text2 },
    stats: { flexDirection: 'row', gap: space.sm },
    list: { gap: space.sm },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingRight: 14,
        borderRadius: radius.xl,
        backgroundColor: colors.surface,
    },
    pressed: { opacity: 0.8 },
    // La zone « Modifier » couvre toute la ligne sauf le bouton play (marges comprises)
    rowBody: { flex: 1, gap: space.xs, paddingVertical: 14, paddingLeft: 18 },
    rowName: { ...type.cardTitle, color: colors.text },
});
