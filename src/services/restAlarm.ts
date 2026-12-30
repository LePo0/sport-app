import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/** Délai après la fin du repos avant la relance « Ta série t'attend ». */
export const REST_REMINDER_DELAY_SECONDS = 30;

// Le son d'un canal Android est figé à sa création : un canal par réglage
const CHANNEL_SOUND = 'rest-end-sound';
const CHANNEL_SILENT = 'rest-end-silent';
/** Canal de la première version de test, sans réglage de son. */
const LEGACY_CHANNEL = 'rest-end';
/** Sifflet du lecteur, copié dans res/raw par le plugin expo-notifications (app.json). */
export const REST_END_SOUND = 'rest_end.wav';

export interface RestAlarmInfo {
    /** Fin du repos, en ms depuis l'epoch. */
    endsAt: number;
    /** « Pompes · série 2 sur 4 », ou null si la suite n'est pas un exercice nommé. */
    upNext: string | null;
    /** Sifflet (réglage du profil) ; sinon vibration seule. */
    sound: boolean;
}

let setupPromise: Promise<boolean> | null = null;

// Une seule fois par lancement : comportement au premier plan, canal Android, autorisation.
// Renvoie false si l'utilisateur refuse les notifications (le lecteur fonctionne sans).
export function prepareRestAlarms(): Promise<boolean> {
    setupPromise ??= setUp().catch((error) => {
        console.warn('Notifications de repos indisponibles', error);
        setupPromise = null;
        return false;
    });
    return setupPromise;
}

async function setUp(): Promise<boolean> {
    // App ouverte : le sifflet du lecteur suffit, la notification n'est pas présentée
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: false,
            shouldShowList: false,
            shouldPlaySound: false,
            shouldSetBadge: false,
        }),
    });

    if (Platform.OS === 'android') {
        const channel = {
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 400, 200, 400],
            enableVibrate: true,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        };
        await Promise.all([
            Notifications.setNotificationChannelAsync(CHANNEL_SOUND, {
                ...channel,
                name: 'Fin du repos',
                description: 'Sifflet et vibration quand le repos entre deux séries est terminé, même hors de l’app.',
                sound: REST_END_SOUND,
            }),
            Notifications.setNotificationChannelAsync(CHANNEL_SILENT, {
                ...channel,
                name: 'Fin du repos (sans son)',
                description: 'Vibration seule, quand le son est coupé dans le profil.',
                sound: null,
            }),
            Notifications.deleteNotificationChannelAsync(LEGACY_CHANNEL).catch(() => undefined),
        ]);
    }

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
}

// Programme la fin du repos et la relance ; renvoie les identifiants à annuler ensuite
export async function scheduleRestAlarms({ endsAt, upNext, sound }: RestAlarmInfo): Promise<string[]> {
    if (!(await prepareRestAlarms())) return [];

    const trigger = (date: number): Notifications.DateTriggerInput => ({
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: sound ? CHANNEL_SOUND : CHANNEL_SILENT,
        // setAlarmClock() : jamais différé par les économies de batterie des constructeurs
        delivery: 'alarmClock',
    });

    try {
        return await Promise.all([
            Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Repos terminé',
                    body: upNext ? `À toi : ${upNext}` : 'Reprends ta séance',
                    priority: Notifications.AndroidNotificationPriority.MAX,
                    // Android 7 et moins : pas de canaux, le son est porté par la notification
                    sound: sound ? REST_END_SOUND : false,
                },
                trigger: trigger(endsAt),
            }),
            Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Ta série t’attend',
                    body: `Repos dépassé de ${REST_REMINDER_DELAY_SECONDS} s${upNext ? ` · ${upNext}` : ''}`,
                    priority: Notifications.AndroidNotificationPriority.MAX,
                    // Android 7 et moins : pas de canaux, le son est porté par la notification
                    sound: sound ? REST_END_SOUND : false,
                },
                trigger: trigger(endsAt + REST_REMINDER_DELAY_SECONDS * 1000),
            }),
        ]);
    } catch (error) {
        console.warn('Impossible de programmer la fin du repos', error);
        return [];
    }
}

// Repos quitté (série reprise, repos passé, séance quittée) : rien ne doit plus sonner,
// et les notifications déjà affichées disparaissent du volet
export async function cancelRestAlarms(ids: string[]): Promise<void> {
    await Promise.all(
        ids.flatMap((id) => [
            Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined),
            Notifications.dismissNotificationAsync(id).catch(() => undefined),
        ])
    );
}
