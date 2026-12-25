import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { gradients, type GradientName } from '../theme';

interface Point {
  x: number;
  y: number;
}

/** 统一的渐变容器，取用 theme 里的预设。 */
export function Gradient({
  name = 'sunset',
  style,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 1 },
  children,
}: {
  name?: GradientName;
  style?: StyleProp<ViewStyle>;
  start?: Point;
  end?: Point;
  children?: ReactNode;
}) {
  const stops = gradients[name] as unknown as readonly [string, string, ...string[]];
  return (
    <LinearGradient colors={stops} start={start} end={end} style={style}>
      {children}
    </LinearGradient>
  );
}
