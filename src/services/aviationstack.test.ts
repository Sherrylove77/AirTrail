import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, searchRealtime } from './aviationstack';
import { bumpQuota } from './storage';

vi.mock('./storage', () => ({
  bumpQuota: vi.fn(async () => ({ month: '2026-12', count: 1 })),
}));

const bumpMock = vi.mocked(bumpQuota);

function stubFetch(impl: () => Promise<unknown>) {
  vi.stubGlobal('fetch', vi.fn(impl));
}

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body };
}

beforeEach(() => {
  bumpMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('额度计数时机', () => {
  it('成功响应计数一次', async () => {
    stubFetch(async () => jsonResponse({ data: [] }));
    await expect(searchRealtime('CA1831', 'key')).resolves.toEqual([]);
    expect(bumpMock).toHaveBeenCalledTimes(1);
  });

  it('接口报错响应同样计数（服务端已收到请求）', async () => {
    stubFetch(async () =>
      jsonResponse({ error: { code: 'usage_limit_reached', message: 'limit' } }),
    );
    await expect(searchRealtime('CA1831', 'key')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'usage_limit_reached',
    });
    expect(bumpMock).toHaveBeenCalledTimes(1);
  });

  it('HTTP 错误响应同样计数', async () => {
    stubFetch(async () => jsonResponse(null, false, 500));
    await expect(searchRealtime('CA1831', 'key')).rejects.toBeInstanceOf(ApiError);
    expect(bumpMock).toHaveBeenCalledTimes(1);
  });

  it('纯网络失败不计数（请求没发出去）', async () => {
    stubFetch(async () => {
      throw new TypeError('Network request failed');
    });
    await expect(searchRealtime('CA1831', 'key')).rejects.toMatchObject({ code: 'network' });
    expect(bumpMock).not.toHaveBeenCalled();
  });

  it('超时计数（请求多半已到达服务端）', async () => {
    stubFetch(async () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      throw e;
    });
    await expect(searchRealtime('CA1831', 'key')).rejects.toMatchObject({ code: 'timeout' });
    expect(bumpMock).toHaveBeenCalledTimes(1);
  });
});
