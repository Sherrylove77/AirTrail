import { describe, expect, it, vi } from 'vitest';
import type { PassportDoc, Settings, Trip, VisaDoc } from '../types';
import { buildExportJson, parseImportedTrips } from '../state/tripUtils';
import {
  applyBackup,
  buildBackupPayload,
  decryptBackup,
  encryptBackup,
  summarizeBackup,
} from './backup';

// backup 经 storage 依赖 AsyncStorage，tripUtils 经 flightService 依赖接口层，单测里 mock 掉
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}));
vi.mock('./aviationstack', () => ({
  searchRealtime: vi.fn(async () => []),
  futureDepartures: vi.fn(async () => []),
}));

const settings: Settings = {
  dataSource: 'live',
  autoRefreshMin: 30,
  defaultReminderMin: 60,
  travelerName: 'ZHANG SAN',
  footprintOrder: [
    'rail',
    'flights',
    'tickets',
    'distribution',
    'aircraft',
    'ranking',
    'longest',
    'recent',
  ],
  transportMode: 'rail',
};

function makeTrip(patch: Partial<Trip> = {}): Trip {
  return {
    id: 't1',
    flightIata: 'CA1831',
    date: '2026-12-25',
    depIata: 'SHA',
    createdAt: 1000,
    flight: {
      flightIata: 'CA1831',
      date: '2026-12-25',
      status: 'scheduled',
      dep: { iata: 'SHA', scheduled: 1766628000000 },
      arr: { iata: 'PEK', scheduled: 1766637000000 },
      source: 'future',
      fetchedAt: 900,
    },
    changes: [],
    reminderLeadMin: 120,
    reminderId: 'local-notification-id',
    cabin: 'Y',
    seat: '20A',
    ...patch,
  };
}

const passport: PassportDoc = {
  id: 'p1',
  country: 'CN',
  kind: 'passport',
  holderName: 'ZHANG SAN',
  number: 'E12345678',
  validUntil: '2030-01-01',
  createdAt: 1,
};

const visa: VisaDoc = {
  id: 'v1',
  country: 'US',
  kind: 'visa',
  category: 'F1',
  number: 'A001',
  createdAt: 2,
};

// 确定性随机源，保证测试可复现
function seededRandom(seed = 7) {
  let state = seed;
  return (length: number) => {
    const out = new Uint8Array(length);
    for (let i = 0; i < length; i += 1) {
      state = (state * 1103515245 + 12345) % 2147483648;
      out[i] = state % 256;
    }
    return out;
  };
}

describe('加密备份往返', () => {
  it('含证件备份可解密还原，reminderId 清空、舱位/座位/快照保留', async () => {
    const payload = buildBackupPayload({
      trips: [makeTrip()],
      settings,
      passports: [passport],
      visas: [visa],
      includeDocuments: true,
      createdAt: 1766620000000,
    });
    const text = await encryptBackup(payload, 'correct horse', seededRandom());
    // 信封里不应出现明文证件号或航班信息
    expect(text).not.toContain('E12345678');
    expect(text).not.toContain('CA1831');

    const restored = await decryptBackup(text, 'correct horse');
    expect(restored.trips).toHaveLength(1);
    expect(restored.trips[0].reminderId).toBeNull();
    expect(restored.trips[0].reminderLeadMin).toBe(120);
    expect(restored.trips[0].cabin).toBe('Y');
    expect(restored.trips[0].seat).toBe('20A');
    expect(restored.trips[0].flight?.arr.iata).toBe('PEK');
    expect(restored.settings).toEqual(settings);
    expect(restored.documents?.passports[0].number).toBe('E12345678');
    expect(summarizeBackup(restored)).toMatchObject({
      tripCount: 1,
      includesDocuments: true,
      passportCount: 1,
      visaCount: 1,
    });
  });

  it('默认不含证件，备份里没有证件与 API Key 字段', async () => {
    const payload = buildBackupPayload({
      trips: [makeTrip()],
      settings,
      passports: [passport],
      visas: [visa],
      includeDocuments: false,
      createdAt: 1766620000000,
    });
    expect(payload.documents).toBeNull();
    expect(JSON.stringify(payload)).not.toContain('E12345678');
    expect(JSON.stringify(payload)).not.toContain('apiKey');

    const text = await encryptBackup(payload, 'correct horse', seededRandom());
    const restored = await decryptBackup(text, 'correct horse');
    expect(restored.documents).toBeNull();
    expect(summarizeBackup(restored).includesDocuments).toBe(false);
  });

  it('错密码明确报错', async () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      createdAt: 1,
    });
    const text = await encryptBackup(payload, 'correct horse', seededRandom());
    await expect(decryptBackup(text, 'wrong password')).rejects.toThrow('密码不正确');
  });

  it('密文被篡改时报错', async () => {
    const payload = buildBackupPayload({
      trips: [makeTrip()],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      createdAt: 1,
    });
    const text = await encryptBackup(payload, 'correct horse', seededRandom());
    const envelope = JSON.parse(text) as { ciphertext: string };
    const flipped =
      (envelope.ciphertext[0] === 'A' ? 'B' : 'A') + envelope.ciphertext.slice(1);
    const tampered = JSON.stringify({ ...envelope, ciphertext: flipped });
    await expect(decryptBackup(tampered, 'correct horse')).rejects.toThrow('密码不正确');
  });

  it('密码太短拒绝加密；非备份文件拒绝解密', async () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      createdAt: 1,
    });
    await expect(encryptBackup(payload, 'short', seededRandom())).rejects.toThrow('至少');
    await expect(decryptBackup('{"hello":1}', 'correct horse')).rejects.toThrow(
      '不是 AirTrail 的加密备份文件',
    );
    await expect(decryptBackup('not json', 'correct horse')).rejects.toThrow('已损坏');
  });
});

describe('恢复合并/覆盖', () => {
  const current = {
    trips: [makeTrip()],
    passports: [passport],
    visas: [] as VisaDoc[],
    settings: { ...settings, autoRefreshMin: 15 },
  };

  it('合并按 id 与航班+日期去重，证件按 id 去重', () => {
    const payload = buildBackupPayload({
      trips: [
        makeTrip(), // 同 id，跳过
        makeTrip({ id: 't2' }), // 同航班+日期，跳过
        makeTrip({ id: 't3', flightIata: 'MU5101', date: '2026-12-26' }), // 新增
      ],
      settings,
      passports: [passport, { ...passport, id: 'p2', number: 'E87654321' }],
      visas: [visa],
      includeDocuments: true,
      createdAt: 2,
    });
    const result = applyBackup(current, payload, 'merge');
    expect(result.addedTrips).toBe(1);
    expect(result.skippedTrips).toBe(2);
    expect(result.trips.map((t) => t.id)).toEqual(['t1', 't3']);
    // 本机已有行程保留原 reminderId，新恢复的行程为 null 待重排
    expect(result.trips[0].reminderId).toBe('local-notification-id');
    expect(result.trips[1].reminderId).toBeNull();
    expect(result.addedDocuments).toBe(2);
    expect(result.passports.map((d) => d.id)).toEqual(['p1', 'p2']);
    expect(result.visas.map((d) => d.id)).toEqual(['v1']);
    expect(result.settings.autoRefreshMin).toBe(30);
  });

  it('覆盖整体替换行程与证件', () => {
    const payload = buildBackupPayload({
      trips: [makeTrip({ id: 't9', flightIata: 'HU7601', date: '2027-01-01' })],
      settings,
      passports: [],
      visas: [visa],
      includeDocuments: true,
      createdAt: 3,
    });
    const result = applyBackup(current, payload, 'overwrite');
    expect(result.trips.map((t) => t.id)).toEqual(['t9']);
    expect(result.trips[0].reminderId).toBeNull();
    expect(result.passports).toEqual([]);
    expect(result.visas.map((d) => d.id)).toEqual(['v1']);
    expect(result.documentsChanged).toBe(true);
  });

  it('备份不含证件时，覆盖也保留本机证件', () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [passport],
      visas: [visa],
      includeDocuments: false,
      createdAt: 4,
    });
    const result = applyBackup(current, payload, 'overwrite');
    expect(result.trips).toEqual([]);
    expect(result.passports).toEqual([passport]);
    expect(result.documentsChanged).toBe(false);
  });
});

describe('旧明文 JSON 导入不回归', () => {
  it('buildExportJson 导出后 parseImportedTrips 可导入且去重', () => {
    const json = buildExportJson([makeTrip()]);
    const added = parseImportedTrips(json, [], 5000);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ flightIata: 'CA1831', date: '2026-12-25' });
    expect(parseImportedTrips(json, added, 6000)).toHaveLength(0);
  });
});

describe('票根册备份', () => {
  const stub = {
    id: 's1',
    kind: 'show' as const,
    title: '巡回演唱会',
    date: '2026-11-01',
    template: 'noir' as const,
    createdAt: 10,
    updatedAt: 10,
    photoBase64: 'aGVsbG8=',
    photoMime: 'image/jpeg',
  };

  it('默认包含票根与照片 base64，摘要计数正确', async () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      ticketStubs: [stub],
      createdAt: 5,
    });
    expect(summarizeBackup(payload)).toMatchObject({
      includesTicketStubs: true,
      ticketStubCount: 1,
    });
    const text = await encryptBackup(payload, 'password123', (n) => new Uint8Array(n).fill(7));
    const restored = await decryptBackup(text, 'password123');
    expect(restored.ticketStubs?.[0]).toMatchObject({ id: 's1', photoBase64: 'aGVsbG8=' });
  });

  it('勾选排除时 ticketStubs 为 null，恢复保留本机票根', () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      ticketStubs: null,
      createdAt: 6,
    });
    const result = applyBackup(
      { trips: [], passports: [], visas: [], settings, ticketStubs: [{ id: 's1', kind: 'show' as const, title: '巡回演唱会', date: '2026-11-01', template: 'noir' as const, createdAt: 10, updatedAt: 10 }] },
      payload,
      'overwrite',
    );
    expect(result.ticketStubsChanged).toBe(false);
    expect(result.ticketStubs.map((s) => s.id)).toEqual(['s1']);
  });

  it('合并按 id 去重，覆盖整体替换', () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      ticketStubs: [stub, { ...stub, id: 's2', title: '电影' }],
      createdAt: 7,
    });
    const current = {
      trips: [],
      passports: [],
      visas: [],
      settings,
      ticketStubs: [{ id: 's1', kind: 'show' as const, title: '巡回演唱会', date: '2026-11-01', template: 'noir' as const, createdAt: 10, updatedAt: 10 }],
    };
    const merged = applyBackup(current, payload, 'merge');
    expect(merged.addedTicketStubs).toBe(1);
    expect(merged.ticketStubs.map((s) => s.id).sort()).toEqual(['s1', 's2']);
    const overwritten = applyBackup(current, payload, 'overwrite');
    expect(overwritten.addedTicketStubs).toBe(2);
  });
});

describe('加密备份 · 动车记录', () => {
  const train = {
    id: 'tr1',
    trainNo: 'G1234',
    fromStation: '上海虹桥',
    toStation: '杭州东',
    depDate: '2026-12-26',
    depTime: '09:00',
    arrDate: '2026-12-26',
    arrTime: '10:00',
    seat: '5车12F',
    reminderLeadMin: 60,
    reminderId: 'local-train-notification',
    createdAt: 10,
    updatedAt: 10,
  };

  it('默认包含动车且 reminderId 清空，加密往返后保留', async () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      trainTrips: [train],
      createdAt: 8,
    });
    expect(payload.trainTrips?.[0].reminderId).toBeNull();
    expect(summarizeBackup(payload)).toMatchObject({
      includesTrainTrips: true,
      trainTripCount: 1,
    });
    const text = await encryptBackup(payload, 'password123', (n) => new Uint8Array(n).fill(3));
    const restored = await decryptBackup(text, 'password123');
    expect(restored.trainTrips?.[0]).toMatchObject({
      id: 'tr1',
      trainNo: 'G1234',
      reminderLeadMin: 60,
      reminderId: null,
    });
  });

  it('旧备份不含动车时恢复保留本机记录', () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      createdAt: 9,
    });
    expect(payload.trainTrips).toBeNull();
    const result = applyBackup(
      { trips: [], passports: [], visas: [], settings, trainTrips: [train] },
      payload,
      'overwrite',
    );
    expect(result.trainTripsChanged).toBe(false);
    expect(result.trainTrips.map((t) => t.id)).toEqual(['tr1']);
  });

  it('合并按 id 与车次+日期时间+起讫去重，覆盖整体替换', () => {
    const payload = buildBackupPayload({
      trips: [],
      settings,
      passports: [],
      visas: [],
      includeDocuments: false,
      trainTrips: [train, { ...train, id: 'tr2', trainNo: 'D5678' }],
      createdAt: 10,
    });
    const current = {
      trips: [],
      passports: [],
      visas: [],
      settings,
      trainTrips: [{ ...train, id: 'other-device-id' }],
    };
    const merged = applyBackup(current, payload, 'merge');
    expect(merged.addedTrainTrips).toBe(1);
    expect(merged.trainTrips).toHaveLength(2);
    const overwritten = applyBackup(current, payload, 'overwrite');
    expect(overwritten.addedTrainTrips).toBe(2);
    expect(overwritten.trainTrips.every((t) => t.reminderId === null)).toBe(true);
  });
});
