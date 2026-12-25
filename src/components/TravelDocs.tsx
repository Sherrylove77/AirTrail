import { Platform, StyleSheet, Text, View } from 'react-native';
import { flagEmoji } from '../services/airports';
import { colors, radius } from '../theme';

export const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

/** 一排国旗圆形徽章，超出部分显示 +N。 */
export function FlagRow({
  countries,
  max = 8,
  itemStyle,
}: {
  countries: string[];
  max?: number;
  itemStyle?: object;
}) {
  const shown = countries.slice(0, max);
  const rest = countries.length - shown.length;
  return (
    <View style={styles.flagRow}>
      {shown.map((code, i) => (
        <View key={`${code}-${i}`} style={[styles.flag, itemStyle]}>
          <Text style={styles.flagText}>{flagEmoji(code)}</Text>
        </View>
      ))}
      {rest > 0 ? (
        <View style={[styles.flag, styles.flagMore, itemStyle]}>
          <Text style={styles.flagMoreText}>+{rest}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** 护照底部的机读区（MRZ）装饰条。 */
export function MrzStrip({ lines }: { lines: string[] }) {
  return (
    <View style={styles.mrz}>
      {lines.map((line, i) => (
        <Text key={i} style={styles.mrzText} numberOfLines={1}>
          {line}
        </Text>
      ))}
    </View>
  );
}

/** 用确定性的条纹模拟登机牌条码。 */
export function Barcode({
  value,
  height = 44,
  color = colors.text,
}: {
  value: string;
  height?: number;
  color?: string;
}) {
  const bars: number[] = [];
  let seed = 7;
  for (let i = 0; i < value.length; i += 1) seed = (seed * 31 + value.charCodeAt(i)) % 9973;
  for (let i = 0; i < 48; i += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483647;
    bars.push(((seed >> 8) % 3) + 1);
  }
  return (
    <View style={[styles.barcode, { height }]}>
      {bars.map((w, i) => (
        <View
          key={i}
          style={{
            width: w,
            height: '100%',
            marginRight: i === bars.length - 1 ? 0 : 1.5,
            backgroundColor: i % 2 === 0 ? color : 'transparent',
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flagRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 8 },
  flag: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceHi,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  flagText: { fontSize: 15 },
  flagMore: { backgroundColor: colors.accent },
  flagMoreText: { color: colors.bgDeep, fontSize: 11, fontWeight: '800' },
  mrz: {
    backgroundColor: colors.bgDeep,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  mrzText: { color: colors.textDim, fontSize: 10, fontFamily: MONO, letterSpacing: 0.5 },
  barcode: { flexDirection: 'row', alignItems: 'flex-end' },
});
