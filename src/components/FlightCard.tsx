import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  arrDelayMin,
  depTimeMs,
  effectiveStatus,
  endClock,
  flightProgress,
  statusInfo,
  tripHint,
} from '../services/flightModel';
import { formatDuration } from '../services/time';
import { colors, radius, shadow, toneColor } from '../theme';
import type { Trip } from '../types';
import { AirlineBadge } from './AirlineBadge';
import { Gradient } from './Gradient';
import { ProgressBar } from './ProgressBar';
import { StatusPill } from './StatusPill';

export function FlightCard({
  trip,
  now,
  onPress,
}: {
  trip: Trip;
  now: number;
  onPress?: () => void;
}) {
  const f = trip.flight;
  if (!f) {
    return (
      <Pressable style={styles.card} onPress={onPress}>
        <Text style={styles.flightNo}>
          {trip.flightIata} · {trip.date}
        </Text>
        <Text style={styles.pending}>尚未获取到航班信息，点击查看</Text>
      </Pressable>
    );
  }

  const status = statusInfo(f, now);
  const progress = flightProgress(f, now);
  const depBestMs = depTimeMs(f);
  const effective = effectiveStatus(f, now);
  const depLate =
    effective === 'scheduled' &&
    f.dep.scheduled != null &&
    depBestMs != null &&
    depBestMs - f.dep.scheduled >= 5 * 60000;
  const arrLate = effective === 'active' && arrDelayMin(f) >= 5;
  const place = [
    f.dep.terminal ? `T${f.dep.terminal}` : null,
    f.dep.gate ? `登机口 ${f.dep.gate}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const latestChange = trip.changes[0];
  const airborne = progress != null && progress > 0 && progress < 1;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
      onPress={onPress}
    >
      <Gradient
        name="sunset"
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.strip}
      />

      <View style={styles.top}>
        <AirlineBadge code={f.airlineIata} />
        <View style={styles.topText}>
          <Text style={styles.flightNo}>{f.flightIata}</Text>
          <Text style={styles.airline} numberOfLines={1}>
            {f.airlineName ?? f.airlineIata ?? ''}
          </Text>
        </View>
        <StatusPill info={status} />
      </View>

      <View style={styles.route}>
        <View style={styles.end}>
          <Text
            style={styles.code}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {f.dep.iata}
          </Text>
          <View style={styles.timeRow}>
            <Text style={[styles.time, depLate ? styles.late : null]}>{endClock(f.dep, 'best')}</Text>
            {depLate ? (
              <Text style={styles.planned}>{endClock(f.dep, 'scheduled')}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.mid}>
          <Text style={styles.duration}>{formatDuration(f.durationMin)}</Text>
          <View style={styles.midTrack}>
            <View style={styles.midLine} />
            <View style={styles.midPlane}>
              <Ionicons name="airplane" size={12} color={colors.textFaint} />
            </View>
          </View>
        </View>
        <View style={[styles.end, styles.endRight]}>
          <Text
            style={styles.code}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
          >
            {f.arr.iata}
          </Text>
          <View style={styles.timeRow}>
            <Text style={[styles.time, arrLate ? styles.late : null]}>{endClock(f.arr, 'best')}</Text>
            {arrLate ? (
              <Text style={styles.planned}>{endClock(f.arr, 'scheduled')}</Text>
            ) : null}
          </View>
        </View>
      </View>

      {airborne ? <ProgressBar progress={progress} /> : null}

      <View style={styles.bottom}>
        <Text style={styles.meta} numberOfLines={1}>
          {place || f.dep.city || ''}
        </Text>
        <Text style={[styles.hint, { color: toneColor(status.tone) }]} numberOfLines={1}>
          {tripHint(f, now)}
        </Text>
      </View>

      {latestChange ? (
        <View style={styles.changeWrap}>
          <Ionicons name="notifications-outline" size={13} color={colors.warn} />
          <Text style={styles.change} numberOfLines={1}>
            {latestChange.label} {latestChange.from} → {latestChange.to}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    paddingTop: 18,
    marginBottom: 12,
    overflow: 'hidden',
    ...shadow.card,
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.994 }] },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, opacity: 0.9 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topText: { flex: 1 },
  flightNo: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  airline: { color: colors.textDim, fontSize: 12, marginTop: 1 },
  pending: { color: colors.textDim, fontSize: 13, marginTop: 6 },
  route: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 16 },
  end: { flex: 1 },
  endRight: { alignItems: 'flex-end' },
  code: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: 1.5, lineHeight: 42 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  time: { color: colors.text, fontSize: 17, fontWeight: '700' },
  late: { color: colors.warn },
  planned: { color: colors.textFaint, fontSize: 13, textDecorationLine: 'line-through' },
  mid: { width: 96, alignItems: 'center', paddingBottom: 6, gap: 6 },
  duration: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  midTrack: { width: '100%', height: 14, justifyContent: 'center', alignItems: 'center' },
  midLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: colors.border, borderRadius: 1 },
  midPlane: {
    backgroundColor: colors.surface,
    paddingHorizontal: 4,
  },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    gap: 10,
  },
  meta: { color: colors.textDim, fontSize: 13, flexShrink: 1 },
  hint: { fontSize: 13, fontWeight: '800' },
  changeWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  change: { color: colors.warn, fontSize: 13, fontWeight: '600', flex: 1 },
});
