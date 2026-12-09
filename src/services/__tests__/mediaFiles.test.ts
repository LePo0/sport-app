import * as FileSystem from 'expo-file-system/legacy';
import { deleteFileIfExists, deleteOrphanMediaFiles, MEDIA_DIRECTORY } from '../mediaFiles';

jest.mock('expo-file-system/legacy', () => ({
    documentDirectory: 'file:///docs/',
    getInfoAsync: jest.fn(),
    readDirectoryAsync: jest.fn(),
    deleteAsync: jest.fn(),
}));

const fs = jest.mocked(FileSystem);

const NOW = new Date(2024, 0, 10, 12, 0).getTime();
const HOUR = 60 * 60 * 1000;

type FakeEntry = { modifiedAt: number; isDirectory?: boolean };

/** Système de fichiers en mémoire : le dossier des médias et son contenu. */
function givenMediaDirectory(entries: Record<string, FakeEntry> | null) {
    fs.getInfoAsync.mockImplementation(async (uri) => {
        if (uri === MEDIA_DIRECTORY) return { exists: entries !== null, isDirectory: true, uri } as never;
        const entry = entries?.[uri.slice(MEDIA_DIRECTORY.length)];
        if (!entry) return { exists: false, isDirectory: false, uri };
        return {
            exists: true,
            isDirectory: !!entry.isDirectory,
            modificationTime: entry.modifiedAt / 1000, // secondes, comme expo-file-system
            size: 1,
            uri,
        };
    });
    fs.readDirectoryAsync.mockResolvedValue(Object.keys(entries ?? {}));
    fs.deleteAsync.mockResolvedValue();
}

const old = { modifiedAt: NOW - 30 * 24 * HOUR };
const referenced = (...names: string[]) => jest.fn(async () => names.map((name) => `${MEDIA_DIRECTORY}${name}`));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('deleteFileIfExists', () => {
    it('supprime un fichier existant', async () => {
        givenMediaDirectory({ 'a.jpg': old });
        await deleteFileIfExists(`${MEDIA_DIRECTORY}a.jpg`);
        expect(fs.deleteAsync).toHaveBeenCalledWith(`${MEDIA_DIRECTORY}a.jpg`, { idempotent: true });
    });

    it('ne fait rien si le fichier a déjà disparu', async () => {
        givenMediaDirectory({});
        await deleteFileIfExists(`${MEDIA_DIRECTORY}a.jpg`);
        expect(fs.deleteAsync).not.toHaveBeenCalled();
    });
});

describe('deleteOrphanMediaFiles', () => {
    it('supprime les fichiers sans exercice et garde les autres', async () => {
        givenMediaDirectory({ 'exercise_e1.jpg': old, 'exercise_e2_1700000000000.mp4': old, 'exercise_old.png': old });

        const deleted = await deleteOrphanMediaFiles(referenced('exercise_e1.jpg', 'exercise_e2_1700000000000.mp4'), NOW);

        expect(deleted).toEqual([`${MEDIA_DIRECTORY}exercise_old.png`]);
        expect(fs.deleteAsync).toHaveBeenCalledTimes(1);
    });

    it('ignore les exercices sans média', async () => {
        givenMediaDirectory({ 'exercise_e1.jpg': old });

        const deleted = await deleteOrphanMediaFiles(async () => [null, `${MEDIA_DIRECTORY}exercise_e1.jpg`, null], NOW);

        expect(deleted).toEqual([]);
    });

    it('reconnaît un média enregistré avec un autre chemin de conteneur (iOS)', async () => {
        givenMediaDirectory({ 'exercise_e1.jpg': old });
        const staleContainerPath = 'file:///var/mobile/Containers/Data/Application/ANCIEN-UUID/Documents/exercise-media/exercise_e1.jpg';

        const deleted = await deleteOrphanMediaFiles(async () => [staleContainerPath], NOW);

        expect(deleted).toEqual([]);
        expect(fs.deleteAsync).not.toHaveBeenCalled();
    });

    it("garde les fichiers récents, qui peuvent être en cours d'édition", async () => {
        givenMediaDirectory({
            'exercise_new_1.jpg': { modifiedAt: NOW - 5 * 60 * 1000 },
            'exercise_old.jpg': { modifiedAt: NOW - 2 * HOUR },
        });

        const deleted = await deleteOrphanMediaFiles(referenced(), NOW);

        expect(deleted).toEqual([`${MEDIA_DIRECTORY}exercise_old.jpg`]);
    });

    it('ne supprime rien si la base ne peut pas être lue', async () => {
        givenMediaDirectory({ 'exercise_e1.jpg': old });

        await expect(
            deleteOrphanMediaFiles(async () => {
                throw new Error('base verrouillée');
            }, NOW)
        ).rejects.toThrow('base verrouillée');
        expect(fs.deleteAsync).not.toHaveBeenCalled();
    });

    it('lit le dossier avant la base', async () => {
        givenMediaDirectory({ 'exercise_e1.jpg': old });
        const getReferenced = referenced('exercise_e1.jpg');

        await deleteOrphanMediaFiles(getReferenced, NOW);

        expect(fs.readDirectoryAsync.mock.invocationCallOrder[0]).toBeLessThan(getReferenced.mock.invocationCallOrder[0]);
    });

    it("ne lit pas la base quand il n'y a aucun fichier", async () => {
        const getReferenced = referenced();

        givenMediaDirectory(null);
        expect(await deleteOrphanMediaFiles(getReferenced, NOW)).toEqual([]);
        expect(fs.readDirectoryAsync).not.toHaveBeenCalled();

        givenMediaDirectory({});
        expect(await deleteOrphanMediaFiles(getReferenced, NOW)).toEqual([]);

        expect(getReferenced).not.toHaveBeenCalled();
    });

    it('ignore les sous-dossiers', async () => {
        givenMediaDirectory({ cache: { modifiedAt: old.modifiedAt, isDirectory: true } });

        expect(await deleteOrphanMediaFiles(referenced(), NOW)).toEqual([]);
        expect(fs.deleteAsync).not.toHaveBeenCalled();
    });

    it("continue si un fichier ne peut pas être supprimé", async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        givenMediaDirectory({ 'a.jpg': old, 'b.jpg': old });
        fs.deleteAsync.mockRejectedValueOnce(new Error('verrouillé'));

        const deleted = await deleteOrphanMediaFiles(referenced(), NOW);

        expect(deleted).toEqual([`${MEDIA_DIRECTORY}b.jpg`]);
        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();
    });
});
