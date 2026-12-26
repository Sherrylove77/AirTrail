import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePicker } from '../../components/DatePicker';
import { Chips, Section } from '../../components/Section';
import { searchStations } from '../../services/stations';
import {
  stationSuggestions,
  stubDraftFromTrainTrip,
  trainArrMs,
  trainDepMs,
  trainStubSourceId,
} from '../../services/trainTrips';
import { addDays, deviceToday } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

const REMINDER_OPTIONS = [
  { label: '关闭提醒', value: 0 },
  { label: '提前 30 分钟', value: 30 },
  { label: '提前 1 小时', value: 60 },
  { label: '提前 2 小时', value: 120 },
  { label: '提前 3 小时', value: 180 },
];

function Field({
  label,
  value,
  onChange,
  placeholder,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoCapitalize?: 'none' | 'characters';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        autoCapitalize={autoCapitalize ?? 'none'}
        autoCorrect={false}
        style={styles.input}
      />
    </View>
  );
}

function StationField({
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
  const results = useMemo(
    () => (editing ? searchStations(value, { frequentNames }) : []),
    [editing, value, frequentNames],
  );
  const shown = results.filter((s) => s.name !== value.trim());
  return (
    <View>
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={onChange}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          autoCorrect={false}
          style={styles.input}
        />
      </View>
      {shown.length > 0 ? (
        <View style={styles.dropdown}>
          {shown.map((station) => (
            <Pressable
              key={`${station.name}-${station.telecode}`}
              onPress={() => {
                onChange(station.name);
                setEditing(false);
              }}
              style={({ pressed }) => [styles.option, pressed ? styles.optionPressed : null]}
            >
              <Text style={styles.optionName}>{station.name}</Text>
              <Text style={styles.optionSub}>
                {station.city} · {station.pinyin}
              </Text>
              <Text style={styles.optionCode}>{station.telecode}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DateField({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onPress} style={styles.dateBtn}>
        <Ionicons name="calendar-outline" size={15} color={colors.textFaint} />
        <Text style={styles.dateText}>{value}</Text>
      </Pressable>
    </View>
  );
}

/** 新建/编辑动车记录（params: id 可选）。手动记录，不查时刻表/正晚点。 */
export default function TrainEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { trainTrips, ticketStubs, settings, addTrainTrip, updateTrainTrip, removeTrainTrip, addTicketStub } =
    useApp();
  const existing = params.id ? trainTrips.find((t) => t.id === params.id) : undefined;
  const existingStub = existing
    ? ticketStubs.find((s) => s.sourceTripId === trainStubSourceId(existing.id))
    : undefined;

  const [trainNo, setTrainNo] = useState(existing?.trainNo ?? '');
  const [fromStation, setFromStation] = useState(existing?.fromStation ?? '');
  const [toStation, setToStation] = useState(existing?.toStation ?? '');
  const [depDate, setDepDate] = useState(existing?.depDate ?? deviceToday());
  const [depTime, setDepTime] = useState(existing?.depTime ?? '');
  const [arrDate, setArrDate] = useState(existing?.arrDate ?? deviceToday());
  const [arrTime, setArrTime] = useState(existing?.arrTime ?? '');
  const [seat, setSeat] = useState(existing?.seat ?? '');
  const [price, setPrice] = useState(existing?.price ?? '');
  const [companions, setCompanions] = useState(existing?.companions ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [reminder, setReminder] = useState(
    existing ? (existing.reminderLeadMin ?? 0) : settings.defaultReminderMin,
  );
  const [cancelled, setCancelled] = useState(existing?.cancelled ? 'yes' : 'no');
  const [dateTarget, setDateTarget] = useState<'dep' | 'arr' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const frequentNames = useMemo(() => stationSuggestions(trainTrips, '', 10), [trainTrips]);

  function validate(): string | null {
    if (!trainNo.trim()) return '先填车次，如 G1234';
    if (!fromStation.trim() || !toStation.trim()) return '出发站和到达站都要填';
    if (!/^\d{1,2}:\d{2}$/.test(depTime.trim())) return '出发时间格式应为 HH:mm，如 09:00';
    if (!/^\d{1,2}:\d{2}$/.test(arrTime.trim())) return '到达时间格式应为 HH:mm，如 10:05';
    const dep = trainDepMs({ depDate, depTime: depTime.trim() });
    const arr = trainArrMs({ arrDate, arrTime: arrTime.trim() });
    if (arr <= dep) return '到达时间要晚于出发时间，跨夜车次请把到达日期改到次日';
    return null;
  }

  async function onSave() {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const draft = {
        trainNo: trainNo.trim().toUpperCase(),
        fromStation: fromStation.trim(),
        toStation: toStation.trim(),
        depDate,
        depTime: depTime.trim(),
        arrDate,
        arrTime: arrTime.trim(),
        seat: seat.trim() || undefined,
        price: price.trim() || undefined,
        companions: companions.trim() || undefined,
        note: note.trim() || undefined,
        cancelled: cancelled === 'yes' ? true : undefined,
        reminderLeadMin: reminder > 0 ? reminder : null,
      };
      if (existing) await updateTrainTrip(existing.id, draft);
      else await addTrainTrip(draft);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  async function onGenerateStub() {
    if (!existing || existingStub) return;
    const stub = await addTicketStub(stubDraftFromTrainTrip(existing));
    router.push(`/tickets/${stub.id}`);
  }

  function onDelete() {
    if (!existing) return;
    Alert.alert('删除这条动车记录？', `${existing.trainNo} ${existing.fromStation} → ${existing.toStation}`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void removeTrainTrip(existing.id).then(() => router.back());
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <Section title="车次与站点" accent={colors.accent}>
        <Field
          label="车次 *"
          value={trainNo}
          onChange={setTrainNo}
          placeholder="如 G1234 / D5678"
          autoCapitalize="characters"
        />
        <StationField
          label="出发站 *"
          value={fromStation}
          onChange={setFromStation}
          placeholder="如 上海虹桥"
          frequentNames={frequentNames}
        />
        <StationField
          label="到达站 *"
          value={toStation}
          onChange={setToStation}
          placeholder="如 杭州东"
          frequentNames={frequentNames}
        />
        <Text style={styles.note}>内置全国客运站数据：输站名、拼音或首字母（如 shhq）下拉点选，常用站优先；查不到也可手动输入。</Text>
      </Section>

      <Section title="时间" accent={colors.accentTeal}>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <DateField label="出发日期" value={depDate} onPress={() => setDateTarget('dep')} />
          </View>
          <View style={styles.col}>
            <Field label="出发时间 *" value={depTime} onChange={setDepTime} placeholder="HH:mm" />
          </View>
        </View>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <DateField label="到达日期" value={arrDate} onPress={() => setDateTarget('arr')} />
          </View>
          <View style={styles.col}>
            <Field label="到达时间 *" value={arrTime} onChange={setArrTime} placeholder="HH:mm" />
          </View>
        </View>
        <Pressable onPress={() => setArrDate(addDays(depDate, 1))} style={styles.smallBtn}>
          <Text style={styles.smallBtnText}>跨夜车次：到达日期设为次日</Text>
        </Pressable>
      </Section>

      <Section title="座位与票价" accent={colors.accentViolet}>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Field label="座位" value={seat} onChange={setSeat} placeholder="如 5车12F" />
          </View>
          <View style={styles.col}>
            <Field label="票价" value={price} onChange={setPrice} placeholder="如 ¥553" />
          </View>
        </View>
        <Field label="同行人" value={companions} onChange={setCompanions} placeholder="可选" />
        <Field label="备注" value={note} onChange={setNote} placeholder="可选，如 去看雪" />
      </Section>

      <Section title="出发提醒" accent={colors.accentCoral}>
        <Chips options={REMINDER_OPTIONS} value={reminder} onChange={setReminder} />
        {existing ? (
          <>
            <Text style={[styles.label, styles.gapTop]}>行程状态</Text>
            <Chips
              options={[
                { label: '正常', value: 'no' },
                { label: '已取消', value: 'yes' },
              ]}
              value={cancelled}
              onChange={setCancelled}
            />
          </>
        ) : null}
      </Section>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        onPress={() => void onSave()}
        disabled={saving}
        style={[styles.saveBtn, saving ? styles.disabled : null]}
      >
        <Text style={styles.saveBtnText}>{saving ? '正在保存…' : existing ? '保存修改' : '添加动车记录'}</Text>
      </Pressable>

      {existing ? (
        <View style={styles.actions}>
          {existingStub ? (
            <Pressable
              onPress={() => router.push(`/tickets/${existingStub.id}`)}
              style={styles.actionBtn}
            >
              <Ionicons name="ticket-outline" size={15} color={colors.accent} />
              <Text style={styles.actionText}>查看已生成的票根</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => void onGenerateStub()} style={styles.actionBtn}>
              <Ionicons name="ticket-outline" size={15} color={colors.accent} />
              <Text style={styles.actionText}>一键生成火车票根</Text>
            </Pressable>
          )}
          <Pressable onPress={onDelete} style={styles.actionBtn}>
            <Ionicons name="trash-outline" size={15} color={colors.bad} />
            <Text style={[styles.actionText, { color: colors.bad }]}>删除记录</Text>
          </Pressable>
        </View>
      ) : null}

      <DatePicker
        visible={dateTarget !== null}
        value={dateTarget === 'arr' ? arrDate : depDate}
        onSelect={(d) => {
          if (dateTarget === 'arr') setArrDate(d);
          else {
            setDepDate(d);
            if (arrDate < d) setArrDate(d);
          }
          setDateTarget(null);
        }}
        onClose={() => setDateTarget(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
  },
  field: { marginBottom: 12 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  gapTop: { marginTop: 16 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
  },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  dropdown: {
    marginTop: -4,
    marginBottom: 12,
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
  optionName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  optionSub: { color: colors.textFaint, fontSize: 11, flex: 1 },
  optionCode: { color: colors.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18 },
  smallBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallBtnText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  error: { color: colors.bad, fontSize: 13, fontWeight: '600', marginBottom: 10 },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  disabled: { opacity: 0.45 },
  saveBtnText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
});
