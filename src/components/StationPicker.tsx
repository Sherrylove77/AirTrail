import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchStations } from '../services/stations';
import { colors, radius } from '../theme';

/**
 * 动车站选择输入框：输站名 / 拼音 / 首字母（如 shhq）下拉点选，
 * 查不到可手动输入兜底。下拉全宽、站名完整显示不截断。
 *
 * 点选可靠性（2026-12-26 真机反馈修复）：旧实现只用 onPress +
 * onBlur 立即关闭下拉，第一下点击先触发失焦收键盘，下拉被卸载，
 * onPress 来不及触发 → 选项点不上。现在三重保险：
 * 1) 选项用 onPressIn 选中（手指落下即生效，早于失焦卸载）；
 * 2) onBlur 延迟关闭，给点选留出窗口；
 * 3) 外层 ScrollView 设 keyboardShouldPersistTaps="handled"。
 */
export function StationPickerField({
  label,
  value,
  onChange,
  placeholder,
  frequentNames,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  frequentNames: string[];
}) {
  const [editing, setEditing] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  const results = useMemo(
    () => (editing ? searchStations(value, { frequentNames }) : []),
    [editing, value, frequentNames],
  );
  const shown = results.filter((s) => s.name !== value.trim());

  function cancelBlurClose() {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => {
          cancelBlurClose();
          setEditing(true);
        }}
        onBlur={() => {
          cancelBlurClose();
          blurTimer.current = setTimeout(() => setEditing(false), 250);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        autoCorrect={false}
        style={styles.input}
      />
      {shown.length > 0 ? (
        <View style={styles.dropdown}>
          {shown.map((station) => (
            <Pressable
              key={`${station.name}-${station.telecode}`}
              onPressIn={() => {
                cancelBlurClose();
                onChange(station.name);
                setEditing(false);
              }}
              style={({ pressed }) => [styles.option, pressed ? styles.optionPressed : null]}
            >
              <Ionicons name="train-outline" size={16} color={colors.accentTeal} />
              <View style={styles.optionMain}>
                <Text style={styles.optionName}>{station.name}</Text>
                <Text style={styles.optionSub}>
                  {station.city} · {station.pinyin}
                </Text>
              </View>
              <Text style={styles.optionCode}>{station.telecode}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  dropdown: {
    marginTop: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  optionPressed: { backgroundColor: colors.surfaceAlt },
  optionMain: { flex: 1, minWidth: 0 },
  optionName: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  optionSub: { color: colors.textFaint, fontSize: 12, marginTop: 2, lineHeight: 16 },
  optionCode: { color: colors.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
});
