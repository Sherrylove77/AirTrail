import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { buildRailMapData } from '../services/railMap';
import { computeRailOverview } from '../services/railStats';
import { formatCountdown, formatDateLabel } from '../services/time';
import {
  TRAIN_STATUS_LABEL,
  trainArrMs,
  trainDepMs,
  trainStatus,
  type TrainTrip,
} from '../services/trainTrips';
import { colors, radius } from '../theme';
import { FitText } from './FitText';
import { RailMap } from '../components/RailMap';

const MONO = 'monospace';

/**
 * 铁路足迹卡（出发牌 departures board 形态，参考 RailDek 的设计语言，
 * 视觉融入 AirTrail 深绿鎏金）：深绿牌面、等宽翻牌排版、下一班倒计时行、
 * 深色网络地图作视觉主体、KPI 精简一行。点卡进铁路专页。
 */
export function RailBoardCard({
  trainTrips,
  now,
  onOpen,
  onAddTrain,
}: {
  trainTrips: TrainTrip[];
  now: number;
  onOpen: () => void;
  onAddTrain: () => void;
}) {
  const overview = useMemo(() => computeRailOverview(trainTrips, now), [trainTrips, now]);
  const railMap = useMemo(() => buildRailMapData(trainTrips, now), [trainTrips, now]);
  const { width } = useWindowDimensions();
  const next = overview.nextTrip;
  const nextStatus = next ? trainStatus(next, now) : null;
  const hours = Math.floor(overview.totalMinutes / 60);
  const mins = overview.totalMinutes % 60;

  const kpis = [
    { value: `${overview.completedCount}`, label: '已乘段数' },
    {
      value: overview.totalKm > 0 ? `${Math.round(overview.totalKm).toLocaleString('en-US')}` : '0',
      label: '估算里程 km',
    },
    { value: overview.totalMinutes > 0 ? (mins ? `${hours}h${mins}m` : `${hours}h`) : '0h', label: '铁路时长' },
    { value: `${overview.stationCount}`, label: '到访车站' },
  ];

  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} style={({ pressed }) => (pressed ? styles.pressed : null)}>
        {/* 牌头 */}
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.eyebrow}>DEPARTURES · 铁路出发牌</Text>
            <FitText style={styles.title}>MY TRAINS</FitText>
          </View>
          <View style={styles.seal}>
            <Ionicons name="train" size={18} color={colors.gold} />
          </View>
        </View>

        {/* 下一班翻牌行 */}
        {next ? (
          <View style={styles.boardRow}>
            <View style={styles.boardCellTrain}>
              <FitText style={styles.boardTrainNo}>{next.trainNo}</FitText>
              <Text style={styles.boardCellLabel}>
                {nextStatus === 'running' ? '行驶中' : formatDateLabel(next.depDate)}
              </Text>
            </View>
            <View style={styles.boardCellRoute}>
              <FitText style={styles.boardRoute}>
                {next.fromStation} → {next.toStation}
              </FitText>
              <Text style={styles.boardCellLabel}>
                {next.depTime} 出发 · {next.arrTime} 到达
                {next.trainModel ? ` · ${next.trainModel}` : ''}
              </Text>
            </View>
            <View style={styles.boardCellStatus}>
              <FitText style={styles.boardCountdown}>
                {nextStatus === 'running'
                  ? `${formatCountdown(trainArrMs(next) - now)}后到达`
                  : `${formatCountdown(trainDepMs(next) - now)}后出发`}
              </FitText>
              <Text style={styles.boardStatus}>{TRAIN_STATUS_LABEL[nextStatus!]}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.boardRow}>
            <Text style={styles.boardEmpty}>
              {trainTrips.length === 0 ? '尚无动车记录，记下第一段车次' : '暂无待出发车次'}
            </Text>
          </View>
        )}
      </Pressable>

      {/* 网络地图作视觉主体（深色底鎏金线）；覆盖层点按进专页 */}
      {railMap.stations.length > 0 ? (
        <View style={styles.mapWrap}>
          <RailMap
            data={{ routes: railMap.routes, stations: railMap.stations }}
            height={width >= 700 ? 280 : 216}
            dark
            borderless
          />
          <Pressable onPress={onOpen} style={styles.mapOverlay} accessibilityLabel="打开铁路专页" />
          {railMap.unlocated.length > 0 ? (
            <Text style={styles.mapNote}>{railMap.unlocated.length} 个车站暂未定位</Text>
          ) : null}
        </View>
      ) : null}

      <Pressable onPress={onOpen} style={({ pressed }) => (pressed ? styles.pressed : null)}>
        <View style={styles.kpiRow}>
          {kpis.map((kpi) => (
            <View key={kpi.label} style={styles.kpi}>
              <FitText style={styles.kpiValue}>{kpi.value}</FitText>
              <FitText style={styles.kpiLabel}>{kpi.label}</FitText>
            </View>
          ))}
        </View>
        <View style={styles.footRow}>
          <Text style={styles.footHint}>里程为起讫站直线距估算</Text>
          <View style={styles.enterRow}>
            <Text style={styles.enterText}>铁路专页</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.gold} />
          </View>
        </View>
      </Pressable>

      {trainTrips.length === 0 ? (
        <Pressable onPress={onAddTrain} style={styles.addBtn}>
          <Ionicons name="add" size={15} color={colors.primary} />
          <Text style={styles.addText}>添加动车记录</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.45)',
  },
  pressed: { opacity: 0.88 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  headText: { flex: 1, minWidth: 0 },
  eyebrow: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2.4,
    fontFamily: MONO,
  },
  title: {
    color: colors.paper,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: 3,
  },
  seal: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(201,164,92,0.35)',
  },
  boardCellTrain: { minWidth: 64 },
  boardTrainNo: {
    color: colors.gold,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: MONO,
  },
  boardCellRoute: { flex: 1, minWidth: 0 },
  boardRoute: { color: colors.paper, fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
  boardCellLabel: { color: 'rgba(245,239,227,0.62)', fontSize: 11, marginTop: 3, fontFamily: MONO },
  boardCellStatus: { alignItems: 'flex-end', minWidth: 84 },
  boardCountdown: { color: colors.paper, fontSize: 14, fontWeight: '800', fontFamily: MONO },
  boardStatus: { color: colors.cloud, fontSize: 11, fontWeight: '700', marginTop: 3, letterSpacing: 1 },
  boardEmpty: { color: 'rgba(245,239,227,0.7)', fontSize: 13, fontWeight: '600', fontFamily: MONO },
  mapWrap: { marginTop: 14, position: 'relative' },
  mapOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  mapNote: {
    position: 'absolute',
    left: 12,
    bottom: 10,
    color: 'rgba(245,239,227,0.75)',
    fontSize: 10,
    fontFamily: MONO,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  kpi: { flex: 1, minWidth: 0 },
  kpiValue: { color: '#FFFFFF', fontSize: 23, fontWeight: '800', letterSpacing: 0.3, fontFamily: MONO },
  kpiLabel: {
    color: 'rgba(245,239,227,0.58)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 3,
  },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 15,
  },
  footHint: { color: 'rgba(245,239,227,0.45)', fontSize: 10 },
  enterRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  enterText: { color: colors.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 11,
    borderRadius: radius.pill,
    backgroundColor: colors.gold,
  },
  addText: { color: colors.primary, fontSize: 14, fontWeight: '800' },
});
