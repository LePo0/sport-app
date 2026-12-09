import * as FileSystem from 'expo-file-system/legacy';

/** Dossier où sont copiés les médias des exercices (images, vidéos). */
export const MEDIA_DIRECTORY = `${FileSystem.documentDirectory}exercise-media/`;

/** Un fichier plus récent peut être une copie en cours d'édition, pas encore enregistrée. */
const ORPHAN_GRACE_PERIOD_MS = 60 * 60 * 1000;

/** Supprime un fichier s'il existe encore (sans erreur sinon). */
export async function deleteFileIfExists(fileUri: string): Promise<void> {
    const info = await FileSystem.getInfoAsync(fileUri);
    if (info.exists) {
        await FileSystem.deleteAsync(fileUri, { idempotent: true });
    }
}

const fileNameOf = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);

/**
 * Supprime les fichiers du dossier des médias qu'aucun exercice ne référence
 * (laissés par d'anciennes versions, ou par une fermeture de l'app pendant une édition).
 *
 * - Comparaison par nom de fichier : sur iOS le chemin du conteneur de l'app peut changer
 *   d'une mise à jour à l'autre, un chemin complet enregistré ne correspondrait plus.
 * - Le dossier est lu avant la base : un média ajouté entre-temps n'est pas dans la liste.
 * - Si la lecture de la base échoue, l'erreur remonte et rien n'est supprimé.
 *
 * Retourne les fichiers supprimés.
 */
export async function deleteOrphanMediaFiles(
    getReferencedPaths: () => Promise<(string | null)[]>,
    now: number = Date.now()
): Promise<string[]> {
    const directory = await FileSystem.getInfoAsync(MEDIA_DIRECTORY);
    if (!directory.exists) return [];

    const fileNames = await FileSystem.readDirectoryAsync(MEDIA_DIRECTORY);
    if (fileNames.length === 0) return [];

    const referenced = new Set(
        (await getReferencedPaths()).filter((path): path is string => !!path).map(fileNameOf)
    );

    const deleted: string[] = [];
    for (const fileName of fileNames) {
        if (referenced.has(fileName)) continue;
        const uri = `${MEDIA_DIRECTORY}${fileName}`;
        try {
            const info = await FileSystem.getInfoAsync(uri);
            if (!info.exists || info.isDirectory) continue;
            // modificationTime est en secondes
            if (now - info.modificationTime * 1000 < ORPHAN_GRACE_PERIOD_MS) continue;
            await FileSystem.deleteAsync(uri, { idempotent: true });
            deleted.push(uri);
        } catch (error) {
            console.error(error); // un fichier récalcitrant ne bloque pas les autres
        }
    }
    return deleted;
}
