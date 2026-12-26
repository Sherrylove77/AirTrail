import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import {
  aircraftFamilySpec,
  aircraftSpecByFamily,
  type AircraftFamily,
} from '../services/aircraftCollection';

/**
 * 原创飞机侧面示意（手绘几何形，不临摹任何航司涂装/官方素材）：
 * 按机型家族参数化——机身长短、发动机数、翼梢小翼、双层/驼峰、
 * 螺旋桨。详情运行信息、机型收藏、足迹机型区共用。
 */
export function AircraftSilhouette({
  typeCode,
  modelText,
  family,
  width = 300,
  accent = '#C9A45C',
  dark = false,
}: {
  typeCode?: string | null;
  modelText?: string | null;
  family?: AircraftFamily;
  width?: number;
  /** 尾翼/腰线点缀色（航司色可选） */
  accent?: string;
  dark?: boolean;
}) {
  const spec = aircraftFamilySpec(typeCode, modelText);
  const fam = family ?? spec.family;
  const s = fam === spec.family ? spec : aircraftSpecByFamily(fam);
  const height = width / 3;
  const body = dark ? '#F5EFE3' : '#FFFDF7';
  const shade = dark ? 'rgba(245,239,227,0.35)' : 'rgba(14,59,46,0.28)';
  const glass = dark ? '#0E3B2E' : '#2E5E4E';
  const outline = dark ? 'rgba(245,239,227,0.6)' : 'rgba(14,59,46,0.55)';

  // 机身几何：机头 x0，机尾 x1，巡航高度带 y 46-72（viewBox 360x120）
  const x0 = 18;
  const x1 = x0 + 322 * s.lengthScale;
  const topY = s.deck === 'full' ? 38 : 46;
  const botY = 72;
  const tailX = x1 - 6;
  const wingX = x0 + (x1 - x0) * 0.52;
  const windows: number[] = [];
  for (let x = x0 + 42; x < x1 - 46; x += 13) windows.push(x);

  return (
    <Svg width={width} height={height} viewBox="0 0 360 120">
      {/* 尾翼 */}
      <Path
        d={`M${tailX - 34} ${topY + 6} L${tailX - 8} 12 Q${tailX - 2} 8 ${tailX + 2} 14 L${tailX + 4} ${topY + 10} Z`}
        fill={accent}
        opacity={0.92}
      />
      {/* 水平尾翼 */}
      <Path
        d={`M${tailX - 26} ${botY - 8} L${tailX + 8} ${botY - 16} L${tailX + 10} ${botY - 8} L${tailX - 18} ${botY - 2} Z`}
        fill={shade}
      />
      {/* 机身 */}
      <Path
        d={[
          `M${x0} 62`,
          `Q${x0 + 2} ${topY + 4} ${x0 + 34} ${topY}`,
          s.deck === 'hump'
            ? `L${x0 + 108} ${topY} Q${x0 + 132} ${topY} ${x0 + 142} ${topY + 8}`
            : `L${x1 - 52} ${topY}`,
          `Q${x1 - 18} ${topY + 2} ${x1} 54`,
          `Q${x1 + 4} 64 ${x1 - 10} ${botY - 4}`,
          `L${x0 + 40} ${botY}`,
          `Q${x0 + 6} ${botY} ${x0} 62 Z`,
        ].join(' ')}
        fill={body}
        stroke={outline}
        strokeWidth={1.6}
      />
      {/* 腰线 */}
      <Line x1={x0 + 16} y1={botY - 7} x2={x1 - 22} y2={botY - 7} stroke={accent} strokeWidth={3} />
      {/* 驾驶舱窗 */}
      <Path
        d={`M${x0 + 12} ${topY + 8} Q${x0 + 24} ${topY + 4} ${x0 + 34} ${topY + 6} L${x0 + 34} ${topY + 13} L${x0 + 16} ${topY + 14} Z`}
        fill={glass}
      />
      {/* 客舱窗 */}
      {windows.map((x) => (
        <Circle key={x} cx={x} cy={topY + 11} r={2.4} fill={glass} opacity={0.85} />
      ))}
      {s.deck === 'full'
        ? windows.slice(2, -2).map((x) => (
            <Circle key={`u${x}`} cx={x} cy={topY + 22} r={2.2} fill={glass} opacity={0.7} />
          ))
        : null}
      {/* 舱门 */}
      {[x0 + 40, x1 - 44].map((x) => (
        <Rect
          key={x}
          x={x}
          y={topY + 5}
          width={9}
          height={botY - topY - 9}
          rx={4}
          fill="none"
          stroke={outline}
          strokeWidth={1.4}
        />
      ))}
      {/* 主翼 */}
      <Path
        d={`M${wingX - 16} ${botY - 6} L${wingX + 44} 102 Q${wingX + 50} 106 ${wingX + 42} 106 L${wingX + 6} ${botY - 2} Z`}
        fill={shade}
        stroke={outline}
        strokeWidth={1.2}
      />
      {s.winglet ? (
        <Path
          d={`M${wingX + 40} 102 L${wingX + 52} 88 L${wingX + 56} 90 L${wingX + 46} 104 Z`}
          fill={accent}
        />
      ) : null}
      {/* 发动机 / 螺旋桨 */}
      {s.prop ? (
        <>
          <Ellipse cx={wingX + 18} cy={86} rx={16} ry={6} fill={body} stroke={outline} strokeWidth={1.4} />
          <Line x1={wingX + 2} y1={70} x2={wingX + 2} y2={102} stroke={outline} strokeWidth={3} />
          <Circle cx={wingX + 2} cy={86} r={3.4} fill={accent} />
        </>
      ) : (
        <>
          <Ellipse cx={wingX + 20} cy={88} rx={17} ry={8.5} fill={body} stroke={outline} strokeWidth={1.5} />
          <Ellipse cx={wingX + 6} cy={88} rx={4.5} ry={6.5} fill={glass} />
          {s.engines === 4 ? (
            <>
              <Ellipse cx={wingX + 52} cy={96} rx={13} ry={6.5} fill={body} stroke={outline} strokeWidth={1.4} />
              <Ellipse cx={wingX + 41} cy={96} rx={3.6} ry={5} fill={glass} />
            </>
          ) : null}
        </>
      )}
      {/* 起落架 */}
      <Line x1={x0 + 52} y1={botY} x2={x0 + 52} y2={botY + 12} stroke={outline} strokeWidth={2.4} />
      <Circle cx={x0 + 52} cy={botY + 15} r={4} fill="none" stroke={outline} strokeWidth={2.2} />
      <Line x1={wingX + 16} y1={botY} x2={wingX + 16} y2={botY + 12} stroke={outline} strokeWidth={2.4} />
      <Circle cx={wingX + 16} cy={botY + 15} r={4.6} fill="none" stroke={outline} strokeWidth={2.2} />
      {/* 地面虚线 */}
      <Line x1={6} y1={112} x2={354} y2={112} stroke={accent} strokeWidth={2} strokeDasharray="12 8" opacity={0.8} />
    </Svg>
  );
}
