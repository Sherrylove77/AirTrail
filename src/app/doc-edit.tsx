import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CountryPicker } from '../components/CountryPicker';
import { DatePicker } from '../components/DatePicker';
import { Chips } from '../components/Section';
import { checkPassport, checkVisa } from '../services/docCompliance';
import { useApp } from '../state/AppContext';
import { colors, radius } from '../theme';
import type { VisaDoc } from '../types';

const ENTRY_OPTIONS: { label: string; value: NonNullable<VisaDoc['entries']> }[] = [
  { label: '单次', value: 'SINGLE' },
  { label: '两次', value: 'DOUBLE' },
  { label: '多次', value: 'MULTIPLE' },
];

const CATEGORY_OPTIONS = ['旅游', '商务', '留学', '工作', '探亲', '过境', '其他'].map((label) => ({
  label,
  value: label,
}));

function todayKey(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function DateField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <View style={styles.dateField}>
        <Pressable onPress={() => setOpen(true)} style={styles.dateFieldMain}>
          <Ionicons name="calendar-outline" size={16} color={colors.textFaint} />
          <Text style={[styles.dateFieldText, value ? null : styles.datePlaceholder]}>
            {value || placeholder}
          </Text>
        </Pressable>
        {value ? (
          <Pressable onPress={() => onChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={17} color={colors.textFaint} />
          </Pressable>
        ) : null}
      </View>
      <DatePicker
        visible={open}
        value={value || todayKey()}
        onSelect={(d) => {
          onChange(d);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** 新增/编辑护照或签证的独立界面（params: tab=passport|visa, id 可选）。 */
export default function DocEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; id?: string }>();
  const tab = params.tab === 'visa' ? 'visa' : 'passport';
  const editingId = params.id ?? null;
  const { passports, visas, settings, addPassport, updatePassport, addVisa, updateVisa } = useApp();

  const existingPassport = editingId ? passports.find((p) => p.id === editingId) : undefined;
  const existingVisa = editingId ? visas.find((v) => v.id === editingId) : undefined;

  const [country, setCountry] = useState(
    existingPassport?.country ?? existingVisa?.country ?? '',
  );
  const [kind, setKind] = useState<'passport' | 'id'>(existingPassport?.kind ?? 'passport');
  const [holder, setHolder] = useState(existingPassport?.holderName ?? '');
  const [number, setNumber] = useState(existingPassport?.number ?? existingVisa?.number ?? '');
  const [place, setPlace] = useState(existingPassport?.placeOfIssue ?? '');
  const [validUntil, setValidUntil] = useState(existingPassport?.validUntil ?? '');
  const initialCategory = existingVisa?.category ?? '';
  const [category, setCategory] = useState(
    CATEGORY_OPTIONS.some((o) => o.value === initialCategory)
      ? initialCategory
      : initialCategory
        ? '其他'
        : '',
  );
  const [categoryCustom, setCategoryCustom] = useState(
    CATEGORY_OPTIONS.some((o) => o.value === initialCategory) ? '' : initialCategory,
  );
  const [entries, setEntries] = useState<NonNullable<VisaDoc['entries']>>(
    existingVisa?.entries ?? 'SINGLE',
  );
  const [issueDate, setIssueDate] = useState(existingVisa?.issueDate ?? '');
  const [expiryDate, setExpiryDate] = useState(existingVisa?.expiryDate ?? '');
  const [note, setNote] = useState(existingVisa?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [ackedWarnings, setAckedWarnings] = useState<string | null>(null);

  const formIssues = useMemo(
    () =>
      tab === 'passport'
        ? checkPassport({
            country,
            kind,
            holderName: holder.trim() || undefined,
            number: number.trim() || undefined,
            placeOfIssue: place.trim() || undefined,
            validUntil: validUntil.trim() || undefined,
          })
        : checkVisa({
            country,
            kind: 'visa',
            category:
              (category === '其他' ? categoryCustom.trim() : category.trim()) || undefined,
            entries,
            number: number.trim() || undefined,
            issueDate: issueDate.trim() || undefined,
            expiryDate: expiryDate.trim() || undefined,
            note: note.trim() || undefined,
          }),
    [tab, country, kind, holder, number, place, validUntil, category, categoryCustom, entries, issueDate, expiryDate, note],
  );
  const formErrors = formIssues.filter((i) => i.level === 'error');
  const formWarnings = formIssues.filter((i) => i.level === 'warning');
  const warningsKey = formWarnings.map((i) => i.message).join('|');

  async function onSave() {
    if (formErrors.length > 0) {
      setError(`合规筛查未通过：${formErrors[0].message}`);
      return;
    }
    if (formWarnings.length > 0 && ackedWarnings !== warningsKey) {
      setAckedWarnings(warningsKey);
      setError('合规筛查有提醒（见下方），确认无误后再次点保存');
      return;
    }
    if (tab === 'passport') {
      const doc = {
        country,
        kind,
        holderName: holder.trim() || settings.travelerName.trim() || undefined,
        number: number.trim() || undefined,
        placeOfIssue: place.trim() || undefined,
        validUntil: validUntil.trim() || undefined,
      };
      if (editingId) await updatePassport(editingId, doc);
      else await addPassport(doc);
    } else {
      const doc = {
        country,
        kind: 'visa' as const,
        category:
          (category === '其他' ? categoryCustom.trim() : category.trim()) || undefined,
        entries,
        number: number.trim() || undefined,
        issueDate: issueDate.trim() || undefined,
        expiryDate: expiryDate.trim() || undefined,
        note: note.trim() || holder.trim() || settings.travelerName.trim() || undefined,
      };
      if (editingId) await updateVisa(editingId, doc);
      else await addVisa(doc);
    }
    router.back();
  }

  const title = editingId
    ? tab === 'passport'
      ? '编辑护照'
      : '编辑签证'
    : tab === 'passport'
      ? '添加护照'
      : '添加签证';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.formLabel}>国家 / 地区</Text>
        <CountryPicker value={country} onChange={setCountry} />

        {tab === 'passport' ? (
          <>
            <Text style={styles.formLabel}>证件类型</Text>
            <Chips
              options={[
                { label: '护照', value: 'passport' as const },
                { label: '身份证件', value: 'id' as const },
              ]}
              value={kind}
              onChange={setKind}
            />
            <Text style={styles.formLabel}>持照人（留空用设置里的姓名）</Text>
            <TextInput
              value={holder}
              onChangeText={setHolder}
              placeholder={settings.travelerName || 'ZHANG SAN'}
              placeholderTextColor={colors.textFaint}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Text style={styles.formLabel}>护照号</Text>
            <TextInput
              value={number}
              onChangeText={setNumber}
              placeholder="E12345678"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Text style={styles.formLabel}>签发地</Text>
            <TextInput
              value={place}
              onChangeText={setPlace}
              placeholder="Shanghai"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
            />
            <Text style={styles.formLabel}>有效期至</Text>
            <DateField value={validUntil} onChange={setValidUntil} placeholder="选择日期" />
          </>
        ) : (
          <>
            <Text style={styles.formLabel}>签证类别</Text>
            <Chips options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
            {category === '其他' ? (
              <TextInput
                value={categoryCustom}
                onChangeText={setCategoryCustom}
                placeholder="填写类别，如 F1"
                placeholderTextColor={colors.textFaint}
                style={[styles.input, styles.customInput]}
              />
            ) : null}
            <Text style={styles.formLabel}>入境次数</Text>
            <Chips options={ENTRY_OPTIONS} value={entries} onChange={setEntries} />
            <Text style={styles.formLabel}>签证号</Text>
            <TextInput
              value={number}
              onChangeText={setNumber}
              placeholder="202691F15671"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Text style={styles.formLabel}>签发日期</Text>
            <DateField value={issueDate} onChange={setIssueDate} placeholder="选择日期" />
            <Text style={styles.formLabel}>有效期至</Text>
            <DateField value={expiryDate} onChange={setExpiryDate} placeholder="选择日期" />
            <Text style={styles.formLabel}>备注 / 持照人</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="留空用设置里的姓名"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
            />
          </>
        )}

        {formIssues.length > 0 ? (
          <View style={styles.issues}>
            <Text style={styles.issuesTitle}>合规筛查</Text>
            {formIssues.map((issue, i) => (
              <Text
                key={`${issue.field}-${i}`}
                style={issue.level === 'error' ? styles.issueError : styles.issueWarning}
              >
                {issue.level === 'error' ? '✕' : '⚠'} {issue.message}
              </Text>
            ))}
          </View>
        ) : (
          <Text style={styles.compliant}>✓ 合规筛查通过</Text>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable onPress={() => void onSave()} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>
            {formWarnings.length > 0 && ackedWarnings === warningsKey
              ? '确认提醒，仍要保存'
              : editingId
                ? '保存修改'
                : '保存到本机'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', padding: 20, paddingBottom: 40 },
  formLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 15,
  },
  customInput: { marginTop: 8 },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dateFieldMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateFieldText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  datePlaceholder: { color: colors.textFaint, fontWeight: '400' },
  issues: {
    marginTop: 16,
    padding: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 5,
  },
  issuesTitle: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  issueError: { color: colors.bad, fontSize: 13, lineHeight: 18 },
  issueWarning: { color: colors.warn, fontSize: 13, lineHeight: 18 },
  compliant: { color: colors.ok, fontSize: 13, fontWeight: '700', marginTop: 16 },
  error: { color: colors.bad, fontSize: 12, marginTop: 10 },
  saveBtn: {
    marginTop: 16,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: colors.bgDeep, fontSize: 15, fontWeight: '800' },
});
