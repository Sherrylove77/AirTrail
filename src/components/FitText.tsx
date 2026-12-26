import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

/**
 * 单行自适应文本：大字体下不换行、不截断。
 * adjustsFontSizeToFit 在安卓大字体下不可靠，必须叠加 maxFontSizeMultiplier
 * 上限封顶实际字号，再靠布局留足宽度（见 kpiLayout 同思路）。
 * 机场码、时间、标题等「必须一行看全」的文本统一用它，避免再犯挤压换行。
 */
export function FitText({
  children,
  style,
  maxFontSizeMultiplier = 1.2,
  minimumFontScale = 0.65,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  maxFontSizeMultiplier?: number;
  minimumFontScale?: number;
}) {
  return (
    <Text
      style={style}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={minimumFontScale}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
    >
      {children}
    </Text>
  );
}
