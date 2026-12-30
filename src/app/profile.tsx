import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts, type } from '../theme/typography';
import { radius, space } from '../theme/layout';
import { calculateBmi, getBmiCategory } from '../services/bmi';
import { getProfile, setBreathingGuide, setRestAlarmSound, upsertProfile } from '../db/queries/profileDao';
import { addWeightEntry, deleteWeightEntry, getAllWeightEntries } from '../db/queries/weightEntryDao';
import { Profile, WeightEntry } from '../types/profile';
import { Screen } from '../components/ui/Screen';
import { ScreenTitle } from '../components/ui/ScreenTitle';
import { SectionLabel } from '../components/ui/SectionLabel';
import { Surface } from '../components/ui/Surface';
import { Icon } from '../components/ui/Icon';
import { PrimaryButton } from '../components/ui/PrimaryButton';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { BmiGauge } from '../components/BmiGauge';
import { WeightChart } from '../components/WeightChart';

// Accepte « 64,5 » comme « 64.5 »
const parseDecimal = (value: string) => parseFloat(value.replace(',', '.'));
const formatDecimal = (value: number) => value.toFixed(1).replace('.', ',');
const formatHeight = (cm: number) => `${Number.isInteger(cm) ? cm : formatDecimal(cm)} cm`;
const formatDay = (timestamp: number) => new Date(timestamp).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export default function ProfileScreen() {
    const [profile, setProfile] = useState<Profile | null>(null);
    const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isEditingHeight, setIsEditingHeight] = useState(false);
    const [heightDraft, setHeightDraft] = useState('');
    const [weightDraft, setWeightDraft] = useState('');
    const [isAddingWeight, setIsAddingWeight] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<WeightEntry | null>(null);

    const loadData = useCallback(async () => {
        const [profileData, entries] = await Promise.all([getProfile(), getAllWeightEntries()]);
        setProfile(profileData);
        setWeightEntries(entries); // du plus récent au plus ancien
    }, []);

    useEffect(() => {
        loadData().catch(console.error).finally(() => setIsLoading(false));
    }, [loadData]);

    // Réglages du lecteur : tous activés tant que rien n'est enregistré
    const settings = {
        restAlarmSound: profile?.restAlarmSound ?? true,
        breathingGuide: profile?.breathingGuide ?? true,
    };

    const toggleSetting = async (key: keyof typeof settings, enabled: boolean, save: (value: boolean) => Promise<void>) => {
        const withValue = (value: boolean) => (prev: Profile | null): Profile => ({
            id: 'singleton',
            heightCm: prev?.heightCm ?? null,
            restAlarmSound: prev?.restAlarmSound ?? true,
            breathingGuide: prev?.breathingGuide ?? true,
            [key]: value,
        });
        // Affichage immédiat ; rétabli si l'enregistrement échoue
        setProfile(withValue(enabled));
        try {
            await save(enabled);
        } catch (error) {
            console.error(error);
            setProfile(withValue(!enabled));
            Alert.alert('Erreur', "Impossible d'enregistrer le réglage");
        }
    };

    const latest = weightEntries[0] ?? null;
    const heightCm = profile?.heightCm ?? null;

    const bmi = useMemo(() => {
        if (!heightCm || heightCm <= 0 || !latest) return null;
        const value = calculateBmi(heightCm, latest.weightKg);
        return { value, category: getBmiCategory(value) };
    }, [heightCm, latest]);

    const startEditingHeight = () => {
        setHeightDraft(heightCm ? String(heightCm).replace('.', ',') : '');
        setIsEditingHeight(true);
    };

    const saveHeight = async () => {
        const parsed = parseDecimal(heightDraft);
        setIsEditingHeight(false);
        if (!heightDraft.trim() || parsed === heightCm) return;
        if (!parsed || parsed <= 0) {
            Alert.alert('Erreur', 'La taille doit être un nombre positif');
            return;
        }
        try {
            await upsertProfile(parsed);
            await loadData();
        } catch (error) {
            console.error(error);
            Alert.alert('Erreur', "Impossible d'enregistrer la taille");
        }
    };

    const addWeight = async () => {
        const parsed = parseDecimal(weightDraft);
        if (!parsed || parsed <= 0) {
            Alert.alert('Erreur', 'Le poids doit être un nombre positif');
            return;
        }
        setIsAddingWeight(true);
        try {
            await addWeightEntry(new Date(), parsed);
            setWeightDraft('');
            await loadData();
        } catch (error) {
            console.error(error);
            Alert.alert('Erreur', "Impossible d'ajouter l'entrée de poids");
        } finally {
            setIsAddingWeight(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            await deleteWeightEntry(deleteTarget.id);
            await loadData();
        } catch (error) {
            console.error(error);
            Alert.alert('Erreur', 'Impossible de supprimer cette entrée');
        } finally {
            setDeleteTarget(null);
        }
    };

    if (isLoading) {
        return (
            <Screen>
                <ScreenTitle title="Profil" />
                <ActivityIndicator color={colors.accent} style={s.loader} />
            </Screen>
        );
    }

    return (
        <Screen scroll gap={space.xl}>
            <ScreenTitle title="Profil" />

            {/* IMC */}
            <Surface radius={radius.hero} style={s.bmiCard}>
                <View style={s.bmiHead}>
                    <View>
                        <SectionLabel>IMC</SectionLabel>
                        <Text style={s.bmiValue}>{bmi ? formatDecimal(bmi.value) : '—'}</Text>
                    </View>
                    {bmi && latest && heightCm ? (
                        <View style={s.bmiInfo}>
                            <Text style={s.bmiCategory}>{bmi.category}</Text>
                            <Text style={s.meta}>
                                {formatDecimal(latest.weightKg)} kg · {formatHeight(heightCm)}
                            </Text>
                        </View>
                    ) : null}
                </View>
                {bmi ? (
                    <BmiGauge bmi={bmi.value} />
                ) : (
                    <Text style={s.meta}>Renseignez votre taille et un poids pour calculer l'IMC.</Text>
                )}
            </Surface>

            {/* Taille : ligne cliquable, édition sur place */}
            <Surface radius={radius.xl} style={s.heightRow}>
                <Text style={s.heightLabel}>Taille</Text>
                {isEditingHeight ? (
                    <View style={s.heightEdit}>
                        <TextInput
                            style={s.heightInput}
                            value={heightDraft}
                            onChangeText={setHeightDraft}
                            keyboardType="decimal-pad"
                            autoFocus
                            selectTextOnFocus
                            returnKeyType="done"
                            // Valider le clavier fait perdre le focus : une seule sauvegarde, au blur
                            onBlur={saveHeight}
                            placeholder="175"
                            placeholderTextColor={colors.text2}
                            accessibilityLabel="Taille en centimètres"
                        />
                        <Text style={s.unit}>cm</Text>
                    </View>
                ) : (
                    <Pressable
                        onPress={startEditingHeight}
                        accessibilityRole="button"
                        accessibilityLabel={heightCm ? `Taille ${formatHeight(heightCm)}, modifier` : 'Renseigner la taille'}
                        style={({ pressed }) => [s.heightButton, pressed && s.pressed]}
                    >
                        <Text style={[s.heightValue, !heightCm && s.heightEmpty]}>
                            {heightCm ? formatHeight(heightCm) : 'Renseigner'}
                        </Text>
                        <Icon name="chevronRight" size={16} color={colors.text2} />
                    </Pressable>
                )}
            </Surface>

            {/* Poids */}
            <View style={s.section}>
                <SectionLabel>Poids</SectionLabel>
                {weightEntries.length >= 2 ? (
                    <Surface radius={radius.xl} style={s.chartCard}>
                        <WeightChart entries={weightEntries} />
                    </Surface>
                ) : null}

                <View style={s.addRow}>
                    <View style={s.weightField}>
                        <TextInput
                            style={s.weightInput}
                            value={weightDraft}
                            onChangeText={setWeightDraft}
                            keyboardType="decimal-pad"
                            placeholder="Nouveau poids"
                            placeholderTextColor={colors.text2}
                            returnKeyType="done"
                            onSubmitEditing={addWeight}
                            accessibilityLabel="Nouveau poids en kg"
                        />
                        <Text style={s.unit}>kg</Text>
                    </View>
                    <PrimaryButton label="Ajouter" onPress={addWeight} loading={isAddingWeight} style={s.addButton} />
                </View>

                {weightEntries.length === 0 ? (
                    <Text style={s.meta}>Aucune pesée pour l'instant.</Text>
                ) : (
                    <View>
                        {weightEntries.map((entry) => (
                            <Pressable
                                key={entry.id}
                                onLongPress={() => setDeleteTarget(entry)}
                                accessibilityHint="Appui long pour supprimer"
                                style={({ pressed }) => [s.entry, pressed && s.pressed]}
                            >
                                <Text style={s.entryDate}>{formatDay(entry.date)}</Text>
                                <Text style={s.entryValue}>{formatDecimal(entry.weightKg)} kg</Text>
                            </Pressable>
                        ))}
                        <Text style={s.hint}>Appui long sur une pesée pour la supprimer.</Text>
                    </View>
                )}
            </View>

            {/* Séance : réglages du lecteur */}
            <View style={s.section}>
                <SectionLabel>Séance</SectionLabel>
                <SettingRow
                    label="Guide de respiration"
                    description="Pendant le repos, un cercle rythme la respiration : inspire 4 s, expire 6 s."
                    value={settings.breathingGuide}
                    onChange={(enabled) => toggleSetting('breathingGuide', enabled, setBreathingGuide)}
                />
                <SettingRow
                    label="Son de fin de repos"
                    description="Sifflet quand le repos se termine hors de l'app. Sans le son, le téléphone vibre seulement."
                    value={settings.restAlarmSound}
                    onChange={(enabled) => toggleSetting('restAlarmSound', enabled, setRestAlarmSound)}
                />
            </View>

            <ConfirmDialog
                visible={!!deleteTarget}
                title="Supprimer la pesée ?"
                message={deleteTarget ? `La pesée du ${formatDay(deleteTarget.date)} (${formatDecimal(deleteTarget.weightKg)} kg) sera supprimée.` : ''}
                confirmLabel="Supprimer"
                onConfirm={confirmDelete}
                onCancel={() => setDeleteTarget(null)}
            />
        </Screen>
    );
}

function SettingRow({ label, description, value, onChange }: {
    label: string;
    description: string;
    value: boolean;
    onChange: (enabled: boolean) => void;
}) {
    return (
        <Surface radius={radius.xl} style={s.settingRow}>
            <View style={s.settingText}>
                <Text style={s.settingLabel}>{label}</Text>
                <Text style={s.meta}>{description}</Text>
            </View>
            <Switch
                value={value}
                onValueChange={onChange}
                trackColor={{ false: colors.surface2, true: colors.accentMuted }}
                thumbColor={value ? colors.accent : colors.text2}
                accessibilityLabel={label}
            />
        </Surface>
    );
}

const s = StyleSheet.create({
    loader: { marginTop: space.xxxl },
    pressed: { opacity: 0.7 },
    meta: { ...type.meta, color: colors.text2 },
    bmiCard: { padding: 22, gap: 18 },
    bmiHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: space.md },
    bmiValue: { ...type.displayS, color: colors.text, marginTop: 6 },
    bmiInfo: { alignItems: 'flex-end', gap: space.xs, flexShrink: 1 },
    bmiCategory: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.accent, textAlign: 'right' },
    heightRow: {
        minHeight: 56,
        paddingLeft: 18,
        paddingRight: space.sm,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    heightLabel: { ...type.bodyMedium, fontSize: 15, color: colors.text },
    heightButton: { height: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm },
    heightValue: { ...type.cardTitle, color: colors.text },
    heightEmpty: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text2 },
    heightEdit: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 10 },
    heightInput: {
        ...type.cardTitle,
        minWidth: 64,
        height: 44,
        paddingVertical: 0,
        textAlign: 'right',
        color: colors.text,
    },
    unit: { fontFamily: fonts.body, fontSize: 14, color: colors.text2 },
    section: { gap: space.md },
    settingRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14, paddingLeft: 18, paddingRight: space.md },
    settingText: { flex: 1, gap: 2 },
    settingLabel: { ...type.bodyMedium, fontSize: 15, color: colors.text },
    chartCard: { paddingTop: space.lg, paddingHorizontal: space.lg, paddingBottom: space.md },
    addRow: { flexDirection: 'row', gap: space.sm },
    weightField: {
        flex: 1,
        height: 52,
        borderRadius: radius.md,
        backgroundColor: colors.surface2,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: space.lg,
        gap: 6,
    },
    weightInput: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text, paddingVertical: 0 },
    addButton: { height: 52, paddingHorizontal: space.xl, borderRadius: radius.md },
    entry: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        paddingVertical: 10,
        paddingHorizontal: space.xs,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
    },
    entryDate: { fontFamily: fonts.body, fontSize: 14, color: colors.text2 },
    entryValue: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 24, color: colors.text },
    hint: { ...type.caption, color: colors.text2, textAlign: 'center', marginTop: space.md },
});
