import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors } from '../theme';

/** 小飞机剪影路径（以原点为中心，机头朝上）。 */
const PLANE_PATH =
  'M0 -6 L1.5 -1 L6 2 L6 3.5 L1.5 2 L1.5 5 L3 6.5 L3 7.5 L0 6.8 L-3 7.5 L-3 6.5 L-1.5 5 L-1.5 2 L-6 3.5 L-6 2 L-1.5 -1 Z';

/**
 * AirTrail 标志：字母 A 的横笔画延伸成虚线航迹，末端一架小飞机。
 * 矢量重绘自品牌板，不使用位图。默认鎏金，深底/浅底皆可，color 可覆盖。
 */
export function BrandMark({ size = 40, color = colors.gold }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {/* A 左笔画 */}
      <Path d="M13 54 L29 13" stroke={color} strokeWidth={4.6} strokeLinecap="round" />
      {/* A 右笔画（略粗，带收分感） */}
      <Path d="M29 13 L45 54" stroke={color} strokeWidth={6} strokeLinecap="round" />
      {/* 横笔画实线段：向左下延伸 */}
      <Path
        d="M3 47 Q20 43 33 35"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
      {/* 航迹虚线段：向右上扬起 */}
      <Path
        d="M33 35 Q45 27 51 17"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeDasharray={[0.1, 5]}
        fill="none"
      />
      <G transform="translate(55 11) rotate(42) scale(0.85)">
        <Path d={PLANE_PATH} fill={color} />
      </G>
    </Svg>
  );
}

/**
 * 航迹虚线弧：出发圆点（实心深绿）→ 金色虚线弧 + 小飞机 → 到达圆环。
 * progress（0-1）给出时，已飞段以实线金描绘，小飞机停在对应位置；
 * 不给时小飞机停在弧顶。
 */
export function RouteArc({
  width = 96,
  height = 30,
  progress,
  arcColor = colors.gold,
  trackColor,
  dotColor = colors.primary,
}: {
  width?: number;
  height?: number;
  progress?: number | null;
  arcColor?: string;
  trackColor?: string;
  dotColor?: string;
}) {
  const p = progress == null ? 0.5 : Math.min(1, Math.max(0, progress));
  // 二次贝塞尔：P0(5,H-5) P1(W/2,-H*0.35) P2(W-5,H-5)
  const x0 = 5;
  const y0 = height - 5;
  const x1 = width / 2;
  const y1 = -height * 0.35;
  const x2 = width - 5;
  const y2 = height - 5;
  const q = (t: number) => ({
    x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2,
    y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y2,
  });
  const pos = q(p);
  const ahead = q(Math.min(1, p + 0.02));
  const angle = (Math.atan2(ahead.y - pos.y, ahead.x - pos.x) * 180) / Math.PI + 90;
  const d = `M${x0} ${y0} Q${x1} ${y1} ${x2} ${y2}`;
  // 数值积分估算弧长，供进度实线段 dash 使用
  let arcLen = 0;
  let prev = q(0);
  for (let i = 1; i <= 24; i += 1) {
    const pt = q(i / 24);
    arcLen += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    prev = pt;
  }
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path
        d={d}
        stroke={trackColor ?? arcColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeDasharray={[0.1, 5]}
        fill="none"
        opacity={trackColor ? 1 : 0.75}
      />
      {progress != null && p > 0 ? (
        <Path
          d={d}
          stroke={arcColor}
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={[p * arcLen, arcLen]}
        />
      ) : null}
      <Circle cx={x0} cy={y0} r={3.4} fill={dotColor} />
      <Circle cx={x2} cy={y2} r={3.4} fill="none" stroke={arcColor} strokeWidth={1.8} />
      <G transform={`translate(${pos.x} ${pos.y}) rotate(${angle}) scale(0.72)`}>
        <Path d={PLANE_PATH} fill={arcColor} />
      </G>
    </Svg>
  );
}
