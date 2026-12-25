import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from '../theme';

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** 环形占比图：用 stroke-dasharray 画出各段弧线，中心可叠标题。 */
export function Donut({
  slices,
  size = 176,
  thickness = 22,
  children,
}: {
  slices: DonutSlice[];
  size?: number;
  thickness?: number;
  children?: ReactNode;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;

  const arcs: { key: string; color: string; len: number; offset: number }[] = [];
  let offset = 0;
  for (const s of slices) {
    const len = total > 0 ? (s.value / total) * circumference : 0;
    arcs.push({ key: s.key, color: s.color, len, offset });
    offset += len;
  }

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={c}
          cy={c}
          r={r}
          stroke={colors.borderSoft}
          strokeWidth={thickness}
          fill="none"
        />
        {arcs.map((a) => (
          <Circle
            key={a.key}
            cx={c}
            cy={c}
            r={r}
            stroke={a.color}
            strokeWidth={thickness}
            fill="none"
            strokeDasharray={[Math.max(0, a.len - 1.5), circumference - Math.max(0, a.len - 1.5)]}
            strokeDashoffset={-a.offset}
            strokeLinecap="butt"
            transform={`rotate(-90 ${c} ${c})`}
          />
        ))}
      </Svg>
      {children ? <View style={styles.center}>{children}</View> : null}
    </View>
  );
}

/** 环形图旁边的图例，与 Donut 配合使用。 */
export function DonutLegend({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0) || 1;
  return (
    <View style={styles.legend}>
      {slices.map((s) => (
        <View key={s.key} style={styles.legendRow}>
          <View style={[styles.dot, { backgroundColor: s.color }]} />
          <Text style={styles.legendLabel} numberOfLines={1}>
            {s.label}
          </Text>
          <Text style={styles.legendValue}>{Math.round((s.value / total) * 100)}%</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: { flex: 1, gap: 8, justifyContent: 'center' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { color: colors.text, fontSize: 13, fontWeight: '600', flex: 1 },
  legendValue: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
});
