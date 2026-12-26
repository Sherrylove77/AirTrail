import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';
import type { Trip } from '../types';
import { depTimeMs, endClock } from './flightModel';
import { trainDepMs, type TrainTrip } from './trainTrips';

const CHANNEL_ID = 'flight-reminders';

setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await setNotificationChannelAsync(CHANNEL_ID, {
        name: '航班提醒',
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    const current = await getPermissionsAsync();
    if (current.status === 'granted') return true;
    const requested = await requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function cancelReminder(id?: string | null): Promise<void> {
  if (!id) return;
  try {
    await cancelScheduledNotificationAsync(id);
  } catch {
    // 已触发或不存在，忽略
  }
}

/** 按行程的提醒提前量重新安排本地通知；无法安排时返回 null */
export async function scheduleReminder(trip: Trip): Promise<string | null> {
  const f = trip.flight;
  if (!f || !trip.reminderLeadMin) return null;
  const dep = depTimeMs(f);
  if (dep == null) return null;
  const at = dep - trip.reminderLeadMin * 60000;
  if (at <= Date.now() + 5000) return null;
  try {
    if (!(await ensureNotificationPermission())) return null;
    return await scheduleNotificationAsync({
      content: {
        title: `${f.flightIata} 起飞提醒`,
        body: `${f.dep.iata} → ${f.arr.iata}，预计 ${endClock(f.dep, 'best')} 起飞${
          f.dep.gate ? `，登机口 ${f.dep.gate}` : ''
        }`,
        data: { tripId: trip.id },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}

/** 动车出发前提醒（复用航班提醒通道）；取消/已出发/未设提醒时返回 null */
export async function scheduleTrainReminder(trip: TrainTrip): Promise<string | null> {
  if (!trip.reminderLeadMin || trip.cancelled) return null;
  const at = trainDepMs(trip) - trip.reminderLeadMin * 60000;
  if (at <= Date.now() + 5000) return null;
  try {
    if (!(await ensureNotificationPermission())) return null;
    return await scheduleNotificationAsync({
      content: {
        title: `${trip.trainNo} 出发提醒`,
        body: `${trip.fromStation} → ${trip.toStation}，${trip.depTime} 发车${
          trip.seat ? `，座位 ${trip.seat}` : ''
        }`,
        data: { trainTripId: trip.id },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: new Date(at),
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return null;
  }
}
