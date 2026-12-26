import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { AircraftSilhouette } from '../../components/AircraftSilhouette';
import { ModelPhoto } from '../../components/ModelPhoto';
import { AircraftArt } from '../../components/ModelArt';
import { aircraftArtSlug, aircraftImage } from '../../services/modelImages';
import { AirlineBadge } from '../../components/AirlineBadge';
import { RouteArc } from '../../components/Brand';
import { BoardingPass } from '../../components/flight-detail/BoardingPass';
import { buildRows, compass, group, REMINDER_OPTIONS } from '../../components/flight-detail/helpers';
import { AirportBlock, Stat } from '../../components/flight-detail/parts';
import { FitText } from '../../components/FitText';
import { FlightMap } from '../../components/FlightMap';
import { Gradient } from '../../components/Gradient';
import { CountdownBanner, ProgressBar } from '../../components/ProgressBar';
import { EmptyState, InfoRow, Section } from '../../components/Section';
import { StatusPill } from '../../components/StatusPill';
import { Timeline } from '../../components/Timeline';
import {
  effectiveStatus,
  endClock,
  flightProgress,
  isAirborne,
  sourceText,
  statusInfo,
  tripHint,
} from '../../services/flightModel';
import { haversineKm } from '../../services/geo';
import { aircraftModelName } from '../../services/aircraft';
import {
  aircraftFamilySpec,
  aircraftFullName,
  estimateCarbon,
} from '../../services/aircraftCollection';
import {
  fetchAircraftByRegistration,
  locateByRegistration,
  type AircraftProfile,
  type RegistrationLocate,
} from '../../services/live';
import { toMapFlight } from '../../services/mapData';
import { predictDelay } from '../../services/predict';
import { buildShareText } from '../../services/share';
import {
  formatAgo,
  formatClock,
  formatDateLabel,
  formatDuration,
} from '../../services/time';
import { getAirportWeather } from '../../services/weather';
import { useApp } from '../../state/AppContext';
import { colors, radius, toneColor } from '../../theme';
import type { WeatherNow } from '../../types';

export default function FlightDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { trips, now, settings, refreshTrip, locate, removeTrip, dismissChanges, setReminder, setTripExtras } =
    useApp();
  const trip = trips.find((t) => t.id === id);
  const f = trip?.flight ?? null;
  const [weather, setWeather] = useState<{ dep: WeatherNow | null; arr: WeatherNow | null }>({
    dep: null,
    arr: null,
  });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [related, setRelated] = useState<RegistrationLocate | null>(null);
  const [relatedBusy, setRelatedBusy] = useState(false);
  const [relatedErr, setRelatedErr] = useState<string | null>(null);
  const [profile, setProfile] = useState<AircraftProfile | null>(null);

  useEffect(() => {
    if (trip) void locate(trip.id);
    // 进入详情页时立即取一次实时位置
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id]);

  const depLat = f?.dep.lat;
  const depLng = f?.dep.lng;
  const arrLat = f?.arr.lat;
  const arrLng = f?.arr.lng;

  useEffect(() => {
    if (depLat == null || depLng == null || arrLat == null || arrLng == null) return;
    let alive = true;
    (async () => {
      const [dep, arr] = await Promise.all([
        getAirportWeather(depLat, depLng),
        getAirportWeather(arrLat, arrLng),
      ]);
      if (alive) setWeather({ dep, arr });
    })();
    return () => {
      alive = false;
    };
  }, [depLat, depLng, arrLat, arrLng]);

  const registrationEarly = f?.aircraft?.registration ?? null;
  useEffect(() => {
    if (!registrationEarly) return;
    let alive = true;
    // 按注册号补全飞机档案：机型、制造商、运营方、照片（adsbdb）
    void fetchAircraftByRegistration(registrationEarly).then((p) => {
      if (alive) setProfile(p);
    });
    return () => {
      alive = false;
    };
  }, [registrationEarly]);

  const mapFlight = useMemo(
    () => (trip && f ? toMapFlight(trip.id, f, now, trip.trace) : null),
    [trip, f, now],
  );
  const prediction = useMemo(
    () => (f ? predictDelay(f, now, weather.dep) : null),
    [f, now, weather.dep],
  );

  if (!trip) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: '航班详情' }} />
        <EmptyState
          title="行程不存在"
          subtitle="它可能已经被删除"
          action={
            <Pressable onPress={() => router.back()} style={styles.primary}>
              <Text style={styles.primaryText}>返回</Text>
            </Pressable>
          }
        />
      </View>
    );
  }

  if (!f) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: trip.flightIata }} />
        <EmptyState
          title={`${trip.flightIata} · ${trip.date}`}
          subtitle="还没有查到航班信息。可能是航班号或日期有误，也可能数据源暂时没有这条航班。"
          action={
            <Pressable onPress={() => void refreshTrip(trip.id, true)} style={styles.primary}>
              <Text style={styles.primaryText}>重新查询</Text>
            </Pressable>
          }
        />
      </View>
    );
  }

  const status = statusInfo(f, now);
  const progress = flightProgress(f, now);
  const airborne = isAirborne(f, now);
  const live = f.live;
  const rows = buildRows(f, now);
  const aircraft = f.aircraft;
  const registration = aircraft?.registration ?? null;
  const distance =
    live && f.arr.lat != null && f.arr.lng != null
      ? haversineKm({ lat: live.lat, lng: live.lng }, { lat: f.arr.lat, lng: f.arr.lng })
      : null;
  const total =
    f.dep.lat != null && f.dep.lng != null && f.arr.lat != null && f.arr.lng != null
      ? haversineKm({ lat: f.dep.lat, lng: f.dep.lng }, { lat: f.arr.lat, lng: f.arr.lng })
      : null;

  async function onRefresh() {
    setBusy(true);
    try {
      await refreshTrip(trip!.id, true);
      await locate(trip!.id);
    } finally {
      setBusy(false);
    }
  }

  async function onShare() {
    const text = buildShareText(trip!, now);
    try {
      await Share.share({ message: text, title: `${f!.flightIata} 行程` });
    } catch {
      try {
        await Clipboard.setStringAsync(text);
        setShareMsg('已复制行程文本到剪贴板');
      } catch {
        setShareMsg('分享不可用，请稍后重试');
      }
    }
  }

  async function onTrackPlane() {
    if (!registration) return;
    setRelatedBusy(true);
    setRelatedErr(null);
    try {
      const res = await locateByRegistration(registration);
      if (res) setRelated(res);
      else setRelatedErr('暂时没有收到这架飞机的位置信号，稍后再试');
    } catch {
      setRelatedErr('查询失败，请检查网络后重试');
    } finally {
      setRelatedBusy(false);
    }
  }

  async function onDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await removeTrip(trip!.id);
    router.back();
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: `${f.flightIata} · ${f.dep.iata} → ${f.arr.iata}`,
          headerTitle: () => (
            <FitText style={styles.headerTitle} maxFontSizeMultiplier={1.1}>
              {`${f.flightIata} · ${f.dep.iata} → ${f.arr.iata}`}
            </FitText>
          ),
          headerRight: () => (
            <Pressable onPress={() => void onShare()} style={styles.shareBtn} hitSlop={8}>
              <Ionicons name="share-outline" size={16} color={colors.accent} />
              <Text style={styles.shareBtnText}>分享</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Gradient
            name="sunset"
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.heroStrip}
          />
          <View style={styles.heroTop}>
            <AirlineBadge code={f.airlineIata} />
            <View style={styles.heroText}>
              <FitText style={styles.flightNo}>{f.flightIata}</FitText>
              <FitText style={styles.airline}>{f.airlineName ?? f.airlineIata ?? ''}</FitText>
            </View>
            <StatusPill info={status} />
          </View>

          <FitText style={styles.dateText}>
            {formatDateLabel(f.date)} · {sourceText(f)}
          </FitText>

          <View style={styles.route}>
            <View style={styles.end}>
              <FitText style={styles.code} maxFontSizeMultiplier={1.15}>{f.dep.iata}</FitText>
              <FitText style={styles.city}>{f.dep.city ?? f.dep.name ?? ''}</FitText>
              <Text style={styles.timeKind}>
                {f.dep.actual != null ? '实际起飞' : f.dep.estimated != null ? '预计起飞' : '计划起飞'}
              </Text>
              <FitText style={styles.time} maxFontSizeMultiplier={1.1}>{endClock(f.dep, 'best')}</FitText>
              {endClock(f.dep, 'scheduled') !== endClock(f.dep, 'best') ? (
                <FitText style={styles.planned}>计划 {endClock(f.dep, 'scheduled')}</FitText>
              ) : null}
            </View>
            <View style={styles.mid}>
              <FitText style={styles.duration}>{formatDuration(f.durationMin)}</FitText>
              <RouteArc width={88} height={30} progress={progress != null && progress > 0 ? progress : null} />
              {total != null ? <Text style={styles.midKm}>{group(total)} km</Text> : null}
            </View>
            <View style={[styles.end, styles.endRight]}>
              <FitText style={styles.code} maxFontSizeMultiplier={1.15}>{f.arr.iata}</FitText>
              <FitText style={styles.city}>{f.arr.city ?? f.arr.name ?? ''}</FitText>
              <Text style={styles.timeKind}>
                {f.arr.actual != null ? '实际到达' : f.arr.estimated != null ? '预计到达' : '计划到达'}
              </Text>
              <FitText style={styles.time} maxFontSizeMultiplier={1.1}>{endClock(f.arr, 'best')}</FitText>
              {endClock(f.arr, 'scheduled') !== endClock(f.arr, 'best') ? (
                <FitText style={styles.planned}>计划 {endClock(f.arr, 'scheduled')}</FitText>
              ) : null}
            </View>
          </View>

          {progress != null && progress > 0 ? <ProgressBar progress={progress} /> : null}
          <CountdownBanner text={tripHint(f, now)} tone={toneColor(status.tone)} />
          <Text style={styles.updated}>数据更新于 {formatAgo(f.fetchedAt, now)}</Text>
          {shareMsg ? <Text style={styles.shareMsg}>{shareMsg}</Text> : null}
        </View>

        <Section title="出行信息" accent={colors.accent}>
          <View style={styles.infoGrid}>
            {[
              { label: '值机柜台', value: '待补全', sub: '数据源未提供' },
              { label: '登机口', value: f.dep.gate ?? '待公布', sub: f.dep.terminal ? `${f.dep.terminal} 航站楼` : '航站楼待公布' },
              { label: '行李转盘', value: f.arr.baggage ?? '待公布', sub: f.arr.terminal ? `${f.arr.terminal} 航站楼` : '航站楼待公布' },
              { label: '到达口', value: f.arr.gate ?? '待公布', sub: f.arr.city ?? '' },
              { label: '飞行时长', value: formatDuration(f.durationMin), sub: total != null ? `${group(total)} km` : '' },
              {
                label: '执飞机型',
                value: aircraft?.typeCode ?? profile?.typeCode ?? '待补全',
                sub: aircraftFullName(aircraft?.typeCode ?? profile?.typeCode, aircraft?.modelText ?? profile?.modelText) ?? '',
              },
              { label: '座位', value: trip.seat ?? '待填写', sub: trip.cabin ? `${trip.cabin} 舱` : '登机牌可编辑' },
              { label: '状态', value: status.text, sub: sourceText(f) },
            ].map((cell) => (
              <View key={cell.label} style={styles.infoCell}>
                <Text style={styles.infoCellLabel}>{cell.label}</Text>
                <FitText style={styles.infoCellValue}>{cell.value}</FitText>
                {cell.sub ? (
                  <Text style={styles.infoCellSub} numberOfLines={1}>
                    {cell.sub}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        </Section>

        <BoardingPass
          trip={trip}
          flight={f}
          now={now}
          travelerName={settings.travelerName}
          totalKm={total}
          onSetExtras={setTripExtras}
          onShareMessage={setShareMsg}
        />

        {prediction ? (
          <Section
            title="延误预测"
            accent={toneColor(prediction.tone)}
            right={<Text style={styles.confidence}>可信度 · {prediction.confidence}</Text>}
          >
            <Text style={[styles.predHeadline, { color: toneColor(prediction.tone) }]}>
              {prediction.headline}
            </Text>
            {prediction.expectedMs != null ? (
              <InfoRow
                label={prediction.kind === 'departure' ? '预计起飞' : '预计到达'}
                value={formatClock(
                  prediction.expectedMs,
                  (prediction.kind === 'departure' ? f.dep : f.arr).timezone,
                )}
                tone={prediction.tone}
              />
            ) : null}
            {prediction.reasons.map((reason) => (
              <View key={reason} style={styles.reasonRow}>
                <Ionicons name="ellipse" size={5} color={colors.textFaint} />
                <Text style={styles.reasonText}>{reason}</Text>
              </View>
            ))}
            <Text style={styles.disclaimer}>基于航班状态与出发地天气的规则化估算，仅供参考。</Text>
          </Section>
        ) : null}

        {trip.changes.length > 0 ? (
          <Section
            title="变更提醒"
            accent={colors.warn}
            right={
              <Pressable onPress={() => void dismissChanges(trip.id)}>
                <Text style={styles.link}>知道了</Text>
              </Pressable>
            }
          >
            {trip.changes.map((change) => (
              <Text key={change.field} style={styles.change}>
                {change.label}：{change.from} → {change.to}
              </Text>
            ))}
          </Section>
        ) : null}

        <Section title="时间轴" accent={colors.info}>
          <Timeline rows={rows} />
        </Section>

        <Section
          title={airborne ? '实时飞行数据' : '航路地图'}
          accent={colors.accentTeal}
          right={live ? <Text style={styles.liveAge}>{formatAgo(live.updatedAt, now)}</Text> : null}
        >
          {live ? (
            <View style={styles.stats}>
              <Stat
                label="高度"
                value={
                  live.onGround
                    ? '地面'
                    : live.altitudeM != null
                      ? `${group(live.altitudeM)} 米`
                      : '—'
                }
              />
              <Stat label="速度" value={live.speedKmh != null ? `${group(live.speedKmh)} km/h` : '—'} />
              <Stat label="航向" value={live.heading != null ? compass(live.heading) : '—'} />
              <Stat
                label="升降"
                value={
                  live.verticalRate == null || Math.abs(live.verticalRate) < 0.5
                    ? '平飞'
                    : `${live.verticalRate > 0 ? '↑' : '↓'} ${Math.abs(live.verticalRate).toFixed(1)} m/s`
                }
              />
            </View>
          ) : (
            <Text style={styles.dim}>
              {airborne
                ? '暂时没有收到位置信号，稍后自动重试'
                : effectiveStatus(f, now) === 'landed'
                  ? '航班已到达'
                  : '起飞后会显示实时位置'}
            </Text>
          )}
          {distance != null && total != null ? (
            <Text style={styles.distance}>
              剩余 {group(distance)} 公里 · 已飞 {group(Math.max(0, total - distance))} 公里
            </Text>
          ) : null}
          {mapFlight ? (
            <FlightMap flights={[mapFlight]} height={240} />
          ) : (
            <Text style={styles.dim}>缺少机场坐标，无法绘制航路</Text>
          )}
          {trip.trace && trip.trace.length > 1 ? (
            <Text style={styles.dim}>已记录 {trip.trace.length} 个本机轨迹点，橙线为实际飞过的路径</Text>
          ) : null}
          {live ? (
            <Text style={styles.dim}>
              位置来源：
              {live.source === 'opensky'
                ? 'OpenSky Network'
                : live.source === 'adsb.lol'
                  ? 'adsb.lol'
                  : '演示'}
            </Text>
          ) : null}
        </Section>

        <Section title="出发机场" accent={colors.accent}>
          <AirportBlock end={f.dep} weather={weather.dep} now={now} />
        </Section>

        <Section title="到达机场" accent={colors.accentCoral}>
          <AirportBlock end={f.arr} weather={weather.arr} now={now} arrival />
        </Section>

        <Section title="运行信息" accent={colors.accentViolet}>
          <InfoRow label="航司" value={f.airlineName ?? f.airlineIata ?? '—'} />
          {f.codeshare?.flightIata ? (
            <InfoRow
              label="代码共享"
              value={`${f.codeshare.airlineName ?? ''} ${f.codeshare.flightIata}`.trim()}
            />
          ) : null}
          {(() => {
            const typeCode = aircraft?.typeCode ?? profile?.typeCode;
            const modelText = aircraft?.modelText ?? profile?.modelText;
            const spec = aircraftFamilySpec(typeCode, modelText);
            const carbon = estimateCarbon(total, spec);
            return (
              <>
                <FitText style={styles.opModel}>
                  {aircraftFullName(typeCode, modelText) ?? '机型待补全'}
                  {spec.seats ? (
                    <Text style={styles.opSeats}>
                      {'  '}典型座位 {spec.seats[0]}–{spec.seats[1]} 座
                    </Text>
                  ) : null}
                </FitText>
                <Text style={styles.opMeta}>
                  飞行时长 {formatDuration(f.durationMin)}
                  {total != null ? ` / 飞行里程 ${group(total)} 公里` : ''}
                </Text>
                {carbon ? (
                  <View style={styles.carbonRow}>
                    <View style={styles.carbonChip}>
                      <Ionicons name="leaf-outline" size={13} color={colors.ok} />
                      <Text style={styles.carbonText}>
                        个人碳排估算 {carbon.perPassengerKg.toFixed(1)} kg
                        {carbon.totalTonnes != null
                          ? ` · 全机约 ${carbon.totalTonnes.toFixed(2)} t`
                          : ''}
                      </Text>
                    </View>
                  </View>
                ) : null}
                {profile?.photoUrl ?? aircraft?.photoUrl ? (
                  <Image
                    source={{ uri: (profile?.photoUrl ?? aircraft?.photoUrl) as string }}
                    style={styles.planePhoto}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.planeArt}>
                    <ModelPhoto image={aircraftImage(typeCode, modelText)} width={320} height={170}>
                      <AircraftArt slug={aircraftArtSlug(typeCode, modelText)} width={320} height={170}>
                        <AircraftSilhouette
                          typeCode={typeCode}
                          modelText={modelText}
                          width={320}
                        />
                      </AircraftArt>
                    </ModelPhoto>
                  </View>
                )}
                {carbon ? (
                  <Text style={styles.dim}>
                    碳排为粗略估算：按航段距离分档的人均因子（{carbon.factorKgPerKm} kg/km）
                    {carbon.totalTonnes != null ? '，全机按典型座位数中值折算' : ''}，
                    非航司官方数据。
                  </Text>
                ) : null}
              </>
            );
          })()}
          <InfoRow
            label="机型"
            value={
              aircraft?.modelText ??
              profile?.modelText ??
              aircraftModelName(aircraft?.typeCode ?? profile?.typeCode) ??
              '数据源未提供'
            }
          />
          <InfoRow label="注册号" value={registration ?? '数据源未提供'} />
          {aircraft?.manufacturer ?? profile?.manufacturer ? (
            <InfoRow label="制造商" value={(aircraft?.manufacturer ?? profile?.manufacturer) as string} />
          ) : null}
          {aircraft?.owner ?? profile?.owner ? (
            <InfoRow label="运营方" value={(aircraft?.owner ?? profile?.owner) as string} />
          ) : null}
          <InfoRow label="ICAO24" value={aircraft?.icao24 ?? profile?.icao24 ?? '—'} />
          <InfoRow
            label="注册国籍"
            value={aircraft?.originCountry ?? profile?.originCountry ?? '—'}
          />
          <InfoRow label="应答机" value={live?.squawk ?? '—'} />

          {registration ? (
            <>
              <Pressable onPress={() => void onTrackPlane()} style={styles.trackBtn}>
                <Ionicons
                  name={related ? 'refresh-outline' : 'navigate-outline'}
                  size={15}
                  color={colors.accent}
                />
                <Text style={styles.trackBtnText}>
                  {relatedBusy ? '查询中…' : related ? '刷新这架飞机的位置' : '追踪这架飞机的位置'}
                </Text>
              </Pressable>
              {relatedErr ? <Text style={styles.dim}>{relatedErr}</Text> : null}
              {related ? (
                <>
                  <InfoRow
                    label="当前位置"
                    value={`${related.position.lat.toFixed(3)}, ${related.position.lng.toFixed(3)}`}
                  />
                  <View style={styles.stats}>
                    <Stat
                      label="高度"
                      value={
                        related.position.onGround
                          ? '地面'
                          : related.position.altitudeM != null
                            ? `${group(related.position.altitudeM)} 米`
                            : '—'
                      }
                    />
                    <Stat
                      label="速度"
                      value={
                        related.position.speedKmh != null
                          ? `${group(related.position.speedKmh)} km/h`
                          : '—'
                      }
                    />
                    <Stat
                      label="航向"
                      value={related.position.heading != null ? compass(related.position.heading) : '—'}
                    />
                  </View>
                  <Text style={styles.dim}>
                    来源：adsb.lol · {formatAgo(related.position.updatedAt, now)}
                  </Text>
                </>
              ) : null}
            </>
          ) : (
            <Text style={styles.dim}>
              免费版数据源不提供机型和注册号；飞行中会尝试通过 adsb.lol 补全。
            </Text>
          )}
        </Section>

        <Section title="起飞提醒" accent={colors.ok}>
          <View style={styles.chips}>
            {REMINDER_OPTIONS.map((option) => {
              const active = (trip.reminderLeadMin ?? 0) === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => void setReminder(trip.id, option.value > 0 ? option.value : null)}
                  style={[styles.chip, active ? styles.chipActive : null]}
                >
                  <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.dim}>
            {f.dep.scheduled == null
              ? '起飞时间确定后才会安排提醒。'
              : trip.reminderLeadMin
                ? `将在起飞前 ${trip.reminderLeadMin} 分钟提醒，起飞时间变化时会自动重排。`
                : '已关闭。'}
          </Text>
        </Section>

        <View style={styles.actions}>
          <Pressable onPress={() => void onShare()} style={styles.ghost}>
            <Ionicons name="share-social-outline" size={16} color={colors.accent} />
            <Text style={styles.ghostText}>分享</Text>
          </Pressable>
          <Pressable onPress={() => void onRefresh()} disabled={busy} style={styles.primary}>
            <Text style={styles.primaryText}>{busy ? '刷新中…' : '刷新'}</Text>
          </Pressable>
          <Pressable onPress={() => void onDelete()} style={styles.danger}>
            <Text style={styles.dangerText}>{confirmDelete ? '确认删除' : '删除'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 860, alignSelf: 'center', padding: 20, paddingBottom: 40 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shareBtnText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  headerTitle: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    paddingTop: 18,
    marginBottom: 14,
    overflow: 'hidden',
  },
  heroStrip: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, opacity: 0.9 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroText: { flex: 1, minWidth: 0 },
  flightNo: { color: colors.text, fontSize: 18, fontWeight: '800' },
  airline: { color: colors.textDim, fontSize: 13, marginTop: 1 },
  dateText: { color: colors.textDim, fontSize: 13, marginTop: 12 },
  route: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 },
  end: { flex: 1, minWidth: 0 },
  endRight: { alignItems: 'flex-end' },
  code: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: 1.5, fontVariant: ['tabular-nums'] },
  city: { color: colors.textDim, fontSize: 13, marginTop: 2 },
  time: { color: colors.text, fontSize: 34, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  timeKind: { color: colors.textFaint, fontSize: 11, fontWeight: '700', marginTop: 8 },
  planned: { color: colors.textDim, fontSize: 12, fontWeight: '600', marginTop: 2 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  infoCell: {
    width: '23%',
    flexGrow: 1,
    minWidth: 72,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 3,
  },
  infoCellLabel: { color: colors.textFaint, fontSize: 11, fontWeight: '700' },
  infoCellValue: { color: colors.primary, fontSize: 17, fontWeight: '800' },
  infoCellSub: { color: colors.textDim, fontSize: 10 },
  opModel: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 4 },
  opSeats: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  opMeta: { color: colors.textDim, fontSize: 13, marginBottom: 8 },
  carbonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  carbonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.ok,
    backgroundColor: colors.surfaceAlt,
  },
  carbonText: { color: colors.ok, fontSize: 12, fontWeight: '700' },
  planeArt: { alignItems: 'center', paddingVertical: 6, marginBottom: 6 },
  mid: { width: 80, flexShrink: 1, alignItems: 'center', paddingBottom: 8, gap: 5 },
  duration: { color: colors.textDim, fontSize: 12 },
  midLine: { width: '100%', height: 2, backgroundColor: colors.border, borderRadius: 1 },
  midKm: { color: colors.textFaint, fontSize: 11 },
  updated: { color: colors.textFaint, fontSize: 12, marginTop: 10, textAlign: 'center' },
  shareMsg: {
    color: colors.ok,
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
    fontWeight: '600',
  },
  confidence: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
  predHeadline: { fontSize: 20, fontWeight: '800', marginBottom: 6 },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  reasonText: { color: colors.textDim, fontSize: 13, flex: 1 },
  disclaimer: { color: colors.textFaint, fontSize: 11, marginTop: 8, lineHeight: 16 },
  link: { color: colors.info, fontSize: 13, fontWeight: '700' },
  change: { color: colors.warn, fontSize: 14, fontWeight: '600', paddingVertical: 3 },
  liveAge: { color: colors.textFaint, fontSize: 12 },
  stats: { flexDirection: 'row', gap: 8, marginBottom: 10, marginTop: 8 },
  distance: { color: colors.textDim, fontSize: 13, marginBottom: 10 },
  dim: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginBottom: 8 },
  planePhoto: {
    width: '100%',
    height: 170,
    borderRadius: radius.md,
    marginBottom: 10,
    backgroundColor: colors.surfaceAlt,
  },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 11,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  trackBtnText: { color: colors.accent, fontSize: 14, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.paper },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ghostText: { color: colors.accent, fontSize: 15, fontWeight: '800' },
  primary: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
  danger: {
    paddingHorizontal: 18,
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.bad,
  },
  dangerText: { color: colors.bad, fontSize: 15, fontWeight: '800' },
});
