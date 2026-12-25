import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../theme';
import { buildFootprintHtml, type FootprintData } from './mapHtml';

export function FootprintMap({
  data,
  height,
  rounded = true,
  bordered = true,
}: {
  data: FootprintData;
  height: number;
  /** false 时去掉圆角，用于嵌进卡片的边缘 */
  rounded?: boolean;
  bordered?: boolean;
}) {
  const html = useMemo(() => buildFootprintHtml(data), [data]);
  return (
    <View
      style={[
        styles.wrap,
        { height },
        rounded ? null : styles.flush,
        bordered ? null : styles.borderless,
      ]}
    >
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.web}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        mixedContentMode="always"
        scrollEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flush: { borderRadius: 0 },
  borderless: { borderWidth: 0 },
  web: { flex: 1, backgroundColor: colors.bg },
});
