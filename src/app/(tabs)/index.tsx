import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteArc } from '../../components/Brand';
import { FlightCard } from '../../components/FlightCard';
import { Gradient } from '../../components/Gradient';
import { Kpi, KpiRow } from '../../components/Kpi';
import { ScreenHeader } from '../../components/ScreenHeader';
import { TrainCard } from '../../components/TrainCard';
import { computeRailStats, groupTrainTrips } from '../../services/trainTrips';
import { Chips, EmptyState } from '../../components/Section';
import {
  arrTimeMs,
  effectiveStatus,
  endClock,
  flightProgress,
  isAirborne,
  statusInfo,
  tripHint,
} from '../../services/flightModel';
import { completedTrips, computeFootprint } from '../../services/stats';
import { deviceToday, diffDays, formatCountdown, formatDateLabel } from '../../services/time';
import { FREE_MONTHLY_QUOTA, useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';
import type { Trip } from '../../types';

type Filter = 'all' | 'upcoming' | 'done';
type Mode = 'flight' | 'train';

const FILTERS: { label: string; value: Filter }[] = [
  { label: '全部', value: 'all' },
  { label: '待飞', value: 'upcoming' },
  { label: '已飞', value: 'done' },
];

interface TripSection {
  title: string;
  data: Trip[];
}

function groupTrips(trips: Trip[]): TripSection[] {
  const byDate = new Map<string, Trip[]>();
  for (const trip of trips) {
    const list = byDate.get(trip.date) ?? [];
    list.push(trip);
    byDate.set(trip.date, list);
  }
  const today = deviceToday();
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, data]) => {
      const delta = diffDays(date, today);
      const prefix = delta === 0 ? '今天' : delta === 1 ? '明天' : delta === -1 ? '昨天' : '';
      return { title: prefix ? `${prefix} · ${formatDateLabel(date)}` : formatDateLabel(date), data };
    });
}

function formatKm(km: number): string {
  if (km >= 10000) return `${(km / 10000).toFixed(1)}万`;
  return km.toLocaleString('en-US');
}

/** 下一班（或正在飞）的航班，用于顶部主卡。 */
function pickNext(trips: Trip[], now: number): Trip | null {
  for (const trip of trips) {
    const f = trip.flight;
    if (!f) continue;
    const status = effectiveStatus(f, now);
    if (status === 'landed' || status === 'cancelled' || status === 'diverted' || status === 'incident') {
      continue;
    }
    if (status === 'active') return trip;
    const arr = arrTimeMs(f);
    if (arr != null && arr <= now) continue;
    return trip;
  }
  return null;
}

function NextFlightCard({
  trip,
  now,
  onPress,
}: {
  trip: Trip;
  now: number;
  onPress: () => void;
}) {
  const f = trip.flight!;
  const status = statusInfo(f, now);
  const progress = flightProgress(f, now);
  const airborne = isAirborne(f, now);
  const arrMs = arrTimeMs(f);
  const countdown = arrMs != null && arrMs > now ? `${formatCountdown(arrMs - now)}后到达` : null;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => (pressed ? styles.heroPressed : null)}>
      <Gradient name="night" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroEyebrow}>{airborne ? '正在飞行' : '下一班'}</Text>
          <View style={styles.heroPill}>
            <View style={styles.heroDot} />
            <Text style={styles.heroPillText}>{status.text}</Text>
          </View>
        </View>

        <View style={styles.heroRoute}>
          <View>
            <Text
              style={styles.heroCode}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {f.dep.iata}
            </Text>
            <Text style={styles.heroTime}>{endClock(f.dep, 'best')}</Text>
          </View>
          <View style={styles.heroMid}>
            <Text style={styles.heroDur} numberOfLines={1}>
              {f.dep.city ?? ''}
            </Text>
            <RouteArc
              width={92}
              height={30}
              progress={progress != null && progress > 0 && progress < 1 ? progress : null}
              trackColor="rgba(245,239,227,0.45)"
              dotColor={colors.paper}
            />
            <Text style={styles.heroDur} numberOfLines={1}>
              {f.arr.city ?? ''}
            </Text>
          </View>
          <View style={styles.heroEnd}>
            <Text
              style={styles.heroCode}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {f.arr.iata}
            </Text>
            <Text style={styles.heroTime}>{endClock(f.arr, 'best')}</Text>
          </View>
        </View>

        <Text style={styles.heroMeta} numberOfLines={1}>
          {f.flightIata} · {f.airlineName ?? f.airlineIata ?? ''}
        </Text>

        {progress != null && progress > 0 && progress < 1 ? (
          <View style={styles.heroTrack}>
            <View style={[styles.heroFill, { width: `${progress * 100}%` }]} />
          </View>
        ) : null}

        <Text style={styles.heroHint} numberOfLines={1}>
          {countdown ?? tripHint(f, now)}
        </Text>
      </Gradient>
    </Pressable>
  );
}

export default function TripsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const {
    ready,
    trips,
    trainTrips,
    settings,
    apiKey,
    quota,
    refreshing,
    notice,
    now,
    refreshAll,
    clearNotice,
  } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [mode, setMode] = useState<Mode>(params.mode === 'train' ? 'train' : 'flight');
  // 从添加页保存动车后跳回带 mode=train，切到动车列表
  const [seenModeParam, setSeenModeParam] = useState(params.mode);
  if (params.mode !== seenModeParam) {
    setSeenModeParam(params.mode);
    if (params.mode === 'train') setMode('train');
    else if (params.mode === 'flight') setMode('flight');
  }
  const trainGroups = useMemo(() => groupTrainTrips(trainTrips, now), [trainTrips, now]);
  const railStats = useMemo(() => computeRailStats(trainTrips, now), [trainTrips, now]);

  const completedIds = useMemo(
    () => new Set(completedTrips(trips, now).map((t) => t.id)),
    [trips, now],
  );
  const footprint = useMemo(() => computeFootprint(trips, now), [trips, now]);
  const next = useMemo(() => pickNext(trips, now), [trips, now]);

  const shown = useMemo(() => {
    if (filter === 'all') return trips;
    if (filter === 'done') return trips.filter((t) => completedIds.has(t.id));
    return trips.filter((t) => !completedIds.has(t.id));
  }, [trips, filter, completedIds]);

  const sections = useMemo(() => groupTrips(shown), [shown]);

  const demo = settings.dataSource === 'demo';
  const subtitle = demo
    ? '演示数据'
    : apiKey
      ? `实时数据 · 本月已用 ${quota.count}/${FREE_MONTHLY_QUOTA}`
      : '未配置 API Key';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        eyebrow="云迹 AIRTRAIL"
        title="我的行程"
        subtitle={mode === 'train' ? '手动记录 · 出发提醒 · 票根生成' : subtitle}
        right={
          <Pressable
            onPress={() => router.push(mode === 'train' ? '/add?kind=train' : '/add')}
            style={styles.headerBtn}
          >
            <Ionicons name="add" size={22} color={colors.paper} />
          </Pressable>
        }
      />

      <View style={styles.modeRow}>
        <Chips
          options={[
            { label: `航班 ${trips.length}`, value: 'flight' as const },
            { label: `动车 ${trainTrips.length}`, value: 'train' as const },
          ]}
          value={mode}
          onChange={setMode}
        />
      </View>

      {notice ? (
        <Pressable onPress={clearNotice} style={styles.notice}>
          <Ionicons name="alert-circle-outline" size={15} color={colors.bad} />
          <Text style={styles.noticeText}>{notice}（点此关闭）</Text>
        </Pressable>
      ) : null}

      {!ready ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : mode === 'train' ? (
        <SectionList
          sections={[
            ...(trainGroups.upcoming.length
              ? [{ title: `待出发 ${railStats.upcomingCount} 段`, data: trainGroups.upcoming }]
              : []),
            ...(trainGroups.done.length
              ? [{ title: `已完成 ${railStats.completedCount} 段`, data: trainGroups.done }]
              : []),
          ]}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TrainCard
              trip={item}
              now={now}
              onPress={() => router.push(`/train/edit?id=${item.id}`)}
            />
          )}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionTitle}>{section.title}</Text>
          )}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          ListEmptyComponent={
            <EmptyState
              title="还没有动车记录"
              subtitle="手动记下车次和起讫站，出发前会提醒你，坐完还能一键生成火车票根"
              action={
                <Pressable onPress={() => router.push('/add?kind=train')} style={styles.action}>
                  <Text style={styles.actionText}>添加动车记录</Text>
                </Pressable>
              }
            />
          }
        />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <FlightCard trip={item} now={now} onPress={() => router.push(`/flight/${item.id}`)} />
          )}
          renderSectionHeader={({ section }) => (
            <Text style={styles.sectionTitle}>{section.title}</Text>
          )}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refreshAll(true)}
              tintColor={colors.accent}
            />
          }
          ListHeaderComponent={
            <View>
              {!demo && !apiKey ? (
                <Pressable onPress={() => router.push('/settings')} style={styles.banner}>
                  <Ionicons name="key-outline" size={16} color={colors.accent} />
                  <Text style={styles.bannerText}>
                    尚未填写 API Key，点此前往设置；也可以在设置里切换成演示数据先看效果
                  </Text>
                </Pressable>
              ) : null}

              {next ? (
                <NextFlightCard
                  trip={next}
                  now={now}
                  onPress={() => router.push(`/flight/${next.id}`)}
                />
              ) : null}

              <KpiRow>
                <Kpi
                  flex={1.7}
                  value={formatKm(footprint.totalKm)}
                  label="里程 km"
                  accent={colors.accent}
                  onPress={() => router.push('/stats/mileage')}
                />
                <Kpi
                  value={`${footprint.airportCount}`}
                  label="机场"
                  accent={colors.accentViolet}
                  onPress={() => router.push('/stats/airports')}
                />
                <Kpi
                  value={`${footprint.airlines.length}`}
                  label="航司"
                  accent={colors.accentTeal}
                  onPress={() => router.push('/stats/airlines')}
                />
                <Kpi
                  value={`${footprint.countryCount}`}
                  label="国家/地区"
                  accent={colors.ok}
                  onPress={() => router.push('/footprint')}
                />
              </KpiRow>

              <Chips
                options={FILTERS.map((f) => ({
                  ...f,
                  label:
                    f.value === 'all'
                      ? `全部 ${trips.length}`
                      : f.value === 'upcoming'
                        ? `待飞 ${footprint.upcomingCount}`
                        : `已飞 ${footprint.completedCount}`,
                }))}
                value={filter}
                onChange={setFilter}
              />
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title={filter === 'all' ? '还没有行程' : '这里还是空的'}
              subtitle={
                filter === 'all'
                  ? '去「添加」页输入航班号和日期，把航班加进来'
                  : '换个筛选条件看看'
              }
              action={
                filter === 'all' ? (
                  <Pressable onPress={() => router.push('/add')} style={styles.action}>
                    <Text style={styles.actionText}>添加航班</Text>
                  </Pressable>
                ) : undefined
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: `${colors.bad}22`,
    borderWidth: 1,
    borderColor: `${colors.bad}66`,
  },
  noticeText: { color: colors.bad, fontSize: 13, flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bannerText: { color: colors.textDim, fontSize: 13, lineHeight: 18, flex: 1 },
  loading: { marginTop: 40 },
  modeRow: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  list: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 24 },
  sectionTitle: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 8,
  },
  action: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  actionText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
  hero: {
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 14,
    overflow: 'hidden',
    ...shadow.card,
  },
  heroPressed: { opacity: 0.92 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroEyebrow: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  heroPillText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  heroRoute: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  heroCode: { color: colors.paper, fontSize: 34, fontWeight: '800', letterSpacing: 2.5, lineHeight: 40, fontVariant: ['tabular-nums'] },
  heroTime: { color: 'rgba(255,255,255,0.92)', fontSize: 16, fontWeight: '700', marginTop: 2 },
  heroEnd: { alignItems: 'flex-end' },
  heroMid: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  heroDur: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600' },
  heroMeta: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '600', marginTop: 12 },
  heroTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginTop: 12,
    overflow: 'hidden',
  },
  heroFill: { height: 4, borderRadius: 2, backgroundColor: colors.gold },
  heroHint: { color: '#fff', fontSize: 13, fontWeight: '800', marginTop: 10 },
});
