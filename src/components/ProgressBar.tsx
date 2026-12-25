import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { clamp01 } from '../services/geo';
import { colors, radius } from '../theme';
import { Gradient } from './Gradient';

/** 航线进度条：渐变填充 + 飞机标记。 */
export function ProgressBar({ progress }: { progress: number }) {
  const p = clamp01(progress);
  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        <Gradient
          name="sunset"
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.fill, { width: `${p * 100}%` }]}
        />
      </View>
      <View style={[styles.knob, { left: `${p * 100}%` }]}>
        <Ionicons name="airplane" size={11} color={colors.bgDeep} style={styles.plane} />
      </View>
    </View>
  );
}

export function CountdownBanner({ text, tone }: { text: string; tone: string }) {
  return (
    <View style={[styles.banner, { borderColor: `${tone}55`, backgroundColor: `${tone}14` }]}>
      <Text style={[styles.bannerText, { color: tone }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 18, justifyContent: 'center', marginTop: 12 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: { height: 5, borderRadius: 3 },
  knob: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  plane: { transform: [{ rotate: '90deg' }] },
  banner: {
    marginTop: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  bannerText: { fontSize: 14, fontWeight: '800' },
});
