import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

/** 航司徽章：用 IATA 二字码代替 logo。 */
export function AirlineBadge({ code, size = 40 }: { code?: string | null; size?: number }) {
  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: Math.round(size * 0.3) },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.round(size * 0.34) }]}>{code ?? '··'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.surfaceHi,
    borderWidth: 1,
    borderColor: `${colors.accent}44`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.accent, fontWeight: '800', letterSpacing: 0.4 },
});
