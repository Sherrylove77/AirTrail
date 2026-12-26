import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { TRAIN_CATEGORY_COLOR, type TrainCategory } from '../services/railStats';

/**
 * 原创列车侧面示意（手绘几何形，不临摹任何车型官方涂装/素材）：
 * 流线车头 + 车窗带 + 车轮，按车型类别着色。收藏页与海报共用。
 */
export function TrainSilhouette({
  category,
  width = 150,
  dark = false,
}: {
  category: TrainCategory;
  width?: number;
  dark?: boolean;
}) {
  const height = width * 0.32;
  const body = TRAIN_CATEGORY_COLOR[category];
  const glass = dark ? '#0E3B2E' : '#F5EFE3';
  const line = dark ? 'rgba(245,239,227,0.55)' : 'rgba(14,59,46,0.45)';
  return (
    <Svg width={width} height={height} viewBox="0 0 300 96">
      {/* 车体：圆头流线 + 平直车身 */}
      <Path
        d="M14 62 L14 34 Q14 24 26 23 L196 20 Q246 20 276 42 Q290 52 288 60 Q286 67 274 67 L26 67 Q14 67 14 62 Z"
        fill={body}
      />
      {/* 车窗带 */}
      <Path
        d="M28 32 L190 29 Q228 29 254 43 L262 48 L28 48 Z"
        fill={glass}
        opacity={0.92}
      />
      {/* 车窗分隔 */}
      {[64, 100, 136, 172, 208].map((x) => (
        <Line key={x} x1={x} y1={30} x2={x} y2={48} stroke={body} strokeWidth={4} />
      ))}
      {/* 腰线 */}
      <Rect x={14} y={56} width={262} height={4} fill="#C9A45C" opacity={0.9} />
      {/* 车门 */}
      <Rect x={40} y={30} width={14} height={37} rx={3} fill="none" stroke={line} strokeWidth={2} />
      {/* 转向架与车轮 */}
      <Rect x={44} y={70} width={52} height={8} rx={4} fill={line} />
      <Rect x={204} y={70} width={52} height={8} rx={4} fill={line} />
      {[56, 84, 216, 244].map((cx) => (
        <Circle key={cx} cx={cx} cy={84} r={7} fill="none" stroke={line} strokeWidth={3} />
      ))}
      {/* 轨道 */}
      <Line x1={4} y1={93} x2={296} y2={93} stroke="#C9A45C" strokeWidth={2.5} strokeDasharray="10 7" />
    </Svg>
  );
}
