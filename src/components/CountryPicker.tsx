import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { allCountryCodes, countryName, flagEmoji } from '../services/airports';
import { colors, radius } from '../theme';

/** 国家/地区选择器：点选打开可搜索列表（国旗 + 中文名 + 代码）。 */
export function CountryPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const codes = useMemo(() => allCountryCodes(), []);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return codes;
    return codes.filter(
      (c) => c.toLowerCase().includes(q) || countryName(c).includes(query.trim()),
    );
  }, [codes, query]);

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={styles.field}>
        <Text style={styles.flag}>{value ? flagEmoji(value) : '🏳️'}</Text>
        <Text style={[styles.fieldText, value ? null : styles.placeholder]} numberOfLines={1}>
          {value ? `${countryName(value)}（${value}）` : '选择国家 / 地区'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textFaint} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modal}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>选择国家 / 地区</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="搜索国家名或代码，如 日本 / JP"
            placeholderTextColor={colors.textFaint}
            style={styles.search}
            autoFocus
          />
          <FlatList
            data={shown}
            keyExtractor={(c) => c}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  onChange(item);
                  setOpen(false);
                  setQuery('');
                }}
                style={[styles.row, item === value ? styles.rowActive : null]}
              >
                <Text style={styles.flag}>{flagEmoji(item)}</Text>
                <Text style={styles.rowName}>{countryName(item)}</Text>
                <Text style={styles.rowCode}>{item}</Text>
                {item === value ? (
                  <Ionicons name="checkmark" size={18} color={colors.accent} />
                ) : null}
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.empty}>没有匹配的国家 / 地区</Text>}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  flag: { fontSize: 20 },
  fieldText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  placeholder: { color: colors.textFaint, fontWeight: '400' },
  modal: { flex: 1, backgroundColor: colors.bg, paddingTop: 56, paddingHorizontal: 20 },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { color: colors.text, fontSize: 19, fontWeight: '800' },
  search: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 15,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  rowActive: { backgroundColor: colors.surfaceAlt },
  rowName: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  rowCode: { color: colors.textFaint, fontSize: 13, fontWeight: '700' },
  empty: { color: colors.textFaint, fontSize: 14, textAlign: 'center', marginTop: 32 },
});
