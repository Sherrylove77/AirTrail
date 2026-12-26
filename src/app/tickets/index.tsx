import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Chips, EmptyState } from '../../components/Section';
import { TicketStubCard } from '../../components/TicketStubCard';
import {
  filterStubs,
  groupStubsByYear,
  stubDraftFromTrip,
  stubYears,
  TICKET_KINDS,
  type TicketKind,
} from '../../services/ticketStubs';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

/** 票根册：年份时间线 + 票种筛选；航班可从已有行程一键生成。 */
export default function TicketAlbumScreen() {
  const router = useRouter();
  const { ticketStubs, trips, addTicketStub } = useApp();
  const { width } = useWindowDimensions();
  const twoCol = width >= 700;
  const [kind, setKind] = useState<TicketKind | 'all'>('all');
  const [year, setYear] = useState<number | 'all'>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const years = useMemo(() => stubYears(ticketStubs), [ticketStubs]);
  const groups = useMemo(
    () => groupStubsByYear(filterStubs(ticketStubs, kind, year)),
    [ticketStubs, kind, year],
  );

  const generatable = useMemo(() => {
    const done = new Set(ticketStubs.map((s) => s.sourceTripId).filter(Boolean));
    return trips.filter((t) => t.flight && !done.has(t.id));
  }, [trips, ticketStubs]);

  async function generateFromTrip(tripId: string) {
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) return;
    const draft = stubDraftFromTrip(trip);
    if (!draft) return;
    const stub = await addTicketStub(draft);
    setNotice('已生成航班票根，点开可以补回忆和照片。');
    router.push(`/tickets/${stub.id}`);
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <View style={styles.headRow}>
        <View style={styles.headText}>
          <Text style={styles.title}>票根册</Text>
          <Text style={styles.sub}>
            {ticketStubs.length > 0
              ? `已收藏 ${ticketStubs.length} 张 · 纪念票根，不可乘车/入场`
              : '把航班、火车、演出和电影的票根留下来'}
          </Text>
        </View>
        <Pressable onPress={() => router.push('/tickets/edit')} style={styles.addBtn}>
          <Ionicons name="add" size={16} color={colors.paper} />
          <Text style={styles.addBtnText}>新建票根</Text>
        </Pressable>
      </View>

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {ticketStubs.length > 0 ? (
        <>
          <Chips
            options={[
              { label: '全部', value: 'all' as const },
              ...TICKET_KINDS.map((k) => ({ label: k.label, value: k.value })),
            ]}
            value={kind}
            onChange={setKind}
          />
          {years.length > 1 ? (
            <View style={styles.yearRow}>
              <Chips
                options={[
                  { label: '全部年份', value: 'all' as const },
                  ...years.map((y) => ({ label: `${y}`, value: y })),
                ]}
                value={year}
                onChange={setYear}
              />
            </View>
          ) : null}
        </>
      ) : null}

      {groups.length === 0 ? (
        <EmptyState
          title={ticketStubs.length === 0 ? '还没有票根' : '这个筛选下没有票根'}
          subtitle={
            ticketStubs.length === 0
              ? '从已有航班一键生成，或手动新建火车、演唱会、电影票根'
              : '换个票种或年份看看'
          }
        />
      ) : (
        groups.map((group) => (
          <View key={group.year} style={styles.group}>
            <View style={styles.yearHead}>
              <Text style={styles.yearText}>{group.year}</Text>
              <View style={styles.yearLine} />
              <Text style={styles.yearCount}>{group.stubs.length} 张</Text>
            </View>
            <View style={twoCol ? styles.grid : undefined}>
              {group.stubs.map((stub) => (
                <View key={stub.id} style={twoCol ? styles.gridItem : styles.listItem}>
                  <TicketStubCard stub={stub} onPress={() => router.push(`/tickets/${stub.id}`)} />
                </View>
              ))}
            </View>
          </View>
        ))
      )}

      {generatable.length > 0 ? (
        <View style={styles.genBox}>
          <Text style={styles.genTitle}>从航班行程生成</Text>
          <Text style={styles.genSub}>已有行程一键变票根，已生成的不会重复出现。</Text>
          {generatable.slice(0, 8).map((trip) => {
            const f = trip.flight!;
            return (
              <Pressable
                key={trip.id}
                onPress={() => void generateFromTrip(trip.id)}
                style={styles.genRow}
              >
                <Ionicons name="airplane-outline" size={16} color={colors.accent} />
                <Text style={styles.genText} numberOfLines={1}>
                  {f.dep.city ?? f.dep.iata} → {f.arr.city ?? f.arr.iata} · {f.flightIata} ·{' '}
                  {f.date}
                </Text>
                <Text style={styles.genAction}>生成</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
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
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  headText: { flex: 1 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: 0.5 },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 4 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  addBtnText: { color: colors.paper, fontSize: 13, fontWeight: '800' },
  notice: { color: colors.ok, fontSize: 13, fontWeight: '600', marginBottom: 12 },
  yearRow: { marginTop: 10 },
  group: { marginTop: 18 },
  yearHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  yearText: { color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  yearLine: { flex: 1, height: 1, backgroundColor: colors.border },
  yearCount: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
  listItem: { marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridItem: { width: '48.5%' },
  genBox: {
    marginTop: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 16,
  },
  genTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  genSub: { color: colors.textFaint, fontSize: 12, marginTop: 4, marginBottom: 8 },
  genRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  genText: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '600' },
  genAction: { color: colors.accent, fontSize: 13, fontWeight: '800' },
});
