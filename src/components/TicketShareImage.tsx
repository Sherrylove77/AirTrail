import { forwardRef } from 'react';
import Svg, { Circle, Image as SvgImage, Line, Rect, Text as SvgText } from 'react-native-svg';
import {
  kindLabel,
  maskSecret,
  templateFor,
  type TicketStub,
} from '../services/ticketStubs';
import { formatDateLabel } from '../services/time';

export type ShareRatio = '3:4' | '1:1';

export const SHARE_SIZES: Record<ShareRatio, { w: number; h: number }> = {
  '3:4': { w: 900, h: 1200 },
  '1:1': { w: 1080, h: 1080 },
};

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * 分享图：用已在包内的 react-native-svg 渲染，ref.toDataURL 出 PNG，
 * 无需新增原生模块（可纯热更新）。敏感编号打码，带纪念标注。
 * photoDataUri 为 base64 data URI（调用方读入），无照片时用模板底色。
 */
export const TicketShareImage = forwardRef<
  Svg,
  { stub: TicketStub; ratio: ShareRatio; width: number; photoDataUri?: string | null }
>(function TicketShareImage({ stub, ratio, width, photoDataUri }, ref) {
  const { w, h } = SHARE_SIZES[ratio];
  const height = (width * h) / w;
  const t = templateFor(stub);
  const route =
    stub.from || stub.to
      ? `${stub.from ?? ''}${stub.from && stub.to ? ' → ' : ''}${stub.to ?? ''}`
      : null;
  const rows: [string, string][] = [
    ['日期', `${formatDateLabel(stub.date)}${stub.time ? ` ${stub.time}` : ''}`],
    ...(stub.venue ? [['场馆', stub.venue] as [string, string]] : []),
    ...(stub.seat ? [['座位', stub.seat] as [string, string]] : []),
    ...(stub.price ? [['票价', stub.price] as [string, string]] : []),
    ...(stub.companions ? [['同行', stub.companions] as [string, string]] : []),
    ...(stub.secretCode ? [['编号', maskSecret(stub.secretCode) ?? ''] as [string, string]] : []),
  ];
  const cardX = 70;
  const cardY = ratio === '3:4' ? 210 : 150;
  const cardW = w - cardX * 2;
  const cardH = h - cardY - 190;
  const innerX = cardX + 56;
  let y = cardY + 96;

  return (
    <Svg ref={ref} width={width} height={height} viewBox={`0 0 ${w} ${h}`}>
      <Rect x={0} y={0} width={w} height={h} fill={t.bgAlt} />
      {photoDataUri ? (
        <>
          <SvgImage
            x={0}
            y={0}
            width={w}
            height={h}
            href={photoDataUri}
            preserveAspectRatio="xMidYMid slice"
          />
          <Rect x={0} y={0} width={w} height={h} fill="rgba(8,20,16,0.45)" />
        </>
      ) : null}
      <SvgText x={cardX} y={cardY - 64} fontSize={30} fontWeight="700" fill={t.accent} letterSpacing={4}>
        AIRTRAIL 票根册
      </SvgText>
      <Rect x={cardX} y={cardY} width={cardW} height={cardH} rx={36} fill={t.bg} fillOpacity={photoDataUri ? 0.88 : 1} />
      <Rect x={cardX} y={cardY} width={cardW} height={10} fill={t.accent} />
      <SvgText x={innerX} y={y} fontSize={27} fontWeight="800" fill={t.accent} letterSpacing={3}>
        {kindLabel(stub.kind)}
      </SvgText>
      <SvgText x={cardX + cardW - 56} y={y} fontSize={27} fontWeight="700" fill={t.dim} textAnchor="end">
        {stub.date.replace(/-/g, '.')}
      </SvgText>
      <SvgText x={innerX} y={(y += 92)} fontSize={64} fontWeight="800" fill={t.text}>
        {clip(stub.title, 16)}
      </SvgText>
      {stub.subtitle ? (
        <SvgText x={innerX} y={(y += 58)} fontSize={34} fontWeight="600" fill={t.dim}>
          {clip(stub.subtitle, 30)}
        </SvgText>
      ) : null}
      {route && route !== stub.title ? (
        <SvgText x={innerX} y={(y += 64)} fontSize={40} fontWeight="700" fill={t.text}>
          {clip(route, 26)}
        </SvgText>
      ) : null}
      <Line
        x1={innerX}
        y1={(y += 56)}
        x2={cardX + cardW - 56}
        y2={y}
        stroke={t.line}
        strokeWidth={2}
        strokeDasharray="10 8"
      />
      {rows.map(([label, value]) => (
        <SvgText key={label} x={innerX} y={(y += 62)} fontSize={33} fill={t.dim}>
          {`${label}  `}
          <SvgText fontWeight="700" fill={t.text}>
            {clip(value, 24)}
          </SvgText>
        </SvgText>
      ))}
      {stub.memory ? (
        <SvgText x={innerX} y={(y += 84)} fontSize={36} fontWeight="600" fill={t.text}>
          {clip(`「${stub.memory}」`, 24)}
        </SvgText>
      ) : null}
      <Circle cx={cardX} cy={cardY + cardH - 120} r={22} fill={t.bgAlt} />
      <Circle cx={cardX + cardW} cy={cardY + cardH - 120} r={22} fill={t.bgAlt} />
      <Line
        x1={innerX}
        y1={cardY + cardH - 120}
        x2={cardX + cardW - 56}
        y2={cardY + cardH - 120}
        stroke={t.line}
        strokeWidth={2}
        strokeDasharray="10 8"
      />
      <SvgText
        x={w / 2}
        y={h - 96}
        fontSize={32}
        fontWeight="700"
        fill={photoDataUri ? '#F5EFE3' : t.dim}
        textAnchor="middle"
        letterSpacing={2}
      >
        纪念票根 · 不可乘车/入场
      </SvgText>
      <SvgText
        x={w / 2}
        y={h - 48}
        fontSize={24}
        fill={photoDataUri ? 'rgba(245,239,227,0.75)' : t.dim}
        textAnchor="middle"
        letterSpacing={3}
      >
        让每一次出行都有迹可循
      </SvgText>
    </Svg>
  );
});
