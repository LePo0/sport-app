import React, { useState, useEffect } from 'react';
import { KeyboardAvoidingView, Modal, View, Text, TextInput, Pressable, FlatList, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Exercise } from '../types/exercise';
import { StepWithExercise } from '../types/program';
import { MetricType } from '../types/enums';
import { colors } from '../theme/colors';
import { fonts, type } from '../theme/typography';
import { radius, space } from '../theme/layout';
import { PrimaryButton } from './ui/PrimaryButton';
import { SecondaryButton } from './ui/SecondaryButton';
import { SectionLabel } from './ui/SectionLabel';

interface Props {
    visible: boolean;
    exercises: Exercise[];
    onAdd: (
        exerciseId: string,
        sets: number | null,
        reps: number | null,
        durationSeconds: number | null,
        restAfterSetSeconds: number,
        restAfterExerciseSeconds: number
    ) => void;
    onCancel: () => void;
    /** Étape à modifier : champs préremplis, titre et bouton adaptés. */
    initialStep?: StepWithExercise | null;
}

const toField = (value: number | null | undefined) => (value == null ? '' : String(value));

export function AddExerciseStepModal({ visible, exercises, onAdd, onCancel, initialStep = null }: Props) {
    const insets = useSafeAreaInsets();
    const [selected, setSelected] = useState<Exercise | null>(null);
    const [sets, setSets] = useState('');
    const [reps, setReps] = useState('');
    const [duration, setDuration] = useState('');
    const [restAfterSet, setRestAfterSet] = useState('');
    const [restAfterExercise, setRestAfterExercise] = useState('');

    const isEditing = !!initialStep;

    useEffect(() => {
        if (!visible) {
            setSelected(null); setSets(''); setReps(''); setDuration('');
            setRestAfterSet(''); setRestAfterExercise('');
            return;
        }
        if (initialStep) {
            // Exercice supprimé entre-temps : on garde celui de l'étape pour pouvoir l'éditer
            const exercise = exercises.find((item) => item.id === initialStep.exerciseId) ?? (initialStep.exerciseId ? {
                id: initialStep.exerciseId,
                name: initialStep.exerciseName ?? 'Exercice supprimé',
                metricType: initialStep.exerciseMetricType ?? MetricType.REPS,
                mediaPath: initialStep.mediaPath ?? null,
                mediaType: initialStep.mediaType ?? null,
            } : null);
            setSelected(exercise);
            setSets(toField(initialStep.sets));
            setReps(toField(initialStep.reps));
            setDuration(toField(initialStep.durationSeconds));
            setRestAfterSet(toField(initialStep.restAfterSetSeconds));
            setRestAfterExercise(toField(initialStep.restAfterExerciseSeconds));
        }
    }, [visible]);

    const canAdd = !!selected && (
        selected.metricType === MetricType.REPS ? parseInt(reps) > 0 : parseInt(duration) > 0
    );

    const handleAdd = () => {
        if (!selected) return;
        // Seuls les champs du type de l'exercice choisi comptent (on a pu changer d'exercice)
        const isReps = selected.metricType === MetricType.REPS;
        onAdd(
            selected.id,
            isReps ? parseInt(sets) || null : null,
            isReps ? parseInt(reps) || null : null,
            isReps ? null : parseInt(duration) || null,
            parseInt(restAfterSet) || 0,
            parseInt(restAfterExercise) || 0
        );
    };

    return (
        <Modal transparent animationType="slide" visible={visible} onRequestClose={onCancel} statusBarTranslucent>
            {/* Android est edge-to-edge : la fenêtre ne se réduit plus, il faut remonter la feuille au-dessus du clavier */}
            <KeyboardAvoidingView behavior="padding" style={s.overlay}>
                <View style={[s.sheet, { paddingBottom: space.xl + Math.max(insets.bottom, space.md) }]}>
                    <Text style={s.title} accessibilityRole="header">
                        {isEditing ? "Modifier l'exercice" : 'Ajouter un exercice'}
                    </Text>

                    <SectionLabel>Exercice</SectionLabel>
                    <FlatList
                        data={exercises}
                        keyExtractor={(e) => e.id}
                        style={s.list}
                        contentContainerStyle={s.listContent}
                        ListEmptyComponent={<Text style={s.empty}>Aucun exercice : créez-en un dans l'onglet Exercices.</Text>}
                        renderItem={({ item }) => {
                            const isSelected = selected?.id === item.id;
                            return (
                                <Pressable
                                    style={[s.item, isSelected && s.itemSelected]}
                                    onPress={() => setSelected(item)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isSelected }}
                                >
                                    <Text style={[s.itemName, isSelected && s.itemNameSelected]} numberOfLines={1}>
                                        {item.name}
                                    </Text>
                                    <Text style={s.itemMeta}>
                                        {item.metricType === MetricType.REPS ? 'Répétitions' : 'Durée'}
                                    </Text>
                                </Pressable>
                            );
                        }}
                    />

                    {selected && (
                        <View style={s.values}>
                            {selected.metricType === MetricType.REPS ? (
                                <View style={s.row}>
                                    <NumberField label="Séries" value={sets} onChange={setSets} placeholder="3" />
                                    <NumberField label="Répétitions" value={reps} onChange={setReps} placeholder="12" />
                                </View>
                            ) : (
                                <View style={s.row}>
                                    <NumberField label="Durée (s)" value={duration} onChange={setDuration} placeholder="60" />
                                </View>
                            )}
                            <View style={s.row}>
                                <NumberField label="Repos entre séries (s)" value={restAfterSet} onChange={setRestAfterSet} placeholder="20" rest />
                                <NumberField label="Repos après (s)" value={restAfterExercise} onChange={setRestAfterExercise} placeholder="45" rest />
                            </View>
                        </View>
                    )}

                    <View style={s.actions}>
                        <SecondaryButton label="Annuler" onPress={onCancel} style={s.action} />
                        <PrimaryButton label={isEditing ? 'Valider' : 'Ajouter'} onPress={handleAdd} disabled={!canAdd} style={s.action} />
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

interface NumberFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    /** Durée de repos : valeur en ambre. */
    rest?: boolean;
}

function NumberField({ label, value, onChange, placeholder, rest = false }: NumberFieldProps) {
    return (
        <View style={s.field}>
            <Text style={s.fieldLabel}>{label}</Text>
            <TextInput
                style={[s.input, rest && { color: colors.rest }]}
                keyboardType="numeric"
                value={value}
                onChangeText={onChange}
                placeholder={placeholder}
                placeholderTextColor={colors.text2}
                accessibilityLabel={label}
            />
        </View>
    );
}

const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
    sheet: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.hero,
        borderTopRightRadius: radius.hero,
        paddingTop: space.xxl,
        paddingHorizontal: space.xl,
        maxHeight: '88%',
        flexShrink: 1,
        gap: space.md,
    },
    title: { ...type.cardTitle, color: colors.text },
    list: { maxHeight: 220, flexGrow: 0, flexShrink: 1 },
    listContent: { gap: space.xs },
    empty: { ...type.meta, color: colors.text2 },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        minHeight: 48,
        paddingHorizontal: space.lg,
        borderRadius: radius.md,
        backgroundColor: colors.surface2,
    },
    itemSelected: { backgroundColor: colors.accentSoft },
    itemName: { ...type.bodyMedium, fontSize: 15, color: colors.text, flex: 1 },
    itemNameSelected: { color: colors.accent, fontFamily: fonts.bodySemi },
    itemMeta: { ...type.caption, color: colors.text2 },
    values: { gap: space.md },
    row: { flexDirection: 'row', gap: space.md },
    field: { flex: 1, gap: 6 },
    fieldLabel: { ...type.caption, color: colors.text2 },
    input: {
        height: 48,
        paddingHorizontal: 14,
        borderRadius: radius.md,
        backgroundColor: colors.surface2,
        fontFamily: fonts.display,
        fontSize: 24,
        color: colors.text,
    },
    actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
    action: { flex: 1 },
});
