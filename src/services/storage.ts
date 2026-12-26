import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PassportDoc, Settings, Trip, VisaDoc } from '../types';
import { getSecret, setSecret } from '../services/secureStore';
import {
  TICKET_STUBS_VERSION,
  parseTicketStubStore,
  type TicketStub,
} from './ticketStubs';
import {
  TRAIN_TRIPS_VERSION,
  parseTrainTripStore,
  type TrainTrip,
} from './trainTrips';
import { deviceToday } from './time';
import { DEFAULT_FOOTPRINT_ORDER, normalizeFootprintOrder } from './footprintOrder';

const K_TRIPS = 'airtrail.trips.v1';
const K_SETTINGS = 'airtrail.settings.v1';
const K_QUOTA = 'airtrail.quota.v1';
const K_API_KEY = 'airtrail.apiKey';
const K_PASSPORTS = 'airtrail.passports.v1';
const K_VISAS = 'airtrail.visas.v1';
const K_LAST_BACKUP = 'airtrail.lastBackupAt.v1';
const K_ONBOARDING_DONE = 'airtrail.onboardingDone.v1';
const K_TICKET_STUBS = 'airtrail.ticketStubs.v1';
const K_TRAIN_TRIPS = 'airtrail.trainTrips.v1';

export const DEFAULT_SETTINGS: Settings = {
  dataSource: 'live',
  autoRefreshMin: 15,
  defaultReminderMin: 120,
  travelerName: '',
  footprintOrder: [...DEFAULT_FOOTPRINT_ORDER],
  transportMode: 'flight',
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function loadTrips(): Promise<Trip[]> {
  const trips = await readJson<Trip[]>(K_TRIPS, []);
  return Array.isArray(trips) ? trips : [];
}

export async function saveTrips(trips: Trip[]): Promise<void> {
  await writeJson(K_TRIPS, trips);
}

export async function loadSettings(): Promise<Settings> {
  const saved = await readJson<Partial<Settings>>(K_SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    footprintOrder: normalizeFootprintOrder(saved.footprintOrder),
    transportMode: saved.transportMode === 'rail' ? 'rail' : 'flight',
  };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await writeJson(K_SETTINGS, settings);
}

/**
 * 证件（护照/签证）含号码等敏感信息，存放在系统安全存储里
 * （原生端为 Keychain/Keystore，Web 端回退到 AsyncStorage，与 API Key 相同）。
 * 每份证件单独一条记录再加一个 id 索引，避免单条记录超过 SecureStore 的大小上限。
 * 旧版本存在 AsyncStorage 明文里的数据会在首次读取时自动迁移并删除明文副本。
 */
interface DocStoreConfig<T extends { id: string }> {
  legacyKey: string;
  indexKey: string;
  docKey: (id: string) => string;
  validate: (raw: unknown) => T | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function optString(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined;
}

export function validatePassport(raw: unknown): PassportDoc | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.country !== 'string' || !raw.country) return null;
  if (raw.kind !== 'passport' && raw.kind !== 'id') return null;
  return {
    id: raw.id,
    country: raw.country,
    kind: raw.kind,
    holderName: optString(raw.holderName),
    number: optString(raw.number),
    placeOfIssue: optString(raw.placeOfIssue),
    validUntil: optString(raw.validUntil),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
  };
}

export function validateVisa(raw: unknown): VisaDoc | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.country !== 'string' || !raw.country) return null;
  if (raw.kind !== 'visa' && raw.kind !== 'stamp') return null;
  const entries =
    raw.entries === 'SINGLE' || raw.entries === 'DOUBLE' || raw.entries === 'MULTIPLE'
      ? raw.entries
      : undefined;
  return {
    id: raw.id,
    country: raw.country,
    kind: raw.kind,
    category: optString(raw.category),
    entries,
    number: optString(raw.number),
    issueDate: optString(raw.issueDate),
    expiryDate: optString(raw.expiryDate),
    note: optString(raw.note),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
  };
}

async function readDocIndex(indexKey: string): Promise<string[] | null> {
  const raw = await getSecret(indexKey);
  if (!raw) return null;
  try {
    const ids = JSON.parse(raw) as unknown;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function saveDocs<T extends { id: string }>(
  cfg: DocStoreConfig<T>,
  list: T[],
): Promise<void> {
  const prevIds = (await readDocIndex(cfg.indexKey)) ?? [];
  // 先写证件本身、再写索引，中途失败时旧索引仍然指向完整数据
  for (const doc of list) {
    await setSecret(cfg.docKey(doc.id), JSON.stringify(doc));
  }
  await setSecret(cfg.indexKey, JSON.stringify(list.map((d) => d.id)));
  const keep = new Set(list.map((d) => d.id));
  for (const id of prevIds) {
    if (!keep.has(id)) await setSecret(cfg.docKey(id), '');
  }
}

async function loadDocs<T extends { id: string }>(cfg: DocStoreConfig<T>): Promise<T[]> {
  const ids = await readDocIndex(cfg.indexKey);
  if (ids !== null) {
    const docs: T[] = [];
    for (const id of ids) {
      const raw = await getSecret(cfg.docKey(id));
      if (!raw) continue;
      try {
        const doc = cfg.validate(JSON.parse(raw));
        if (doc) docs.push(doc);
      } catch {
        // 单条损坏就跳过，不影响其他证件
      }
    }
    return docs;
  }
  // 旧版明文数据：校验后迁入安全存储，并删掉 AsyncStorage 里的明文副本
  const legacy = await readJson<unknown>(cfg.legacyKey, []);
  if (!Array.isArray(legacy) || legacy.length === 0) return [];
  const docs = legacy
    .map(cfg.validate)
    .filter((d): d is T => d !== null);
  await saveDocs(cfg, docs);
  await AsyncStorage.removeItem(cfg.legacyKey);
  return docs;
}

const PASSPORT_STORE: DocStoreConfig<PassportDoc> = {
  legacyKey: K_PASSPORTS,
  indexKey: 'airtrail.passports.index.v2',
  docKey: (id) => `airtrail.passport.${id}`,
  validate: validatePassport,
};

const VISA_STORE: DocStoreConfig<VisaDoc> = {
  legacyKey: K_VISAS,
  indexKey: 'airtrail.visas.index.v2',
  docKey: (id) => `airtrail.visa.${id}`,
  validate: validateVisa,
};

export async function loadPassports(): Promise<PassportDoc[]> {
  return loadDocs(PASSPORT_STORE);
}

export async function savePassports(list: PassportDoc[]): Promise<void> {
  await saveDocs(PASSPORT_STORE, list);
}

export async function loadVisas(): Promise<VisaDoc[]> {
  return loadDocs(VISA_STORE);
}

export async function saveVisas(list: VisaDoc[]): Promise<void> {
  await saveDocs(VISA_STORE, list);
}

/** API Key 在原生端存于 SecureStore，Web 端存于 AsyncStorage */
export async function getApiKey(): Promise<string> {
  return getSecret(K_API_KEY);
}

export async function setApiKey(key: string): Promise<void> {
  await setSecret(K_API_KEY, key.trim());
}

export interface Quota {
  month: string;
  count: number;
}

export async function getQuota(): Promise<Quota> {
  const saved = await readJson<Quota>(K_QUOTA, { month: '', count: 0 });
  const month = deviceToday().slice(0, 7);
  return saved.month === month ? saved : { month, count: 0 };
}

// 串行化额度递增：多个请求并发完成时，读-改-写不会互相覆盖丢计数
let quotaChain: Promise<unknown> = Promise.resolve();

export function bumpQuota(): Promise<Quota> {
  const run = quotaChain.then(async () => {
    const quota = await getQuota();
    const next = { ...quota, count: quota.count + 1 };
    await writeJson(K_QUOTA, next);
    return next;
  });
  quotaChain = run.catch(() => undefined);
  return run;
}

/** 上次成功导出加密备份的时间（epoch 毫秒），从未备份时为 null */
export async function loadLastBackupAt(): Promise<number | null> {
  const value = await readJson<number | null>(K_LAST_BACKUP, null);
  return typeof value === 'number' && value > 0 ? value : null;
}

export async function saveLastBackupAt(at: number): Promise<void> {
  await writeJson(K_LAST_BACKUP, at);
}

/** 首次引导（填写自备 API Key）是否已完成或跳过；完成后不再打扰 */
export async function loadOnboardingDone(): Promise<boolean> {
  return (await readJson<boolean>(K_ONBOARDING_DONE, false)) === true;
}

export async function saveOnboardingDone(): Promise<void> {
  await writeJson(K_ONBOARDING_DONE, true);
}

/** 票根册：独立存储键 + 版本信封，纯本地（照片文件在 App 沙箱，URI 存于票根内） */
export async function loadTicketStubs(): Promise<TicketStub[]> {
  return parseTicketStubStore(await readJson<unknown>(K_TICKET_STUBS, null));
}

export async function saveTicketStubs(stubs: TicketStub[]): Promise<void> {
  await writeJson(K_TICKET_STUBS, { version: TICKET_STUBS_VERSION, stubs });
}

/** 动车记录：独立存储键 + 版本信封，纯本地，与航班行程分离 */
export async function loadTrainTrips(): Promise<TrainTrip[]> {
  return parseTrainTripStore(await readJson<unknown>(K_TRAIN_TRIPS, null));
}

export async function saveTrainTrips(trips: TrainTrip[]): Promise<void> {
  await writeJson(K_TRAIN_TRIPS, { version: TRAIN_TRIPS_VERSION, trips });
}
