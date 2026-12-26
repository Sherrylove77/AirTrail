import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../theme';
import { buildRailHtml, type RailMapHtmlData } from './mapHtml';

/** 铁路网络地图（静态图，禁用手势避免与页面滚动冲突）；dark 为深绿出发牌主题 */
export function RailMap({
  data,
  height,
  dark = false,
  borderless = false,
}: {
  data: RailMapHtmlData;
  height: number;
  dark?: boolean;
  borderless?: boolean;
}) {
  const html = useMemo(() => buildRailHtml(data, dark), [data, dark]);
  return (
    <View
      style={[
        styles.wrap,
        { height, backgroundColor: dark ? colors.primary : colors.paper },
        borderless ? styles.borderless : null,
      ]}
    >
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={[styles.web, { backgroundColor: dark ? colors.primary : colors.paper }]}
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
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.gold,
  },
  borderless: { borderWidth: 0, borderRadius: 0 },
  web: { flex: 1 },
});
