import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { airlineLogoUrl } from '../services/airlines';
import { colors } from '../theme';

/** 航司徽章：优先显示航司 Logo，加载失败回退为 IATA 二字码。 */
export function AirlineBadge({ code, size = 40 }: { code?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const url = airlineLogoUrl(code);
  const radius = Math.round(size * 0.3);
  if (url && !failed) {
    return (
      <View style={[styles.logoBadge, { width: size, height: size, borderRadius: radius }]}>
        <Image
          source={{ uri: url }}
          style={{ width: size - 6, height: size - 6 }}
          resizeMode="contain"
          onError={() => setFailed(true)}
          accessibilityLabel={code ?? undefined}
        />
      </View>
    );
  }
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[styles.text, { fontSize: Math.round(size * 0.34) }]}>{code ?? '··'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logoBadge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: `${colors.accent}44`,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: {
    backgroundColor: colors.surfaceHi,
    borderWidth: 1,
    borderColor: `${colors.accent}44`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.accent, fontWeight: '800', letterSpacing: 0.4 },
});
