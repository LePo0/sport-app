import React, { useEffect, useRef, useState } from 'react';
import { View, TextInput, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { ExerciseFormData } from '../../types/exercise';
import { MediaType, MetricType } from '../../types/enums';
import {
    findExerciseById,
    insertExercise,
    updateExercise,
    getProgramsUsingExercise,
} from '../../db/queries/exerciseDao';
import { MetricTypeToggle } from '../../components/MetricTypeToggle';
import { MediaPicker } from '../../components/MediaPicker';
import { colors } from '../../theme/colors';
import { type } from '../../theme/typography';
import { space } from '../../theme/layout';
import { Screen } from '../../components/ui/Screen';
import { IconButton } from '../../components/ui/IconButton';
import { SectionLabel } from '../../components/ui/SectionLabel';
import { PrimaryButton } from '../../components/ui/PrimaryButton';

export default function ExerciseEditScreen() {
    const { id } = useLocalSearchParams<{ id?: string }>();
    const router = useRouter();
    const isEditMode = !!id && id !== 'new';
    const draftExerciseIdRef = useRef(isEditMode && id ? id : createExerciseId());

    const [formData, setFormData] = useState<ExerciseFormData>({
        name: '',
        metricType: MetricType.REPS,
        mediaPath: null,
        mediaType: null,
    });

    const [isLoading, setIsLoading] = useState(isEditMode);
    const [isSaving, setIsSaving] = useState(false);
    const [isPickingMedia, setIsPickingMedia] = useState(false);
    const [originalMetricType, setOriginalMetricType] = useState<MetricType | null>(null);

    // Fichiers média : rien n'est supprimé du disque avant l'enregistrement.
    // - savedMediaPathRef : fichier référencé en base (supprimé seulement après un enregistrement qui le remplace)
    // - draftMediaPathRef : copie choisie mais pas encore enregistrée (supprimée si on quitte sans enregistrer)
    const savedMediaPathRef = useRef<string | null>(null);
    const draftMediaPathRef = useRef<string | null>(null);

    useEffect(() => {
        if (isEditMode && id) loadExercise(id);
    }, [id, isEditMode]);

    // Quitter sans enregistrer (retour, geste, onglet) : la copie en attente est orpheline
    useEffect(() => {
        return () => {
            const draft = draftMediaPathRef.current;
            if (draft) deleteIfExists(draft).catch(console.error);
        };
    }, []);

    const loadExercise = async (exerciseId: string) => {
        try {
            const exercise = await findExerciseById(exerciseId);
            if (exercise) {
                setFormData({
                    name: exercise.name,
                    metricType: exercise.metricType,
                    mediaPath: exercise.mediaPath ?? null,
                    mediaType: exercise.mediaType ?? null,
                });
                savedMediaPathRef.current = exercise.mediaPath ?? null;
                setOriginalMetricType(exercise.metricType);
            } else {
                Alert.alert('Erreur', 'Exercice introuvable');
                router.back();
            }
        } catch (error) {
            Alert.alert('Erreur', 'Impossible de charger l\'exercice');
            console.error(error);
            router.back();
        } finally {
            setIsLoading(false);
        }
    };

    const handlePickMedia = async () => {
        setIsPickingMedia(true);
        try {
            const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permission.granted) {
                Alert.alert('Permission requise', 'L\'accès à la bibliothèque est nécessaire pour choisir un média.');
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images', 'videos'],
                allowsMultipleSelection: false,
                allowsEditing: false,
                quality: 1,
            });

            if (result.canceled || result.assets.length === 0) {
                return;
            }

            const asset = result.assets[0];
            const nextMediaType = resolveMediaType(asset.type, asset.mimeType);
            if (!nextMediaType) {
                Alert.alert('Erreur', 'Type de média non pris en charge.');
                return;
            }

            const exerciseId = isEditMode && id ? id : draftExerciseIdRef.current;
            const extension = resolveFileExtension(asset.uri, asset.fileName, asset.mimeType, nextMediaType);
            // Nom unique : le fichier enregistré n'est jamais écrasé avant l'enregistrement
            const nextPath = `${MEDIA_DIRECTORY}exercise_${exerciseId}_${Date.now()}${extension}`;

            await FileSystem.makeDirectoryAsync(MEDIA_DIRECTORY, { intermediates: true });
            try {
                await FileSystem.copyAsync({ from: asset.uri, to: nextPath });
            } catch (copyError) {
                await deleteIfExists(nextPath).catch(() => {}); // copie partielle
                throw copyError;
            }

            // Une copie précédente jamais enregistrée n'est référencée nulle part
            const previousDraft = draftMediaPathRef.current;
            draftMediaPathRef.current = nextPath;
            if (previousDraft) await deleteIfExists(previousDraft).catch(console.error);

            setFormData((prev) => ({
                ...prev,
                mediaPath: nextPath,
                mediaType: nextMediaType,
            }));
        } catch (error) {
            Alert.alert('Erreur', 'Impossible de copier le média sélectionné.');
            console.error(error);
        } finally {
            setIsPickingMedia(false);
        }
    };

    // Le fichier enregistré n'est supprimé qu'à l'enregistrement ; seule une copie en attente part tout de suite
    const handleRemoveMedia = async () => {
        const draft = draftMediaPathRef.current;
        draftMediaPathRef.current = null;
        setFormData((prev) => ({ ...prev, mediaPath: null, mediaType: null }));
        if (draft) await deleteIfExists(draft).catch(console.error);
    };

    const handleSave = async () => {
        if (!formData.name.trim()) {
            Alert.alert('Erreur', 'Le nom de l\'exercice est obligatoire');
            return;
        }

        // Garde-fou : changement de metricType sur un exo utilisé dans des programmes
        if (isEditMode && id && originalMetricType && formData.metricType !== originalMetricType) {
            const usedIn = await getProgramsUsingExercise(id);
            if (usedIn.length > 0) {
                Alert.alert(
                    'Modification impossible',
                    `Impossible de changer le type de cet exercice : il est utilisé dans ${usedIn.map(p => p.programName).join(', ')}.\nRetirez-le de ces programmes d\'abord.`
                );
                return;
            }
        }

        setIsSaving(true);
        try {
            if (isEditMode && id) {
                await updateExercise(id, formData);
                Alert.alert('Succès', 'Exercice mis à jour');
            } else {
                await insertExercise(formData, draftExerciseIdRef.current);
                Alert.alert('Succès', 'Exercice créé');
            }

            // La base référence désormais formData.mediaPath : la copie n'est plus en attente,
            // et l'ancien fichier (remplacé ou retiré) peut partir
            draftMediaPathRef.current = null;
            const previousSaved = savedMediaPathRef.current;
            savedMediaPathRef.current = formData.mediaPath;
            if (previousSaved && previousSaved !== formData.mediaPath) {
                await deleteIfExists(previousSaved).catch(console.error);
            }

            router.back();
        } catch (error) {
            Alert.alert('Erreur', 'Impossible de sauvegarder l\'exercice');
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <Screen style={s.center}>
                <ActivityIndicator size="large" color={colors.accent} />
            </Screen>
        );
    }

    return (
        <Screen
            scroll
            gap={28}
            footer={<PrimaryButton label={isEditMode ? 'Enregistrer' : 'Créer'} onPress={handleSave} loading={isSaving} />}
        >
            <View style={s.nav}>
                <IconButton icon="back" variant="ghost" iconSize={22} onPress={() => router.back()} accessibilityLabel="Retour" />
            </View>

            <View style={s.nameField}>
                <SectionLabel>Nom de l'exercice</SectionLabel>
                <TextInput
                    style={s.nameInput}
                    placeholder="Pompes, squats…"
                    value={formData.name}
                    onChangeText={(text) => setFormData((prev) => ({ ...prev, name: text }))}
                    placeholderTextColor={colors.text2}
                    accessibilityLabel="Nom de l'exercice"
                />
            </View>

            <MetricTypeToggle
                value={formData.metricType}
                onChange={(metricType) => setFormData((prev) => ({ ...prev, metricType }))}
            />

            <MediaPicker
                mediaPath={formData.mediaPath}
                mediaType={formData.mediaType}
                isBusy={isPickingMedia}
                onPick={handlePickMedia}
                onRemove={handleRemoveMedia}
            />
        </Screen>
    );
}

const s = StyleSheet.create({
    center: { justifyContent: 'center', alignItems: 'center' },
    nav: { flexDirection: 'row', marginHorizontal: -10, marginBottom: -6 },
    nameField: { gap: 6 },
    nameInput: {
        ...type.screenTitle,
        color: colors.text,
        paddingVertical: 0,
        paddingBottom: space.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
});

const MEDIA_DIRECTORY = `${FileSystem.documentDirectory}exercise-media/`;

function createExerciseId(): string {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function deleteIfExists(fileUri: string) {
    const info = await FileSystem.getInfoAsync(fileUri);
    if (info.exists) {
        await FileSystem.deleteAsync(fileUri, { idempotent: true });
    }
}

function resolveMediaType(assetType: string | null | undefined, mimeType: string | null | undefined): MediaType | null {
    if (assetType === 'video' || mimeType?.startsWith('video/')) {
        return MediaType.VIDEO;
    }

    if (assetType === 'image' || assetType === 'livePhoto' || mimeType?.startsWith('image/')) {
        return MediaType.IMAGE;
    }

    return null;
}

function resolveFileExtension(
    assetUri: string,
    fileName: string | null | undefined,
    mimeType: string | null | undefined,
    mediaType: MediaType
): string {
    const nameSource = fileName ?? assetUri;
    const matchedExtension = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(nameSource)?.[1]?.toLowerCase();
    if (matchedExtension) {
        return `.${matchedExtension}`;
    }

    switch (mimeType) {
        case 'image/jpeg':
            return '.jpg';
        case 'image/png':
            return '.png';
        case 'image/webp':
            return '.webp';
        case 'video/quicktime':
            return '.mov';
        case 'video/mp4':
            return '.mp4';
        default:
            return mediaType === MediaType.VIDEO ? '.mp4' : '.jpg';
    }
}
