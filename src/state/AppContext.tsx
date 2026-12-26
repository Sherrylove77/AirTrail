import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getRandomBytes } from 'expo-crypto';
import { AppState, type AppStateStatus } from 'react-native';
import {
  applyBackup,
  buildBackupPayload,
  encryptBackup,
  type BackupPayload,
  type BackupTicketStub,
  type RestoreMode,
} from '../services/backup';
import {
  deleteTicketPhoto,
  readPhotoBase64,
  writePhotoBase64,
} from '../services/ticketPhotos';
import { sortStubs, type TicketStub } from '../services/ticketStubs';
import { demoFlightForTrip, isDemoTripId, simulateLive } from '../services/demo';
import {
  arrTimeMs,
  depTimeMs,
  diffFlights,
  isAirborne,
  mergeFlight,
} from '../services/flightModel';
import { fetchTripFlight, normalizeAirportCode } from '../services/flightService';
import { haversineKm } from '../services/geo';
import { locateFlight, lookupAircraft } from '../services/live';
import { stagedRefreshIntervalMin } from '../services/refreshPolicy';
import {
  cancelReminder,
  scheduleReminder,
  scheduleTrainReminder,
} from '../services/notifications';
import { sortTrainTrips, type TrainTrip } from '../services/trainTrips';
import {
  DEFAULT_SETTINGS,
  getApiKey,
  getQuota,
  loadLastBackupAt,
  loadOnboardingDone,
  loadPassports,
  loadSettings,
  loadTicketStubs,
  loadTrainTrips,
  loadTrips,
  loadVisas,
  saveLastBackupAt,
  saveOnboardingDone,
  saveSettings,
  saveTicketStubs,
  saveTrainTrips,
  saveTrips,
  setApiKey as persistApiKey,
  type Quota,
} from '../services/storage';
import type { Flight, LivePosition, PassportDoc, Settings, Trip, VisaDoc } from '../types';
import {
  buildExportJson,
  demoTrips,
  errorText,
  mergeChanges,
  newId,
  parseImportedTrips,
  sortTrips,
  tripsForDataSource,
} from './tripUtils';
import { useDocuments } from './useDocuments';
import { useNow } from './useNow';

const HOUR = 3600000;
const MANUAL_MIN_INTERVAL_MS = 30 * 1000;
const LIVE_POLL_MS = 45 * 1000;
const AUTO_TICK_MS = 60 * 1000;
const NO_SNAPSHOT_RETRY_MS = 6 * HOUR;

/** aviationstack 免费版每月请求上限 */
export const FREE_MONTHLY_QUOTA = 100;
/** 自动刷新为手动操作预留的额度 */
const QUOTA_RESERVE = 5;

export interface AddResult {
  ok: boolean;
  message?: string;
}

interface AppValue {
  ready: boolean;
  trips: Trip[];
  settings: Settings;
  apiKey: string;
  quota: Quota;
  refreshing: boolean;
  notice: string | null;
  now: number;
  passports: PassportDoc[];
  visas: VisaDoc[];
  ticketStubs: TicketStub[];
  addTicketStub: (stub: Omit<TicketStub, 'id' | 'createdAt' | 'updatedAt'>) => Promise<TicketStub>;
  updateTicketStub: (
    id: string,
    patch: Partial<Omit<TicketStub, 'id' | 'createdAt'>>,
  ) => Promise<void>;
  removeTicketStub: (id: string) => Promise<void>;
  trainTrips: TrainTrip[];
  addTrainTrip: (
    draft: Omit<TrainTrip, 'id' | 'createdAt' | 'updatedAt' | 'reminderId'>,
  ) => Promise<TrainTrip>;
  updateTrainTrip: (
    id: string,
    patch: Partial<Omit<TrainTrip, 'id' | 'createdAt' | 'reminderId'>>,
  ) => Promise<void>;
  removeTrainTrip: (id: string) => Promise<void>;
  refreshAll: (manual?: boolean) => Promise<void>;
  /** 重新读取本月 API 额度（添加页直接查询后同步显示） */
  syncQuota: () => Promise<void>;
  refreshTrip: (id: string, manual?: boolean) => Promise<void>;
  locate: (id: string) => Promise<void>;
  addTrip: (flight: Flight, depIata?: string | null) => Promise<AddResult>;
  removeTrip: (id: string) => Promise<void>;
  dismissChanges: (id: string) => Promise<void>;
  setReminder: (id: string, leadMin: number | null) => Promise<void>;
  setTripExtras: (id: string, patch: { cabin?: string | null; seat?: string | null }) => Promise<void>;
  addPassport: (doc: Omit<PassportDoc, 'id' | 'createdAt'>) => Promise<void>;
  updatePassport: (id: string, doc: Omit<PassportDoc, 'id' | 'createdAt'>) => Promise<void>;
  removePassport: (id: string) => Promise<void>;
  addVisa: (doc: Omit<VisaDoc, 'id' | 'createdAt'>) => Promise<void>;
  updateVisa: (id: string, doc: Omit<VisaDoc, 'id' | 'createdAt'>) => Promise<void>;
  removeVisa: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  saveApiKey: (key: string) => Promise<void>;
  /** 首次引导是否已完成/跳过（无 Key 时据此决定是否显示引导） */
  onboardingDone: boolean;
  /** 标记首次引导完成，之后不再显示 */
  completeOnboarding: () => Promise<void>;
  exportTrips: () => string;
  importTrips: (json: string) => Promise<number>;
  /** 上次成功导出加密备份的时间（epoch 毫秒），从未备份时为 null */
  lastBackupAt: number | null;
  /** 生成加密备份文件文本（行程+设置，证件按勾选包含，API Key 永不写入） */
  createEncryptedBackup: (
    password: string,
    includeDocuments: boolean,
    includeTicketStubs?: boolean,
  ) => Promise<string>;
  /** 备份文件已分享/保存后记录备份时间 */
  markBackupCompleted: () => Promise<void>;
  /** 把已解密的备份按合并/覆盖模式恢复，并重排提醒、同步设置与证件 */
  restoreBackup: (
    payload: BackupPayload,
    mode: RestoreMode,
  ) => Promise<{
    addedTrips: number;
    skippedTrips: number;
    addedDocuments: number;
    addedTicketStubs: number;
    addedTrainTrips: number;
  }>;
  clearNotice: () => void;
}

const AppContext = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [apiKey, setApiKeyState] = useState('');
  const [quota, setQuota] = useState<Quota>({ month: '', count: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [ticketStubs, setTicketStubs] = useState<TicketStub[]>([]);
  const [trainTrips, setTrainTrips] = useState<TrainTrip[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const { now, tickNow } = useNow(ready);
  const {
    passports,
    visas,
    hydrateDocuments,
    addPassport,
    updatePassport,
    removePassport,
    addVisa,
    updateVisa,
    removeVisa,
    replaceDocuments,
  } = useDocuments();

  // 这些 ref 让定时器和异步回调读到最新状态；每个写入状态的地方都会同步更新对应的 ref
  const tripsRef = useRef(trips);
  const settingsRef = useRef(settings);
  const apiKeyRef = useRef(apiKey);
  const quotaRef = useRef(quota);
  const ticketStubsRef = useRef(ticketStubs);
  const trainTripsRef = useRef(trainTrips);
  const busyRef = useRef(false);

  const syncQuota = useCallback(async () => {
    const used = await getQuota();
    quotaRef.current = used;
    setQuota(used);
  }, []);

  const persist = useCallback((next: Trip[]) => {
    const sorted = sortTrips(next);
    tripsRef.current = sorted;
    setTrips(sorted);
    void saveTrips(sorted);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [
        loadedTrips,
        loadedSettings,
        storedKey,
        loadedQuota,
        loadedPassports,
        loadedVisas,
        loadedLastBackupAt,
        loadedOnboardingDone,
        loadedTicketStubs,
        loadedTrainTrips,
      ] = await Promise.all([
        loadTrips(),
        loadSettings(),
        getApiKey(),
        getQuota(),
        loadPassports(),
        loadVisas(),
        loadLastBackupAt(),
        loadOnboardingDone(),
        loadTicketStubs(),
        loadTrainTrips(),
      ]);
      // 不再内置 API Key：每位用户填写自己的免费 Key（首次引导）。
      // 旧版已存入本机的 Key 不受影响，照常读取使用。
      const key = storedKey;
      if (!alive) return;
      const list =
        loadedSettings.dataSource === 'demo' && loadedTrips.length === 0
          ? demoTrips()
          : loadedTrips;
      settingsRef.current = loadedSettings;
      apiKeyRef.current = key;
      quotaRef.current = loadedQuota;
      setSettings(loadedSettings);
      setApiKeyState(key);
      setQuota(loadedQuota);
      setLastBackupAt(loadedLastBackupAt);
      setOnboardingDone(loadedOnboardingDone);
      ticketStubsRef.current = loadedTicketStubs;
      setTicketStubs(loadedTicketStubs);
      trainTripsRef.current = loadedTrainTrips;
      setTrainTrips(loadedTrainTrips);
      hydrateDocuments(loadedPassports, loadedVisas);
      persist(list);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [persist, hydrateDocuments]);

  const applyRefresh = useCallback(async (trip: Trip, manual: boolean): Promise<Trip> => {
    const current = settingsRef.current;
    const nowMs = Date.now();

    // 手动录入的过往航班以本机数据为准，不参与自动刷新
    if (trip.flight?.source === 'manual') return trip;

    if (current.dataSource === 'demo' || isDemoTripId(trip.id)) {
      const next = demoFlightForTrip(trip, nowMs);
      return { ...trip, date: next.date, flight: next, changes: [] };
    }

    const key = apiKeyRef.current;
    if (!key) return trip;
    const f = trip.flight;
    const lastTriedAt = trip.lastTriedAt ?? 0;

    if (!manual) {
      if (!f) {
        if (nowMs - lastTriedAt < NO_SNAPSHOT_RETRY_MS) return trip;
      } else {
        const dep = depTimeMs(f);
        const arr = arrTimeMs(f);
        if (dep == null || arr == null) return trip;
        // 已过到达时间但快照仍停留在非终局状态、且快照取于到达之前时，
        // 即使超出落地后 2 小时窗口也补查一次确认终局状态；补查后
        // fetchedAt 已晚于到达时间，不会反复消耗额度。
        const needsLandingConfirmation =
          (f.status === 'active' || f.status === 'scheduled' || f.status === 'unknown') &&
          nowMs >= arr &&
          f.fetchedAt < arr;
        // 分阶段间隔省额度：远离起飞低频、飞行中高频、落地确认一次即停。
        // 用户设置是最短间隔下限（0 为关闭，关闭时落地补查也不做）。
        if (current.autoRefreshMin <= 0) return trip;
        const intervalMin = stagedRefreshIntervalMin(
          nowMs,
          dep,
          arr,
          f.fetchedAt,
          current.autoRefreshMin,
        );
        if (intervalMin == null && !needsLandingConfirmation) return trip;
        if (
          intervalMin != null &&
          intervalMin > 0 &&
          nowMs - f.fetchedAt < intervalMin * 60000 &&
          !needsLandingConfirmation
        ) {
          return trip;
        }
      }
      if (quotaRef.current.count >= FREE_MONTHLY_QUOTA - QUOTA_RESERVE) return trip;
    } else if (f && nowMs - f.fetchedAt < MANUAL_MIN_INTERVAL_MS) {
      return trip;
    }

    const next = await fetchTripFlight(trip, key);
    await syncQuota();
    if (!next) return { ...trip, lastTriedAt: nowMs };

    const updated: Trip = {
      ...trip,
      date: next.date,
      flight: mergeFlight(f, next),
      changes: mergeChanges(trip.changes, diffFlights(f, next)),
      lastTriedAt: nowMs,
    };
    if (updated.reminderLeadMin) {
      await cancelReminder(updated.reminderId);
      updated.reminderId = await scheduleReminder(updated);
    }
    return updated;
  }, [syncQuota]);

  const refreshTrip = useCallback(
    async (id: string, manual = true) => {
      const trip = tripsRef.current.find((t) => t.id === id);
      if (!trip) return;
      try {
        const updated = await applyRefresh(trip, manual);
        persist(tripsRef.current.map((t) => (t.id === id ? updated : t)));
        if (manual) setNotice(null);
      } catch (e) {
        if (manual) setNotice(errorText(e));
      }
    },
    [applyRefresh, persist],
  );

  const refreshAll = useCallback(
    async (manual = false) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setRefreshing(true);
      let lastError: string | null = null;
      try {
        let list = tripsRef.current;
        for (const trip of list) {
          let updated = trip;
          try {
            updated = await applyRefresh(trip, manual);
          } catch (e) {
            lastError = errorText(e);
          }
          list = list.map((t) => (t.id === updated.id ? updated : t));
        }
        persist(list);
      } finally {
        busyRef.current = false;
        setRefreshing(false);
      }
      if (lastError) setNotice(lastError);
      else if (manual) setNotice(null);
    },
    [applyRefresh, persist],
  );

  const locate = useCallback(
    async (id: string) => {
      const trip = tripsRef.current.find((t) => t.id === id);
      const f = trip?.flight;
      if (!trip || !f) return;
      const nowMs = Date.now();
      const airborne = isAirborne(f, nowMs);
      let live: LivePosition | null = null;
      if (f.source === 'demo') live = simulateLive(f, nowMs);
      else if (airborne) live = await locateFlight(f, nowMs);

      // 免费版数据源没有机型和注册号，用 ICAO24 地址向 adsb.lol 补全
      let aircraft = f.aircraft ?? null;
      const hex = live?.icao24 ?? aircraft?.icao24 ?? null;
      if (hex && (!aircraft?.registration || !aircraft?.typeCode)) {
        const extra = await lookupAircraft(hex);
        if (extra) {
          aircraft = {
            ...(aircraft ?? {}),
            icao24: hex,
            registration: aircraft?.registration ?? extra.registration,
            typeCode: aircraft?.typeCode ?? extra.typeCode,
          };
        }
      }
      if (live?.originCountry && !aircraft?.originCountry) {
        aircraft = { ...(aircraft ?? {}), originCountry: live.originCountry };
      }

      const nextLive = live ?? (airborne ? f.live : null);

      // 飞行中逐点累积实际轨迹，相邻点间隔 < 0.5km 时不记录
      let trace = trip.trace ?? null;
      if (live && airborne) {
        const last = trace && trace.length ? trace[trace.length - 1] : null;
        if (!last || haversineKm(last, live) > 0.5) {
          trace = [...(trace ?? []), { lat: live.lat, lng: live.lng, t: live.updatedAt }].slice(-600);
        }
      }

      if (nextLive === f.live && aircraft === f.aircraft && trace === (trip.trace ?? null)) return;
      const next: Trip = { ...trip, flight: { ...f, live: nextLive, aircraft }, trace };
      persist(tripsRef.current.map((t) => (t.id === id ? next : t)));
    },
    [persist],
  );

  const addTrip = useCallback(
    async (flight: Flight, depIata?: string | null): Promise<AddResult> => {
      const exists = tripsRef.current.some(
        (t) => t.flightIata === flight.flightIata && t.date === flight.date,
      );
      if (exists) return { ok: false, message: '该航班已在行程中' };
      const lead = settingsRef.current.defaultReminderMin;
      const trip: Trip = {
        id: newId(),
        flightIata: flight.flightIata,
        date: flight.date,
        depIata: normalizeAirportCode(depIata) ?? flight.dep.iata,
        createdAt: Date.now(),
        flight,
        changes: [],
        reminderLeadMin: lead > 0 ? lead : null,
        reminderId: null,
        lastTriedAt: Date.now(),
      };
      if (trip.reminderLeadMin) trip.reminderId = await scheduleReminder(trip);
      persist([...tripsRef.current, trip]);
      return { ok: true };
    },
    [persist],
  );

  const removeTrip = useCallback(
    async (id: string) => {
      const trip = tripsRef.current.find((t) => t.id === id);
      await cancelReminder(trip?.reminderId);
      persist(tripsRef.current.filter((t) => t.id !== id));
    },
    [persist],
  );

  const dismissChanges = useCallback(
    async (id: string) => {
      persist(tripsRef.current.map((t) => (t.id === id ? { ...t, changes: [] } : t)));
    },
    [persist],
  );

  const setReminder = useCallback(
    async (id: string, leadMin: number | null) => {
      const trip = tripsRef.current.find((t) => t.id === id);
      if (!trip) return;
      await cancelReminder(trip.reminderId);
      const updated: Trip = { ...trip, reminderLeadMin: leadMin, reminderId: null };
      if (leadMin) updated.reminderId = await scheduleReminder(updated);
      persist(tripsRef.current.map((t) => (t.id === id ? updated : t)));
    },
    [persist],
  );

  /** 登机牌等手动补充的行程字段。 */
  const setTripExtras = useCallback(
    async (id: string, patch: { cabin?: string | null; seat?: string | null }) => {
      persist(tripsRef.current.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    },
    [persist],
  );


  const persistStubs = useCallback((next: TicketStub[]) => {
    const sorted = sortStubs(next);
    ticketStubsRef.current = sorted;
    setTicketStubs(sorted);
    void saveTicketStubs(sorted);
  }, []);

  const addTicketStub = useCallback(
    async (draft: Omit<TicketStub, 'id' | 'createdAt' | 'updatedAt'>) => {
      const nowMs = Date.now();
      const stub: TicketStub = { ...draft, id: newId(), createdAt: nowMs, updatedAt: nowMs };
      persistStubs([stub, ...ticketStubsRef.current]);
      return stub;
    },
    [persistStubs],
  );

  const updateTicketStub = useCallback(
    async (id: string, patch: Partial<Omit<TicketStub, 'id' | 'createdAt'>>) => {
      const prev = ticketStubsRef.current.find((s) => s.id === id);
      persistStubs(
        ticketStubsRef.current.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s,
        ),
      );
      if (prev?.photoUri && patch.photoUri !== undefined && patch.photoUri !== prev.photoUri) {
        void deleteTicketPhoto(prev.photoUri);
      }
    },
    [persistStubs],
  );

  const removeTicketStub = useCallback(
    async (id: string) => {
      const prev = ticketStubsRef.current.find((s) => s.id === id);
      persistStubs(ticketStubsRef.current.filter((s) => s.id !== id));
      void deleteTicketPhoto(prev?.photoUri);
    },
    [persistStubs],
  );

  const persistTrains = useCallback((next: TrainTrip[]) => {
    const sorted = sortTrainTrips(next);
    trainTripsRef.current = sorted;
    setTrainTrips(sorted);
    void saveTrainTrips(sorted);
  }, []);

  const addTrainTrip = useCallback(
    async (draft: Omit<TrainTrip, 'id' | 'createdAt' | 'updatedAt' | 'reminderId'>) => {
      const nowMs = Date.now();
      const lead =
        draft.reminderLeadMin === undefined
          ? settingsRef.current.defaultReminderMin > 0
            ? settingsRef.current.defaultReminderMin
            : null
          : draft.reminderLeadMin;
      const trip: TrainTrip = {
        ...draft,
        id: newId(),
        reminderLeadMin: lead,
        reminderId: null,
        createdAt: nowMs,
        updatedAt: nowMs,
      };
      trip.reminderId = await scheduleTrainReminder(trip);
      persistTrains([...trainTripsRef.current, trip]);
      return trip;
    },
    [persistTrains],
  );

  const updateTrainTrip = useCallback(
    async (
      id: string,
      patch: Partial<Omit<TrainTrip, 'id' | 'createdAt' | 'reminderId'>>,
    ) => {
      const prev = trainTripsRef.current.find((t) => t.id === id);
      if (!prev) return;
      await cancelReminder(prev.reminderId);
      const next: TrainTrip = { ...prev, ...patch, reminderId: null, updatedAt: Date.now() };
      next.reminderId = await scheduleTrainReminder(next);
      persistTrains(trainTripsRef.current.map((t) => (t.id === id ? next : t)));
    },
    [persistTrains],
  );

  const removeTrainTrip = useCallback(
    async (id: string) => {
      const prev = trainTripsRef.current.find((t) => t.id === id);
      await cancelReminder(prev?.reminderId);
      persistTrains(trainTripsRef.current.filter((t) => t.id !== id));
    },
    [persistTrains],
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      setSettings(next);
      await saveSettings(next);
      if (patch.dataSource) {
        persist(tripsForDataSource(tripsRef.current, next.dataSource, Date.now()));
      }
    },
    [persist],
  );

  const completeOnboarding = useCallback(async () => {
    setOnboardingDone(true);
    await saveOnboardingDone();
  }, []);

  const saveApiKey = useCallback(async (key: string) => {
    const value = key.trim();
    await persistApiKey(value);
    apiKeyRef.current = value;
    setApiKeyState(value);
  }, []);

  const exportTrips = useCallback(() => buildExportJson(tripsRef.current), []);

  const importTrips = useCallback(
    async (json: string): Promise<number> => {
      const added = parseImportedTrips(json, tripsRef.current, Date.now());
      if (added.length > 0) persist([...tripsRef.current, ...added]);
      return added.length;
    },
    [persist],
  );

  const createEncryptedBackup = useCallback(
    async (
      password: string,
      includeDocuments: boolean,
      includeTicketStubs = true,
    ): Promise<string> => {
      // 票根默认包含；照片读成 base64 内嵌（读不到的照片只丢照片、票根保留）
      let backupStubs: BackupTicketStub[] | null = null;
      if (includeTicketStubs) {
        backupStubs = [];
        for (const stub of ticketStubsRef.current) {
          const { photoUri, ...rest } = stub;
          const photo = photoUri ? await readPhotoBase64(photoUri) : null;
          backupStubs.push({
            ...rest,
            photoBase64: photo?.base64,
            photoMime: photo?.mime,
          });
        }
      }
      const payload = buildBackupPayload({
        trips: tripsRef.current,
        settings: settingsRef.current,
        passports,
        visas,
        includeDocuments,
        ticketStubs: backupStubs,
        trainTrips: trainTripsRef.current,
        createdAt: Date.now(),
      });
      return encryptBackup(payload, password, (length) => getRandomBytes(length));
    },
    [passports, visas],
  );

  const markBackupCompleted = useCallback(async () => {
    const at = Date.now();
    setLastBackupAt(at);
    await saveLastBackupAt(at);
  }, []);

  const restoreBackup = useCallback(
    async (payload: BackupPayload, mode: RestoreMode) => {
      const result = applyBackup(
        {
          trips: tripsRef.current,
          passports,
          visas,
          settings: settingsRef.current,
          ticketStubs: ticketStubsRef.current,
          trainTrips: trainTripsRef.current,
        },
        payload,
        mode,
      );
      // 数据源切换语义与设置页一致：真实模式清演示行程，演示模式无行程时补种子
      let nextTrips = tripsForDataSource(result.trips, result.settings.dataSource, Date.now());
      if (result.settings.dataSource === 'demo' && nextTrips.length === 0) {
        nextTrips = demoTrips();
      }
      // 取消已被覆盖/清掉的行程的本机提醒
      const keptIds = new Set(nextTrips.map((t) => t.id));
      for (const trip of tripsRef.current) {
        if (!keptIds.has(trip.id)) await cancelReminder(trip.reminderId);
      }
      // 为新恢复的行程按 reminderLeadMin 重新调度提醒
      const scheduled: Trip[] = [];
      for (const trip of nextTrips) {
        if (!trip.reminderId && trip.reminderLeadMin) {
          scheduled.push({ ...trip, reminderId: await scheduleReminder(trip) });
        } else {
          scheduled.push(trip);
        }
      }
      settingsRef.current = result.settings;
      setSettings(result.settings);
      await saveSettings(result.settings);
      if (result.documentsChanged) {
        await replaceDocuments(result.passports, result.visas);
      }
      if (result.ticketStubsChanged) {
        // 照片 base64 写回沙箱；合并模式下本机已有票根保留原 photoUri
        const localPhoto = new Map(
          ticketStubsRef.current.map((s) => [s.id, s.photoUri] as const),
        );
        const restored: TicketStub[] = [];
        for (const stub of result.ticketStubs) {
          const { photoBase64, photoMime, ...rest } = stub;
          let photoUri = localPhoto.get(stub.id);
          if (photoBase64 && !photoUri) {
            photoUri = await writePhotoBase64(stub.id, photoBase64, photoMime);
          }
          restored.push({ ...rest, photoUri });
        }
        persistStubs(restored);
      }
      if (result.trainTripsChanged) {
        const keptTrainIds = new Set(result.trainTrips.map((t) => t.id));
        for (const trip of trainTripsRef.current) {
          if (!keptTrainIds.has(trip.id)) await cancelReminder(trip.reminderId);
        }
        const scheduledTrains: TrainTrip[] = [];
        for (const trip of result.trainTrips) {
          if (!trip.reminderId && trip.reminderLeadMin && !trip.cancelled) {
            scheduledTrains.push({ ...trip, reminderId: await scheduleTrainReminder(trip) });
          } else {
            scheduledTrains.push(trip);
          }
        }
        persistTrains(scheduledTrains);
      }
      persist(scheduled);
      return {
        addedTrips: result.addedTrips,
        skippedTrips: result.skippedTrips,
        addedDocuments: result.addedDocuments,
        addedTicketStubs: result.addedTicketStubs,
        addedTrainTrips: result.addedTrainTrips,
      };
    },
    [passports, visas, persist, replaceDocuments, persistStubs, persistTrains],
  );

  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => {
      const nowMs = Date.now();
      for (const trip of tripsRef.current) {
        const f = trip.flight;
        if (f && (f.source === 'demo' || isAirborne(f, nowMs))) void locate(trip.id);
      }
    }, LIVE_POLL_MS);
    return () => clearInterval(timer);
  }, [ready, locate]);

  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => void refreshAll(false), AUTO_TICK_MS);
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        tickNow();
        void refreshAll(false);
      }
    });
    const first = setTimeout(() => void refreshAll(false), 0);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, [ready, refreshAll, tickNow]);

  return (
    <AppContext.Provider
      value={{
        ready,
        trips,
        settings,
        apiKey,
        quota,
        refreshing,
        notice,
        now,
        passports,
        visas,
        ticketStubs,
        addTicketStub,
        updateTicketStub,
        removeTicketStub,
        trainTrips,
        addTrainTrip,
        updateTrainTrip,
        removeTrainTrip,
        refreshAll,
        syncQuota,
        refreshTrip,
        locate,
        addTrip,
        removeTrip,
        dismissChanges,
        setReminder,
        setTripExtras,
        addPassport,
        updatePassport,
        removePassport,
        addVisa,
        updateVisa,
        removeVisa,
        updateSettings,
        saveApiKey,
        onboardingDone,
        completeOnboarding,
        exportTrips,
        importTrips,
        lastBackupAt,
        createEncryptedBackup,
        markBackupCompleted,
        restoreBackup,
        clearNotice: () => setNotice(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
  return ctx;
}
