import type { Trip } from '../types';

export async function ensureNotificationPermission(): Promise<boolean> {
  return false;
}

export async function cancelReminder(_id?: string | null): Promise<void> {}

export async function scheduleReminder(_trip: Trip): Promise<string | null> {
  return null;
}
