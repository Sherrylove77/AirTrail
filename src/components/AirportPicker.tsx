import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  airportZhName,
  countryName,
  flagEmoji,
  getAirport,
  searchAirports,
} from '../services/airports';
import { colors, radius } from '../theme';

/**
 * 机场选择输入框：可直接输三字代码（如 HKG），也可输机场/城市名
 * 中英文模糊查询，下拉候选点选。value 为已选三字码（未选为空）。
 */
export function AirportPickerField({
  label,
  value,
  onSelect,
  frequentCodes,
  placeholder,
}: {
  label: string;
  value: string;
  onSelect: (code: string) => void;
  frequentCodes?: string[];
  placeholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  function cancelBlurClose() {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
  }

  const selectedLabel = useMemo(() => {
    if (!value) return '';
    const airport = getAirport(value);
    const zh = airportZhName(value);
    const name = zh ?? airport?.city ?? airport?.name ?? '';
    return name ? `${value} ${name}` : value;
  }, [value]);

  const results = useMemo(
    () => (editing ? searchAirports(query, { frequentCodes }) : []),
    [editing, query, frequentCodes],
  );
  const showDropdown =
    editing && results.length > 0 && !(results.length === 1 && results[0].airport.iata === value && query.trim().toUpperCase() === value);

  function onChangeText(text: string) {
    setQuery(text);
    const code = text.trim().toUpperCase();
    // 直接输满三字代码且机场库收录：立即选中（快捷选择）
    if (/^[A-Z]{3}$/.test(code) && getAirport(code)?.name) {
      onSelect(code);
    } else if (value) {
      onSelect('');
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={editing ? query : selectedLabel}
        onChangeText={onChangeText}
        onFocus={() => {
          cancelBlurClose();
          setEditing(true);
          setQuery(value);
        }}
        onBlur={() => {
          // 延迟关闭：给下拉点选留窗口，避免失焦先卸载选项导致点不上
          cancelBlurClose();
          blurTimer.current = setTimeout(() => setEditing(false), 250);
        }}
        placeholder={placeholder ?? '三字码或城市名，如 HKG / 香港'}
        placeholderTextColor={colors.textFaint}
        autoCapitalize="characters"
        autoCorrect={false}
        style={styles.input}
      />
      {showDropdown ? (
        <View style={styles.dropdown}>
          {results.map(({ airport, zh }) => (
            <Pressable
              key={airport.iata}
              onPressIn={() => {
                cancelBlurClose();
                onSelect(airport.iata);
                setQuery(airport.iata);
                setEditing(false);
              }}
              style={({ pressed }) => [styles.option, pressed ? styles.optionPressed : null]}
            >
              <Text style={styles.optionCode}>{airport.iata}</Text>
              <View style={styles.optionMain}>
                <Text style={styles.optionName}>
                  {zh ?? airport.city ?? airport.name ?? airport.iata}
                </Text>
                <Text style={styles.optionSub}>
                  {[airport.city, airport.name].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text style={styles.optionCountry}>
                {flagEmoji(airport.country)} {countryName(airport.country)}
              </Text>
              {airport.iata === value ? (
                <Ionicons name="checkmark" size={16} color={colors.ok} />
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16, zIndex: 2 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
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
  optionCode: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
    minWidth: 44,
  },
  optionMain: { flex: 1, minWidth: 0 },
  optionName: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  optionSub: { color: colors.textFaint, fontSize: 12, marginTop: 2, lineHeight: 16 },
  optionCountry: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
});
