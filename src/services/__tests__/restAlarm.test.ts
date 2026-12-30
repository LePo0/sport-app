import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

jest.mock('expo-notifications', () => ({
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    deleteNotificationChannelAsync: jest.fn(async () => undefined),
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    scheduleNotificationAsync: jest.fn(),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    dismissNotificationAsync: jest.fn(async () => undefined),
    AndroidImportance: { HIGH: 6 },
    AndroidNotificationVisibility: { PUBLIC: 1 },
    AndroidNotificationPriority: { MAX: 'max' },
    SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);

// Le module garde l'état de préparation : un module neuf par test
function loadModule(): typeof import('../restAlarm') {
    let mod: typeof import('../restAlarm');
    jest.isolateModules(() => {
        mod = require('../restAlarm');
    });
    return mod!;
}

function givenPermission(status: { granted: boolean; canAskAgain?: boolean }, afterRequest = status.granted) {
    mocked.getPermissionsAsync.mockResolvedValue({ canAskAgain: true, ...status } as never);
    mocked.requestPermissionsAsync.mockResolvedValue({ granted: afterRequest } as never);
}

beforeEach(() => {
    jest.clearAllMocks();
    let n = 0;
    mocked.scheduleNotificationAsync.mockImplementation(async () => `id${++n}`);
});

describe('alarmes de fin de repos', () => {
    it('programme la fin du repos puis une relance 30 s plus tard, en alarme exacte', async () => {
        givenPermission({ granted: true });
        const { scheduleRestAlarms } = loadModule();

        const ids = await scheduleRestAlarms({ endsAt: 100_000, upNext: 'Pompes · série 2 sur 3', sound: true });

        expect(ids).toEqual(['id1', 'id2']);
        const [end, reminder] = mocked.scheduleNotificationAsync.mock.calls.map(([request]) => request);
        expect(end.content).toMatchObject({ title: 'Repos terminé', body: 'À toi : Pompes · série 2 sur 3' });
        expect(end.trigger).toMatchObject({ type: 'date', date: 100_000, channelId: 'rest-end-sound', delivery: 'alarmClock' });
        expect(end.content.sound).toBe('rest_end.wav');
        expect(reminder.content).toMatchObject({ title: 'Ta série t’attend', body: 'Repos dépassé de 30 s · Pompes · série 2 sur 3' });
        expect(reminder.trigger).toMatchObject({ date: 130_000, delivery: 'alarmClock' });
    });

    it('passe sur le canal sans son quand le sifflet est coupé', async () => {
        givenPermission({ granted: true });
        await loadModule().scheduleRestAlarms({ endsAt: 1, upNext: null, sound: false });

        for (const [request] of mocked.scheduleNotificationAsync.mock.calls) {
            expect(request.trigger).toMatchObject({ channelId: 'rest-end-silent' });
            expect(request.content.sound).toBe(false);
        }
    });

    it('crée un canal avec le sifflet et un canal en vibration seule', async () => {
        givenPermission({ granted: true });
        jest.replaceProperty(Platform, 'OS', 'android');
        await loadModule().prepareRestAlarms();

        const channels = Object.fromEntries(mocked.setNotificationChannelAsync.mock.calls);
        expect(channels['rest-end-sound']).toMatchObject({ sound: 'rest_end.wav', enableVibrate: true });
        expect(channels['rest-end-silent']).toMatchObject({ sound: null, enableVibrate: true });
        expect(mocked.deleteNotificationChannelAsync).toHaveBeenCalledWith('rest-end');
    });

    it('ne présente pas la notification quand l’app est ouverte (le sifflet suffit)', async () => {
        givenPermission({ granted: true });
        await loadModule().prepareRestAlarms();

        const { handleNotification } = mocked.setNotificationHandler.mock.calls[0][0]!;
        await expect(handleNotification({} as never)).resolves.toMatchObject({
            shouldShowBanner: false,
            shouldShowList: false,
            shouldPlaySound: false,
        });
    });

    it('demande l’autorisation une seule fois', async () => {
        givenPermission({ granted: false }, true);
        const { prepareRestAlarms } = loadModule();

        await expect(prepareRestAlarms()).resolves.toBe(true);
        await prepareRestAlarms();
        expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    it('ne programme rien si les notifications sont refusées', async () => {
        givenPermission({ granted: false, canAskAgain: false });
        const { scheduleRestAlarms } = loadModule();

        await expect(scheduleRestAlarms({ endsAt: 1, upNext: null, sound: true })).resolves.toEqual([]);
        expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
        expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('annule et retire du volet les notifications du repos', async () => {
        const { cancelRestAlarms } = loadModule();
        await cancelRestAlarms(['id1', 'id2']);

        expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([['id1'], ['id2']]);
        expect(mocked.dismissNotificationAsync.mock.calls).toEqual([['id1'], ['id2']]);
    });
});
