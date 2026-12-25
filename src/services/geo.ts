export interface LatLng {
  lat: number;
  lng: number;
}

export interface GeoBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function haversineKm(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLat = lat1 - lat2;
  const dLng = toRad(a.lng - b.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 初始航向，0-360 度，正北为 0 */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** 大圆航线上的点，f 为 0-1 的进度 */
export function interpolate(a: LatLng, b: LatLng, f: number): LatLng {
  const lat1 = toRad(a.lat);
  const lon1 = toRad(a.lng);
  const lat2 = toRad(b.lat);
  const lon2 = toRad(b.lng);
  const d = 2 * Math.asin(
    Math.min(
      1,
      Math.sqrt(
        Math.sin((lat1 - lat2) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon1 - lon2) / 2) ** 2,
      ),
    ),
  );
  if (d < 1e-9) return { lat: a.lat, lng: a.lng };
  const sinD = Math.sin(d);
  const k1 = Math.sin((1 - f) * d) / sinD;
  const k2 = Math.sin(f * d) / sinD;
  const x = k1 * Math.cos(lat1) * Math.cos(lon1) + k2 * Math.cos(lat2) * Math.cos(lon2);
  const y = k1 * Math.cos(lat1) * Math.sin(lon1) + k2 * Math.cos(lat2) * Math.sin(lon2);
  const z = k1 * Math.sin(lat1) + k2 * Math.sin(lat2);
  return {
    lat: toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))),
    lng: toDeg(Math.atan2(y, x)),
  };
}

export function greatCirclePath(a: LatLng, b: LatLng, segments = 64): LatLng[] {
  const pts: LatLng[] = [];
  for (let i = 0; i <= segments; i += 1) {
    pts.push(interpolate(a, b, i / segments));
  }
  return pts;
}

export function boxAround(p: LatLng, halfSizeDeg: number): GeoBox {
  return {
    minLat: Math.max(-90, p.lat - halfSizeDeg),
    maxLat: Math.min(90, p.lat + halfSizeDeg),
    minLng: Math.max(-180, p.lng - halfSizeDeg),
    maxLng: Math.min(180, p.lng + halfSizeDeg),
  };
}

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
