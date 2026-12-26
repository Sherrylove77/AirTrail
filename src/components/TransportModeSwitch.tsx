import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TransportMode } from '../types';
import { colors, radius } from '../theme';

const OPTIONS: { value: TransportMode; label: string; icon: 'airplane' | 'train' }[] = [
  { value: 'flight', label: '飞行', icon: 'airplane' },
  { value: 'rail', label: '铁路', icon: 'train' },
];

/**
 * 飞行 / 铁路大切换：足迹页与地图页共用，模式存 Settings 记住选择。
 * 深绿底 + 鎏金选中，与品牌出发牌同族；大字号下单行不截断。
 */
export function TransportModeSwitch({
  value,
  onChange,
}: {
  value: TransportMode;
  onChange: (mode: TransportMode) => void;
}) {
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.btn,
              active ? styles.btnActive : null,
              pressed ? styles.pressed : null,
            ]}
          >
            <Ionicons
              name={opt.icon}
              size={17}
              color={active ? colors.primary : 'rgba(245,239,227,0.75)'}
            />
            <Text
              style={[styles.text, active ? styles.textActive : null]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.55)',
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  btnActive: { backgroundColor: colors.gold },
  pressed: { opacity: 0.85 },
  text: { color: 'rgba(245,239,227,0.85)', fontSize: 16, fontWeight: '800', letterSpacing: 2 },
  textActive: { color: colors.primary },
});
