import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DatePicker } from '../../components/DatePicker';
import { Chips, Section } from '../../components/Section';
import { TicketStubCard } from '../../components/TicketStubCard';
import { pickTicketPhoto } from '../../services/ticketPhotos';
import {
  ACCENT_PRESETS,
  defaultTemplate,
  TICKET_KINDS,
  TICKET_TEMPLATES,
  type TicketKind,
  type TicketStub,
  type TicketTemplate,
} from '../../services/ticketStubs';
import { deviceToday } from '../../services/time';
import { useApp } from '../../state/AppContext';
import { newId } from '../../state/tripUtils';
import { colors, radius } from '../../theme';

function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline={multiline}
        style={[styles.input, multiline ? styles.inputMulti : null]}
      />
    </View>
  );
}

const TITLE_PLACEHOLDER: Record<TicketKind, string> = {
  flight: '如 北京 → 上海',
  train: '如 上海 → 杭州',
  show: '如 某某巡回演唱会',
  movie: '电影名',
  other: '活动名称',
};

/** 新建/编辑票根（params: id 可选）；字段随票种切换，卡面实时预览。 */
export default function TicketEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { ticketStubs, addTicketStub, updateTicketStub } = useApp();
  const existing = params.id ? ticketStubs.find((s) => s.id === params.id) : undefined;
  const [tempId] = useState(() => newId());

  const [kind, setKind] = useState<TicketKind>(existing?.kind ?? 'train');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [date, setDate] = useState(existing?.date ?? deviceToday());
  const [time, setTime] = useState(existing?.time ?? '');
  const [from, setFrom] = useState(existing?.from ?? '');
  const [to, setTo] = useState(existing?.to ?? '');
  const [venue, setVenue] = useState(existing?.venue ?? '');
  const [seat, setSeat] = useState(existing?.seat ?? '');
  const [price, setPrice] = useState(existing?.price ?? '');
  const [companions, setCompanions] = useState(existing?.companions ?? '');
  const [memory, setMemory] = useState(existing?.memory ?? '');
  const [secretCode, setSecretCode] = useState(existing?.secretCode ?? '');
  const [template, setTemplate] = useState<TicketTemplate>(
    existing?.template ?? defaultTemplate('train'),
  );
  const [accentColor, setAccentColor] = useState<string | undefined>(existing?.accentColor);
  const [photoUri, setPhotoUri] = useState<string | undefined>(existing?.photoUri);
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const routeKind = kind === 'flight' || kind === 'train';

  const preview = useMemo<TicketStub>(
    () => ({
      id: existing?.id ?? tempId,
      kind,
      title: title.trim() || TITLE_PLACEHOLDER[kind].replace('如 ', ''),
      subtitle: subtitle.trim() || undefined,
      date,
      time: /^\d{1,2}:\d{2}$/.test(time.trim()) ? time.trim() : undefined,
      from: routeKind ? from.trim() || undefined : undefined,
      to: routeKind ? to.trim() || undefined : undefined,
      venue: routeKind ? undefined : venue.trim() || undefined,
      seat: seat.trim() || undefined,
      price: price.trim() || undefined,
      companions: companions.trim() || undefined,
      memory: memory.trim() || undefined,
      secretCode: secretCode.trim() || undefined,
      template,
      accentColor,
      photoUri,
      sourceTripId: existing?.sourceTripId,
      createdAt: existing?.createdAt ?? 0,
      updatedAt: existing?.updatedAt ?? 0,
    }),
    [
      existing, tempId, kind, title, subtitle, date, time, from, to, venue, seat, price,
      companions, memory, secretCode, template, accentColor, photoUri, routeKind,
    ],
  );

  function onKindChange(next: TicketKind) {
    setKind(next);
    if (!existing) setTemplate(defaultTemplate(next));
  }

  async function onPickPhoto() {
    setError(null);
    try {
      const uri = await pickTicketPhoto(existing?.id ?? tempId);
      if (uri) setPhotoUri(uri);
    } catch (e) {
      setError(e instanceof Error ? e.message : '选照片失败');
    }
  }

  async function onSave() {
    if (!title.trim()) {
      setError('先给票根起个标题');
      return;
    }
    if (time.trim() && !/^\d{1,2}:\d{2}$/.test(time.trim())) {
      setError('时间格式应为 HH:mm，如 19:30');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...draft } = preview;
      if (existing) {
        await updateTicketStub(existing.id, draft);
        router.back();
      } else {
        const stub = await addTicketStub(draft);
        router.replace(`/tickets/${stub.id}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
      <TicketStubCard stub={preview} />
      <Text style={styles.previewHint}>卡面预览 · 原创模板，不仿官方票面</Text>

      <Section title="票种" accent={colors.accent}>
        <Chips
          options={TICKET_KINDS.map((k) => ({ label: k.label, value: k.value }))}
          value={kind}
          onChange={onKindChange}
        />
      </Section>

      <Section title="票根内容" accent={colors.accentTeal}>
        <Field label="标题 *" value={title} onChange={setTitle} placeholder={TITLE_PLACEHOLDER[kind]} />
        <Field
          label={kind === 'flight' ? '航班号 / 航司' : kind === 'train' ? '车次' : '副标题'}
          value={subtitle}
          onChange={setSubtitle}
          placeholder={kind === 'train' ? '如 G1234' : kind === 'flight' ? '如 CA1831' : '可选'}
        />
        {routeKind ? (
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Field label="出发" value={from} onChange={setFrom} placeholder="城市 / 站名" />
            </View>
            <View style={styles.col}>
              <Field label="到达" value={to} onChange={setTo} placeholder="城市 / 站名" />
            </View>
          </View>
        ) : (
          <Field
            label={kind === 'movie' ? '影院' : '场馆'}
            value={venue}
            onChange={setVenue}
            placeholder="可选"
          />
        )}
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Text style={styles.label}>日期</Text>
            <Pressable onPress={() => setDateOpen(true)} style={styles.dateBtn}>
              <Ionicons name="calendar-outline" size={15} color={colors.textFaint} />
              <Text style={styles.dateText}>{date}</Text>
            </Pressable>
          </View>
          <View style={styles.col}>
            <Field label="时间" value={time} onChange={setTime} placeholder="HH:mm" />
          </View>
        </View>
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Field label="座位" value={seat} onChange={setSeat} placeholder="如 5车12F / 3排8座" />
          </View>
          <View style={styles.col}>
            <Field label="票价" value={price} onChange={setPrice} placeholder="如 ¥580" />
          </View>
        </View>
        <Field label="同行人" value={companions} onChange={setCompanions} placeholder="可选" />
        <Field
          label="一句回忆"
          value={memory}
          onChange={setMemory}
          placeholder="翻面时看到的那句话"
          multiline
        />
        <Field
          label="编号（证件号/取票码）"
          value={secretCode}
          onChange={setSecretCode}
          placeholder="可选，分享图默认打码"
        />
      </Section>

      <Section title="卡面" accent={colors.accentViolet}>
        <Chips
          options={(Object.keys(TICKET_TEMPLATES) as TicketTemplate[]).map((key) => ({
            label: TICKET_TEMPLATES[key].label,
            value: key,
          }))}
          value={template}
          onChange={setTemplate}
        />
        <Text style={[styles.label, styles.accentLabel]}>主色</Text>
        <View style={styles.swatchRow}>
          <Pressable
            onPress={() => setAccentColor(undefined)}
            style={[styles.swatch, styles.swatchNone, !accentColor ? styles.swatchActive : null]}
          >
            <Text style={styles.swatchNoneText}>模板</Text>
          </Pressable>
          {ACCENT_PRESETS.map((color) => (
            <Pressable
              key={color}
              onPress={() => setAccentColor(color)}
              style={[
                styles.swatch,
                { backgroundColor: color },
                accentColor === color ? styles.swatchActive : null,
              ]}
            />
          ))}
        </View>
        <Text style={[styles.label, styles.accentLabel]}>背景照片</Text>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="cover" />
        ) : null}
        <View style={styles.photoActions}>
          <Pressable onPress={() => void onPickPhoto()} style={styles.smallBtn}>
            <Ionicons name="image-outline" size={15} color={colors.accent} />
            <Text style={styles.smallBtnText}>{photoUri ? '换一张照片' : '选照片做背景'}</Text>
          </Pressable>
          {photoUri ? (
            <Pressable onPress={() => setPhotoUri(undefined)} style={styles.smallBtn}>
              <Text style={[styles.smallBtnText, { color: colors.bad }]}>移除照片</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.note}>照片复制保存在 App 内，并随加密备份一起备份（可勾选排除票根册）。</Text>
      </Section>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        onPress={() => void onSave()}
        disabled={saving}
        style={[styles.saveBtn, saving ? styles.disabled : null]}
      >
        <Text style={styles.saveBtnText}>{saving ? '正在保存…' : existing ? '保存修改' : '收藏这张票根'}</Text>
      </Pressable>

      <DatePicker
        visible={dateOpen}
        value={date}
        onSelect={(d) => {
          setDate(d);
          setDateOpen(false);
        }}
        onClose={() => setDateOpen(false)}
      />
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
  previewHint: {
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  field: { marginBottom: 12 },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 14,
  },
  inputMulti: { minHeight: 64, textAlignVertical: 'top' },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 12,
  },
  dateText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  accentLabel: { marginTop: 16 },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchNone: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  swatchNoneText: { color: colors.textDim, fontSize: 11, fontWeight: '700' },
  swatchActive: { borderColor: colors.text },
  photo: { width: '100%', height: 180, borderRadius: radius.md, marginBottom: 10 },
  photoActions: { flexDirection: 'row', gap: 10 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  smallBtnText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
  note: { color: colors.textFaint, fontSize: 12, lineHeight: 18, marginTop: 10 },
  error: { color: colors.bad, fontSize: 13, fontWeight: '600', marginBottom: 10 },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  disabled: { opacity: 0.45 },
  saveBtnText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
});
