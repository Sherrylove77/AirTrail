import { bumpQuota } from './storage';

const BASE = 'https://api.aviationstack.com/v1';
const TIMEOUT_MS = 15000;

export interface RawEndpoint {
  airport?: string;
  timezone?: string;
  iata?: string;
  icao?: string;
  terminal?: string | null;
  gate?: string | null;
  baggage?: string | null;
  delay?: number | string | null;
  scheduled?: string | null;
  estimated?: string | null;
  actual?: string | null;
  estimated_runway?: string | null;
  actual_runway?: string | null;
}

export interface RawRealtimeFlight {
  flight_date?: string;
  flight_status?: string;
  departure?: RawEndpoint;
  arrival?: RawEndpoint;
  airline?: { name?: string; iata?: string; icao?: string };
  flight?: {
    number?: string;
    iata?: string;
    icao?: string;
    codeshared?: {
      airline_name?: string;
      airline_iata?: string;
      airline_icao?: string;
      flight_number?: string;
      flight_iata?: string;
      flight_icao?: string;
    } | null;
  };
  aircraft?: {
    registration?: string;
    iata?: string;
    icao?: string;
    icao24?: string;
  } | null;
  live?: {
    updated?: string;
    latitude?: number;
    longitude?: number;
    altitude?: number;
    direction?: number;
    speed_horizontal?: number;
    speed_vertical?: number;
    is_ground?: boolean;
  } | null;
}

interface RawFutureEnd {
  iataCode?: string;
  icaoCode?: string;
  terminal?: string | null;
  gate?: string | null;
  scheduledTime?: string;
}

export interface RawFutureFlight {
  weekday?: string;
  departure?: RawFutureEnd;
  arrival?: RawFutureEnd;
  aircraft?: { modelCode?: string; modelText?: string } | null;
  airline?: { name?: string; iataCode?: string; icaoCode?: string };
  flight?: { number?: string; iataNumber?: string; icaoNumber?: string };
}

export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

const ERROR_TEXT: Record<string, string> = {
  missing_access_key: '缺少 API Key，请在设置中填写',
  invalid_access_key: 'API Key 无效，请检查设置中的 Key',
  inactive_user: '账号尚未激活，请先到 aviationstack 注册邮箱中完成激活',
  usage_limit_reached: '本月请求额度已用完（免费版每月 100 次）',
  monthly_limit_reached: '本月请求额度已用完（免费版每月 100 次）',
  rate_limit_reached: '请求太频繁，请稍后再试（免费版未来航班接口每分钟限 1 次）',
  function_access_restricted: '当前套餐不支持该接口',
  https_access_restricted: '当前套餐不支持 HTTPS 请求',
};

async function request<T>(
  path: string,
  params: Record<string, string>,
  apiKey: string,
): Promise<T> {
  const qs = new URLSearchParams({ access_key: apiKey, ...params }).toString();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  // aviationstack 按到达服务端的请求计数，报错响应同样消耗额度；
  // 只有纯网络失败（请求没发出去）才不计。计数失败不影响请求本身。
  const countQuota = async () => {
    try {
      await bumpQuota();
    } catch {
      // 额度只是本地估算，写失败就跳过
    }
  };
  try {
    const res = await fetch(`${BASE}${path}?${qs}`, { signal: controller.signal });
    await countQuota();
    const json = await res.json().catch(() => null);
    const err = json?.error;
    if (err) {
      throw new ApiError(
        err.code ?? 'unknown',
        ERROR_TEXT[err.code] ?? err.message ?? '接口返回错误',
      );
    }
    if (!res.ok) throw new ApiError(`http_${res.status}`, `接口请求失败（HTTP ${res.status}）`);
    return json as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if ((e as Error)?.name === 'AbortError') {
      // 超时说明请求多半已到达服务端，按消耗额度计
      await countQuota();
      throw new ApiError('timeout', '请求超时，请检查网络后重试');
    }
    throw new ApiError('network', '网络请求失败，请检查网络连接');
  } finally {
    clearTimeout(timer);
  }
}

/** 按 IATA 航班号查询实时航班（免费版可用，不含历史日期） */
export async function searchRealtime(
  flightIata: string,
  apiKey: string,
): Promise<RawRealtimeFlight[]> {
  const json = await request<{ data?: RawRealtimeFlight[] }>(
    '/flights',
    { flight_iata: flightIata, limit: '10' },
    apiKey,
  );
  return json.data ?? [];
}

/** 某机场指定日期的出发计划（未来日期） */
export async function futureDepartures(
  iataCode: string,
  date: string,
  apiKey: string,
): Promise<RawFutureFlight[]> {
  const json = await request<{ data?: RawFutureFlight[] }>(
    '/flightsFuture',
    { iataCode, type: 'departure', date },
    apiKey,
  );
  return json.data ?? [];
}
