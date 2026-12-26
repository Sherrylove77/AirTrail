import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePicker } from './DatePicker';
import { Chips, Section } from './Section';
import { StationPickerField } from './StationPicker';
import { TimePicker } from './TimePicker';
import {
  blankTrainFormState,
  stationSuggestions,
  stubDraftFromTrainTrip,
  trainStubSourceId,
  trainTimeError,
  type TrainTrip,
} from '../services/trainTrips';
import { COMMON_TRAIN_MODELS } from '../services/railStats';
import { addDays, deviceToday, formatDateLabel } from '../services/time';
import { useApp } from '../state/AppContext';
import { colors, radius } from '../theme';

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

function PickField({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: 'calendar-outline' | 'time-outline';
  onPress: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable onPress={onPress} style={styles.pickBtn}>
        <Ionicons name={icon} size={15} color={colors.textFaint} />
        <Text style={styles.pickText}>{value}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}

/**
 * 动车新建/编辑表单（添加页动车模式与行程页编辑共用同一份，
 * 保证两处操作逻辑一致）。日期、时间均为点选，不手输。
 */
export function TrainForm({
  existing,
  onSaved,
  onDeleted,
}: {
  existing?: TrainTrip;
  onSaved: (summary: string) => void;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const { trainTrips, ticketStubs, settings, addTrainTrip, updateTrainTrip, removeTrainTrip, addTicketStub } =
    useApp();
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
  const [trainModel, setTrainModel] = useState(existing?.trainModel ?? '');
  const [seat, setSeat] = useState(existing?.seat ?? '');
  const [price, setPrice] = useState(existing?.price ?? '');
  const [companions, setCompanions] = useState(existing?.companions ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [reminder, setReminder] = useState(
    existing ? (existing.reminderLeadMin ?? 0) : settings.defaultReminderMin,
  );
  const [cancelled, setCancelled] = useState(existing?.cancelled ? 'yes' : 'no');
  const [dateTarget, setDateTarget] = useState<'dep' | 'arr' | null>(null);
  const [timeTarget, setTimeTarget] = useState<'dep' | 'arr' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const frequentNames = useMemo(() => stationSuggestions(trainTrips, '', 10), [trainTrips]);

  // 时间一改就实时校验，到达不晚于出发立刻提示，不用等保存
  const timeError =
    depTime && arrTime ? trainTimeError({ depDate, depTime, arrDate, arrTime }) : null;

  function validate(): string | null {
    if (!trainNo.trim()) return '先填车次，如 G1234';
    if (!fromStation.trim() || !toStation.trim()) return '出发站和到达站都要填';
    if (fromStation.trim() === toStation.trim()) return '出发站和到达站不能相同';
    return trainTimeError({ depDate, depTime, arrDate, arrTime });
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
        depTime,
        arrDate,
        arrTime,
        trainModel: trainModel.trim().toUpperCase() || undefined,
        seat: seat.trim() || undefined,
        price: price.trim() || undefined,
        companions: companions.trim() || undefined,
        note: note.trim() || undefined,
        cancelled: cancelled === 'yes' ? true : undefined,
        reminderLeadMin: reminder > 0 ? reminder : null,
      };
      if (existing) await updateTrainTrip(existing.id, draft);
      else await addTrainTrip(draft);
      onSaved(`${draft.trainNo} ${draft.fromStation} → ${draft.toStation}`);
      if (!existing) {
        // 添加成功立即清空全部字段（含日期时间与车型），成功提示由父级保留
        const blank = blankTrainFormState(deviceToday(), settings.defaultReminderMin);
        setTrainNo(blank.trainNo);
        setFromStation(blank.fromStation);
        setToStation(blank.toStation);
        setDepDate(blank.depDate);
        setDepTime(blank.depTime);
        setArrDate(blank.arrDate);
        setArrTime(blank.arrTime);
        setTrainModel(blank.trainModel);
        setSeat(blank.seat);
        setPrice(blank.price);
        setCompanions(blank.companions);
        setNote(blank.note);
        setReminder(blank.reminder);
        setCancelled(blank.cancelled);
        setDateTarget(null);
        setTimeTarget(null);
      }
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
          void removeTrainTrip(existing.id).then(() => onDeleted?.());
        },
      },
    ]);
  }

  return (
    <View>
      <Section title="车次与站点" accent={colors.accent}>
        <Field
          label="车次 *"
          value={trainNo}
          onChange={setTrainNo}
          placeholder="如 G1234 / D5678"
          autoCapitalize="characters"
        />
        <StationPickerField
          label="出发站 *"
          value={fromStation}
          onChange={setFromStation}
          placeholder="输站名或拼音，如 上海 / shhq"
          frequentNames={frequentNames}
        />
        <StationPickerField
          label="到达站 *"
          value={toStation}
          onChange={setToStation}
          placeholder="输站名或拼音，如 杭州东 / hzd"
          frequentNames={frequentNames}
        />
        <Text style={styles.note}>
          内置全国客运站数据：输站名、拼音或首字母下拉点选，常用站优先；查不到也可手动输入。
        </Text>
      </Section>

      <Section title="时间（点选）" accent={colors.accentTeal}>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <PickField
              label="出发日期"
              value={formatDateLabel(depDate)}
              icon="calendar-outline"
              onPress={() => setDateTarget('dep')}
            />
          </View>
          <View style={styles.col}>
            <PickField
              label="出发时间 *"
              value={depTime || '点选时间'}
              icon="time-outline"
              onPress={() => setTimeTarget('dep')}
            />
          </View>
        </View>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <PickField
              label="到达日期"
              value={formatDateLabel(arrDate)}
              icon="calendar-outline"
              onPress={() => setDateTarget('arr')}
            />
          </View>
          <View style={styles.col}>
            <PickField
              label="到达时间 *"
              value={arrTime || '点选时间'}
              icon="time-outline"
              onPress={() => setTimeTarget('arr')}
            />
          </View>
        </View>
        {timeError ? (
          <View style={styles.timeErrorRow}>
            <Text style={styles.errorInline}>{timeError}</Text>
            {arrDate <= depDate ? (
              <Pressable onPress={() => setArrDate(addDays(depDate, 1))} style={styles.smallBtn}>
                <Text style={styles.smallBtnText}>到达设为次日</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Pressable onPress={() => setArrDate(addDays(depDate, 1))} style={styles.smallBtn}>
            <Text style={styles.smallBtnText}>跨夜车次：到达日期设为次日</Text>
          </Pressable>
        )}
      </Section>

      <Section title="车型（可选）" accent={colors.accent}>
        <Field
          label="车型"
          value={trainModel}
          onChange={setTrainModel}
          placeholder="如 CR400AF / CRH380A，不确定可留空"
          autoCapitalize="characters"
        />
        <Chips
          options={COMMON_TRAIN_MODELS.map((m) => ({ label: m, value: m }))}
          value={trainModel.trim().toUpperCase()}
          onChange={setTrainModel}
        />
        <Text style={styles.note}>填了车型会进入铁路专页的列车收藏；不确定就留空，按车次字头归类。</Text>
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
            <Pressable onPress={() => router.push(`/tickets/${existingStub.id}`)} style={styles.actionBtn}>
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
      <TimePicker
        visible={timeTarget !== null}
        title={timeTarget === 'arr' ? '选择到达时间' : '选择出发时间'}
        value={timeTarget === 'arr' ? arrTime : depTime}
        onSelect={(t) => {
          if (timeTarget === 'arr') setArrTime(t);
          else setDepTime(t);
          setTimeTarget(null);
        }}
        onClose={() => setTimeTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
  pickBtn: {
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
  pickText: { color: colors.text, fontSize: 14, fontWeight: '700', flex: 1 },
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
  timeErrorRow: { gap: 8 },
  errorInline: { color: colors.bad, fontSize: 13, fontWeight: '600', lineHeight: 18 },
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
