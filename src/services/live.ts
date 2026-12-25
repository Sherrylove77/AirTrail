import type { Flight, LivePosition } from '../types';
import { arrTimeMs, depTimeMs } from './flightModel';
import { boxAround, clamp01, interpolate, type GeoBox, type LatLng } from './geo';

const TIMEOUT_MS = 8000;
const OPENSKY_MIN_INTERVAL_MS = 10000;
const ADSB_COOLDOWN_MS = 10 * 60000;

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

async function getJson(url: string): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** 按当前时间在航线上估算的位置，用于给 OpenSky 划定查询范围 */
export function estimatePosition(f: Flight, now: number): LatLng | null {
  if (f.dep.lat == null || f.dep.lng == null || f.arr.lat == null || f.arr.lng == null) {
    return null;
  }
  const dep = depTimeMs(f);
  const arr = arrTimeMs(f);
  if (dep == null || arr == null || arr <= dep) return null;
  if (now < dep - 30 * 60000 || now > arr + 60 * 60000) return null;
  const from = { lat: f.dep.lat, lng: f.dep.lng };
  const to = { lat: f.arr.lat, lng: f.arr.lng };
  return interpolate(from, to, clamp01((now - dep) / (arr - dep)));
}

function fromAdsb(ac: any): LivePosition | null {
  const lat = num(ac?.lat);
  const lng = num(ac?.lon);
  if (lat == null || lng == null) return null;
  const altBaro = ac.alt_baro;
  const onGround = altBaro === 'ground';
  // readsb 单位：高度英尺、地速节、垂直速度英尺/分钟
  const altitudeFt = typeof altBaro === 'number' ? altBaro : num(ac.alt_geom);
  const gs = num(ac.gs);
  const baroRate = num(ac.baro_rate);
  const seen = num(ac.seen_pos) ?? num(ac.seen) ?? 0;
  return {
    lat,
    lng,
    altitudeM: altitudeFt != null ? altitudeFt * 0.3048 : null,
    speedKmh: gs != null ? gs * 1.852 : null,
    heading: num(ac.true_heading) ?? num(ac.track),
    verticalRate: baroRate != null ? baroRate * 0.00508 : null,
    onGround,
    updatedAt: Date.now() - seen * 1000,
    icao24: typeof ac.hex === 'string' ? ac.hex : null,
    squawk: typeof ac.squawk === 'string' ? ac.squawk : null,
    originCountry: null,
    source: 'adsb.lol',
  };
}

function fromOpenSky(s: unknown[]): LivePosition | null {
  const lat = num(s[6]);
  const lng = num(s[5]);
  if (lat == null || lng == null) return null;
  // OpenSky 单位：高度米、速度米/秒、垂直速度米/秒
  const velocity = num(s[9]);
  const timePos = num(s[3]) ?? num(s[4]);
  return {
    lat,
    lng,
    altitudeM: num(s[7]),
    speedKmh: velocity != null ? velocity * 3.6 : null,
    heading: num(s[10]),
    verticalRate: num(s[11]),
    onGround: s[8] === true,
    updatedAt: timePos != null ? timePos * 1000 : Date.now(),
    icao24: typeof s[0] === 'string' ? s[0] : null,
    squawk: typeof s[14] === 'string' ? s[14] : null,
    originCountry: typeof s[2] === 'string' ? s[2] : null,
    source: 'opensky',
  };
}

let openSkyRemaining: number | null = null;
let lastOpenSkyAt = 0;
let openSkyQueue: Promise<void> = Promise.resolve();

/** OpenSky 匿名额度当日剩余次数（免费 400 次/天） */
export function getOpenSkyRemaining(): number | null {
  return openSkyRemaining;
}

async function openSkyStates(box: GeoBox): Promise<unknown[][]> {
  // 匿名接口要求两次请求间隔 ≥ 10 秒，用队列串行化
  openSkyQueue = openSkyQueue.then(async () => {
    const wait = OPENSKY_MIN_INTERVAL_MS - (Date.now() - lastOpenSkyAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastOpenSkyAt = Date.now();
  });
  await openSkyQueue;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const url =
      'https://opensky-network.org/api/states/all' +
      `?lamin=${box.minLat.toFixed(3)}&lomin=${box.minLng.toFixed(3)}` +
      `&lamax=${box.maxLat.toFixed(3)}&lomax=${box.maxLng.toFixed(3)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const remaining = res.headers.get('X-Rate-Limit-Remaining');
    if (remaining != null && Number.isFinite(Number(remaining))) {
      openSkyRemaining = Number(remaining);
    }
    const json = await res.json();
    return Array.isArray(json?.states) ? json.states : [];
  } finally {
    clearTimeout(timer);
  }
}

const MAX_ROUTE_BOX_AREA = 100;

/** 航路包围盒（两端各外扩 1.5°）；航线太长或跨越日期变更线时返回 null，以免消耗过多 OpenSky 额度 */
function routeBox(f: Flight): GeoBox | null {
  if (f.dep.lat == null || f.dep.lng == null || f.arr.lat == null || f.arr.lng == null) {
    return null;
  }
  const minLat = Math.max(-90, Math.min(f.dep.lat, f.arr.lat) - 1.5);
  const maxLat = Math.min(90, Math.max(f.dep.lat, f.arr.lat) + 1.5);
  const minLng = Math.min(f.dep.lng, f.arr.lng) - 1.5;
  const maxLng = Math.max(f.dep.lng, f.arr.lng) + 1.5;
  if (minLng < -180 || maxLng > 180) return null;
  if ((maxLat - minLat) * (maxLng - minLng) > MAX_ROUTE_BOX_AREA) return null;
  return { minLat, maxLat, minLng, maxLng };
}

let adsbFailures = 0;
let adsbDisabledUntil = 0;

/**
 * 获取航班实时位置：优先 adsb.lol（按呼号精确查询、无限额），
 * 不可用时回退到 OpenSky（在估算位置附近按呼号匹配）。
 */
export async function locateFlight(f: Flight, now: number = Date.now()): Promise<LivePosition | null> {
  const callsign = f.flightIcao?.trim().toUpperCase();
  if (!callsign) return null;

  if (now >= adsbDisabledUntil) {
    try {
      const json = await getJson(
        `https://api.adsb.lol/v2/callsign/${encodeURIComponent(callsign)}`,
      );
      adsbFailures = 0;
      const ac = Array.isArray(json?.ac) ? json.ac[0] : null;
      const pos = ac ? fromAdsb(ac) : null;
      if (pos) return pos;
    } catch {
      adsbFailures += 1;
      if (adsbFailures >= 2) {
        adsbFailures = 0;
        adsbDisabledUntil = now + ADSB_COOLDOWN_MS;
      }
    }
  }

  try {
    const recent = f.live && now - f.live.updatedAt < 10 * 60000 ? f.live : null;
    const hint = recent ? { lat: recent.lat, lng: recent.lng } : estimatePosition(f, now);
    // 短航线直接查整条航路的范围，长航线查估算位置附近
    const box = recent
      ? boxAround({ lat: recent.lat, lng: recent.lng }, 3)
      : (routeBox(f) ?? (hint ? boxAround(hint, 3) : null));
    if (!box) return null;
    const states = await openSkyStates(box);
    const match = states.find(
      (s) => typeof s[1] === 'string' && s[1].trim().toUpperCase() === callsign,
    );
    return match ? fromOpenSky(match) : null;
  } catch {
    return null;
  }
}

export interface AircraftEnrichment {
  registration: string | null;
  typeCode: string | null;
}

const aircraftCache = new Map<string, AircraftEnrichment | null>();

export interface RegistrationLocate {
  position: LivePosition;
  /** ICAO24 地址 */
  hex: string | null;
}

/** 按飞机注册号（如 B-8632）查询其当前位置，用于追踪「关联飞机」。 */
export async function locateByRegistration(reg: string): Promise<RegistrationLocate | null> {
  const code = reg.trim().toUpperCase();
  if (!code) return null;
  try {
    const json = await getJson(
      `https://api.adsb.lol/v2/registration/${encodeURIComponent(code)}`,
    );
    const ac = Array.isArray(json?.ac) ? json.ac[0] : null;
    if (!ac) return null;
    const position = fromAdsb(ac);
    if (!position) return null;
    return { position, hex: typeof ac.hex === 'string' ? ac.hex : null };
  } catch {
    return null;
  }
}

/** 用 ICAO24 地址补全注册号与机型代码（adsb.lol，按需查询并缓存） */
export async function lookupAircraft(icao24: string): Promise<AircraftEnrichment | null> {
  const hex = icao24.trim().toLowerCase();
  if (!hex) return null;
  if (aircraftCache.has(hex)) return aircraftCache.get(hex) ?? null;
  let result: AircraftEnrichment | null = null;
  try {
    const json = await getJson(`https://api.adsb.lol/v2/icao/${encodeURIComponent(hex)}`);
    const ac = Array.isArray(json?.ac) ? json.ac[0] : null;
    if (ac) {
      result = {
        registration: typeof ac.r === 'string' ? ac.r : null,
        typeCode: typeof ac.t === 'string' ? ac.t : null,
      };
    }
  } catch {
    result = null;
  }
  aircraftCache.set(hex, result);
  return result;
}

export interface AircraftProfile {
  registration: string | null;
  typeCode: string | null;
  /** adsbdb 的具体型号，如 A320 232SL */
  modelText: string | null;
  manufacturer: string | null;
  owner: string | null;
  originCountry: string | null;
  icao24: string | null;
  photoUrl: string | null;
}

const profileCache = new Map<string, AircraftProfile | null>();

/**
 * 按注册号查飞机档案（adsbdb，免费无 Key）：机型、制造商、运营方、照片。
 * 查不到或网络失败返回 null，不抛错。
 */
export async function fetchAircraftByRegistration(
  registration: string,
): Promise<AircraftProfile | null> {
  const reg = registration.trim().toUpperCase();
  if (!reg) return null;
  if (profileCache.has(reg)) return profileCache.get(reg) ?? null;
  let result: AircraftProfile | null = null;
  try {
    const json = await getJson(`https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(reg)}`);
    const ac = json?.response?.aircraft;
    if (ac) {
      const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
      result = {
        registration: str(ac.registration) ?? reg,
        typeCode: str(ac.icao_type),
        modelText: str(ac.type),
        manufacturer: str(ac.manufacturer),
        owner: str(ac.registered_owner),
        originCountry: str(ac.registered_owner_country_name),
        icao24: str(ac.mode_s)?.toLowerCase() ?? null,
        photoUrl: str(ac.url_photo_thumbnail) ?? str(ac.url_photo),
      };
    }
  } catch {
    result = null;
  }
  profileCache.set(reg, result);
  return result;
}
