import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CountryPicker } from '../components/CountryPicker';
import { DatePicker } from '../components/DatePicker';
import { Chips } from '../components/Section';
import { MrzStrip } from '../components/TravelDocs';
import { countryName, flagEmoji } from '../services/airports';
import { checkPassport, checkVisa, docStatusHint } from '../services/docCompliance';
import { useApp } from '../state/AppContext';
import { colors, radius } from '../theme';
import type { PassportDoc, VisaDoc } from '../types';

type Tab = 'passport' | 'visa';

const ENTRY_OPTIONS: { label: string; value: NonNullable<VisaDoc['entries']> }[] = [
  { label: '单次', value: 'SINGLE' },
  { label: '两次', value: 'DOUBLE' },
  { label: '多次', value: 'MULTIPLE' },
];

const CATEGORY_OPTIONS = ['旅游', '商务', '留学', '工作', '探亲', '过境', '其他'].map((label) => ({
  label,
  value: label,
}));

function mrzHolder(name: string): string {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .replace(/ +/g, '<');
  return cleaned || 'TRAVELER';
}

function normalizeCountry(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
}

function isDate(input: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(input.trim());
}

function todayKey(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 日期选择字段：点选打开日历，可清除。 */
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

/** 圆形签证章，纯装饰。 */
function Stamp({ text, tone }: { text: string; tone: string }) {
  return (
    <View style={[styles.stamp, { borderColor: tone }]}>
      <Text style={[styles.stampTop, { color: tone }]}>VISA</Text>
      <Text style={[styles.stampText, { color: tone }]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function PassportCard({ doc }: { doc: PassportDoc }) {
  return (
    <LinearGradient
      colors={['#17493A', '#0C2B22']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.passport}
    >
      <View style={styles.passportTop}>
        <Text style={styles.passportFlag}>{flagEmoji(doc.country)}</Text>
        <Ionicons name="globe-outline" size={20} color="#E8C87A" />
      </View>
      <Text style={styles.passportCountry} numberOfLines={1}>
        {countryName(doc.country) || doc.country}
      </Text>
      <Text style={styles.passportWord}>{doc.kind === 'id' ? 'IDENTITY' : 'PASSPORT'}</Text>
      {doc.number || doc.placeOfIssue ? (
        <Text style={styles.passportMeta} numberOfLines={1}>
          {[doc.number, doc.placeOfIssue].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      <View style={styles.passportFoot}>
        <View>
          <Text style={styles.passportFootLabel}>HOLDER</Text>
          <Text style={styles.passportFootValue} numberOfLines={1}>
            {doc.holderName || '—'}
          </Text>
        </View>
        <View style={styles.passportFootRight}>
          <Text style={styles.passportFootLabel}>VALID UNTIL</Text>
          <Text style={styles.passportFootValue} numberOfLines={1}>
            {doc.validUntil || '—'}
          </Text>
        </View>
      </View>
      <View style={styles.passportMrz}>
        <MrzStrip
          lines={[
            `P<${doc.country}<${mrzHolder(doc.holderName ?? '')}`.padEnd(42, '<').slice(0, 42),
            `${doc.number ?? ''}${doc.country}<<<<<<<<<<<<`.padEnd(42, '<').slice(0, 42),
          ]}
        />
      </View>
    </LinearGradient>
  );
}

function VisaCard({ doc }: { doc: VisaDoc }) {
  const holder = mrzHolder(doc.note ?? '');
  const lines = [
    `V<${doc.country}<${(doc.category ?? '').replace(/\s/g, '')}<<<${holder}`.padEnd(44, '<').slice(0, 44),
    `${doc.number ?? ''}<<<<<<<<<<<<`.padEnd(44, '<').slice(0, 44),
  ];
  return (
    <View style={styles.visa}>
      <View style={styles.visaStripe} />
      <View style={styles.visaBody}>
        <View style={styles.visaHead}>
          <Text style={styles.visaFlag}>{flagEmoji(doc.country)}</Text>
          <Text style={styles.visaCountry} numberOfLines={1}>
            {countryName(doc.country) || doc.country}
          </Text>
          <Text style={styles.visaKind}>
            {doc.kind === 'stamp' ? 'STAMP' : 'VISA'} · {doc.entries ?? 'SINGLE'}
          </Text>
        </View>

        <View style={styles.visaGrid}>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>TYPE / CLASS</Text>
            <Text style={styles.visaValue}>{doc.category || '—'}</Text>
          </View>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>CONTROL NO.</Text>
            <Text style={styles.visaValue}>{doc.number || '—'}</Text>
          </View>
        </View>

        <View style={styles.visaGrid}>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>ISSUE DATE</Text>
            <Text style={styles.visaValue}>{doc.issueDate || '—'}</Text>
          </View>
          <View style={styles.visaField}>
            <Text style={styles.visaLabel}>EXPIRATION</Text>
            <Text style={styles.visaValue}>{doc.expiryDate || '—'}</Text>
          </View>
        </View>

        {doc.note ? <Text style={styles.visaNote}>{doc.note}</Text> : null}

        <View style={styles.visaMrz}>
          <Text style={styles.visaMrzText} numberOfLines={1}>
            {lines[0]}
          </Text>
          <Text style={styles.visaMrzText} numberOfLines={1}>
            {lines[1]}
          </Text>
        </View>
      </View>
      <View style={styles.visaStampWrap}>
        <Stamp text={doc.kind === 'stamp' ? 'ENTRY' : 'VISA REF'} tone="#1D5B8E" />
      </View>
    </View>
  );
}

export default function PassportScreen() {
  const { passports, visas, settings, addPassport, updatePassport, removePassport, addVisa, updateVisa, removeVisa } =
    useApp();
  const [tab, setTab] = useState<Tab>('passport');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryCustom, setCategoryCustom] = useState('');

  const [country, setCountry] = useState('');
  const [kind, setKind] = useState<'passport' | 'id'>('passport');
  const [holder, setHolder] = useState('');
  const [number, setNumber] = useState('');
  const [place, setPlace] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [category, setCategory] = useState('');
  const [entries, setEntries] = useState<NonNullable<VisaDoc['entries']>>('SINGLE');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ackedWarnings, setAckedWarnings] = useState<string | null>(null);

  const stamped = useMemo(() => visas.filter((v) => v.kind === 'stamp').length, [visas]);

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

  function startEditPassport(doc: PassportDoc) {
    setTab('passport');
    setEditingId(doc.id);
    setCountry(doc.country);
    setKind(doc.kind);
    setHolder(doc.holderName ?? '');
    setNumber(doc.number ?? '');
    setPlace(doc.placeOfIssue ?? '');
    setValidUntil(doc.validUntil ?? '');
    setError(null);
    setAdding(true);
  }

  function startEditVisa(doc: VisaDoc) {
    setTab('visa');
    setEditingId(doc.id);
    setCountry(doc.country);
    const cat = doc.category ?? '';
    if (CATEGORY_OPTIONS.some((o) => o.value === cat)) {
      setCategory(cat);
      setCategoryCustom('');
    } else {
      setCategory(cat ? '其他' : '');
      setCategoryCustom(cat);
    }
    setEntries(doc.entries ?? 'SINGLE');
    setNumber(doc.number ?? '');
    setIssueDate(doc.issueDate ?? '');
    setExpiryDate(doc.expiryDate ?? '');
    setNote(doc.note ?? '');
    setError(null);
    setAdding(true);
  }

  function resetForm() {
    setEditingId(null);
    setCategoryCustom('');
    setCountry('');
    setNumber('');
    setPlace('');
    setValidUntil('');
    setCategory('');
    setEntries('SINGLE');
    setIssueDate('');
    setExpiryDate('');
    setNote('');
    setError(null);
  }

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
    const code = normalizeCountry(country);
    if (code.length !== 2) {
      setError('请选择国家 / 地区');
      return;
    }
    if (validUntil.trim() && !isDate(validUntil)) {
      setError('有效期格式应为 YYYY-MM-DD');
      return;
    }
    if ((issueDate.trim() && !isDate(issueDate)) || (expiryDate.trim() && !isDate(expiryDate))) {
      setError('签证日期格式应为 YYYY-MM-DD');
      return;
    }
    if (tab === 'passport') {
      const doc = {
        country: code,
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
        country: code,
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
    setHolder('');
    resetForm();
    setAdding(false);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.stats}>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{passports.length}</Text>
            <Text style={styles.statLabel}>护照 / 证件</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{visas.length}</Text>
            <Text style={styles.statLabel}>签证</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={styles.statValue}>{stamped}</Text>
            <Text style={styles.statLabel}>出入境章</Text>
          </View>
        </View>

        <View style={styles.tabs}>
          <Chips
            options={[
              { label: '我的护照', value: 'passport' as const },
              { label: '签证页', value: 'visa' as const },
            ]}
            value={tab}
            onChange={(value) => {
              setTab(value);
              setAdding(false);
              resetForm();
            }}
          />
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>
            {tab === 'passport' ? 'My Passports' : 'Visa Collection Pages'}
          </Text>
          <Pressable
            onPress={() => {
              if (adding) {
                setAdding(false);
                resetForm();
              } else {
                resetForm();
                setAdding(true);
              }
            }}
            style={styles.addBtn}
          >
            <Ionicons
              name={adding ? 'close' : 'add'}
              size={15}
              color={colors.accent}
            />
            <Text style={styles.addBtnText}>
              {adding ? '取消' : tab === 'passport' ? '添加护照' : '添加签证'}
            </Text>
          </Pressable>
        </View>

        {adding ? (
          <View style={styles.form}>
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
          </View>
        ) : null}

        {tab === 'passport' ? (
          passports.length > 0 ? (
            passports.map((doc) => (
              <View key={doc.id} style={styles.cardWrap}>
                <PassportCard doc={doc} />
                {docStatusHint(checkPassport(doc)) ? (
                  <Text style={styles.cardHint}>⚠ {docStatusHint(checkPassport(doc))}</Text>
                ) : null}
                <View style={styles.cardActions}>
                  <Pressable onPress={() => startEditPassport(doc)} style={styles.editBtn}>
                    <Ionicons name="create-outline" size={13} color={colors.accent} />
                    <Text style={styles.editText}>编辑</Text>
                  </Pressable>
                  <Pressable onPress={() => void removePassport(doc.id)} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={13} color={colors.bad} />
                    <Text style={styles.deleteText}>删除</Text>
                  </Pressable>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>还没有护照记录，点右上角「添加护照」录入。</Text>
          )
        ) : visas.length > 0 ? (
          visas.map((doc) => (
            <View key={doc.id} style={styles.visaWrap}>
              <VisaCard doc={doc} />
              {docStatusHint(checkVisa(doc)) ? (
                <Text style={styles.cardHint}>⚠ {docStatusHint(checkVisa(doc))}</Text>
              ) : null}
              <View style={styles.cardActions}>
                <Pressable onPress={() => startEditVisa(doc)} style={styles.editBtn}>
                  <Ionicons name="create-outline" size={13} color={colors.accent} />
                  <Text style={styles.editText}>编辑</Text>
                </Pressable>
                <Pressable onPress={() => void removeVisa(doc.id)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={13} color={colors.bad} />
                  <Text style={styles.deleteText}>删除</Text>
                </Pressable>
              </View>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>还没有签证记录，点右上角「添加签证」录入。</Text>
        )}

        <Text style={styles.disclaimer}>
          护照与签证信息仅保存在本机，不会上传；数据用于生成你的旅行证件页，请勿填写完整证件号等敏感信息。
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  issues: {
    marginTop: 14, padding: 12, borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, gap: 5,
  },
  issuesTitle: { color: colors.text, fontSize: 13, fontWeight: '800', marginBottom: 2 },
  issueError: { color: colors.bad, fontSize: 13, lineHeight: 18 },
  issueWarning: { color: colors.warn, fontSize: 13, lineHeight: 18 },
  compliant: { color: colors.ok, fontSize: 13, fontWeight: '700', marginTop: 14 },
  cardHint: { color: colors.warn, fontSize: 12.5, fontWeight: '600', marginTop: 6 },
  dateField: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 11,
  },
  dateFieldMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateFieldText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  datePlaceholder: { color: colors.textFaint, fontWeight: '400' },
  customInput: { marginTop: 8 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 14 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  editText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 40 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCell: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { color: colors.text, fontSize: 24, fontWeight: '800' },
  statLabel: { color: colors.textDim, fontSize: 11, marginTop: 3 },
  tabs: { marginBottom: 14 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addBtnText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  form: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 16,
  },
  formLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 14,
  },
  error: { color: colors.bad, fontSize: 12, marginTop: 10 },
  saveBtn: {
    marginTop: 16,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: { color: colors.bgDeep, fontSize: 15, fontWeight: '800' },
  cardWrap: { marginBottom: 16 },
  visaWrap: { marginBottom: 16 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteText: { color: colors.bad, fontSize: 12, fontWeight: '700' },
  empty: {
    color: colors.textFaint,
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 24,
    textAlign: 'center',
  },
  disclaimer: { color: colors.textFaint, fontSize: 11, lineHeight: 17, marginTop: 8 },
  passport: {
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2A6B52',
    overflow: 'hidden',
  },
  passportTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  passportFlag: { fontSize: 26 },
  passportCountry: { color: '#F0E4C4', fontSize: 17, fontWeight: '700', marginTop: 14 },
  passportWord: {
    color: '#E8C87A',
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 4,
    marginTop: 6,
  },
  passportMeta: { color: '#9FC0AE', fontSize: 12, marginTop: 6 },
  passportFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  passportFootRight: { alignItems: 'flex-end' },
  passportFootLabel: { color: '#8FB3A2', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  passportFootValue: { color: '#F0E4C4', fontSize: 14, fontWeight: '700', marginTop: 3 },
  passportMrz: { marginTop: 12 },
  visa: {
    flexDirection: 'row',
    backgroundColor: '#F3EDDD',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#DCCFB0',
    overflow: 'hidden',
  },
  visaStripe: { width: 14, backgroundColor: '#C9A227' },
  visaBody: { flex: 1, padding: 14 },
  visaHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  visaFlag: { fontSize: 20 },
  visaCountry: { color: '#1F2A38', fontSize: 16, fontWeight: '800', flex: 1 },
  visaKind: { color: '#8A7A4E', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  visaGrid: { flexDirection: 'row', gap: 12, marginTop: 12 },
  visaField: { flex: 1 },
  visaLabel: { color: '#8A7A4E', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  visaValue: { color: '#1F2A38', fontSize: 14, fontWeight: '700', marginTop: 3 },
  visaNote: { color: '#4A5568', fontSize: 12, marginTop: 10 },
  visaMrz: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#DCCFB0',
    gap: 2,
  },
  visaMrzText: { color: '#5B6472', fontSize: 10, letterSpacing: 0.6, fontFamily: 'monospace' },
  visaStampWrap: { paddingRight: 12, paddingTop: 14 },
  stamp: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
    paddingHorizontal: 6,
  },
  stampTop: { fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  stampText: { fontSize: 8, fontWeight: '800', textAlign: 'center', marginTop: 2 },
});
