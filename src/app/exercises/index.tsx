import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { fonts, type } from '../../theme/typography';
import { radius, screenPadding, space } from '../../theme/layout';
import { Exercise } from '../../types/exercise';
import { MetricType } from '../../types/enums';
import { watchExercises, deleteExerciseById, getProgramsUsingExercise } from '../../db/queries/exerciseDao';
import { deleteFileIfExists } from '../../services/mediaFiles';
import { ExerciseMedia } from '../../components/ExerciseMedia';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Screen } from '../../components/ui/Screen';
import { ScreenTitle } from '../../components/ui/ScreenTitle';
import { IconButton } from '../../components/ui/IconButton';
import { Icon } from '../../components/ui/Icon';
import { Chip } from '../../components/ui/Chip';
import { PrimaryButton } from '../../components/ui/PrimaryButton';

type Filter = 'all' | MetricType;

interface DeleteTarget {
    id: string;
    name: string;
    mediaPath: string | null;
    programNames: string[];
}

// Recherche insensible à la casse et aux accents
const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function ExercisesListScreen() {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const cardWidth = (width - screenPadding * 2 - space.md) / 2;
    const [exercises, setExercises] = useState<Exercise[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

    useEffect(() => {
        return watchExercises((data) => {
            setExercises(data);
            setIsLoading(false);
        });
    }, []);

    const visible = useMemo(() => {
        const q = normalize(query.trim());
        return exercises.filter(
            (e) => (filter === 'all' || e.metricType === filter) && (!q || normalize(e.name).includes(q))
        );
    }, [exercises, query, filter]);

    const askDelete = async (exercise: Exercise) => {
        const usedIn = await getProgramsUsingExercise(exercise.id);
        setDeleteTarget({
            id: exercise.id,
            name: exercise.name,
            mediaPath: exercise.mediaPath ?? null,
            programNames: usedIn.map((p) => p.programName),
        });
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteExerciseById(deleteTarget.id);
            // Seulement une fois l'exercice supprimé : son média n'est plus référencé nulle part
            if (deleteTarget.mediaPath) await deleteFileIfExists(deleteTarget.mediaPath).catch(console.error);
        } catch (error) {
            console.error(error);
        } finally {
            setDeleteTarget(null);
        }
    };

    const createExercise = () => router.push('/exercises/new');

    const header = (
        <ScreenTitle
            title="Exercices"
            action={<IconButton icon="plus" onPress={createExercise} accessibilityLabel="Nouvel exercice" />}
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

    if (exercises.length === 0) {
        return (
            <Screen>
                {header}
                <View style={s.empty}>
                    <Text style={s.emptyTitle}>Aucun exercice</Text>
                    <Text style={s.emptyText}>Créez vos exercices pour les ajouter ensuite à un programme.</Text>
                    <PrimaryButton label="Créer un exercice" iconLeft="plus" onPress={createExercise} />
                </View>
            </Screen>
        );
    }

    return (
        <Screen gap={20}>
            {header}

            <View style={s.controls}>
                <View style={s.search}>
                    <Icon name="search" size={18} color={colors.text2} />
                    <TextInput
                        style={s.searchInput}
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Rechercher"
                        placeholderTextColor={colors.text2}
                        accessibilityLabel="Rechercher un exercice"
                        returnKeyType="search"
                    />
                </View>
                <View style={s.filters}>
                    <Chip label={`Tous · ${exercises.length}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
                    <Chip label="Répétitions" selected={filter === MetricType.REPS} onPress={() => setFilter(MetricType.REPS)} />
                    <Chip label="Durée" selected={filter === MetricType.TIME} onPress={() => setFilter(MetricType.TIME)} />
                </View>
            </View>

            <FlatList
                data={visible}
                keyExtractor={(item) => item.id}
                numColumns={2}
                style={s.grid}
                columnWrapperStyle={s.gridRow}
                contentContainerStyle={s.gridContent}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={<Text style={s.noResult}>Aucun exercice ne correspond.</Text>}
                ListFooterComponent={<Text style={s.hint}>Appui long sur un exercice pour le supprimer.</Text>}
                renderItem={({ item }) => (
                    <ExerciseCard
                        exercise={item}
                        width={cardWidth}
                        onPress={() => router.push(`/exercises/${item.id}`)}
                        onLongPress={() => askDelete(item).catch(console.error)}
                    />
                )}
            />

            <ConfirmDialog
                visible={!!deleteTarget}
                title="Supprimer l'exercice ?"
                message={
                    deleteTarget?.programNames.length
                        ? `« ${deleteTarget.name} » est utilisé dans : ${deleteTarget.programNames.join(', ')}.\nLe supprimer laissera ces étapes sans exercice associé.`
                        : `« ${deleteTarget?.name} » sera supprimé. Cette action est irréversible.`
                }
                confirmLabel="Supprimer"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </Screen>
    );
}

function ExerciseCard({ exercise, width, onPress, onLongPress }: {
    exercise: Exercise;
    width: number;
    onPress: () => void;
    onLongPress: () => void;
}) {
    const typeLabel = exercise.metricType === MetricType.REPS ? 'Répétitions' : 'Durée';
    // Le libellé remplace le texte de la carte pour TalkBack / VoiceOver : il doit tout reprendre
    const a11yLabel = [exercise.name, typeLabel.toLowerCase(), exercise.mediaPath ? null : 'sans média']
        .filter(Boolean)
        .join(', ');
    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            accessibilityRole="button"
            accessibilityLabel={a11yLabel}
            accessibilityHint="Appui long pour supprimer"
            style={({ pressed }) => [s.card, { width }, pressed && s.pressed]}
        >
            <ExerciseMedia
                mediaPath={exercise.mediaPath ?? null}
                mediaType={exercise.mediaType ?? null}
                paused
                style={s.thumb}
            />
            <View style={s.cardBody}>
                <Text style={s.cardName} numberOfLines={2}>{exercise.name}</Text>
                <Text style={s.cardMeta}>{exercise.mediaPath ? typeLabel : `${typeLabel} · sans média`}</Text>
            </View>
        </Pressable>
    );
}

const s = StyleSheet.create({
    loader: { marginTop: space.xxxl },
    empty: { flex: 1, justifyContent: 'center', gap: space.md, paddingBottom: space.xxxl * 2 },
    emptyTitle: { ...type.cardTitle, color: colors.text, textAlign: 'center' },
    emptyText: { ...type.body, color: colors.text2, textAlign: 'center', marginBottom: space.md },
    controls: { gap: space.md },
    search: {
        height: 48,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
    },
    searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text, paddingVertical: 0 },
    filters: { flexDirection: 'row', gap: space.sm },
    grid: { flex: 1 },
    gridRow: { gap: space.md },
    gridContent: { gap: space.md, paddingBottom: space.xxxl },
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        padding: space.sm,
        paddingBottom: 14,
        gap: 10,
    },
    pressed: { opacity: 0.8 },
    thumb: { aspectRatio: 1, borderRadius: radius.sm },
    cardBody: { paddingHorizontal: 6, gap: space.xs },
    cardName: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.text },
    cardMeta: { ...type.caption, color: colors.text2 },
    noResult: { ...type.meta, color: colors.text2, textAlign: 'center', marginTop: space.xxl },
    hint: { ...type.caption, color: colors.text2, textAlign: 'center', marginTop: space.sm },
});
