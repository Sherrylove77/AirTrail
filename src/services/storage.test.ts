import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bumpQuota,
  getQuota,
  loadPassports,
  loadVisas,
  savePassports,
  saveVisas,
} from './storage';
import { deviceToday } from './time';

// 用内存 Map 模拟 AsyncStorage；secureStore 的 Web 实现也走它，
// 这样能同时断言明文旧键被删、安全存储的新键被写入。
// （vi.hoisted / vi.mock 会被 vitest 提升到所有 import 之前执行）
const store = vi.hoisted(() => new Map<string, string>());

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key);
    }),
  },
}));

beforeEach(() => {
  store.clear();
});

describe('证件迁移到安全存储', () => {
  it('旧明文数据首次读取时迁移并删除明文副本，非法条目被过滤', async () => {
    store.set(
      'airtrail.passports.v1',
      JSON.stringify([
        {
          id: 'p1',
          country: 'CN',
          kind: 'passport',
          holderName: 'ZHANG SAN',
          number: 'E12345678',
          validUntil: '2030-01-01',
          createdAt: 1,
        },
        { id: 'bad', country: 'CN', kind: 'driver-license' },
        'not-an-object',
      ]),
    );

    const loaded = await loadPassports();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toMatchObject({ id: 'p1', number: 'E12345678' });

    // 明文旧键已删除，数据改存在安全存储的索引 + 单条记录里
    expect(store.has('airtrail.passports.v1')).toBe(false);
    expect(store.get('airtrail.passports.index.v2')).toBe('["p1"]');
    expect(store.get('airtrail.passport.p1')).toContain('E12345678');

    // 再次读取走安全存储，结果一致
    expect(await loadPassports()).toEqual(loaded);
  });

  it('没有旧数据时返回空列表', async () => {
    expect(await loadPassports()).toEqual([]);
    expect(await loadVisas()).toEqual([]);
  });

  it('保存后能读回，删除证件会清掉对应的安全存储记录', async () => {
    await saveVisas([
      { id: 'v1', country: 'US', kind: 'visa', category: 'F1', number: 'A001', createdAt: 1 },
      { id: 'v2', country: 'JP', kind: 'stamp', createdAt: 2 },
    ]);
    expect((await loadVisas()).map((v) => v.id)).toEqual(['v1', 'v2']);

    await saveVisas([{ id: 'v2', country: 'JP', kind: 'stamp', createdAt: 2 }]);
    expect((await loadVisas()).map((v) => v.id)).toEqual(['v2']);
    expect(store.has('airtrail.visa.v1')).toBe(false);
    expect(store.has('airtrail.visa.v2')).toBe(true);
  });

  it('单条记录损坏时跳过，不影响其他证件', async () => {
    await savePassports([
      { id: 'p1', country: 'CN', kind: 'passport', createdAt: 1 },
      { id: 'p2', country: 'CN', kind: 'id', createdAt: 2 },
    ]);
    store.set('airtrail.passport.p1', '{broken json');
    expect((await loadPassports()).map((p) => p.id)).toEqual(['p2']);
  });

  it('全部删完后不会把旧明文数据重新迁回来', async () => {
    store.set(
      'airtrail.visas.v1',
      JSON.stringify([{ id: 'v1', country: 'US', kind: 'visa', createdAt: 1 }]),
    );
    expect(await loadVisas()).toHaveLength(1);
    await saveVisas([]);
    expect(await loadVisas()).toEqual([]);
  });
});

describe('API 额度计数', () => {
  it('并发递增不丢计数', async () => {
    await Promise.all([bumpQuota(), bumpQuota(), bumpQuota(), bumpQuota(), bumpQuota()]);
    const quota = await getQuota();
    expect(quota.count).toBe(5);
    expect(quota.month).toBe(deviceToday().slice(0, 7));
  });

  it('跨月自动归零', async () => {
    store.set('airtrail.quota.v1', JSON.stringify({ month: '2020-01', count: 99 }));
    expect(await getQuota()).toEqual({ month: deviceToday().slice(0, 7), count: 0 });
    expect((await bumpQuota()).count).toBe(1);
  });
});
