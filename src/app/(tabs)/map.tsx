import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AirlineBadge } from '../../components/AirlineBadge';
import { FlightMap } from '../../components/FlightMap';
import { ScreenHeader } from '../../components/ScreenHeader';
import { EmptyState } from '../../components/Section';
import { StatusPill } from '../../components/StatusPill';
import { endClock, statusInfo, tripHint } from '../../services/flightModel';
import { toMapFlight } from '../../services/mapData';
import { useApp } from '../../state/AppContext';
import { colors, radius, shadow } from '../../theme';

export default function MapScreen() {
  const router = useRouter();
  const { trips, now } = useApp();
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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScreenHeader
        eyebrow="LIVE MAP"
        title="飞行地图"
        subtitle={
          flights.length === 0
            ? '暂无航班'
            : `${routeCount} 条航路 · ${airborne} 架有实时位置`
        }
      />

      {flights.length === 0 ? (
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
  mapWrap: { paddingHorizontal: 20, marginBottom: 8 },
  action: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  actionText: { color: colors.bgDeep, fontSize: 14, fontWeight: '800' },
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
