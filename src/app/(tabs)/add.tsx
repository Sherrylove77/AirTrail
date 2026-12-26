import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AirportPickerField } from '../../components/AirportPicker';
import { DatePicker } from '../../components/DatePicker';
import { FlightCard } from '../../components/FlightCard';
import { ScreenHeader } from '../../components/ScreenHeader';
import { TrainForm } from '../../components/TrainForm';
import { demoFlightFor } from '../../services/demo';
import {
  normalizeFlightNumber,
  normalizeAirportCode,
  searchFlights,
} from '../../services/flightService';
import {
  buildManualFlight,
  hasAirportCoords,
  routeDistanceKm,
} from '../../services/manualFlight';
import { aircraftModelName, normalizeRegistration } from '../../services/aircraft';
import { fetchAircraftByRegistration } from '../../services/live';
import { addDays, deviceToday, diffDays, formatDateLabel } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors } from '../../theme';
import type { Flight, Trip } from '../../types';

const PRESETS = [
  { label: '今天', offset: 0 },
  { label: '明天', offset: 1 },
  { label: '后天', offset: 2 },
];

const KINDS = [
  { label: '航班', value: 'flight' as const },
  { label: '动车', value: 'train' as const },
];

const MODES = [
  { label: '按航班号查询', value: 'search' as const },
  { label: '手动录入', value: 'manual' as const },
];

function previewTrip(flight: Flight): Trip {
  return {
    id: `${flight.flightIata}-${flight.date}`,
    flightIata: flight.flightIata,
    date: flight.date,
    createdAt: 0,
    flight,
    changes: [],
  };
}

export default function AddScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { settings, apiKey, trips, addTrip, syncQuota } = useApp();
  const frequentCodes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trip of trips) {
      for (const code of [trip.flight?.dep.iata, trip.flight?.arr.iata]) {
        if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code);
  }, [trips]);
  const today = deviceToday();
  const [kind, setKind] = useState<'flight' | 'train'>(params.kind === 'train' ? 'train' : 'flight');
  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [trainAdded, setTrainAdded] = useState<string | null>(null);
  const [flightNo, setFlightNo] = useState('');
  const [date, setDate] = useState(today);
  const [depIata, setDepIata] = useState('');
  const [arrIata, setArrIata] = useState('');
  const [depTime, setDepTime] = useState('');
  const [arrTime, setArrTime] = useState('');
  const [registration, setRegistration] = useState('');
  const [aircraftType, setAircraftType] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Flight[]>([]);
  const [resultTime, setResultTime] = useState(() => Date.now());
  const [added, setAdded] = useState<string | null>(null);

  const demo = settings.dataSource === 'demo';
  const delta = diffDays(date, today);
  const needDep = delta > 1;
  const manualKm = mode === 'manual' ? routeDistanceKm(depIata, arrIata) : null;

  async function onSearch() {
    setError(null);
    setAdded(null);
    setResults([]);
    const code = normalizeFlightNumber(flightNo);
    if (!code) {
      setError('请输入 IATA 航班号，例如 CA1831');
      return;
    }
    setResultTime(Date.now());
    if (demo) {
      setResults([demoFlightFor(code, date)]);
      return;
    }
    if (!apiKey) {
      setError('请先到「设置」填写 aviationstack API Key');
      return;
    }
    setLoading(true);
    try {
      const list = await searchFlights({ flightIata: code, date, depIata }, apiKey);
      setResults(list);
      if (list.length === 0) {
        setError(
          `没有找到 ${code} 在 ${formatDateLabel(date)} 的航班，请核对航班号、日期${
            needDep ? '和出发机场' : ''
          }`,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '查询失败');
    } finally {
      setLoading(false);
      // 查询消耗了 API 额度，同步到首页/设置页的额度显示
      void syncQuota();
    }
  }

  async function onAdd(flight: Flight) {
    const result = await addTrip(flight, depIata);
    if (!result.ok) {
      setError(result.message ?? '添加失败');
      return;
    }
    setError(null);
    setResults([]);
    setFlightNo('');
    setDepIata('');
    setDate(today);
    setAdded(`${flight.flightIata} 已加入行程`);
  }

  /** 手动补录：不查接口，直接用机场库构造快照加入行程 */
  async function onAddManual() {
    setError(null);
    setAdded(null);
    const code = normalizeFlightNumber(flightNo);
    if (!code) {
      setError('请输入 IATA 航班号，例如 CA1831');
      return;
    }
    const dep = normalizeAirportCode(depIata);
    const arr = normalizeAirportCode(arrIata);
    if (!dep || !arr) {
      setError('请选择出发与到达机场（输三字码或城市名点选），例如 SHA / 北京');
      return;
    }
    if (dep === arr) {
      setError('出发与到达机场不能相同');
      return;
    }
    const unknown = [dep, arr].filter((c) => !hasAirportCoords(c));
    if (unknown.length > 0) {
      setError(`机场库未收录 ${unknown.join('、')}，无法计算航程`);
      return;
    }
    const clockOk = (v: string) => v.trim() === '' || /^\d{1,2}:\d{2}$/.test(v.trim());
    if (!clockOk(depTime) || !clockOk(arrTime)) {
      setError('起降时间格式如 09:15，也可以留空');
      return;
    }
    const reg = normalizeRegistration(registration);
    if (registration.trim() && !reg) {
      setError('注册号格式不对，例如 B-8632，也可以留空');
      return;
    }
    // 填了注册号就顺手查飞机档案补全机型/运营方/照片，查不到不影响添加
    const profile = reg ? await fetchAircraftByRegistration(reg) : null;
    const typeCode = aircraftType.trim().toUpperCase() || profile?.typeCode || null;
    const flight = buildManualFlight({
      flightIata: code,
      date,
      depIata: dep,
      arrIata: arr,
      depTime,
      arrTime,
      aircraft:
        reg || typeCode
          ? {
              registration: reg,
              typeCode,
              modelText: profile?.modelText ?? aircraftModelName(typeCode),
              manufacturer: profile?.manufacturer ?? null,
              owner: profile?.owner ?? null,
              originCountry: profile?.originCountry ?? null,
              icao24: profile?.icao24 ?? null,
              photoUrl: profile?.photoUrl ?? null,
            }
          : null,
    });
    const result = await addTrip(flight, dep);
    if (!result.ok) {
      setError(result.message ?? '添加失败');
      return;
    }
    // 手动添加成功立即清空全部字段（含机场与起降时间），成功提示保留
    setFlightNo('');
    setDate(today);
    setDepIata('');
    setArrIata('');
    setDepTime('');
    setArrTime('');
    setRegistration('');
    setAircraftType('');
    setAdded(`${code} 已加入足迹`);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          eyebrow={kind === 'train' ? 'ADD TRAIN' : 'ADD FLIGHT'}
          title={kind === 'train' ? '添加动车' : '添加航班'}
          subtitle={
            kind === 'train'
              ? '手动记录车次与起讫站，出发前提醒，坐完可生成票根'
              : mode === 'manual'
                ? '手动补录过往航班，直接计入足迹'
                : demo
                  ? '演示模式下会生成一条模拟航班'
                  : '输入航班号和出发日期，查询后加入行程'
          }
          padded={false}
        />

        <View style={styles.kindRow}>
          {KINDS.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => {
                setKind(item.value);
                setError(null);
                setAdded(null);
                setTrainAdded(null);
              }}
              style={[styles.kindChip, kind === item.value ? styles.kindChipActive : null]}
            >
              <Text style={[styles.kindText, kind === item.value ? styles.kindTextActive : null]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {kind === 'train' ? (
          <>
            {trainAdded ? (
              <View style={[styles.addedBox, styles.trainAddedBox]}>
                <Text style={styles.addedText}>{trainAdded} 已加入行程</Text>
                <Pressable onPress={() => router.push('/?mode=train')}>
                  <Text style={styles.link}>查看动车行程 ›</Text>
                </Pressable>
              </View>
            ) : null}
            <TrainForm onSaved={(summary) => setTrainAdded(summary)} />
          </>
        ) : (
          <>

        <View style={styles.modeRow}>
          {MODES.map((item) => (
            <Pressable
              key={item.value}
              onPress={() => {
                setMode(item.value);
                setError(null);
                setAdded(null);
                setResults([]);
              }}
              style={[styles.modeChip, mode === item.value ? styles.modeChipActive : null]}
            >
              <Text style={[styles.modeText, mode === item.value ? styles.modeTextActive : null]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>航班号</Text>
        <TextInput
          value={flightNo}
          onChangeText={setFlightNo}
          placeholder="例如 CA1831"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => void (mode === 'manual' ? onAddManual() : onSearch())}
          style={styles.input}
        />

        <Text style={styles.label}>出发日期</Text>
        {mode === 'search' ? (
          <View style={styles.chips}>
            {PRESETS.map((preset) => {
              const value = addDays(today, preset.offset);
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => setDate(value)}
                  style={[styles.chip, date === value ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, date === value ? styles.chipTextActive : null]}>
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <View style={styles.stepper}>
          <Pressable
            onPress={() => setDate(addDays(date, -1))}
            disabled={mode === 'search' && delta <= -1}
            style={[styles.stepBtn, mode === 'search' && delta <= -1 ? styles.stepDisabled : null]}
          >
            <Text style={styles.stepText}>‹ 前一天</Text>
          </Pressable>
          <Pressable onPress={() => setDatePickerOpen(true)} style={styles.dateBtn}>
            <Text style={styles.dateText}>{formatDateLabel(date)}</Text>
            <Text style={styles.dateHint}>点选年月日</Text>
          </Pressable>
          <Pressable onPress={() => setDate(addDays(date, 1))} style={styles.stepBtn}>
            <Text style={styles.stepText}>后一天 ›</Text>
          </Pressable>
        </View>

        {mode === 'manual' ? (
          <>
            {/* 出发/到达各占整行：下拉全宽，中文名与英文名完整显示不截断 */}
            <AirportPickerField
              label="出发机场"
              value={depIata}
              onSelect={setDepIata}
              frequentCodes={frequentCodes}
              placeholder="SHA / 上海"
            />
            <AirportPickerField
              label="到达机场"
              value={arrIata}
              onSelect={setArrIata}
              frequentCodes={frequentCodes}
              placeholder="PEK / 北京"
            />

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>起飞时间（可选）</Text>
                <TextInput
                  value={depTime}
                  onChangeText={setDepTime}
                  placeholder="09:15"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>落地时间（可选）</Text>
                <TextInput
                  value={arrTime}
                  onChangeText={setArrTime}
                  placeholder="11:30"
                  placeholderTextColor={colors.textFaint}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>飞机注册号（可选）</Text>
                <TextInput
                  value={registration}
                  onChangeText={setRegistration}
                  placeholder="例如 B-8632"
                  placeholderTextColor={colors.textFaint}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={10}
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>机型代码（可选）</Text>
                <TextInput
                  value={aircraftType}
                  onChangeText={setAircraftType}
                  placeholder="例如 A21N"
                  placeholderTextColor={colors.textFaint}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={4}
                  style={styles.input}
                />
              </View>
            </View>
            <Text style={styles.hint}>
              填注册号会自动补全机型、运营航司和飞机照片；机型代码如 A320、B738、A359。
            </Text>

            <Text style={styles.hint}>
              {manualKm != null
                ? `这段航程约 ${manualKm.toLocaleString('en-US')} 公里，会直接计入足迹；填写起降时间才会统计飞行时长。`
                : '手动录入不查接口，可补录任意过去日期的航班；机场可输三字码（如 HKG）或城市名（如 香港）点选。'}
            </Text>
          </>
        ) : needDep ? (
          <>
            <AirportPickerField
              label="出发机场"
              value={depIata}
              onSelect={setDepIata}
              frequentCodes={frequentCodes}
              placeholder="SHA / 上海"
            />
            <Text style={styles.hint}>查询两天以后的航班，需要知道出发机场才能查到计划。</Text>
          </>
        ) : null}

        {mode === 'manual' ? (
          <Pressable onPress={() => void onAddManual()} style={styles.primary}>
            <Text style={styles.primaryText}>加入足迹</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => void onSearch()}
            disabled={loading}
            style={[styles.primary, loading ? styles.primaryBusy : null]}
          >
            {loading ? (
              <ActivityIndicator color={colors.bgDeep} />
            ) : (
              <Text style={styles.primaryText}>查询航班</Text>
            )}
          </Pressable>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {added ? (
          <View style={styles.addedBox}>
            <Text style={styles.addedText}>{added}</Text>
            <Pressable onPress={() => router.push('/')}>
              <Text style={styles.link}>查看行程 ›</Text>
            </Pressable>
          </View>
        ) : null}

        {results.map((flight) => (
          <View key={`${flight.flightIata}-${flight.date}-${flight.arr.iata}`} style={styles.result}>
            <FlightCard trip={previewTrip(flight)} now={resultTime} />
            <Pressable onPress={() => void onAdd(flight)} style={styles.addBtn}>
              <Text style={styles.addBtnText}>加入行程</Text>
            </Pressable>
          </View>
        ))}

        {mode === 'search' && !demo ? (
          <Text style={styles.hint}>
            免费版每月 100 次请求：今天和明天的航班走实时接口；更远的日期走未来计划接口；历史航班需要付费套餐，可切到「手动录入」补录。
          </Text>
        ) : null}
          </>
        )}
      </ScrollView>
      <DatePicker
        visible={datePickerOpen}
        value={date}
        minDate={mode === 'search' ? addDays(today, -1) : undefined}
        onClose={() => setDatePickerOpen(false)}
        onSelect={setDate}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 },
  kindRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  kindChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kindChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  kindText: { color: colors.textDim, fontSize: 16, fontWeight: '800' },
  kindTextActive: { color: colors.paper },
  trainAddedBox: { marginTop: 0, marginBottom: 14 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  modeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeText: { color: colors.textDim, fontSize: 14, fontWeight: '700' },
  modeTextActive: { color: colors.paper },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 16,
  },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.paper },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  stepBtn: { paddingVertical: 8, paddingHorizontal: 4 },
  stepDisabled: { opacity: 0.35 },
  stepText: { color: colors.info, fontSize: 14, fontWeight: '600' },
  dateBtn: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  dateHint: { color: colors.accent, fontSize: 11, fontWeight: '700', marginTop: 2 },
  primary: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBusy: { opacity: 0.8 },
  primaryText: { color: colors.paper, fontSize: 16, fontWeight: '800' },
  error: { color: colors.bad, fontSize: 13, marginTop: 12, lineHeight: 18 },
  addedBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: `${colors.ok}1F`,
    borderWidth: 1,
    borderColor: `${colors.ok}66`,
  },
  addedText: { color: colors.ok, fontSize: 14, fontWeight: '700' },
  link: { color: colors.info, fontSize: 14, fontWeight: '700' },
  result: { marginTop: 16 },
  addBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  addBtnText: { color: colors.accent, fontSize: 15, fontWeight: '800' },
  hint: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 10 },
});
