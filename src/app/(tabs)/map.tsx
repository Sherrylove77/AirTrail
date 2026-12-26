import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AirlineBadge } from '../../components/AirlineBadge';
import { FlightMap } from '../../components/FlightMap';
import { RailMap } from '../../components/RailMap';
import { ScreenHeader } from '../../components/ScreenHeader';
import { TrainCard } from '../../components/TrainCard';
import { TransportModeSwitch } from '../../components/TransportModeSwitch';
import { buildRailMapData } from '../../services/railMap';
import { groupTrainTrips } from '../../services/trainTrips';
import type { TransportMode } from '../../types';
import { EmptyState } from '../../components/Section';
import { StatusPill } from '../../components/StatusPill';
import { endClock, statusInfo, tripHint } from '../../services/flightModel';
import { toMapFlight } from '../../services/mapData';
import { useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';

export default function MapScreen() {
  const router = useRouter();
  const { trips, trainTrips, now, settings, updateSettings } = useApp();
  const mode: TransportMode = settings.transportMode;
  const setMode = (next: TransportMode) => void updateSettings({ transportMode: next });
  const { height } = useWindowDimensions();

  const items = useMemo(
    () =>
      trips
        .filter((t) => t.flight)
        .map((t) => ({ trip: t, map: toMapFlight(t.id, t.flight!, now, t.trace) })),
    [trips, now],
  );
  const flights = useMemo(() => items.map((i) => i.map).filter((m) => m !== null), [items]);
  const airborne = flights.filter((f) => f.live).length;
  const routeCount = items.filter((i) => i.map).length;

  const railData = useMemo(() => buildRailMapData(trainTrips, now), [trainTrips, now]);
  const railGroups = useMemo(() => groupTrainTrips(trainTrips, now), [trainTrips, now]);
  const railList = useMemo(
    () => [...railGroups.upcoming, ...railGroups.done],
    [railGroups],
  );
  const railRouteCount = railData.routes.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        eyebrow={mode === 'flight' ? 'LIVE MAP' : 'RAIL MAP'}
        title={mode === 'flight' ? '飞行地图' : '铁路地图'}
        subtitle={
          mode === 'flight'
            ? flights.length === 0
              ? '暂无航班'
              : `${routeCount} 条航路 · ${airborne} 架有实时位置`
            : railList.length === 0
              ? '暂无动车记录'
              : `${railRouteCount} 条铁路线 · ${railData.stations.length} 个车站${railData.running.length > 0 ? ` · ${railData.running.length} 趟行驶中（位置按时刻估算）` : ''}`
        }
      />
      <View style={styles.switchWrap}>
        <TransportModeSwitch value={mode} onChange={setMode} />
      </View>

      {mode === 'rail' ? (
        railList.length === 0 ? (
          <EmptyState
            title="暂无动车记录"
            subtitle="添加动车行程后，这里会显示你的铁路网络和行驶中的列车"
            action={
              <Pressable onPress={() => router.push('/add?kind=train')} style={styles.action}>
                <Text style={styles.actionText}>添加动车</Text>
              </Pressable>
            }
          />
        ) : (
          <>
            <View style={styles.mapWrap}>
              {railData.stations.length > 0 ? (
                <RailMap
                  data={{
                    routes: railData.routes,
                    stations: railData.stations,
                    running: railData.running,
                  }}
                  height={Math.round(height * 0.46)}
                />
              ) : (
                <View style={[styles.mapEmpty, { height: Math.round(height * 0.46) }]}>
                  <Text style={styles.mapEmptyText}>车站坐标未覆盖，暂无法绘制铁路线</Text>
                </View>
              )}
              {railData.unlocated.length > 0 ? (
                <Text style={styles.unlocated}>
                  {railData.unlocated.length} 个车站暂未定位，未在地图显示
                </Text>
              ) : null}
            </View>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {railList.map((trip) => (
                <TrainCard
                  key={trip.id}
                  trip={trip}
                  now={now}
                  onPress={() => router.push(`/train/${trip.id}`)}
                />
              ))}
            </ScrollView>
          </>
        )
      ) : flights.length === 0 ? (
        <EmptyState
          title="暂无可绘制的航班"
          subtitle="添加行程后，这里会显示航路和飞机的实时位置"
          action={
            <Pressable onPress={() => router.push('/add')} style={styles.action}>
              <Text style={styles.actionText}>添加航班</Text>
            </Pressable>
          }
        />
      ) : (
        <>
          <View style={styles.mapWrap}>
            <FlightMap flights={flights} height={Math.round(height * 0.46)} />
          </View>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {items.map(({ trip, map }) => {
              const f = trip.flight!;
              const status = statusInfo(f, now);
              return (
                <Pressable
                  key={trip.id}
                  style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
                  onPress={() => router.push(`/flight/${trip.id}`)}
                >
                  <AirlineBadge code={f.airlineIata} size={38} />
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>
                      {f.dep.iata}
                      <Text style={styles.rowArrow}> → </Text>
                      {f.arr.iata}
                      <Text style={styles.rowFlight}>  {f.flightIata}</Text>
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {map ? `${endClock(f.dep, 'best')} - ${endClock(f.arr, 'best')} · ${tripHint(f, now)}` : '缺少机场坐标，无法绘制航路'}
                    </Text>
                  </View>
                  <StatusPill info={status} size="sm" />
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  switchWrap: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  mapWrap: {
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  mapEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  mapEmptyText: { color: colors.textDim, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  unlocated: { color: colors.textFaint, fontSize: 12, marginTop: 8 },
  action: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  actionText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
  list: { width: '100%', maxWidth: 860, alignSelf: 'center', flex: 1 },
  listContent: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { opacity: 0.85 },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  rowArrow: { color: colors.accent, fontSize: 14 },
  rowFlight: { color: colors.textDim, fontSize: 12, fontWeight: '600', letterSpacing: 0 },
  rowSub: { color: colors.textDim, fontSize: 12, marginTop: 3 },
});
