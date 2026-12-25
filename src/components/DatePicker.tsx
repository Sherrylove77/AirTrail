import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { deviceToday, formatDateLabel } from '../services/time';
import { colors, radius } from '../theme';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function toKey(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * 快捷日期选择器：顶部横滑选年份、点选月份、日历网格选日，
 * 补录多年前的航班不用一天天点「前一天」。
 */
export function DatePicker({
  visible,
  value,
  minDate,
  maxDate,
  onClose,
  onSelect,
}: {
  visible: boolean;
  /** 当前选中日期 YYYY-MM-DD */
  value: string;
  /** 可选下限 YYYY-MM-DD（含） */
  minDate?: string;
  /** 可选上限 YYYY-MM-DD（含） */
  maxDate?: string;
  onClose: () => void;
  onSelect: (date: string) => void;
}) {
  const today = deviceToday();
  const [viewYear, setViewYear] = useState(() => Number(value.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(() => Number(value.slice(5, 7)));

  // 打开时回到当前选中日期所在的年月（渲染期调整状态，React 官方推荐写法）
  const [wasVisible, setWasVisible] = useState(false);
  if (visible && !wasVisible) {
    setWasVisible(true);
    setViewYear(Number(value.slice(0, 4)));
    setViewMonth(Number(value.slice(5, 7)));
  } else if (!visible && wasVisible) {
    setWasVisible(false);
  }

  const years = useMemo(() => {
    const thisYear = Number(today.slice(0, 4));
    const minYear = minDate ? Number(minDate.slice(0, 4)) : thisYear - 40;
    const maxYear = maxDate ? Number(maxDate.slice(0, 4)) : thisYear + 2;
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y -= 1) list.push(y);
    return list;
  }, [today, minDate, maxDate]);

  const days = useMemo(() => {
    const first = new Date(viewYear, viewMonth - 1, 1);
    // 周一为一周开始
    const lead = (first.getDay() + 6) % 7;
    const count = new Date(viewYear, viewMonth, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < lead; i += 1) cells.push(null);
    for (let d = 1; d <= count; d += 1) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  function shiftMonth(delta: number) {
    let y = viewYear;
    let m = viewMonth + delta;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  }

  function dayDisabled(day: number): boolean {
    const key = toKey(viewYear, viewMonth, day);
    if (minDate && key < minDate) return true;
    if (maxDate && key > maxDate) return true;
    return false;
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.head}>
            <View>
              <Text style={styles.title}>选择出发日期</Text>
              <Text style={styles.sub}>当前 {formatDateLabel(value)}</Text>
            </View>
            <Pressable
              onPress={() => {
                onSelect(today);
                onClose();
              }}
              style={styles.todayBtn}
            >
              <Text style={styles.todayText}>今天</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.yearRow}
          >
            {years.map((y) => (
              <Pressable
                key={y}
                onPress={() => setViewYear(y)}
                style={[styles.yearChip, y === viewYear ? styles.chipActive : null]}
              >
                <Text style={[styles.chipText, y === viewYear ? styles.chipTextActive : null]}>
                  {y}年
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.monthRow}>
            <Pressable onPress={() => shiftMonth(-1)} style={styles.arrowBtn} hitSlop={8}>
              <Ionicons name="chevron-back" size={18} color={colors.textDim} />
            </Pressable>
            <Text style={styles.monthTitle}>
              {viewYear} 年 {viewMonth} 月
            </Text>
            <Pressable onPress={() => shiftMonth(1)} style={styles.arrowBtn} hitSlop={8}>
              <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
            </Pressable>
          </View>

          <View style={styles.monthChips}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <Pressable
                key={m}
                onPress={() => setViewMonth(m)}
                style={[styles.monthChip, m === viewMonth ? styles.chipActive : null]}
              >
                <Text style={[styles.chipText, m === viewMonth ? styles.chipTextActive : null]}>
                  {m}月
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.grid}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={styles.weekday}>
                {w}
              </Text>
            ))}
            {days.map((day, i) => {
              if (day == null) return <View key={`blank-${i}`} style={styles.cell} />;
              const key = toKey(viewYear, viewMonth, day);
              const selected = key === value;
              const isToday = key === today;
              const disabled = dayDisabled(day);
              return (
                <Pressable
                  key={key}
                  disabled={disabled}
                  onPress={() => {
                    onSelect(key);
                    onClose();
                  }}
                  style={styles.cell}
                >
                  <View
                    style={[
                      styles.day,
                      selected ? styles.daySelected : null,
                      isToday && !selected ? styles.dayToday : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        selected ? styles.dayTextSelected : null,
                        disabled ? styles.dayTextDisabled : null,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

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
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 3 },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  todayText: { color: colors.accent, fontSize: 14, fontWeight: '800' },
  yearRow: { gap: 8, paddingRight: 8, paddingBottom: 4 },
  yearChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.bgDeep },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 8,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  monthTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  monthChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  monthChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 6,
  },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1.5, borderColor: colors.accent },
  dayText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  dayTextSelected: { color: colors.bgDeep, fontWeight: '800' },
  dayTextDisabled: { color: colors.textFaint, opacity: 0.4 },
  cancelBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 8 },
  cancelText: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
});
