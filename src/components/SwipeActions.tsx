import { Ionicons } from '@expo/vector-icons';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';

const ACTION_WIDTH = 136;

/** 左滑卡片露出编辑/删除按钮，向右滑或点按钮后收起。 */
export function SwipeActions({
  children,
  onEdit,
  onDelete,
}: {
  children: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [translateX] = useState(() => new Animated.Value(0));
  const [isOpen, setIsOpen] = useState(false);

  const settle = useCallback(
    (open: boolean) => {
      setIsOpen(open);
      Animated.spring(translateX, {
        toValue: open ? -ACTION_WIDTH : 0,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    },
    [translateX],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderMove: (_e, g) => {
        const base = isOpen ? -ACTION_WIDTH : 0;
        translateX.setValue(Math.max(-ACTION_WIDTH, Math.min(0, base + g.dx)));
      },
      onPanResponderRelease: (_e, g) => {
        const base = isOpen ? -ACTION_WIDTH : 0;
        settle(base + g.dx < -ACTION_WIDTH / 2);
      },
        onPanResponderTerminate: () => settle(isOpen),
      }),
    [settle, translateX, isOpen],
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.actions}>
        <Pressable
          onPress={() => {
            settle(false);
            onEdit();
          }}
          style={[styles.action, styles.edit]}
        >
          <Ionicons name="create-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionText}>编辑</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            settle(false);
            onDelete();
          }}
          style={[styles.action, styles.delete]}
        >
          <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionText}>删除</Text>
        </Pressable>
      </View>
      <Animated.View style={{ transform: [{ translateX }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden' },
  actions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    flexDirection: 'row',
  },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  edit: { backgroundColor: colors.primary },
  delete: { backgroundColor: colors.bad },
  actionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
