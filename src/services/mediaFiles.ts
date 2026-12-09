import * as FileSystem from 'expo-file-system/legacy';

/** Dossier où sont copiés les médias des exercices (images, vidéos). */
export const MEDIA_DIRECTORY = `${FileSystem.documentDirectory}exercise-media/`;

/** Supprime un fichier s'il existe encore (sans erreur sinon). */
export async function deleteFileIfExists(fileUri: string): Promise<void> {
    const info = await FileSystem.getInfoAsync(fileUri);
    if (info.exists) {
        await FileSystem.deleteAsync(fileUri, { idempotent: true });
    }
}
