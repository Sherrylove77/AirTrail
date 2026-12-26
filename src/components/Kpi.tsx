import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import { Gradient } from './Gradient';
import { kpiValueFontSize } from './kpiLayout';

/** 单个关键指标：大数字 + 标签。 */
export function Kpi({
  value,
  label,
  hint,
  accent,
  gradient,
  onPress,
  flex = 1,
}: {
  value: string;
  label: string;
  hint?: string;
  /** 在一行中的宽度比例（里程卡更宽） */
  flex?: number;
  /** 顶部强调色细条 */
  accent?: string;
  /** 用渐变做底（用于首屏重点指标） */
  gradient?: boolean;
  /** 点进二级详情页 */
  onPress?: () => void;
}) {
  const body = (
    <>
      <Text
        style={[
          styles.value,
          { fontSize: kpiValueFontSize(value), lineHeight: kpiValueFontSize(value) + 6 },
          gradient ? styles.valueOnDark : null,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        maxFontSizeMultiplier={1.25}
      >
        {value}
      </Text>
      <Text
        style={[styles.label, gradient ? styles.labelOnDark : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
        maxFontSizeMultiplier={1.25}
      >
        {label}
      </Text>
      {hint ? (
        <Text
          style={[styles.hint, gradient ? styles.hintOnDark : null]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          maxFontSizeMultiplier={1.25}
        >
          {hint}
        </Text>
      ) : null}
    </>
  );
  const inner = gradient ? (
    <Gradient name="night" style={[styles.kpi, { flex }]}>
      {body}
      {onPress ? <Text style={[styles.chevron, styles.chevronOnDark]}>›</Text> : null}
    </Gradient>
  ) : (
    <View style={[styles.kpi, { flex }]}>
      {accent ? <View style={[styles.bar, { backgroundColor: accent }]} /> : null}
      {body}
      {onPress ? <Text style={styles.chevron}>›</Text> : null}
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.kpiPress, { flex }, pressed ? styles.pressed : null]}
    >
      {inner}
    </Pressable>
  );
}

/** 一行并排的指标容器。 */
export function KpiRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** 排行榜单行：名次 + 名称 + 数值。 */
export function RankBar({
  rank,
  label,
  value,
  ratio,
  color = colors.accent,
  onPress,
}: {
  rank: number;
  label: string;
  value: string;
  /** 0-1，用于条形宽度 */
  ratio: number;
  color?: string;
  onPress?: () => void;
}) {
  const width = `${Math.max(6, Math.min(100, ratio * 100))}%` as const;
  const body = (
    <View style={styles.rank}>
      <Text style={styles.rankNo}>{rank}</Text>
      <View style={styles.rankBody}>
        <View style={styles.rankHead}>
          <Text style={styles.rankLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.rankValue}>{value}</Text>
        </View>
        <View style={styles.rankTrack}>
          <View style={[styles.rankFill, { width, backgroundColor: color }]} />
        </View>
      </View>
      {onPress ? <Text style={styles.rankChevron}>›</Text> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => (pressed ? styles.pressed : null)}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kpiPress: { flex: 1 },
  pressed: { opacity: 0.85 },
  chevron: {
    position: 'absolute',
    bottom: 6,
    right: 8,
    color: colors.textFaint,
    fontSize: 14,
    fontWeight: '800',
  },
  chevronOnDark: { color: 'rgba(255,255,255,0.7)' },
  rankChevron: { color: colors.textFaint, fontSize: 16, fontWeight: '800', marginLeft: 6 },
  kpi: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 10,
    overflow: 'hidden',
    minHeight: 74,
    justifyContent: 'flex-start',
  },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: 2.5 },
  value: { color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: 0, lineHeight: 28, fontVariant: ['tabular-nums'] },
  label: { color: colors.textDim, fontSize: 12, marginTop: 3, lineHeight: 17, paddingRight: 12 },
  hint: { color: colors.textFaint, fontSize: 11, marginTop: 2, lineHeight: 15 },
  /** 深墨绿渐变卡上的浅色文字 */
  valueOnDark: { color: colors.paper },
  labelOnDark: { color: 'rgba(255,255,255,0.78)' },
  hintOnDark: { color: colors.gold },
  row: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  rankNo: {
    color: colors.textFaint,
    fontSize: 13,
    fontWeight: '800',
    width: 16,
    textAlign: 'center',
  },
  rankBody: { flex: 1 },
  rankHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rankLabel: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  rankValue: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  rankTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderSoft,
    marginTop: 6,
    overflow: 'hidden',
  },
  rankFill: { height: 4, borderRadius: 2 },
});
