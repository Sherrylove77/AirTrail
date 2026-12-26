import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { BrandMark } from './Brand';
import { FitText } from './FitText';

/**
 * 各页顶部的标题栏，统一字号与留白。
 * 第一行放标志、eyebrow 与右侧按钮，第二行标题/副标题占满整宽，
 * 避免右侧按钮把标题挤成两行（大系统字体下也保持单行）。
 */
export function ScreenHeader({
  title,
  subtitle,
  eyebrow,
  right,
  padded = true,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: string;
  right?: ReactNode;
  /** 是否自带左右内边距；父容器已留白时传 false */
  padded?: boolean;
}) {
  return (
    <View style={[styles.header, padded ? styles.padded : null]}>
      <View style={styles.topRow}>
        <BrandMark size={32} />
        {eyebrow ? (
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {eyebrow}
          </Text>
        ) : (
          <View style={styles.eyebrowSpacer} />
        )}
        {right}
      </View>
      <FitText style={styles.title} minimumFontScale={0.7}>
        {title}
      </FitText>
      {subtitle ? (
        <Text style={styles.sub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 8, paddingBottom: 14 },
  padded: { paddingHorizontal: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyebrowSpacer: { flex: 1 },
  eyebrow: {
    flex: 1,
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 8,
  },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 4, lineHeight: 18 },
});
