import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { BrandMark } from './Brand';

/** 各页顶部的标题栏，统一字号与留白。 */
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
      <View style={styles.row}>
        <BrandMark size={36} />
        <View style={styles.left}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 8, paddingBottom: 14 },
  padded: { paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  left: { flex: 1 },
  eyebrow: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 4,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: 0.8 },
  sub: { color: colors.textDim, fontSize: 13, marginTop: 4, lineHeight: 18 },
});
