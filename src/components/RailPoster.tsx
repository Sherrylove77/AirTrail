import { forwardRef } from 'react';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { RailMapData } from '../services/railMap';
import type { RailOverview } from '../services/railStats';

/**
 * 铁路行程海报（3:4）：深绿出发牌风 + 网络路线示意（坐标等距投影，
 * 非地图瓦片）+ 统计。复用票根的 SVG toDataURL 导出 PNG。
 */
export const RailPoster = forwardRef<
  Svg,
  { overview: RailOverview; mapData: RailMapData; width: number; yearLabel: string }
>(function RailPoster({ overview, mapData, width, yearLabel }, ref) {
  const w = 900;
  const h = 1200;
  const height = (width * h) / w;

  // 路线示意投影区
  const box = { x: 70, y: 300, w: w - 140, h: 470 };
  const pts = mapData.stations;
  let project = (_lat: number, _lng: number) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });
  if (pts.length > 0) {
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.6, maxLat - minLat);
    const lngSpan = Math.max(0.6, maxLng - minLng);
    const scale = Math.min(box.w / lngSpan, box.h / latSpan);
    const usedW = lngSpan * scale;
    const usedH = latSpan * scale;
    const offX = box.x + (box.w - usedW) / 2;
    const offY = box.y + (box.h - usedH) / 2;
    project = (lat, lng) => ({
      x: offX + (lng - minLng) * scale,
      y: offY + (maxLat - lat) * scale,
    });
  }

  const stats: [string, string][] = [
    [`${overview.completedCount}`, '已乘段数'],
    [`${Math.round(overview.totalKm).toLocaleString('en-US')}`, '估算里程 km'],
    [`${Math.floor(overview.totalMinutes / 60)}h`, '铁路时长'],
    [`${overview.stationCount}`, '到访车站'],
  ];
  const topRoute = overview.routes[0];

  return (
    <Svg ref={ref} width={width} height={height} viewBox={`0 0 ${w} ${h}`}>
      <Rect x={0} y={0} width={w} height={h} fill="#0E3B2E" />
      <Rect x={36} y={36} width={w - 72} height={h - 72} rx={28} fill="none" stroke="#C9A45C" strokeWidth={2} opacity={0.65} />
      <SvgText x={70} y={128} fontSize={26} fontWeight="700" fill="#C9A45C" letterSpacing={5}>
        DEPARTURES · 铁路出发牌
      </SvgText>
      <SvgText x={70} y={208} fontSize={76} fontWeight="800" fill="#F5EFE3" letterSpacing={3}>
        MY TRAINS
      </SvgText>
      <SvgText x={70} y={256} fontSize={30} fill="rgba(245,239,227,0.65)" letterSpacing={2}>
        {yearLabel} · AIRTRAIL 云迹
      </SvgText>

      {/* 网络路线示意 */}
      <Rect x={box.x} y={box.y} width={box.w} height={box.h} rx={20} fill="rgba(0,0,0,0.25)" />
      {mapData.routes.map((r, i) => {
        const a = project(r.from.lat, r.from.lng);
        const b = project(r.to.lat, r.to.lng);
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2 - Math.min(46, Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
        return (
          <Path
            key={i}
            d={`M ${a.x} ${a.y} Q ${midX} ${midY} ${b.x} ${b.y}`}
            fill="none"
            stroke={r.upcoming ? '#7FA8A0' : '#C9A45C'}
            strokeWidth={r.upcoming ? 3 : 3 + Math.min(4, (r.count - 1) * 1.4)}
            strokeDasharray={r.upcoming ? '10 9' : undefined}
            opacity={0.95}
          />
        );
      })}
      {pts.map((st) => {
        const p = project(st.lat, st.lng);
        return (
          <Circle
            key={st.name}
            cx={p.x}
            cy={p.y}
            r={7 + Math.min(6, Math.max(0, st.visits - 1) * 1.6)}
            fill="#C9A45C"
            stroke="#0E3B2E"
            strokeWidth={2.5}
          />
        );
      })}
      {pts.slice(0, 10).map((st) => {
        const p = project(st.lat, st.lng);
        return (
          <SvgText
            key={`label-${st.name}`}
            x={p.x}
            y={p.y - 16}
            fontSize={24}
            fontWeight="700"
            fill="#F5EFE3"
            textAnchor="middle"
          >
            {st.name}
          </SvgText>
        );
      })}
      {pts.length === 0 ? (
        <SvgText x={w / 2} y={box.y + box.h / 2} fontSize={30} fill="rgba(245,239,227,0.6)" textAnchor="middle">
          完成第一段动车后，这里会长出你的铁路网络
        </SvgText>
      ) : null}

      {/* 统计行 */}
      {stats.map(([value, label], i) => {
        const x = 70 + i * ((w - 140) / 4);
        return (
          <SvgText key={label} x={x} y={box.y + box.h + 92} fontSize={52} fontWeight="800" fill="#FFFFFF">
            {value}
          </SvgText>
        );
      })}
      {stats.map(([, label], i) => {
        const x = 70 + i * ((w - 140) / 4);
        return (
          <SvgText key={label} x={x} y={box.y + box.h + 134} fontSize={23} fill="rgba(245,239,227,0.58)">
            {label}
          </SvgText>
        );
      })}

      {topRoute ? (
        <SvgText x={70} y={box.y + box.h + 208} fontSize={30} fill="#F5EFE3">
          {`常乘路线 ${topRoute.route} · ${topRoute.count} 次`}
        </SvgText>
      ) : null}
      <Line x1={70} y1={h - 128} x2={w - 70} y2={h - 128} stroke="#C9A45C" strokeWidth={2} strokeDasharray="10 8" opacity={0.7} />
      <SvgText x={w / 2} y={h - 76} fontSize={27} fontWeight="700" fill="#C9A45C" textAnchor="middle" letterSpacing={3}>
        AIRTRAIL 云迹 · 让每一次出行都有迹可循
      </SvgText>
    </Svg>
  );
});
