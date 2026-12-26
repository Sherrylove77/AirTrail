export interface MapFlight {
  id: string;
  flightIata: string;
  dep: { iata: string; lat: number; lng: number };
  arr: { iata: string; lat: number; lng: number };
  live: { lat: number; lng: number; heading: number | null } | null;
  /** 已飞比例 0-1；未知时为 null */
  progress: number | null;
  /** 实际飞行轨迹（逐点累积），可选 */
  trace?: { lat: number; lng: number }[] | null;
}

const LEAFLET_CDNS = [
  'https://unpkg.com/leaflet@1.9.4/dist/',
  'https://registry.npmmirror.com/leaflet/1.9.4/files/dist/',
  'https://cdn.staticfile.net/leaflet/1.9.4/',
];

const TILE_BASE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
const TILE_LABELS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}';

const PLANE_SVG =
  '<svg viewBox="0 0 24 24" width="30" height="30"><path fill="#C9A45C" stroke="#FFFFFF" stroke-width="1" d="M12 1.5c.9 0 1.6 1 1.6 2.2v6.1l8 4.7v2.2l-8-2.4v4.9l2.5 1.8v1.9L12 21.4l-4.1 1.5V21l2.5-1.8v-4.9l-8 2.4v-2.2l8-4.7V3.7c0-1.2.7-2.2 1.6-2.2z"/></svg>';

/** 生成自包含的 Leaflet 地图页面（WebView / iframe 共用） */
export function buildMapHtml(flights: MapFlight[]): string {
  const data = JSON.stringify(flights).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
html,body,#m{margin:0;height:100%;background:#F5EFE3;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif}
#msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#55665C;font-size:13px;padding:16px;text-align:center}
.leaflet-container{background:#F5EFE3}
.leaflet-control-attribution{background:rgba(255,255,255,.72)!important;color:#7E8B80!important;font-size:9px!important}
.leaflet-control-attribution a{color:#55665C!important}
.ap-label{color:#102E24;font-size:11px;font-weight:700;letter-spacing:.5px;text-shadow:0 0 4px #FFFFFF,0 0 4px #FFFFFF;white-space:nowrap;text-align:center}
.plane-wrap{filter:drop-shadow(0 1px 3px rgba(0,0,0,.35))}
</style>
</head>
<body>
<div id="m"></div>
<div id="msg">地图加载中…</div>
<script>
var FLIGHTS = ${data};
var CDNS = ${JSON.stringify(LEAFLET_CDNS)};
var TILE_BASE = ${JSON.stringify(TILE_BASE)};
var TILE_LABELS = ${JSON.stringify(TILE_LABELS)};
var PLANE_SVG = ${JSON.stringify(PLANE_SVG)};

function fail(text) {
  var msg = document.getElementById('msg');
  if (msg) { msg.textContent = text; }
}

function toRad(d) { return d * Math.PI / 180; }
function toDeg(r) { return r * 180 / Math.PI; }

function interpolate(a, b, f) {
  var lat1 = toRad(a.lat), lon1 = toRad(a.lng), lat2 = toRad(b.lat), lon2 = toRad(b.lng);
  var d = 2 * Math.asin(Math.min(1, Math.sqrt(Math.pow(Math.sin((lat1 - lat2) / 2), 2) + Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin((lon1 - lon2) / 2), 2))));
  if (d < 1e-9) return [a.lat, a.lng];
  var s = Math.sin(d);
  var k1 = Math.sin((1 - f) * d) / s, k2 = Math.sin(f * d) / s;
  var x = k1 * Math.cos(lat1) * Math.cos(lon1) + k2 * Math.cos(lat2) * Math.cos(lon2);
  var y = k1 * Math.cos(lat1) * Math.sin(lon1) + k2 * Math.cos(lat2) * Math.sin(lon2);
  var z = k1 * Math.sin(lat1) + k2 * Math.sin(lat2);
  return [toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))];
}

function greatCircle(a, b, n) {
  var pts = [];
  for (var i = 0; i <= n; i++) pts.push(interpolate(a, b, i / n));
  return pts;
}

function loadCss(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CDNS[i] + 'leaflet.css';
  link.onerror = function () { loadCss(i + 1); };
  document.head.appendChild(link);
  loadJs(0);
}

function loadJs(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var script = document.createElement('script');
  script.src = CDNS[i] + 'leaflet.js';
  script.onload = function () { init(); };
  script.onerror = function () { loadJs(i + 1); };
  document.head.appendChild(script);
}

function init() {
  var msg = document.getElementById('msg');
  if (msg) msg.remove();
  if (typeof L === 'undefined') { fail('地图组件加载失败，请检查网络后重试'); return; }

  var map = L.map('m', { zoomControl: false, attributionControl: true });
  L.tileLayer(TILE_BASE, { maxZoom: 16, attribution: 'Tiles &copy; Esri' }).addTo(map);
  L.tileLayer(TILE_LABELS, { maxZoom: 16 }).addTo(map);

  var bounds = [];
  FLIGHTS.forEach(function (f) {
    var path = greatCircle(f.dep, f.arr, 96);
    var ll = path.map(function (p) { return [p[0], p[1]]; });

    if (f.progress != null && f.progress > 0) {
      var cut = Math.max(2, Math.round(f.progress * (ll.length - 1)) + 1);
      L.polyline(ll.slice(0, cut), { color: '#C9A45C', weight: 3, opacity: 0.95 }).addTo(map);
    }
    L.polyline(ll, { color: '#7FA8A0', weight: 2, opacity: 0.75, dashArray: '5 7' }).addTo(map);

    if (f.trace && f.trace.length > 1) {
      L.polyline(f.trace.map(function (p) { return [p.lat, p.lng]; }), {
        color: '#B4653F', weight: 3, opacity: 0.9,
      }).addTo(map);
    }

    [[f.dep, '出发'], [f.arr, '到达']].forEach(function (pair) {
      var ap = pair[0];
      L.circleMarker([ap.lat, ap.lng], { radius: 5, color: '#FFFFFF', weight: 2, fillColor: '#0E3B2E', fillOpacity: 1 }).addTo(map);
      L.marker([ap.lat, ap.lng], {
        interactive: false,
        icon: L.divIcon({ className: 'ap-label', html: ap.iata, iconSize: [44, 16], iconAnchor: [22, -8] }),
      }).addTo(map);
      bounds.push([ap.lat, ap.lng]);
    });

    if (f.live) {
      var heading = f.live.heading == null ? 0 : f.live.heading;
      L.marker([f.live.lat, f.live.lng], {
        interactive: false,
        icon: L.divIcon({
          className: 'plane-wrap',
          html: '<div style="width:30px;height:30px;transform:rotate(' + heading + 'deg)">' + PLANE_SVG + '</div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      }).addTo(map);
      bounds.push([f.live.lat, f.live.lng]);
    }
  });

  if (bounds.length) {
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 7 });
  } else {
    map.setView([30, 105], 3);
  }
  setTimeout(function () { map.invalidateSize(); }, 200);
}

loadCss(0);
</script>
</body>
</html>`;
}

export interface FootprintRoute {
  from: { iata: string; lat: number; lng: number };
  to: { iata: string; lat: number; lng: number };
}

export interface FootprintAirport {
  iata: string;
  name?: string;
  lat: number;
  lng: number;
  visits: number;
}

export interface FootprintData {
  routes: FootprintRoute[];
  airports: FootprintAirport[];
}

/** 生成「足迹地图」：把到访过的机场与飞过的航线画在世界地图上。 */
export function buildFootprintHtml(data: FootprintData): string {
  const payload = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
html,body,#m{margin:0;height:100%;background:#0E3B2E;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif}
#msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.75);font-size:13px;padding:16px;text-align:center}
.leaflet-container{background:#0E3B2E}
.leaflet-control-attribution{background:rgba(12,43,34,.72)!important;color:rgba(255,255,255,.55)!important;font-size:9px!important}
.leaflet-control-attribution a{color:rgba(255,255,255,.55)!important}
.fp-label{color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:.5px;text-shadow:0 0 5px #0E3B2E,0 0 5px #0E3B2E;white-space:nowrap;text-align:center}
.fp-label small{display:block;font-weight:600;color:#C9A45C;font-size:9px}
</style>
</head>
<body>
<div id="m"></div>
<div id="msg">足迹地图加载中…</div>
<script>
var DATA = ${payload};
var CDNS = ${JSON.stringify(LEAFLET_CDNS)};
var TILE_BASE = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
var TILE_LABELS = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}';

function fail(text) {
  var msg = document.getElementById('msg');
  if (msg) { msg.textContent = text; }
}
function toRad(d) { return d * Math.PI / 180; }
function toDeg(r) { return r * 180 / Math.PI; }
function interpolate(a, b, f) {
  var lat1 = toRad(a.lat), lon1 = toRad(a.lng), lat2 = toRad(b.lat), lon2 = toRad(b.lng);
  var d = 2 * Math.asin(Math.min(1, Math.sqrt(Math.pow(Math.sin((lat1 - lat2) / 2), 2) + Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin((lon1 - lon2) / 2), 2))));
  if (d < 1e-9) return [a.lat, a.lng];
  var s = Math.sin(d);
  var k1 = Math.sin((1 - f) * d) / s, k2 = Math.sin(f * d) / s;
  var x = k1 * Math.cos(lat1) * Math.cos(lon1) + k2 * Math.cos(lat2) * Math.cos(lon2);
  var y = k1 * Math.cos(lat1) * Math.sin(lon1) + k2 * Math.cos(lat2) * Math.sin(lon2);
  var z = k1 * Math.sin(lat1) + k2 * Math.sin(lat2);
  return [toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))), toDeg(Math.atan2(y, x))];
}
function greatCircle(a, b, n) {
  var pts = [];
  for (var i = 0; i <= n; i++) pts.push(interpolate(a, b, i / n));
  return pts;
}
function loadCss(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CDNS[i] + 'leaflet.css';
  link.onerror = function () { loadCss(i + 1); };
  document.head.appendChild(link);
  loadJs(0);
}
function loadJs(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var script = document.createElement('script');
  script.src = CDNS[i] + 'leaflet.js';
  script.onload = function () { init(); };
  script.onerror = function () { loadJs(i + 1); };
  document.head.appendChild(script);
}
function init() {
  var msg = document.getElementById('msg');
  if (msg) msg.remove();
  if (typeof L === 'undefined') { fail('地图组件加载失败，请检查网络后重试'); return; }

  var map = L.map('m', { zoomControl: false, attributionControl: true });
  var baseLayer = L.tileLayer(TILE_BASE, { maxZoom: 16, attribution: 'Tiles &copy; Esri' }).addTo(map);
  L.tileLayer(TILE_LABELS, { maxZoom: 16 }).addTo(map);
  var tileErrors = 0;
  baseLayer.on('tileerror', function () {
    tileErrors += 1;
    if (tileErrors === 3) {
      map.removeLayer(baseLayer);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 16, attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
    }
  });

  var bounds = [];
  DATA.routes.forEach(function (r) {
    var path = greatCircle(r.from, r.to, 80);
    var ll = path.map(function (p) { return [p[0], p[1]]; });
    L.polyline(ll, { color: '#C9A45C', weight: 2, opacity: 0.85 }).addTo(map);
  });
  DATA.airports.forEach(function (ap) {
    var r = 4 + Math.min(8, (ap.visits - 1) * 1.6);
    L.circleMarker([ap.lat, ap.lng], {
      radius: r, color: '#0E3B2E', weight: 2, fillColor: '#C9A45C', fillOpacity: 0.95,
    }).addTo(map);
    var label = ap.iata + (ap.visits > 1 ? '<small>×' + ap.visits + '</small>' : '');
    L.marker([ap.lat, ap.lng], {
      interactive: false,
      icon: L.divIcon({ className: 'fp-label', html: label, iconSize: [50, 24], iconAnchor: [25, -10] }),
    }).addTo(map);
    bounds.push([ap.lat, ap.lng]);
  });

  if (bounds.length) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 5 });
  } else {
    map.setView([30, 105], 2);
  }
  setTimeout(function () { map.invalidateSize(); }, 200);
}
loadCss(0);
</script>
</body>
</html>`;
}

export interface RailMapHtmlRoute {
  from: { name: string; lat: number; lng: number };
  to: { name: string; lat: number; lng: number };
  count: number;
  upcoming: boolean;
}

export interface RailMapHtmlStation {
  name: string;
  lat: number;
  lng: number;
  visits: number;
}

export interface RailMapHtmlData {
  routes: RailMapHtmlRoute[];
  stations: RailMapHtmlStation[];
  /** 行驶中列车估算位置（按时刻插值，非实时），可选 */
  running?: { trainNo: string; lat: number; lng: number; percent: number }[];
}

/**
 * 生成「铁路足迹地图」：米纸底 + Esri 浅灰瓦片（与航班地图同源），
 * 已乘路线深绿衬底 + 鎏金实线（轨道双线感，重复路线加粗并标 ×N），
 * 待出发云青虚线，站点深绿圆点 + 鎏金描边 + 站名标签。
 * 卡片内嵌静态图：禁用拖拽/缩放，避免与足迹页滚动冲突。
 */
export function buildRailHtml(data: RailMapHtmlData, dark = false): string {
  const payload = JSON.stringify(data).replace(/</g, '\\u003c');
  const bg = dark ? '#0E3B2E' : '#F5EFE3';
  const labelColor = dark ? '#F5EFE3' : '#0E3B2E';
  const labelHalo = dark ? '#0E3B2E' : '#FFFFFF';
  const msgColor = dark ? 'rgba(255,255,255,.75)' : '#55665C';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
html,body,#m{margin:0;height:100%;background:${bg};font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif}
#msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:${msgColor};font-size:13px;padding:16px;text-align:center}
.leaflet-container{background:${bg}}
.leaflet-control-attribution{background:rgba(12,43,34,.55)!important;color:rgba(255,255,255,.55)!important;font-size:9px!important}
.leaflet-control-attribution a{color:rgba(255,255,255,.55)!important}
.rail-label{color:${labelColor};font-size:12px;font-weight:700;letter-spacing:.5px;text-shadow:0 0 4px ${labelHalo},0 0 4px ${labelHalo},0 0 4px ${labelHalo};white-space:nowrap;text-align:center}
.rail-count{color:#C9A45C;font-size:10px;font-weight:800;text-shadow:0 0 4px ${labelHalo},0 0 4px ${labelHalo};white-space:nowrap;text-align:center}
.rail-running{display:flex;align-items:center;justify-content:center;background:#0E3B2E;color:#F5EFE3;border:1.5px solid #C9A45C;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.5px;white-space:nowrap;padding:3px 9px;box-shadow:0 2px 8px rgba(14,59,46,.35)}
</style>
</head>
<body>
<div id="m"></div>
<div id="msg">铁路地图加载中…</div>
<script>
var DATA = ${payload};
var DARK = ${dark ? 'true' : 'false'};
var CDNS = ${JSON.stringify(LEAFLET_CDNS)};
var TILE_BASE = ${JSON.stringify(dark ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}' : TILE_BASE)};
var TILE_LABELS = ${JSON.stringify(dark ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}' : TILE_LABELS)};

function fail(text) {
  var msg = document.getElementById('msg');
  if (msg) { msg.textContent = text; }
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function loadCss(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = CDNS[i] + 'leaflet.css';
  link.onerror = function () { loadCss(i + 1); };
  document.head.appendChild(link);
  loadJs(0);
}
function loadJs(i) {
  if (i >= CDNS.length) { fail('地图组件加载失败，请检查网络后重试'); return; }
  var script = document.createElement('script');
  script.src = CDNS[i] + 'leaflet.js';
  script.onload = function () { init(); };
  script.onerror = function () { loadJs(i + 1); };
  document.head.appendChild(script);
}
function init() {
  var msg = document.getElementById('msg');
  if (msg) msg.remove();
  if (typeof L === 'undefined') { fail('地图组件加载失败，请检查网络后重试'); return; }

  var map = L.map('m', {
    zoomControl: false, attributionControl: true,
    dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
    touchZoom: false, boxZoom: false, keyboard: false,
  });
  L.tileLayer(TILE_BASE, { maxZoom: 16, attribution: 'Tiles &copy; Esri' }).addTo(map);
  L.tileLayer(TILE_LABELS, { maxZoom: 16 }).addTo(map);

  var bounds = [];
  DATA.routes.forEach(function (r) {
    var ll = [[r.from.lat, r.from.lng], [r.to.lat, r.to.lng]];
    if (r.upcoming) {
      L.polyline(ll, { color: '#4E7D74', weight: 3.5, opacity: 1, dashArray: '7 7' }).addTo(map);
    } else {
      var w = 3 + Math.min(3.5, (r.count - 1) * 1.2);
      L.polyline(ll, { color: '#C9A45C', weight: w + 3, opacity: 0.95 }).addTo(map);
      L.polyline(ll, { color: DARK ? '#E3C98A' : '#0E3B2E', weight: w, opacity: 1 }).addTo(map);
      if (r.count > 1) {
        var mid = [(r.from.lat + r.to.lat) / 2, (r.from.lng + r.to.lng) / 2];
        L.marker(mid, {
          interactive: false,
          icon: L.divIcon({ className: 'rail-count', html: '×' + r.count, iconSize: [36, 16], iconAnchor: [18, 8] }),
        }).addTo(map);
      }
    }
    bounds.push(ll[0], ll[1]);
  });
  DATA.stations.forEach(function (st) {
    var r = 5.5 + Math.min(4, Math.max(0, st.visits - 1) * 1.1);
    L.circleMarker([st.lat, st.lng], {
      radius: r, color: '#0E3B2E', weight: 2, fillColor: '#C9A45C', fillOpacity: 1,
    }).addTo(map);
    L.marker([st.lat, st.lng], {
      interactive: false,
      icon: L.divIcon({ className: 'rail-label', html: esc(st.name), iconSize: [90, 16], iconAnchor: [45, -9] }),
    }).addTo(map);
    bounds.push([st.lat, st.lng]);
  });

  (DATA.running || []).forEach(function (t) {
    L.marker([t.lat, t.lng], {
      interactive: false,
      icon: L.divIcon({
        className: '',
        html: '<div class="rail-running">' + esc(t.trainNo) + ' · ' + t.percent + '%</div>',
        iconSize: [110, 24], iconAnchor: [55, 12],
      }),
    }).addTo(map);
    bounds.push([t.lat, t.lng]);
  });

  function refit() {
    map.invalidateSize();
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 8);
    } else {
      map.setView([32, 112], 4);
    }
  }
  refit();
  setTimeout(refit, 250);
  setTimeout(refit, 700);
}
loadCss(0);
</script>
</body>
</html>`;
}
