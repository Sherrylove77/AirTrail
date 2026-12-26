import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  upcoming: colors.accentTeal,
  running: colors.ok,
  arrived: colors.textFaint,
  cancelled: colors.bad,
};

/** 动车行程卡：车次 + 起讫站 + 时刻 + 状态（按时间推导，无实时位置） */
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
  const hint =
    status === 'upcoming'
      ? `${formatCountdown(depMs - now)}后出发`
      : status === 'running'
        ? `${formatCountdown(arrMs - now)}后到达`
        : status === 'cancelled'
          ? '已手动标记取消'
          : '已完成';
  const meta = [
    formatDateLabel(trip.depDate),
    duration ? formatDuration(duration) : null,
    trip.trainModel,
    trip.seat ? `座位 ${trip.seat}` : null,
    trip.price,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <View style={styles.head}>
        <View style={styles.trainNoWrap}>
          <Ionicons name="train-outline" size={15} color={colors.accent} />
          <FitText style={styles.trainNo}>{trip.trainNo}</FitText>
        </View>
        <View style={[styles.pill, { borderColor: STATUS_COLOR[status] }]}>
          <Text style={[styles.pillText, { color: STATUS_COLOR[status] }]}>
            {TRAIN_STATUS_LABEL[status]}
          </Text>
        </View>
      </View>

      <View style={styles.route}>
        <View style={styles.end}>
          <FitText style={styles.station}>
            {trip.fromStation}
          </FitText>
          <FitText style={styles.time}>{trip.depTime}</FitText>
        </View>
        <View style={styles.mid}>
          <View style={styles.line} />
          <Ionicons name="chevron-forward" size={14} color={colors.gold} />
        </View>
        <View style={[styles.end, styles.endRight]}>
          <FitText style={styles.station}>
            {trip.toStation}
          </FitText>
          <Text style={styles.time}>
            {trip.arrTime}
            {trip.arrDate !== trip.depDate ? <Text style={styles.nextDay}> 次日</Text> : null}
          </Text>
        </View>
      </View>

      <View style={styles.foot}>
        <Text style={styles.meta} numberOfLines={1}>
          {meta}
        </Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      {trip.note ? (
        <Text style={styles.note} numberOfLines={1}>
          {trip.note}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 12,
    ...shadow.card,
  },
  pressed: { opacity: 0.9 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  trainNoWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trainNo: { color: colors.text, fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  pill: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillText: { fontSize: 12, fontWeight: '800' },
  route: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  end: { flex: 1, minWidth: 0 },
  endRight: { alignItems: 'flex-end' },
  station: { color: colors.text, fontSize: 18, fontWeight: '800' },
  time: { color: colors.textDim, fontSize: 14, fontWeight: '700', marginTop: 3 },
  nextDay: { color: colors.accentCoral, fontSize: 11, fontWeight: '700' },
  mid: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  line: {
    width: 44,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.gold,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
  },
  meta: { color: colors.textFaint, fontSize: 12, fontWeight: '600', flex: 1 },
  hint: { color: colors.accent, fontSize: 12, fontWeight: '800' },
  note: { color: colors.textDim, fontSize: 12, marginTop: 6 },
});
