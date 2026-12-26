import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import type { Flight, PassportDoc, Settings, Trip, VisaDoc } from '../types';
import { isDemoTripId } from './demo';
import {
  sortStubs,
  validateTicketStub,
  type TicketStub,
} from './ticketStubs';
import { DEFAULT_SETTINGS, validatePassport, validateVisa } from './storage';
import { normalizeFootprintOrder } from './footprintOrder';
import {
  sortTrainTrips,
  validateTrainTrip,
  type TrainTrip,
} from './trainTrips';

/**
 * 加密备份文件（不做账号云同步）：
 * - 密码经 scrypt(N=2^16, r=8, p=1) 派生 32 字节密钥，随机 16 字节盐；
 * - XChaCha20-Poly1305 认证加密，随机 24 字节 nonce，头部信息作 AAD；
 * - 文件是 JSON 信封（magic/version/KDF 参数/盐/nonce/密文均为明文元数据，
 *   内容本身加密），可经系统分享存到用户自己的云盘；
 * - 备份含完整行程与设置，护照/签证仅在用户勾选时包含，API Key 永不写入。
 */

export const BACKUP_MAGIC = 'airtrail-backup';
export const BACKUP_VERSION = 1;
export const MIN_BACKUP_PASSWORD_LENGTH = 8;

const KDF = { name: 'scrypt', N: 65536, r: 8, p: 1, dkLen: 32 } as const;
const SALT_BYTES = 16;
const NONCE_BYTES = 24;

/** 备份中的票根：照片以 base64 内嵌（本机 photoUri 不跨设备），无照片时两字段缺省 */
export interface BackupTicketStub extends Omit<TicketStub, 'photoUri'> {
  photoBase64?: string;
  photoMime?: string;
}

export interface BackupPayload {
  app: 'airtrail';
  backupVersion: number;
  createdAt: number;
  trips: Trip[];
  settings: Settings;
  /** null 表示备份不含证件 */
  documents: { passports: PassportDoc[]; visas: VisaDoc[] } | null;
  /** null 表示备份不含票根册（旧备份或用户勾选排除）；恢复时保留本机票根 */
  ticketStubs: BackupTicketStub[] | null;
  /** null 表示备份不含动车记录（旧备份）；恢复时保留本机动车记录 */
  trainTrips: TrainTrip[] | null;
}

export interface BackupSummary {
  createdAt: number;
  tripCount: number;
  includesDocuments: boolean;
  passportCount: number;
  visaCount: number;
  includesTicketStubs: boolean;
  ticketStubCount: number;
  includesTrainTrips: boolean;
  trainTripCount: number;
}

export type RestoreMode = 'merge' | 'overwrite';

export interface RestoreResult {
  trips: Trip[];
  passports: PassportDoc[];
  visas: VisaDoc[];
  settings: Settings;
  /** 证件是否被备份内容改动（备份不含证件时为 false，保留本机证件） */
  documentsChanged: boolean;
  addedTrips: number;
  skippedTrips: number;
  addedDocuments: number;
  /** 恢复后的票根（照片仍为 base64，调用方写回沙箱文件后补 photoUri） */
  ticketStubs: BackupTicketStub[];
  /** 票根是否被备份内容改动（备份不含票根时为 false，保留本机票根） */
  ticketStubsChanged: boolean;
  addedTicketStubs: number;
  /** 恢复后的动车记录（新恢复的 reminderId 为 null，调用方重排提醒） */
  trainTrips: TrainTrip[];
  /** 动车记录是否被备份内容改动（备份不含时为 false，保留本机记录） */
  trainTripsChanged: boolean;
  addedTrainTrips: number;
}

export type RandomBytes = (length: number) => Uint8Array;

function defaultRandomBytes(length: number): Uint8Array {
  const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
  if (!cryptoObj?.getRandomValues) throw new Error('当前环境不支持安全随机数');
  return cryptoObj.getRandomValues(new Uint8Array(length));
}

// --- base64（纯 JS，避免依赖 Hermes 的 btoa/atob 行为差异） ---

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = new Map([...B64].map((c, i) => [c, i]));

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}

export function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/\s+/g, '').replace(/=+$/, '');
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const ch of clean) {
    const value = B64_LOOKUP.get(ch);
    if (value == null) throw new Error('备份文件已损坏（编码无效）');
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  return new Uint8Array(out);
}

// --- 备份内容构建与校验 ---

export function buildBackupPayload(input: {
  trips: Trip[];
  settings: Settings;
  passports: PassportDoc[];
  visas: VisaDoc[];
  includeDocuments: boolean;
  /** 票根册（默认包含）；null 表示用户勾选排除。照片 base64 由调用方预先读入 */
  ticketStubs?: BackupTicketStub[] | null;
  /** 动车记录（默认包含）；null 表示不包含 */
  trainTrips?: TrainTrip[] | null;
  createdAt: number;
}): BackupPayload {
  return {
    app: 'airtrail',
    backupVersion: BACKUP_VERSION,
    createdAt: input.createdAt,
    // 完整 Trip 数据（含 flight 快照、舱位/座位、提醒提前量）；
    // reminderId 是本机通知 id，跨设备无意义，备份时清空，恢复时重排。
    trips: input.trips
      .filter((t) => !isDemoTripId(t.id))
      .map((t) => ({ ...t, reminderId: null })),
    settings: { ...input.settings },
    documents: input.includeDocuments
      ? { passports: [...input.passports], visas: [...input.visas] }
      : null,
    ticketStubs: input.ticketStubs ? sortStubs(input.ticketStubs) : null,
    // reminderId 是本机通知 id，备份时清空，恢复时按 reminderLeadMin 重排
    trainTrips: input.trainTrips
      ? sortTrainTrips(input.trainTrips.map((t) => ({ ...t, reminderId: null })))
      : null,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

function sanitizeTrip(raw: unknown): Trip | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.flightIata !== 'string' || !raw.flightIata) return null;
  if (typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  const flight =
    isRecord(raw.flight) && isRecord(raw.flight.dep) && isRecord(raw.flight.arr)
      ? (raw.flight as unknown as Flight)
      : null;
  return {
    id: raw.id,
    flightIata: raw.flightIata,
    date: raw.date,
    depIata: typeof raw.depIata === 'string' ? raw.depIata : null,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    flight,
    changes: Array.isArray(raw.changes)
      ? (raw.changes.filter(isRecord) as unknown as Trip['changes'])
      : [],
    reminderLeadMin:
      typeof raw.reminderLeadMin === 'number' && raw.reminderLeadMin > 0
        ? raw.reminderLeadMin
        : null,
    // 本机通知 id 不跨设备恢复，统一清空后由恢复流程按 reminderLeadMin 重排
    reminderId: null,
    lastTriedAt: typeof raw.lastTriedAt === 'number' ? raw.lastTriedAt : undefined,
    trace: Array.isArray(raw.trace) ? (raw.trace as Trip['trace']) : null,
    cabin: typeof raw.cabin === 'string' ? raw.cabin : null,
    seat: typeof raw.seat === 'string' ? raw.seat : null,
  };
}

function sanitizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return { ...DEFAULT_SETTINGS };
  return {
    dataSource: raw.dataSource === 'demo' ? 'demo' : 'live',
    autoRefreshMin:
      typeof raw.autoRefreshMin === 'number' && raw.autoRefreshMin >= 0
        ? raw.autoRefreshMin
        : DEFAULT_SETTINGS.autoRefreshMin,
    defaultReminderMin:
      typeof raw.defaultReminderMin === 'number' && raw.defaultReminderMin >= 0
        ? raw.defaultReminderMin
        : DEFAULT_SETTINGS.defaultReminderMin,
    travelerName: typeof raw.travelerName === 'string' ? raw.travelerName : '',
    footprintOrder: normalizeFootprintOrder(raw.footprintOrder),
    transportMode: raw.transportMode === 'rail' ? 'rail' : 'flight',
  };
}

function sanitizePayload(raw: unknown): BackupPayload {
  if (!isRecord(raw) || raw.app !== 'airtrail') {
    throw new Error('这不是 AirTrail 的备份文件');
  }
  if (typeof raw.backupVersion !== 'number' || raw.backupVersion > BACKUP_VERSION) {
    throw new Error('备份版本比当前 App 新，请先更新 App 再恢复');
  }
  const trips = Array.isArray(raw.trips)
    ? raw.trips.map(sanitizeTrip).filter((t): t is Trip => t !== null)
    : [];
  let documents: BackupPayload['documents'] = null;
  if (isRecord(raw.documents)) {
    documents = {
      passports: Array.isArray(raw.documents.passports)
        ? raw.documents.passports
            .map(validatePassport)
            .filter((d): d is PassportDoc => d !== null)
        : [],
      visas: Array.isArray(raw.documents.visas)
        ? raw.documents.visas.map(validateVisa).filter((d): d is VisaDoc => d !== null)
        : [],
    };
  }
  let ticketStubs: BackupPayload['ticketStubs'] = null;
  if (Array.isArray(raw.ticketStubs)) {
    ticketStubs = raw.ticketStubs
      .map(sanitizeBackupStub)
      .filter((s): s is BackupTicketStub => s !== null);
  }
  let trainTrips: BackupPayload['trainTrips'] = null;
  if (Array.isArray(raw.trainTrips)) {
    trainTrips = raw.trainTrips
      .map(validateTrainTrip)
      .filter((t): t is TrainTrip => t !== null)
      .map((t) => ({ ...t, reminderId: null }));
  }
  return {
    app: 'airtrail',
    backupVersion: raw.backupVersion,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    trips,
    settings: sanitizeSettings(raw.settings),
    documents,
    ticketStubs,
    trainTrips,
  };
}

const MAX_PHOTO_BASE64_LENGTH = 20 * 1024 * 1024;

function sanitizeBackupStub(raw: unknown): BackupTicketStub | null {
  const stub = validateTicketStub(raw);
  if (!stub) return null;
  const { photoUri: _localPath, ...rest } = stub;
  const record = isRecord(raw) ? raw : {};
  const photoBase64 =
    typeof record.photoBase64 === 'string' &&
    record.photoBase64.length > 0 &&
    record.photoBase64.length <= MAX_PHOTO_BASE64_LENGTH
      ? record.photoBase64
      : undefined;
  const photoMime =
    photoBase64 && typeof record.photoMime === 'string' && record.photoMime.startsWith('image/')
      ? record.photoMime
      : undefined;
  return { ...rest, photoBase64, photoMime };
}

export function summarizeBackup(payload: BackupPayload): BackupSummary {
  return {
    createdAt: payload.createdAt,
    tripCount: payload.trips.length,
    includesDocuments: payload.documents !== null,
    passportCount: payload.documents?.passports.length ?? 0,
    visaCount: payload.documents?.visas.length ?? 0,
    includesTicketStubs: payload.ticketStubs !== null,
    ticketStubCount: payload.ticketStubs?.length ?? 0,
    includesTrainTrips: payload.trainTrips !== null,
    trainTripCount: payload.trainTrips?.length ?? 0,
  };
}

// --- 加密 / 解密 ---

function aadFor(createdAt: number): Uint8Array {
  return utf8ToBytes(`${BACKUP_MAGIC}:v${BACKUP_VERSION}:${createdAt}`);
}

export async function encryptBackup(
  payload: BackupPayload,
  password: string,
  randomBytes: RandomBytes = defaultRandomBytes,
): Promise<string> {
  if (password.length < MIN_BACKUP_PASSWORD_LENGTH) {
    throw new Error(`备份密码至少 ${MIN_BACKUP_PASSWORD_LENGTH} 位`);
  }
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const key = await scryptAsync(password, salt, { ...KDF });
  const cipher = xchacha20poly1305(key, nonce, aadFor(payload.createdAt));
  const ciphertext = cipher.encrypt(utf8ToBytes(JSON.stringify(payload)));
  const envelope = {
    magic: BACKUP_MAGIC,
    version: BACKUP_VERSION,
    createdAt: payload.createdAt,
    kdf: { ...KDF, salt: bytesToBase64(salt) },
    cipher: { name: 'xchacha20-poly1305', nonce: bytesToBase64(nonce) },
    ciphertext: bytesToBase64(ciphertext),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptBackup(text: string, password: string): Promise<BackupPayload> {
  let envelope: unknown;
  try {
    envelope = JSON.parse(text);
  } catch {
    throw new Error('备份文件已损坏或不是 AirTrail 加密备份');
  }
  if (!isRecord(envelope) || envelope.magic !== BACKUP_MAGIC) {
    throw new Error('这不是 AirTrail 的加密备份文件');
  }
  if (typeof envelope.version !== 'number' || envelope.version > BACKUP_VERSION) {
    throw new Error('备份版本比当前 App 新，请先更新 App 再恢复');
  }
  const kdf = isRecord(envelope.kdf) ? envelope.kdf : {};
  const cipherInfo = isRecord(envelope.cipher) ? envelope.cipher : {};
  if (
    kdf.name !== 'scrypt' ||
    typeof kdf.N !== 'number' ||
    typeof kdf.r !== 'number' ||
    typeof kdf.p !== 'number' ||
    typeof kdf.dkLen !== 'number' ||
    typeof kdf.salt !== 'string' ||
    cipherInfo.name !== 'xchacha20-poly1305' ||
    typeof cipherInfo.nonce !== 'string' ||
    typeof envelope.ciphertext !== 'string' ||
    typeof envelope.createdAt !== 'number'
  ) {
    throw new Error('备份文件已损坏（缺少加密参数）');
  }
  // 限制 KDF 参数范围，防止恶意文件让 App 做超大计算
  if (kdf.N < 1024 || kdf.N > 1048576 || kdf.r < 1 || kdf.r > 32 || kdf.p < 1 || kdf.p > 16) {
    throw new Error('备份文件已损坏（加密参数异常）');
  }
  const key = await scryptAsync(password, base64ToBytes(kdf.salt), {
    N: kdf.N,
    r: kdf.r,
    p: kdf.p,
    dkLen: kdf.dkLen,
  });
  const cipher = xchacha20poly1305(
    key,
    base64ToBytes(cipherInfo.nonce),
    aadFor(envelope.createdAt),
  );
  let plain: Uint8Array;
  try {
    plain = cipher.decrypt(base64ToBytes(envelope.ciphertext));
  } catch {
    throw new Error('密码不正确，或备份文件已被篡改/损坏');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytesToUtf8(plain));
  } catch {
    throw new Error('备份内容已损坏');
  }
  return sanitizePayload(parsed);
}

// --- 合并 / 覆盖 ---

/**
 * 把备份内容应用到当前数据（纯函数，不写存储、不排通知）：
 * - merge：行程按 id 或航班号+日期去重（本机已有优先），证件按 id 去重；
 * - overwrite：行程整体替换；证件仅当备份包含时才替换，不含则保留本机证件；
 * - 设置在两种模式下都采用备份中的设置。
 * 返回的行程 reminderId 均为 null（新恢复的）或本机原值（合并保留的），
 * 调用方负责为 reminderId 为空且设了提醒的行程重新调度通知。
 */
export function applyBackup(
  current: {
    trips: Trip[];
    passports: PassportDoc[];
    visas: VisaDoc[];
    settings: Settings;
    ticketStubs?: TicketStub[];
    trainTrips?: TrainTrip[];
  },
  payload: BackupPayload,
  mode: RestoreMode,
): RestoreResult {
  let trips: Trip[];
  let addedTrips = 0;
  let skippedTrips = 0;
  if (mode === 'overwrite') {
    trips = payload.trips.map((t) => ({ ...t, reminderId: null }));
    addedTrips = trips.length;
  } else {
    trips = [...current.trips];
    for (const incoming of payload.trips) {
      const duplicate = trips.some(
        (t) =>
          t.id === incoming.id ||
          (t.flightIata === incoming.flightIata && t.date === incoming.date),
      );
      if (duplicate) {
        skippedTrips += 1;
      } else {
        trips.push({ ...incoming, reminderId: null });
        addedTrips += 1;
      }
    }
  }

  let passports = current.passports;
  let visas = current.visas;
  let documentsChanged = false;
  let addedDocuments = 0;
  if (payload.documents) {
    documentsChanged = true;
    if (mode === 'overwrite') {
      passports = payload.documents.passports;
      visas = payload.documents.visas;
      addedDocuments = passports.length + visas.length;
    } else {
      const passportIds = new Set(passports.map((d) => d.id));
      const newPassports = payload.documents.passports.filter((d) => !passportIds.has(d.id));
      const visaIds = new Set(visas.map((d) => d.id));
      const newVisas = payload.documents.visas.filter((d) => !visaIds.has(d.id));
      passports = [...passports, ...newPassports];
      visas = [...visas, ...newVisas];
      addedDocuments = newPassports.length + newVisas.length;
    }
  }

  const currentStubs: BackupTicketStub[] = (current.ticketStubs ?? []).map(
    ({ photoUri: _localPath, ...rest }) => rest,
  );
  let ticketStubs = currentStubs;
  let ticketStubsChanged = false;
  let addedTicketStubs = 0;
  if (payload.ticketStubs) {
    ticketStubsChanged = true;
    if (mode === 'overwrite') {
      ticketStubs = sortStubs(payload.ticketStubs);
      addedTicketStubs = ticketStubs.length;
    } else {
      const ids = new Set(currentStubs.map((s) => s.id));
      const fresh = payload.ticketStubs.filter((s) => !ids.has(s.id));
      ticketStubs = sortStubs([...currentStubs, ...fresh]);
      addedTicketStubs = fresh.length;
    }
  }

  let trainTrips = current.trainTrips ?? [];
  let trainTripsChanged = false;
  let addedTrainTrips = 0;
  if (payload.trainTrips) {
    trainTripsChanged = true;
    if (mode === 'overwrite') {
      trainTrips = sortTrainTrips(payload.trainTrips.map((t) => ({ ...t, reminderId: null })));
      addedTrainTrips = trainTrips.length;
    } else {
      const merged = [...trainTrips];
      for (const incoming of payload.trainTrips) {
        const duplicate = merged.some(
          (t) =>
            t.id === incoming.id ||
            (t.trainNo === incoming.trainNo &&
              t.depDate === incoming.depDate &&
              t.depTime === incoming.depTime &&
              t.fromStation === incoming.fromStation &&
              t.toStation === incoming.toStation),
        );
        if (!duplicate) {
          merged.push({ ...incoming, reminderId: null });
          addedTrainTrips += 1;
        }
      }
      trainTrips = sortTrainTrips(merged);
    }
  }

  return {
    trips,
    passports,
    visas,
    settings: { ...payload.settings },
    documentsChanged,
    addedTrips,
    skippedTrips,
    addedDocuments,
    ticketStubs,
    ticketStubsChanged,
    addedTicketStubs,
    trainTrips,
    trainTripsChanged,
    addedTrainTrips,
  };
}
