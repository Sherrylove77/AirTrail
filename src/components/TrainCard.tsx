import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  TRAIN_CATEGORY_COLOR,
  trainCategory,
  trainProgress,
} from '../services/railStats';
import { stationPinyin } from '../services/stations';
import {
  TRAIN_STATUS_LABEL,
  trainArrMs,
  trainDepMs,
  trainDurationMin,
  trainStatus,
  type TrainTrip,
} from '../services/trainTrips';
import { formatCountdown, formatDateLabel, formatDuration } from '../services/time';
import { colors, radius, shadow } from '../theme';
import { FitText } from './FitText';

const STATUS_COLOR: Record<string, string> = {
  upcoming: colors.cloud,
  running: '#8FD0B2',
  arrived: 'rgba(245,239,227,0.55)',
  cancelled: '#E39A8B',
};

/**
 * 动车运转记录卡（参考运转记录/RailDek 出发牌形态，只借鉴形态）：
 * 深绿牌面、车次大字、站名+拼音、时刻、车型色标、时长箭头；
 * 行驶中显示按时刻估算的进度%与剩余（无实时位置，注明估算）。
 */
export function TrainCard({
  trip,
  now,
  onPress,
}: {
  trip: TrainTrip;
  now: number;
  onPress: () => void;
}) {
  const status = trainStatus(trip, now);
  const duration = trainDurationMin(trip);
  const depMs = trainDepMs(trip);
  const arrMs = trainArrMs(trip);
  const category = trainCategory(trip);
  const accent = TRAIN_CATEGORY_COLOR[category];
  const progress = status === 'running' ? trainProgress(trip, now) : null;
  const hint =
    status === 'upcoming'
      ? `${formatCountdown(depMs - now)}后出发`
      : status === 'running'
        ? `${formatCountdown(arrMs - now)}后到达`
        : status === 'cancelled'
          ? '已手动标记取消'
          : '已完成';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <View style={[styles.sideBar, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.head}>
          <FitText style={styles.trainNo}>{trip.trainNo}</FitText>
          <Text style={styles.date}>{trip.depDate.replaceAll('-', '.')}</Text>
          <View style={[styles.pill, { borderColor: STATUS_COLOR[status] }]}>
            <Text style={[styles.pillText, { color: STATUS_COLOR[status] }]}>
              {TRAIN_STATUS_LABEL[status]}
            </Text>
          </View>
        </View>

        <View style={styles.route}>
          <View style={styles.end}>
            <FitText style={styles.station}>{trip.fromStation}</FitText>
            {stationPinyin(trip.fromStation) ? (
              <FitText style={styles.pinyin}>{stationPinyin(trip.fromStation)}</FitText>
            ) : null}
            <FitText style={styles.time}>{trip.depTime}</FitText>
          </View>
          <View style={styles.mid}>
            <FitText style={styles.duration}>
              {duration ? formatDuration(duration) : ''}
            </FitText>
            <View style={styles.arrowRow}>
              <View style={styles.arrowLine} />
              <Text style={styles.arrowHead}>›</Text>
            </View>
            {trip.trainModel ? (
              <FitText style={[styles.model, { color: accent }]}>{trip.trainModel}</FitText>
            ) : (
              <FitText style={styles.modelDim}>车型未记</FitText>
            )}
          </View>
          <View style={[styles.end, styles.endRight]}>
            <FitText style={styles.station}>{trip.toStation}</FitText>
            {stationPinyin(trip.toStation) ? (
              <FitText style={styles.pinyin}>{stationPinyin(trip.toStation)}</FitText>
            ) : null}
            <Text style={styles.time}>
              {trip.arrTime}
              {trip.arrDate !== trip.depDate ? <Text style={styles.nextDay}> 次日</Text> : null}
            </Text>
          </View>
        </View>

        {progress ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressHead}>
              <Text style={styles.progressPct}>{progress.percent}%</Text>
              <Text style={styles.progressMeta}>
                剩余约 {formatDuration(progress.remainMinutes)}
                {progress.remainKm != null
                  ? ` / ${Math.round(progress.remainKm)} km`
                  : ''}
                （按时刻估算）
              </Text>
              {trip.seat ? <Text style={styles.progressMeta}>{trip.seat}</Text> : null}
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${Math.max(2, progress.percent)}%` }]}
              />
              <View
                style={[styles.progressDot, { left: `${Math.min(97, Math.max(0, progress.percent - 1))}%` }]}
              />
            </View>
            <View style={styles.progressEnds}>
              <Text style={styles.progressEnd}>{trip.fromStation}</Text>
              <Text style={styles.progressEnd}>{trip.toStation}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.foot}>
            <Text style={styles.meta} numberOfLines={1}>
              {[
                formatDateLabel(trip.depDate),
                trip.seat ? `座位 ${trip.seat}` : null,
                trip.price,
                trip.note,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text style={styles.hint}>{hint}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.45)',
    borderRadius: radius.lg,
    marginBottom: 12,
    overflow: 'hidden',
    ...shadow.card,
  },
  pressed: { opacity: 0.92 },
  sideBar: { width: 5 },
  body: { flex: 1, minWidth: 0, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trainNo: {
    color: colors.paper,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: 1,
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  date: { color: 'rgba(245,239,227,0.65)', fontSize: 12, fontWeight: '700' },
  pill: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
  route: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12 },
  end: { flex: 1, minWidth: 0, gap: 2 },
  endRight: { alignItems: 'flex-end' },
  station: { color: colors.paper, fontSize: 21, fontWeight: '800' },
  pinyin: {
    color: 'rgba(245,239,227,0.5)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  time: {
    color: colors.paper,
    fontSize: 19,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  nextDay: { color: '#E3C98A', fontSize: 11, fontWeight: '700' },
  mid: { width: 92, flexShrink: 1, alignItems: 'center', paddingTop: 4, gap: 3 },
  duration: { color: 'rgba(245,239,227,0.7)', fontSize: 11, fontWeight: '700' },
  arrowRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  arrowLine: { flex: 1, height: 1.5, backgroundColor: colors.gold },
  arrowHead: { color: colors.gold, fontSize: 16, fontWeight: '800', marginLeft: -2 },
  model: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  modelDim: { color: 'rgba(245,239,227,0.45)', fontSize: 11, fontWeight: '700' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  meta: { color: 'rgba(245,239,227,0.6)', fontSize: 12, fontWeight: '600', flex: 1 },
  hint: { color: '#E3C98A', fontSize: 12, fontWeight: '800' },
  progressWrap: { marginTop: 14, gap: 6 },
  progressHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  progressPct: { color: '#8FD0B2', fontSize: 20, fontWeight: '800' },
  progressMeta: { color: 'rgba(245,239,227,0.7)', fontSize: 12, fontWeight: '600' },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(245,239,227,0.18)',
    position: 'relative',
  },
  progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.gold },
  progressDot: {
    position: 'absolute',
    top: -4,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: colors.bgDeep,
    borderWidth: 3,
    borderColor: colors.gold,
  },
  progressEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  progressEnd: { color: 'rgba(245,239,227,0.6)', fontSize: 11, fontWeight: '700' },
});
