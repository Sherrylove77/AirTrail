import { StyleSheet, Text, View } from 'react-native';
import { colors, toneColor, type Tone } from '../theme';

export interface TimelineRow {
  key: string;
  label: string;
  time?: string;
  /** 计划时间，显示为删除线 */
  planned?: string;
  note?: string;
  tone?: Tone;
  active?: boolean;
}

export function Timeline({ rows }: { rows: TimelineRow[] }) {
  return (
    <View>
      {rows.map((row, index) => {
        const color = row.tone ? toneColor(row.tone) : colors.textDim;
        const last = index === rows.length - 1;
        return (
          <View key={row.key} style={styles.row}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  { borderColor: color, backgroundColor: row.active ? color : colors.surface },
                ]}
              />
              {!last ? <View style={styles.line} /> : null}
            </View>
            <View style={[styles.body, last ? styles.bodyLast : null]}>
              <View style={styles.head}>
                <Text style={styles.label}>{row.label}</Text>
                <View style={styles.times}>
                  {row.planned ? <Text style={styles.planned}>{row.planned}</Text> : null}
                  {row.time ? (
                    <Text style={[styles.time, row.tone ? { color } : null]}>{row.time}</Text>
                  ) : null}
                </View>
              </View>
              {row.note ? <Text style={styles.note}>{row.note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  rail: { width: 20, alignItems: 'center' },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2.5, marginTop: 4 },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 3 },
  body: { flex: 1, paddingBottom: 18, paddingLeft: 10 },
  bodyLast: { paddingBottom: 0 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: { color: colors.text, fontSize: 15, fontWeight: '700' },
  times: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planned: {
    color: colors.textFaint,
    fontSize: 13,
    textDecorationLine: 'line-through',
  },
  time: { color: colors.text, fontSize: 16, fontWeight: '800' },
  note: { color: colors.textDim, fontSize: 13, marginTop: 3, lineHeight: 18 },
});
