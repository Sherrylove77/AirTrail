import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { colors, radius } from '../theme';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const ITEM_H = 44;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function parse(value: string): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return { hour: 9, minute: 0 };
  return {
    hour: Math.min(23, Number(match[1])),
    minute: Math.min(59, Number(match[2])),
  };
}

function Column({
  title,
  values,
  selected,
  onSelect,
}: {
  title: string;
  values: number[];
  selected: number;
  onSelect: (v: number) => void;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    // 打开时滚到当前选中值附近
    const t = setTimeout(() => {
      ref.current?.scrollTo({ y: Math.max(0, (selected - 2) * ITEM_H), animated: false });
    }, 60);
    return () => clearTimeout(t);
    // 只在挂载时定位，之后点选不跳动
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={styles.column}>
      <Text style={styles.columnTitle}>{title}</Text>
      <ScrollView
        ref={ref}
        style={styles.columnScroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {values.map((v) => (
          <Pressable
            key={v}
            onPress={() => onSelect(v)}
            style={[styles.item, v === selected ? styles.itemActive : null]}
          >
            <Text style={[styles.itemText, v === selected ? styles.itemTextActive : null]}>
              {pad(v)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * 时分选择器（底部面板）：点选小时与分钟，确认后回填 HH:mm。
 * 动车出发/到达时间用它代替手输，防输错格式与钟面。
 */
export function TimePicker({
  visible,
  title,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  title: string;
  /** 当前值 HH:mm，可为空（默认 09:00） */
  value: string;
  onClose: () => void;
  onSelect: (time: string) => void;
}) {
  const [hour, setHour] = useState(() => parse(value).hour);
  const [minute, setMinute] = useState(() => parse(value).minute);

  // 每次打开同步到当前值（渲染期调整状态，与 DatePicker 同写法）
  const [wasVisible, setWasVisible] = useState(false);
  if (visible && !wasVisible) {
    setWasVisible(true);
    const parsed = parse(value);
    setHour(parsed.hour);
    setMinute(parsed.minute);
  } else if (!visible && wasVisible) {
    setWasVisible(false);
  }

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.head}>
            <View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.sub}>点选小时与分钟</Text>
            </View>
            <Text style={styles.preview}>
              {pad(hour)}:{pad(minute)}
            </Text>
          </View>

          <View style={styles.columns}>
            <Column title="时" values={HOURS} selected={hour} onSelect={setHour} />
            <Text style={styles.colon}>:</Text>
            <Column title="分" values={MINUTES} selected={minute} onSelect={setMinute} />
          </View>

          <Pressable
            onPress={() => {
              onSelect(`${pad(hour)}:${pad(minute)}`);
              onClose();
            }}
            style={styles.confirmBtn}
          >
            <Text style={styles.confirmText}>确定 {pad(hour)}:{pad(minute)}</Text>
          </Pressable>
          <Pressable onPress={onClose} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>取消</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(12,31,24,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 3 },
  preview: { color: colors.primary, fontSize: 26, fontWeight: '800', letterSpacing: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  column: { flex: 1 },
  columnTitle: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  columnScroll: {
    height: ITEM_H * 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  colon: { color: colors.textDim, fontSize: 22, fontWeight: '800', marginTop: ITEM_H * 2 },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  itemActive: { backgroundColor: colors.primary },
  itemText: { color: colors.text, fontSize: 17, fontWeight: '600' },
  itemTextActive: { color: colors.paper, fontWeight: '800' },
  confirmBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  confirmText: { color: colors.paper, fontSize: 15, fontWeight: '800' },
  cancelBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  cancelText: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
});
