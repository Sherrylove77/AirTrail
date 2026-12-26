import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AircraftSilhouette } from '../../components/AircraftSilhouette';
import { AircraftArt } from '../../components/ModelArt';
import { aircraftArtSlug } from '../../services/modelImages';
import { Donut, DonutLegend, type DonutSlice } from '../../components/Donut';
import { FitText } from '../../components/FitText';
import { FootprintMap } from '../../components/FootprintMap';
import { RailBoardCard } from '../../components/RailBoardCard';
import { TransportModeSwitch } from '../../components/TransportModeSwitch';
import { computeRailOverview } from '../../services/railStats';
import { RankBar } from '../../components/Kpi';
import { kpiValueFontSize } from '../../components/kpiLayout';
import type { FootprintData } from '../../components/mapHtml';
import { ScreenHeader } from '../../components/ScreenHeader';
import { Chips, EmptyState, Section } from '../../components/Section';
import { FlagRow, MrzStrip } from '../../components/TravelDocs';
import { countryName, flagEmoji } from '../../services/airports';
import { endClock } from '../../services/flightModel';
import { completedTrips, computeFootprint } from '../../services/stats';
import {
  FOOTPRINT_SECTION_LABEL,
  moveVisibleFootprintSection,
  normalizeFootprintOrder,
  visibleFootprintSections,
  type FootprintSectionId,
} from '../../services/footprintOrder';
import type { TransportMode } from '../../types';
import { formatDateLabel, formatDuration } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius, toneColor } from '../../theme';

type Metric = 'airline' | 'airport' | 'country';
type YearFilter = 'all' | number;

const PALETTE = [
  colors.accent,
  colors.accentTeal,
  colors.accentViolet,
  colors.accentCoral,
  colors.info,
  colors.ok,
  colors.warn,
];

const METRIC_OPTIONS: { label: string; value: Metric }[] = [
  { label: '航司', value: 'airline' },
  { label: '机场', value: 'airport' },
  { label: '国家', value: 'country' },
];

const METRIC_TITLE: Record<Metric, string> = {
  airline: '常飞航司',
  airport: '到访机场',
  country: '国家 / 地区',
};

function formatKm(km: number): string {
  return km.toLocaleString('en-US');
}

function mrzHolder(name: string): string {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .replace(/ +/g, '<');
  return cleaned || 'AIRTRAIL';
}

function CardKpi({
  value,
  label,
  onPress,
}: {
  value: string;
  label: string;
  onPress?: () => void;
}) {
  const body = (
    <View style={styles.cardKpi}>
      <Text
        style={styles.cardKpiLabel}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        maxFontSizeMultiplier={1.2}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.cardKpiValue,
          { fontSize: kpiValueFontSize(value, 26), lineHeight: kpiValueFontSize(value, 26) + 6 },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        maxFontSizeMultiplier={1.2}
      >
        {value}
        {onPress ? <Text style={styles.cardKpiChevron}> ›</Text> : null}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.cardKpiPress, pressed ? styles.pressed : null]}
    >
      {body}
    </Pressable>
  );
}


function TicketAlbumEntry({ count, onPress }: { count: number; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.ticketEntry}>
      <View style={styles.ticketIcon}>
        <Ionicons name="ticket-outline" size={20} color={colors.gold} />
      </View>
      <View style={styles.ticketText}>
        <Text style={styles.ticketTitle}>票根册</Text>
        <Text style={styles.ticketSub}>
          {count > 0
            ? `已收藏 ${count} 张 · 航班 / 火车 / 演出 / 电影`
            : '航班、火车、演出、电影的纪念票根'}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </Pressable>
  );
}

function RailEntryRow({
  icon,
  title,
  sub,
  onPress,
  last = false,
}: {
  icon: 'trophy-outline' | 'train-outline' | 'map-outline';
  title: string;
  sub: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.railEntry,
        last ? styles.railEntryLast : null,
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={styles.railEntryIcon}>
        <Ionicons name={icon} size={17} color={colors.accent} />
      </View>
      <View style={styles.railEntryText}>
        <Text style={styles.railEntryTitle} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {title}
        </Text>
        <Text style={styles.railEntrySub} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {sub}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={colors.textFaint} />
    </Pressable>
  );
}

export default function FootprintScreen() {
  const router = useRouter();
  const { trips, trainTrips, now, settings, ticketStubs, updateSettings } = useApp();
  const [year, setYear] = useState<YearFilter>('all');
  const [metric, setMetric] = useState<Metric>('airline');
  const mode: TransportMode = settings.transportMode;
  const setMode = (next: TransportMode) => void updateSettings({ transportMode: next });
  const [editingOrder, setEditingOrder] = useState(false);
  const sectionOrder = normalizeFootprintOrder(settings.footprintOrder);
  function moveSection(id: FootprintSectionId, direction: 'up' | 'down') {
    void updateSettings({
      footprintOrder: moveVisibleFootprintSection(sectionOrder, mode, id, direction),
    });
  }
  const visibleOrder = visibleFootprintSections(sectionOrder, mode);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const t of trips) if (t.flight) set.add(t.date.slice(0, 4));
    return [...set].sort((a, b) => b.localeCompare(a)).map(Number);
  }, [trips]);

  const yearOptions = useMemo(
    () => [{ label: '全部', value: 'all' as const }, ...years.map((y) => ({ label: `${y}`, value: y }))],
    [years],
  );

  const filtered = useMemo(
    () =>
      year === 'all'
        ? trips
        : trips.filter((t) => t.date.startsWith(String(year))),
    [trips, year],
  );

  const fp = useMemo(() => computeFootprint(filtered, now), [filtered, now]);
  const recent = useMemo(() => completedTrips(filtered, now).slice(0, 4), [filtered, now]);

  const mapData = useMemo<FootprintData>(
    () => ({
      routes: fp.routes,
      airports: fp.airports
        .filter((a) => a.lat != null && a.lng != null)
        .map((a) => ({ iata: a.iata, name: a.name, lat: a.lat!, lng: a.lng!, visits: a.visits })),
    }),
    [fp],
  );
  const railOverview = useMemo(() => computeRailOverview(trainTrips, now), [trainTrips, now]);

  const slices = useMemo<DonutSlice[]>(() => {
    const push = (
      items: { key: string; label: string; value: number }[],
    ): DonutSlice[] =>
      items.map((item, i) => ({
        key: item.key,
        label: item.label,
        value: item.value,
        color: PALETTE[i % PALETTE.length],
      }));

    if (metric === 'airline') {
      return push(
        fp.airlines.slice(0, 5).map((a) => ({ key: a.code, label: a.name, value: a.count })),
      );
    }
    if (metric === 'airport') {
      return push(
        fp.airports.slice(0, 5).map((a) => ({
          key: a.iata,
          label: `${a.iata}${a.city ? ` ${a.city}` : ''}`,
          value: a.visits,
        })),
      );
    }
    return push(
      fp.countries.slice(0, 5).map((c) => ({
        key: c.code,
        label: countryName(c.code),
        value: c.airports,
      })),
    );
  }, [metric, fp]);

  const rankItems = useMemo(() => {
    if (metric === 'airline') {
      const max = fp.airlines[0]?.count ?? 1;
      return fp.airlines.slice(0, 6).map((a) => ({
        key: a.code,
        label: a.name,
        value: `${a.count} 段`,
        ratio: a.count / max,
      }));
    }
    if (metric === 'airport') {
      const max = fp.airports[0]?.visits ?? 1;
      return fp.airports.slice(0, 6).map((a) => ({
        key: a.iata,
        label: `${a.iata}${a.city ? ` · ${a.city}` : ''}`,
        value: a.visits > 1 ? `${a.visits} 次` : '1 次',
        ratio: a.visits / max,
      }));
    }
    const max = fp.countries[0]?.airports ?? 1;
    return fp.countries.slice(0, 6).map((c) => ({
      key: c.code,
      label: `${flagEmoji(c.code)} ${countryName(c.code)}`,
      value: `${c.airports} 座机场`,
      ratio: c.airports / max,
    }));
  }, [metric, fp]);

  const mrzLines = useMemo(() => {
    const stamp = new Date(now).toISOString().slice(0, 10).replace(/-/g, '');
    const span = year === 'all' ? 'ALLTIME' : `${year}`;
    const holder = mrzHolder(settings.travelerName);
    const line1 = `${span}<${holder}<<MEMBER${fp.flightCount}<<<AIRTRAIL`;
    const line2 = `ISSUED${stamp}<<<${fp.totalKm}KM<<<${fp.airportCount}APT<<<AIRTRAIL`;
    return [line1.padEnd(46, '<').slice(0, 46), line2.padEnd(46, '<').slice(0, 46)];
  }, [now, year, settings.travelerName, fp.flightCount, fp.totalKm, fp.airportCount]);

  if (fp.flightCount === 0 && mode === 'flight') {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScreenHeader
          eyebrow="TRAVEL LOG"
          title="飞行足迹"
          subtitle="把每一次起落都留在世界地图上"
          right={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => router.push('/stats/travel-passport')} style={styles.passportBtn}>
                <Ionicons name="earth-outline" size={15} color={colors.accent} />
                <Text style={styles.passportBtnText}>旅行护照</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/passport')} style={styles.passportBtn}>
                <Ionicons name="book-outline" size={15} color={colors.accent} />
                <Text style={styles.passportBtnText}>证件</Text>
              </Pressable>
            </View>
          }
        />
        <ScrollView contentContainerStyle={styles.emptyTicketWrap}>
          <TransportModeSwitch value={mode} onChange={setMode} />
          <TicketAlbumEntry
            count={ticketStubs.length}
            onPress={() => router.push('/tickets')}
          />
        </ScrollView>
        <EmptyState
          title="还没有足迹"
          subtitle="添加并完成航班后，这里会统计你的里程、机场与航线"
          action={
            <Pressable onPress={() => router.push('/add')} style={styles.action}>
              <Text style={styles.actionText}>添加航班</Text>
            </Pressable>
          }
        />
      </SafeAreaView>
    );
  }

  const sections: Record<FootprintSectionId, ReactNode> = {
    flights: (
      <View style={styles.card}>
        <View style={styles.mapWrap}>
          <FootprintMap data={mapData} height={188} rounded={false} bordered={false} />
        </View>
        <View style={styles.cardBody}>
          <FlagRow countries={fp.countries.map((c) => c.code)} itemStyle={styles.flagOnDark} />
          <View style={styles.cardHead}>
            <View style={styles.cardHeadText}>
              <FitText style={styles.cardTitle}>MY FLIGHTS</FitText>
              <Text style={styles.cardSub}>
                {(settings.travelerName || 'AIRTRAIL').toUpperCase()} · 云迹飞行护照
              </Text>
            </View>
            <View style={styles.cardSeal}>
              <Ionicons name="airplane" size={18} color={colors.accent} />
            </View>
          </View>
          <View style={styles.cardDivider} />
          <View style={styles.cardKpiRow}>
            <CardKpi value={`${fp.flightCount}`} label="FLIGHTS 航班" />
            <CardKpi
              value={formatKm(fp.totalKm)}
              label="DISTANCE 里程 km"
              onPress={() => router.push('/stats/mileage')}
            />
          </View>
          <View style={styles.cardKpiRow}>
            <CardKpi value={`${Math.round(fp.totalMinutes / 60)}h`} label="IN THE AIR 时长" />
            <CardKpi
              value={`${fp.airportCount}`}
              label="AIRPORTS 机场"
              onPress={() => router.push('/stats/airports')}
            />
            <CardKpi
              value={`${fp.airlines.length}`}
              label="AIRLINES 航司"
              onPress={() => router.push('/stats/airlines')}
            />
          </View>
          <MrzStrip lines={mrzLines} />
        </View>
      </View>
    ),
    rail: (
      <>
        <RailBoardCard
          trainTrips={trainTrips}
          now={now}
          onOpen={() => router.push('/rail')}
          onAddTrain={() => router.push('/add?kind=train')}
        />
        <Section title="铁路收藏" accent={colors.accent}>
          <RailEntryRow
            icon="trophy-outline"
            title="里程碑"
            sub={`已达成 ${railOverview.milestones.filter((m) => m.achieved).length} / ${railOverview.milestones.length} 项`}
            onPress={() => router.push('/rail')}
          />
          <RailEntryRow
            icon="train-outline"
            title="车型统计"
            sub={
              railOverview.collection.length > 0
                ? `已收藏 ${railOverview.collection.length} 种车型 · 最常乘 ${railOverview.collection[0].label}`
                : '记录动车并填写车型后生成收藏'
            }
            onPress={() => router.push('/rail')}
          />
          <RailEntryRow
            icon="map-outline"
            title="铁路地图"
            sub={`${railOverview.stationCount} 个到访车站 · 网络路线大图`}
            onPress={() => router.push('/map')}
            last
          />
        </Section>
      </>
    ),
    tickets: (
      <TicketAlbumEntry count={ticketStubs.length} onPress={() => router.push('/tickets')} />
    ),
    distribution: (
      <Section title="占比分布" accent={colors.accentViolet}>
        <Chips options={METRIC_OPTIONS} value={metric} onChange={setMetric} />
        {slices.length > 0 ? (
          <View style={styles.donutRow}>
            <Donut slices={slices} size={148} thickness={18}>
              <Text style={styles.donutValue}>
                {metric === 'airline'
                  ? fp.airlines.length
                  : metric === 'airport'
                    ? fp.airportCount
                    : fp.countryCount}
              </Text>
              <Text style={styles.donutLabel}>{METRIC_TITLE[metric].slice(0, 2)}</Text>
            </Donut>
            <DonutLegend slices={slices} />
          </View>
        ) : (
          <Text style={styles.dim}>暂无数据</Text>
        )}
      </Section>
    ),
    aircraft: (
      <Section
        title="机型收藏"
        accent={colors.accentTeal}
        right={
          <Pressable onPress={() => router.push('/stats/aircraft')} hitSlop={8}>
            <Text style={styles.sectionLink}>全部机型 ›</Text>
          </Pressable>
        }
      >
        {fp.aircraftTypes.length > 0 ? (
          <>
            {fp.aircraftTypes.slice(0, 8).map((t, i) => (
              <Pressable
                key={t.name}
                style={styles.typeRow}
                onPress={() => router.push('/stats/aircraft')}
              >
                <AircraftArt slug={aircraftArtSlug(t.code, t.name)} width={96} height={52}>
                  <AircraftSilhouette typeCode={t.code} modelText={t.name} width={96} />
                </AircraftArt>
                <View style={styles.typeMain}>
                  <View style={styles.typeHead}>
                    <Text style={styles.typeName} numberOfLines={1}>{t.name}</Text>
                    <Text style={styles.typeCount}>
                      {t.count} 段 · {Math.round(t.share * 100)}%
                    </Text>
                  </View>
                  <View style={styles.typeTrack}>
                    <View
                      style={[
                        styles.typeFill,
                        {
                          width: `${Math.max(4, Math.round(t.share * 100))}%`,
                          backgroundColor: PALETTE[i % PALETTE.length],
                        },
                      ]}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
            {fp.aircraftUnknown > 0 ? (
              <Text style={styles.dim}>
                另有 {fp.aircraftUnknown} 段机型未知（数据源未提供），未计入占比
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.dim}>暂无机型数据，手动添加航班时填写机型代码即可统计</Text>
        )}
      </Section>
    ),
    ranking: rankItems.length > 0 ? (
        <Section title={METRIC_TITLE[metric]} accent={colors.accent}>
          {rankItems.map((item, i) => (
            <RankBar
              key={item.key}
              rank={i + 1}
              label={item.label}
              value={item.value}
              ratio={item.ratio}
              color={PALETTE[i % PALETTE.length]}
              onPress={
                metric === 'airport'
                  ? () => router.push(`/stats/airport/${item.key}`)
                  : metric === 'airline'
                    ? () => router.push('/stats/airlines')
                    : undefined
              }
            />
          ))}
        </Section>
    ) : null,
    longest: fp.longest ? (
        <Section title="最远的一段" accent={colors.accentCoral}>
          <View style={styles.longest}>
            <FitText style={styles.longestRoute}>
              {fp.longest.from} → {fp.longest.to}
            </FitText>
            <Text style={styles.longestKm}>{formatKm(fp.longest.km)} km</Text>
          </View>
        </Section>
    ) : null,
    recent: recent.length > 0 ? (
        <Section title="最近飞行" accent={colors.ok}>
          {recent.map((trip, i) => {
            const f = trip.flight!;
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push(`/flight/${trip.id}`)}
                style={[styles.recent, i === recent.length - 1 ? styles.recentLast : null]}
              >
                <View style={styles.recentIcon}>
                  <Ionicons name="airplane" size={14} color={colors.accent} />
                </View>
                <View style={styles.recentText}>
                  <Text style={styles.recentRoute}>
                    {f.dep.iata} → {f.arr.iata}
                    <Text style={styles.recentCity}>
                      {'  '}
                      {f.dep.city ?? ''} - {f.arr.city ?? ''}
                    </Text>
                  </Text>
                  <Text style={styles.recentMeta}>
                    {formatDateLabel(f.date)} · {f.flightIata}
                    {f.durationMin ? ` · ${formatDuration(f.durationMin)}` : ''}
                  </Text>
                </View>
                <Text style={[styles.recentTime, { color: toneColor('ok') }]}>
                  {endClock(f.arr, 'best')}
                </Text>
              </Pressable>
            );
          })}
        </Section>
    ) : null,
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          eyebrow={mode === 'flight' ? 'TRAVEL LOG' : 'RAIL LOG'}
          title={mode === 'flight' ? '飞行足迹' : '铁路足迹'}
          subtitle={
            mode === 'flight'
              ? `已飞 ${fp.completedCount} 段 · 待飞 ${fp.upcomingCount} 段`
              : `已乘 ${railOverview.completedCount} 段 · 待出发 ${railOverview.upcomingCount} 段`
          }
          padded={false}
          right={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => router.push('/stats/travel-passport')} style={styles.passportBtn}>
                <Ionicons name="earth-outline" size={15} color={colors.accent} />
                <Text style={styles.passportBtnText}>旅行护照</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/passport')} style={styles.passportBtn}>
                <Ionicons name="book-outline" size={15} color={colors.accent} />
                <Text style={styles.passportBtnText}>证件</Text>
              </Pressable>
            </View>
          }
        />

        <TransportModeSwitch value={mode} onChange={setMode} />

        <View style={styles.yearRow}>
          <View style={styles.yearChips}>
            {mode === 'flight' ? (
              <Chips options={yearOptions} value={year} onChange={setYear} />
            ) : (
              <Text style={styles.railYearHint}>年份回放在铁路专页</Text>
            )}
          </View>
          <Pressable
            onPress={() => setEditingOrder((v) => !v)}
            style={[styles.sortBtn, editingOrder ? styles.sortBtnActive : null]}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={14}
              color={editingOrder ? colors.paper : colors.accent}
            />
            <Text style={[styles.sortBtnText, editingOrder ? styles.sortBtnTextActive : null]}>
              {editingOrder ? '完成' : '排序'}
            </Text>
          </Pressable>
        </View>
        {editingOrder ? (
          <Text style={styles.orderHint}>点「上移 / 下移」交换当前模式的组件顺序，顺序会自动保存。</Text>
        ) : null}

        {visibleOrder.map((id, index) => (
          <View key={id}>
            {editingOrder ? (
              <View style={styles.orderBar}>
                <Ionicons name="reorder-three-outline" size={16} color={colors.textDim} />
                <Text style={styles.orderLabel}>{FOOTPRINT_SECTION_LABEL[id]}</Text>
                <Pressable
                  onPress={() => moveSection(id, 'up')}
                  disabled={index === 0}
                  hitSlop={8}
                  style={[styles.orderBtn, index === 0 ? styles.orderBtnDisabled : null]}
                >
                  <Ionicons name="chevron-up" size={16} color={colors.accent} />
                  <Text style={styles.orderBtnText}>上移</Text>
                </Pressable>
                <Pressable
                  onPress={() => moveSection(id, 'down')}
                  disabled={index === visibleOrder.length - 1}
                  hitSlop={8}
                  style={[
                    styles.orderBtn,
                    index === visibleOrder.length - 1 ? styles.orderBtnDisabled : null,
                  ]}
                >
                  <Ionicons name="chevron-down" size={16} color={colors.accent} />
                  <Text style={styles.orderBtnText}>下移</Text>
                </Pressable>
              </View>
            ) : null}
            {sections[id]}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mapWrap: { position: 'relative' },
  mapEmpty: {
    height: 188,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  mapEmptyText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  mapToggle: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    backgroundColor: 'rgba(14,59,46,0.82)',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.6)',
    padding: 3,
    gap: 2,
  },
  mapToggleBtn: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: radius.pill },
  mapToggleOn: { backgroundColor: colors.gold },
  mapToggleText: { color: colors.paper, fontSize: 13, fontWeight: '800' },
  mapToggleTextOn: { color: colors.primary },
  sectionLink: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  railYearHint: { color: colors.textFaint, fontSize: 13, fontWeight: '600' },
  railEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  railEntryLast: { borderBottomWidth: 0, paddingBottom: 2 },
  railEntryIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railEntryText: { flex: 1, minWidth: 0 },
  railEntryTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  railEntrySub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32 },
  passportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  passportBtnText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  yearChips: { flex: 1 },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sortBtnText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  sortBtnTextActive: { color: colors.paper },
  orderHint: { color: colors.textFaint, fontSize: 12, marginBottom: 12 },
  orderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.gold,
  },
  orderLabel: { color: colors.text, fontSize: 13, fontWeight: '800', flex: 1 },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  orderBtnDisabled: { opacity: 0.35 },
  orderBtnText: { color: colors.accent, fontSize: 12, fontWeight: '800' },
  emptyTicketWrap: { paddingHorizontal: 20 },
  ticketEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 14,
  },
  ticketIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketText: { flex: 1 },
  ticketTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  ticketSub: { color: colors.textDim, fontSize: 12, marginTop: 3 },
  card: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: 14,
  },
  cardDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.35)',
  },
  pressed: { opacity: 0.85 },
  flagOnDark: { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: colors.primary },
  cardKpiPress: { flex: 1 },
  cardKpiChevron: { color: colors.gold, fontSize: 18, fontWeight: '800' },
  cardBody: { padding: 16, paddingTop: 14, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardHeadText: { flex: 1, minWidth: 0 },
  cardTitle: { color: colors.paper, fontSize: 24, fontWeight: '800', letterSpacing: 1.5 },
  cardSub: { color: 'rgba(255,255,255,0.65)', fontSize: 11, letterSpacing: 1, marginTop: 4 },
  cardSeal: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(232,182,90,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardKpiRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardKpi: { flex: 1, minWidth: 0, width: '100%' },
  cardKpiLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    lineHeight: 14,
  },
  cardKpiValue: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.3,
    lineHeight: 32,
    marginTop: 3,
  },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 14 },
  donutValue: { color: colors.text, fontSize: 26, fontWeight: '800' },
  donutLabel: { color: colors.textDim, fontSize: 11, marginTop: 2, letterSpacing: 0.5 },
  action: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  actionText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
  longest: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  longestRoute: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  longestKm: { color: colors.accentCoral, fontSize: 16, fontWeight: '800' },
  dim: { color: colors.textFaint, fontSize: 13, marginTop: 10 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  typeMain: { flex: 1 },
  typeHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  typeName: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  typeCount: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
  typeTrack: {
    height: 6, borderRadius: 3, backgroundColor: colors.surfaceHi, marginTop: 6, overflow: 'hidden',
  },
  typeFill: { height: '100%', borderRadius: 3 },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  recentLast: { borderBottomWidth: 0, paddingBottom: 0 },
  recentIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentText: { flex: 1 },
  recentRoute: { color: colors.text, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  recentCity: { color: colors.textDim, fontSize: 12, fontWeight: '500' },
  recentMeta: { color: colors.textFaint, fontSize: 12, marginTop: 2 },
  recentTime: { fontSize: 14, fontWeight: '800' },
});
