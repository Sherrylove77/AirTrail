import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { TRAIN_CATEGORY_COLOR, type TrainCategory } from '../services/railStats';

/**
 * 原创列车侧面示意（手绘几何形，不临摹任何车型官方涂装/素材）：
 * 按车型家族参数化——复兴号长尖头、和谐号圆钝头、CRH2 鸭嘴、
 * CR200J 机车牵引、普速方头绿皮；车窗带/色带/受电弓随类别变化。
 * 列车收藏、动车详情、海报共用。
 */

type Nose = 'long' | 'round' | 'duck' | 'loco' | 'box';

function noseOf(model: string | undefined, category: TrainCategory): Nose {
  const m = (model ?? '').toUpperCase().replace(/[\s-]/g, '');
  if (/^CR200/.test(m)) return 'loco';
  if (/^CR[43]00/.test(m)) return 'long';
  if (/^CRH2/.test(m)) return 'duck';
  if (/^CRH/.test(m)) return 'round';
  if (category === 'conventional') return 'box';
  if (category === 'fuxing') return 'long';
  return 'round';
}

const STRIPE: Record<TrainCategory, string> = {
  fuxing: '#B4653F',
  hexie: '#4E7D74',
  intercity: '#7FA8A0',
  conventional: '#C9A45C',
  unknown: '#9C752F',
};

export function TrainSilhouette({
  category,
  model,
  width = 150,
  dark = false,
}: {
  category: TrainCategory;
  model?: string;
  width?: number;
  dark?: boolean;
}) {
  const height = width * 0.32;
  const nose = noseOf(model, category);
  const body = category === 'conventional' ? '#2E5E4E' : dark ? '#F5EFE3' : '#FFFDF7';
  const glass = dark ? '#0E3B2E' : '#2E5E4E';
  const line = dark ? 'rgba(245,239,227,0.55)' : 'rgba(14,59,46,0.45)';
  const stripe = STRIPE[category];
  const accent = TRAIN_CATEGORY_COLOR[category];

  const headPath =
    nose === 'long'
      ? 'M14 62 L14 32 Q14 22 28 22 L210 20 Q262 22 284 48 Q290 56 282 62 Q276 67 262 67 L28 67 Q14 67 14 62 Z'
      : nose === 'duck'
        ? 'M14 62 L14 32 Q14 22 28 22 L224 20 Q258 20 278 38 Q292 50 284 60 Q278 67 262 67 L28 67 Q14 67 14 62 Z'
        : nose === 'box'
          ? 'M14 62 L14 28 Q14 22 22 22 L268 22 Q282 22 282 34 L282 60 Q282 67 272 67 L24 67 Q14 67 14 62 Z'
          : nose === 'loco'
            ? 'M14 62 L14 30 Q14 22 26 22 L196 22 L196 67 L26 67 Q14 67 14 62 Z'
            : 'M14 62 L14 32 Q14 22 28 22 L226 20 Q264 20 280 40 Q288 52 282 61 Q276 67 260 67 L28 67 Q14 67 14 62 Z';

  const windowEnd = nose === 'loco' ? 188 : nose === 'long' ? 238 : 250;

  return (
    <Svg width={width} height={height} viewBox="0 0 300 96">
      {nose !== 'box' ? (
        <Path
          d="M118 20 L132 8 L146 20 M124 8 L140 8"
          fill="none"
          stroke={line}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      ) : null}
      <Path d={headPath} fill={body} stroke={line} strokeWidth={1.6} />
      {nose === 'loco' ? (
        <>
          <Path
            d="M204 62 L204 34 Q204 26 214 25 L252 24 Q276 24 286 44 Q290 54 284 61 Q278 67 264 67 L214 67 Q204 67 204 62 Z"
            fill={body}
            stroke={line}
            strokeWidth={1.6}
          />
          <Rect x={196} y={40} width={8} height={20} fill={line} />
          <Path d="M258 32 Q272 34 280 46 L258 46 Z" fill={glass} />
        </>
      ) : null}
      <Path
        d={`M28 31 L${windowEnd} 29 Q${windowEnd + 16} 30 ${windowEnd + 24} 40 L${windowEnd + 26} 46 L28 46 Z`}
        fill={glass}
        opacity={0.92}
      />
      {[62, 96, 130, 164, 198]
        .filter((x) => x < windowEnd)
        .map((x) => (
          <Line key={x} x1={x} y1={29} x2={x} y2={46} stroke={body} strokeWidth={4} />
        ))}
      <Rect x={14} y={54} width={nose === 'loco' ? 182 : 258} height={5} fill={stripe} />
      <Rect x={14} y={61} width={nose === 'loco' ? 182 : 258} height={2.4} fill={accent} opacity={0.75} />
      {[38, 176]
        .filter((x) => x < windowEnd - 10)
        .map((x) => (
          <Rect
            key={x}
            x={x}
            y={29}
            width={13}
            height={38}
            rx={3}
            fill="none"
            stroke={line}
            strokeWidth={1.8}
          />
        ))}
      <Rect x={42} y={70} width={52} height={8} rx={4} fill={line} />
      <Rect x={202} y={70} width={52} height={8} rx={4} fill={line} />
      {[54, 82, 214, 242].map((cx) => (
        <Circle key={cx} cx={cx} cy={84} r={7} fill="none" stroke={line} strokeWidth={3} />
      ))}
      <Line x1={4} y1={93} x2={296} y2={93} stroke="#C9A45C" strokeWidth={2.5} strokeDasharray="10 7" />
    </Svg>
  );
}
