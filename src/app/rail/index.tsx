import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type Svg from 'react-native-svg';
import { FitText } from '../../components/FitText';
import { RankBar } from '../../components/Kpi';
import { RailBoardCard } from '../../components/RailBoardCard';
import { RailMap } from '../../components/RailMap';
import { RailPoster } from '../../components/RailPoster';
import { Chips, EmptyState, Section } from '../../components/Section';
import { TrainSilhouette } from '../../components/TrainSilhouette';
import { ModelPhoto } from '../../components/ModelPhoto';
import { trainImage } from '../../services/modelImages';
import { buildRailMapData } from '../../services/railMap';
import {
  TRAIN_CATEGORY_LABEL,
  computeRailOverview,
  railYears,
  tripsInYear,
} from '../../services/railStats';
import { sharePngBase64 } from '../../services/ticketPhotos';
import { formatDuration } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { colors, radius } from '../../theme';

type YearFilter = 'all' | number;

const PALETTE = [colors.accent, colors.accentTeal, colors.accentViolet, colors.accentCoral, colors.ok];

/**
 * 铁路专页（参考 RailDek 功能形态）：出发牌 + 网络地图年度回放 +
 * 里程碑 + 常乘路线 + 到访车站 + 列车收藏 + 年度回顾 + 海报导出。
 */
export default function RailScreen() {
  const router = useRouter();
  const { trainTrips, now } = useApp();
  const { width } = useWindowDimensions();
  const [year, setYear] = useState<YearFilter>('all');
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const posterRef = useRef<Svg | null>(null);

  const overview = useMemo(() => computeRailOverview(trainTrips, now), [trainTrips, now]);
  const years = useMemo(() => railYears(trainTrips), [trainTrips]);
  const yearTrips = useMemo(() => tripsInYear(trainTrips, year), [trainTrips, year]);
  const yearMap = useMemo(() => buildRailMapData(yearTrips, now), [yearTrips, now]);
  const yearOverview = useMemo(
    () => computeRailOverview(yearTrips, now),
    [yearTrips, now],
  );
  const yearStat = year === 'all' ? null : overview.years.find((y) => y.year === year);

  if (trainTrips.length === 0) {
    return (
      <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
        <RailBoardCard
          trainTrips={trainTrips}
          now={now}
          onOpen={() => {}}
          onAddTrain={() => router.push('/add?kind=train')}
        />
        <EmptyState
          title="铁路网络还没点亮"
          subtitle="添加第一段动车记录后，这里会出现网络地图、里程碑与列车收藏"
        />
      </ScrollView>
    );
  }

  async function onSharePoster() {
    if (!posterRef.current || sharing) return;
    setSharing(true);
    setMessage(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('生成海报超时')), 15000);
        posterRef.current?.toDataURL((data) => {
          clearTimeout(timer);
          if (data) resolve(data);
          else reject(new Error('生成海报失败'));
        });
      });
      await sharePngBase64(base64, `airtrail-rail-${year === 'all' ? 'all' : year}.png`);
      setMessage('铁路海报已生成。');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '分享失败');
    } finally {
      setSharing(false);
    }
  }

  const posterWidth = Math.min(width - 72, 340);
  const maxRoute = overview.routes[0]?.count ?? 1;

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <RailBoardCard
        trainTrips={trainTrips}
        now={now}
        onOpen={() => {}}
        onAddTrain={() => router.push('/add?kind=train')}
      />

      <Section title="铁路网络 · 年度回放" accent={colors.accent}>
        <Chips
          options={[
            { label: '全部年份', value: 'all' as const },
            ...years.map((y) => ({ label: `${y}`, value: y })),
          ]}
          value={year}
          onChange={setYear}
        />
        {yearMap.stations.length > 0 ? (
          <View style={styles.mapWrap}>
            <RailMap
              data={{ routes: yearMap.routes, stations: yearMap.stations }}
              height={width >= 700 ? 340 : 264}
              dark
            />
          </View>
        ) : (
          <Text style={styles.dim}>该年份暂无可定位的车站路线</Text>
        )}
        <Text style={styles.note}>
          鎏金实线为已乘（重复加粗标次数），云青虚线为待出发
          {yearMap.unlocated.length > 0
            ? `；${yearMap.unlocated.length} 个车站暂未定位，未在地图显示`
            : ''}
        </Text>
        {yearStat ? (
          <View style={styles.yearSummary}>
            <FitText style={styles.yearTitle}>{yearStat.year} 年度回顾</FitText>
            <Text style={styles.yearText}>
              乘坐 {yearStat.count} 段 · 估算 {Math.round(yearStat.km).toLocaleString('en-US')} km ·{' '}
              {formatDuration(yearStat.minutes)} · 到访 {yearStat.stations} 站
            </Text>
            {yearStat.longest ? (
              <Text style={styles.yearText}>
                最远一段：{yearStat.longest.route}
                {yearStat.longest.km != null
                  ? ` · 约 ${Math.round(yearStat.longest.km)} km`
                  : ''}
              </Text>
            ) : null}
          </View>
        ) : overview.years.length > 0 ? (
          <View style={styles.yearSummary}>
            {overview.years.map((y) => (
              <Pressable key={y.year} onPress={() => setYear(y.year)} style={styles.yearRow}>
                <Text style={styles.yearRowYear}>{y.year}</Text>
                <Text style={styles.yearRowText} numberOfLines={1}>
                  {y.count} 段 · 约 {Math.round(y.km).toLocaleString('en-US')} km · {y.stations} 站
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="里程碑" accent={colors.accentCoral}>
        <View style={styles.milestoneGrid}>
          {overview.milestones.map((m) => (
            <View
              key={m.id}
              style={[styles.milestone, m.achieved ? styles.milestoneDone : null]}
            >
              <View style={styles.milestoneHead}>
                <Ionicons
                  name={m.achieved ? 'ribbon' : 'ribbon-outline'}
                  size={15}
                  color={m.achieved ? colors.accent : colors.textFaint}
                />
                <FitText style={[styles.milestoneLabel, m.achieved ? styles.milestoneLabelDone : null]}>
                  {m.label}
                </FitText>
              </View>
              <View style={styles.milestoneTrack}>
                <View
                  style={[
                    styles.milestoneFill,
                    { width: `${Math.max(3, Math.round(m.progress * 100))}%` },
                  ]}
                />
              </View>
              <Text style={styles.milestoneDetail}>{m.detail}</Text>
            </View>
          ))}
        </View>
      </Section>

      {overview.routes.length > 0 ? (
        <Section title="常乘路线" accent={colors.accentTeal}>
          {overview.routes.slice(0, 8).map((r, i) => (
            <RankBar
              key={r.route}
              rank={i + 1}
              label={r.route}
              value={`${r.count} 次${r.km != null ? ` · 约 ${Math.round(r.km)} km` : ''}`}
              ratio={r.count / maxRoute}
              color={PALETTE[i % PALETTE.length]}
            />
          ))}
        </Section>
      ) : null}

      {overview.stations.length > 0 ? (
        <Section title="到访车站" accent={colors.accentViolet}>
          {overview.stations.map((st, i) => (
            <Pressable
              key={st.name}
              onPress={() => router.push(`/rail/station/${encodeURIComponent(st.name)}`)}
              style={[styles.stationRow, i === overview.stations.length - 1 ? styles.rowLast : null]}
            >
              <View style={styles.stationDot} />
              <View style={styles.stationText}>
                <FitText style={styles.stationName}>{st.name}</FitText>
                <Text style={styles.stationMeta}>
                  首次 {st.firstDate} · 最近 {st.lastDate}
                </Text>
              </View>
              <Text style={styles.stationVisits}>{st.visits} 次</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.textFaint} />
            </Pressable>
          ))}
        </Section>
      ) : null}

      {overview.collection.length > 0 ? (
        <Section title="车型统计" accent={colors.accent}>
          {(() => {
            const top = overview.collection[0];
            const known = overview.collection.filter((c) => c.introYear != null);
            const newest = [...known].sort((a, b) => (b.introYear ?? 0) - (a.introYear ?? 0))[0];
            const classic = [...known].sort((a, b) => (a.introYear ?? 0) - (b.introYear ?? 0))[0];
            return (
              <>
                <View style={styles.modelHead}>
                  <View style={styles.modelHeadCol}>
                    <Text style={styles.modelHeadLabel}>火车乘坐</Text>
                    <Text style={styles.modelHeadValue}>{overview.completedCount}</Text>
                    <Text style={styles.modelHeadMeta}>
                      {overview.collection.filter((c) => !c.key.startsWith('prefix:')).length} 个已知车型
                    </Text>
                  </View>
                  {newest ? (
                    <View style={styles.modelHeadCol}>
                      <Text style={styles.modelHeadLabel}>最新车型</Text>
                      <FitText style={styles.modelHeadName}>{newest.label}</FitText>
                      <Text style={styles.modelHeadMeta}>{newest.introYear} 年投运</Text>
                    </View>
                  ) : null}
                  {classic && classic.key !== newest?.key ? (
                    <View style={styles.modelHeadCol}>
                      <Text style={styles.modelHeadLabel}>经典车型</Text>
                      <FitText style={styles.modelHeadName}>{classic.label}</FitText>
                      <Text style={styles.modelHeadMeta}>{classic.introYear} 年投运</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.modelTopLabel}>最常乘坐车型</Text>
                <FitText style={styles.modelTopName}>{top.label}</FitText>
                <Text style={styles.collectionMeta}>
                  {top.count} 次行程 · {formatDuration(top.minutes)}
                  {top.km > 0 ? ` · 约 ${Math.round(top.km).toLocaleString('en-US')} km` : ''}
                </Text>
                <Text style={styles.collectionMeta}>
                  {top.lastRoute} · 最近 {top.lastDate.replaceAll('-', '/')}
                </Text>
                <View style={styles.modelArt}>
                  <ModelPhoto
                    image={trainImage(top.key.startsWith('prefix:') ? null : top.label)}
                    width={Math.min(width - 72, 520)}
                    height={Math.round(Math.min(width - 72, 520) * 0.5)}
                  >
                    <TrainSilhouette
                      category={top.category}
                      model={top.key.startsWith('prefix:') ? undefined : top.label}
                      width={Math.min(width - 72, 520)}
                    />
                  </ModelPhoto>
                </View>
              </>
            );
          })()}
          {overview.collection.map((item) => (
            <View key={item.key} style={styles.collectionRow}>
              <View style={styles.collectionText}>
                <FitText style={styles.collectionLabel}>{item.label}</FitText>
                <Text style={styles.collectionMeta}>
                  {TRAIN_CATEGORY_LABEL[item.category]} · {item.count} 次行程 ·{' '}
                  {formatDuration(item.minutes)}
                  {item.km > 0 ? ` · 约 ${Math.round(item.km).toLocaleString('en-US')} km` : ''}
                </Text>
                <Text style={styles.collectionMeta}>
                  {item.lastRoute} · 最近 {item.lastDate.replaceAll('-', '/')}
                  {item.introYear ? ` · ${item.introYear} 年投运` : ''}
                </Text>
              </View>
              <ModelPhoto
                image={trainImage(item.key.startsWith('prefix:') ? null : item.label)}
                width={width >= 700 ? 220 : 148}
                height={width >= 700 ? 110 : 76}
                showCredit={false}
              >
                <TrainSilhouette
                  category={item.category}
                  model={item.key.startsWith('prefix:') ? undefined : item.label}
                  width={width >= 700 ? 220 : 148}
                />
              </ModelPhoto>
            </View>
          ))}
          <Text style={styles.note}>
            按车型聚合（编辑动车记录可补车型）；未记车型的按车次字头归类，里程为直线距估算。车型照片来自 Wikimedia Commons（自由许可，作者与许可见大图下方），无照片的车型显示原创示意。
          </Text>
        </Section>
      ) : null}

      <Section title="铁路海报" accent={colors.accentCoral}>
        <Text style={styles.note}>
          按当前年份筛选生成 3:4 海报（{year === 'all' ? '全部年份' : `${year} 年`}），含网络路线示意与统计。
        </Text>
        <View style={styles.posterWrap}>
          <RailPoster
            ref={posterRef}
            overview={yearOverview}
            mapData={yearMap}
            width={posterWidth}
            yearLabel={year === 'all' ? '全部年份' : `${year} 年度`}
          />
        </View>
        <Pressable
          onPress={() => void onSharePoster()}
          disabled={sharing}
          style={[styles.shareBtn, sharing ? styles.disabled : null]}
        >
          <Ionicons name="share-outline" size={16} color={colors.paper} />
          <Text style={styles.shareBtnText}>{sharing ? '正在生成…' : '导出铁路海报'}</Text>
        </Pressable>
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </Section>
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
  mapWrap: { marginTop: 12 },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 10 },
  dim: { color: colors.textFaint, fontSize: 13, marginTop: 12 },
  yearSummary: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    gap: 5,
  },
  yearTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  yearText: { color: colors.textDim, fontSize: 13, lineHeight: 19 },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  yearRowYear: { color: colors.primary, fontSize: 15, fontWeight: '800', minWidth: 46 },
  yearRowText: { color: colors.textDim, fontSize: 13, flex: 1 },
  milestoneGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  milestone: {
    width: '48%',
    flexGrow: 1,
    minWidth: 140,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 7,
  },
  milestoneDone: { borderColor: colors.gold, backgroundColor: '#FBF3DE' },
  milestoneHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  milestoneLabel: { color: colors.textDim, fontSize: 13, fontWeight: '800', flex: 1 },
  milestoneLabelDone: { color: colors.primary },
  milestoneTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.surfaceHi,
    overflow: 'hidden',
  },
  milestoneFill: { height: '100%', borderRadius: 3, backgroundColor: colors.gold },
  milestoneDetail: { color: colors.textFaint, fontSize: 11, fontWeight: '600' },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  rowLast: { borderBottomWidth: 0, paddingBottom: 2 },
  stationDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.gold,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  stationText: { flex: 1, minWidth: 0 },
  stationName: { color: colors.text, fontSize: 15, fontWeight: '800' },
  stationMeta: { color: colors.textFaint, fontSize: 11, marginTop: 2 },
  stationVisits: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  modelHead: { flexDirection: 'row', gap: 16, marginBottom: 14 },
  modelHeadCol: { flex: 1, minWidth: 0, gap: 2 },
  modelHeadLabel: { color: colors.textFaint, fontSize: 12, fontWeight: '700' },
  modelHeadValue: { color: colors.primary, fontSize: 30, fontWeight: '800', lineHeight: 34 },
  modelHeadName: { color: colors.text, fontSize: 19, fontWeight: '800', lineHeight: 34 },
  modelHeadMeta: { color: colors.textDim, fontSize: 11 },
  modelTopLabel: { color: colors.textFaint, fontSize: 12, fontWeight: '700' },
  modelTopName: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: 0.5 },
  modelArt: { alignItems: 'center', paddingVertical: 8 },
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  collectionText: { flex: 1, minWidth: 0, gap: 3 },
  collectionLabel: { color: colors.text, fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  collectionMeta: { color: colors.textDim, fontSize: 12 },
  posterWrap: { alignItems: 'center', marginTop: 14, marginBottom: 14 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  disabled: { opacity: 0.45 },
  shareBtnText: { color: colors.paper, fontSize: 14, fontWeight: '800' },
  message: { color: colors.ok, fontSize: 13, fontWeight: '600', marginTop: 8 },
});
