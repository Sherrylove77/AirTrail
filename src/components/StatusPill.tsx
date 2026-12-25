import { StyleSheet, Text, View } from 'react-native';
import type { StatusInfo } from '../services/flightModel';
import { radius, toneColor } from '../theme';

export function StatusPill({ info, size = 'md' }: { info: StatusInfo; size?: 'sm' | 'md' }) {
  const color = toneColor(info.tone);
  const small = size === 'sm';
  return (
    <View
      style={[
        styles.pill,
        small ? styles.pillSm : null,
        { backgroundColor: `${color}14`, borderColor: color },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, small ? styles.textSm : null, { color }]} numberOfLines={1}>
        {info.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    flexShrink: 0,
  },
  pillSm: { paddingHorizontal: 8, paddingVertical: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  textSm: { fontSize: 11 },
});
