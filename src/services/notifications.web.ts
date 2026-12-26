import type { Trip } from '../types';
import type { TrainTrip } from './trainTrips';

export async function ensureNotificationPermission(): Promise<boolean> {
  return false;
}

export async function cancelReminder(_id?: string | null): Promise<void> {}

export async function scheduleReminder(_trip: Trip): Promise<string | null> {
  return null;
}

export async function scheduleTrainReminder(_trip: TrainTrip): Promise<string | null> {
  return null;
}
