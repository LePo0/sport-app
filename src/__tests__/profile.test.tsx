import { Alert } from 'react-native';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import ProfileScreen from '../app/profile';
import { getProfile, setBreathingGuide, setRestAlarmSound, upsertProfile } from '../db/queries/profileDao';
import { addWeightEntry, deleteWeightEntry, getAllWeightEntries } from '../db/queries/weightEntryDao';
import { WeightEntry } from '../types/profile';

jest.mock('../db/queries/profileDao', () => ({
    getProfile: jest.fn(),
    upsertProfile: jest.fn(),
    setRestAlarmSound: jest.fn(),
    setBreathingGuide: jest.fn(),
}));
jest.mock('../db/queries/weightEntryDao', () => ({
    getAllWeightEntries: jest.fn(),
    addWeightEntry: jest.fn(),
    deleteWeightEntry: jest.fn(),
}));

const mockGetProfile = jest.mocked(getProfile);
const mockUpsertProfile = jest.mocked(upsertProfile);
const mockSetRestAlarmSound = jest.mocked(setRestAlarmSound);
const mockSetBreathingGuide = jest.mocked(setBreathingGuide);
const mockGetEntries = jest.mocked(getAllWeightEntries);
const mockAddEntry = jest.mocked(addWeightEntry);
const mockDeleteEntry = jest.mocked(deleteWeightEntry);

// Du plus récent au plus ancien, comme getAllWeightEntries
const latest: WeightEntry = { id: 'w2', date: new Date(2024, 0, 10).getTime(), weightKg: 75 };
const previous: WeightEntry = { id: 'w1', date: new Date(2024, 0, 3).getTime(), weightKg: 76.4 };

function givenData(heightCm: number | null, entries: WeightEntry[], restAlarmSound = true, breathingGuide = true) {
    mockGetProfile.mockResolvedValue(heightCm === null ? null : { id: 'singleton', heightCm, restAlarmSound, breathingGuide });
    mockGetEntries.mockResolvedValue(entries);
}

async function renderProfile() {
    await renderRouter({ profile: ProfileScreen }, { initialUrl: '/profile' });
    await screen.findByText('Taille');
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
// Laisse se terminer les promesses du DAO puis le rechargement de l'écran
const flush = () => act(async () => {});

let alertSpy: jest.SpyInstance;

beforeEach(() => {
    jest.clearAllMocks();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockUpsertProfile.mockResolvedValue();
    mockSetRestAlarmSound.mockResolvedValue();
    mockSetBreathingGuide.mockResolvedValue();
    mockAddEntry.mockResolvedValue('w3');
    mockDeleteEntry.mockResolvedValue();
});

afterEach(() => {
    alertSpy.mockRestore();
});

describe('Profil', () => {
    describe('IMC', () => {
        it("invite à compléter le profil quand il manque la taille ou un poids", async () => {
            givenData(null, []);
            await renderProfile();

            expect(screen.getByText('—')).toBeOnTheScreen();
            expect(screen.getByText("Renseignez votre taille et un poids pour calculer l'IMC.")).toBeOnTheScreen();
            expect(screen.getByRole('button', { name: 'Renseigner la taille' })).toBeOnTheScreen();
            expect(screen.getByText("Aucune pesée pour l'instant.")).toBeOnTheScreen();
        });

        it('calcule l’IMC avec la pesée la plus récente', async () => {
            givenData(180, [latest, previous]);
            await renderProfile();

            expect(screen.getByText('23,1')).toBeOnTheScreen();
            expect(screen.getByText('Poids normal')).toBeOnTheScreen();
            expect(screen.getByText('75,0 kg · 180 cm')).toBeOnTheScreen();
        });

        it('ne calcule pas l’IMC sans taille', async () => {
            givenData(null, [latest]);
            await renderProfile();

            expect(screen.getByText('—')).toBeOnTheScreen();
            expect(screen.queryByText('Poids normal')).toBeNull();
        });
    });

    describe('taille', () => {
        async function editHeight(value: string) {
            await press('Renseigner la taille');
            const input = screen.getByLabelText('Taille en centimètres');
            await fireEvent.changeText(input, value);
            await fireEvent(input, 'blur');
            await flush();
        }

        it('enregistre la taille au blur, avec une virgule décimale', async () => {
            givenData(null, [latest]);
            await renderProfile();
            mockGetProfile.mockResolvedValue({ id: 'singleton', heightCm: 175.5, restAlarmSound: true, breathingGuide: true });

            await editHeight('175,5');

            expect(mockUpsertProfile).toHaveBeenCalledTimes(1);
            expect(mockUpsertProfile).toHaveBeenCalledWith(175.5);
            expect(screen.getByRole('button', { name: 'Taille 175,5 cm, modifier' })).toBeOnTheScreen();
        });

        it('pré-remplit la taille existante et n’enregistre rien si elle ne change pas', async () => {
            givenData(180, []);
            await renderProfile();

            await press('Taille 180 cm, modifier');
            const input = screen.getByLabelText('Taille en centimètres');
            expect(input).toHaveDisplayValue('180');
            await fireEvent(input, 'blur');
            await flush();

            expect(mockUpsertProfile).not.toHaveBeenCalled();
            expect(screen.getByRole('button', { name: 'Taille 180 cm, modifier' })).toBeOnTheScreen();
        });

        it('annule sans erreur quand le champ est vidé', async () => {
            givenData(null, []);
            await renderProfile();

            await editHeight('   ');

            expect(mockUpsertProfile).not.toHaveBeenCalled();
            expect(alertSpy).not.toHaveBeenCalled();
        });

        it.each(['abc', '0', '-170'])('refuse une taille invalide (%s)', async (value) => {
            givenData(null, []);
            await renderProfile();

            await editHeight(value);

            expect(mockUpsertProfile).not.toHaveBeenCalled();
            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'La taille doit être un nombre positif');
        });
    });

    describe('poids', () => {
        it('ajoute une pesée, accepte la virgule et vide le champ', async () => {
            givenData(180, []);
            await renderProfile();
            mockGetEntries.mockResolvedValue([latest]);

            await fireEvent.changeText(screen.getByLabelText('Nouveau poids en kg'), '64,5');
            await press('Ajouter');
            await flush();

            expect(mockAddEntry).toHaveBeenCalledWith(expect.any(Date), 64.5);
            expect(screen.getByLabelText('Nouveau poids en kg')).toHaveDisplayValue('');
            // Liste rechargée
            expect(screen.getByText('10 janvier')).toBeOnTheScreen();
        });

        it('ajoute aussi en validant le clavier', async () => {
            givenData(180, []);
            await renderProfile();

            const input = screen.getByLabelText('Nouveau poids en kg');
            await fireEvent.changeText(input, '70');
            await fireEvent(input, 'submitEditing');
            await flush();

            expect(mockAddEntry).toHaveBeenCalledWith(expect.any(Date), 70);
        });

        it.each(['', 'abc', '0'])('refuse un poids invalide (%j)', async (value) => {
            givenData(180, []);
            await renderProfile();

            await fireEvent.changeText(screen.getByLabelText('Nouveau poids en kg'), value);
            await press('Ajouter');
            await flush();

            expect(mockAddEntry).not.toHaveBeenCalled();
            expect(alertSpy).toHaveBeenCalledWith('Erreur', 'Le poids doit être un nombre positif');
        });

        it('affiche les pesées de la plus récente à la plus ancienne', async () => {
            givenData(180, [latest, previous]);
            await renderProfile();

            const dates = screen.getAllByText(/^\d+ janvier$/).map((node) => node.props.children);
            expect(dates).toEqual(['10 janvier', '3 janvier']);
            expect(screen.getByText('76,4 kg')).toBeOnTheScreen();
        });
    });

    describe('suppression d’une pesée', () => {
        async function longPressPrevious() {
            givenData(180, [latest, previous]);
            await renderProfile();
            await fireEvent(screen.getByText('3 janvier'), 'longPress');
            expect(screen.getByRole('header', { name: 'Supprimer la pesée ?' })).toBeOnTheScreen();
        }

        it('demande confirmation puis supprime', async () => {
            await longPressPrevious();
            expect(screen.getByText('La pesée du 3 janvier (76,4 kg) sera supprimée.')).toBeOnTheScreen();

            mockGetEntries.mockResolvedValue([latest]);
            await press('Supprimer');
            await flush();

            expect(mockDeleteEntry).toHaveBeenCalledWith('w1');
            expect(screen.queryByText('3 janvier')).toBeNull();
            expect(screen.queryByRole('header', { name: 'Supprimer la pesée ?' })).toBeNull();
        });

        it('ne supprime rien si on annule', async () => {
            await longPressPrevious();
            await press('Annuler');

            expect(mockDeleteEntry).not.toHaveBeenCalled();
            expect(screen.queryByRole('header', { name: 'Supprimer la pesée ?' })).toBeNull();
        });
    });

    it('prévient si l’enregistrement échoue', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        givenData(180, []);
        await renderProfile();
        mockAddEntry.mockRejectedValue(new Error('disque plein'));

        await fireEvent.changeText(screen.getByLabelText('Nouveau poids en kg'), '70');
        await press('Ajouter');
        await flush();

        expect(alertSpy).toHaveBeenCalledWith('Erreur', "Impossible d'ajouter l'entrée de poids");
        // Saisie conservée pour pouvoir réessayer
        expect(screen.getByLabelText('Nouveau poids en kg')).toHaveDisplayValue('70');
        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();
    });

    describe('son de fin de repos', () => {
        const soundSwitch = () => screen.getByRole('switch', { name: 'Son de fin de repos' });

        it('est activé par défaut, même sans profil', async () => {
            givenData(null, []);
            await renderProfile();

            expect(soundSwitch()).toHaveProp('value', true);
        });

        it('se coupe et enregistre le réglage', async () => {
            givenData(175, []);
            await renderProfile();

            await fireEvent(soundSwitch(), 'valueChange', false);
            await flush();

            expect(mockSetRestAlarmSound).toHaveBeenCalledWith(false);
            expect(soundSwitch()).toHaveProp('value', false);
        });

        it('reflète le réglage enregistré et revient en arrière si l’enregistrement échoue', async () => {
            givenData(175, [], false);
            mockSetRestAlarmSound.mockRejectedValue(new Error('db'));
            jest.spyOn(console, 'error').mockImplementation(() => {});
            await renderProfile();
            expect(soundSwitch()).toHaveProp('value', false);

            await fireEvent(soundSwitch(), 'valueChange', true);
            await flush();

            expect(soundSwitch()).toHaveProp('value', false);
            expect(alertSpy).toHaveBeenCalledWith('Erreur', "Impossible d'enregistrer le réglage");
        });
    });

    describe('guide de respiration', () => {
        const breathingSwitch = () => screen.getByRole('switch', { name: 'Guide de respiration' });

        it('est activé par défaut, même sans profil', async () => {
            givenData(null, []);
            await renderProfile();
            expect(breathingSwitch()).toHaveProp('value', true);
        });

        it('se désactive sans toucher au son', async () => {
            givenData(175, [], false, true);
            await renderProfile();

            await fireEvent(breathingSwitch(), 'valueChange', false);
            await flush();

            expect(mockSetBreathingGuide).toHaveBeenCalledWith(false);
            expect(breathingSwitch()).toHaveProp('value', false);
            expect(screen.getByRole('switch', { name: 'Son de fin de repos' })).toHaveProp('value', false);
            expect(mockSetRestAlarmSound).not.toHaveBeenCalled();
        });
    });
});
