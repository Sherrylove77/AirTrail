import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors } from '../theme';
import { buildRailHtml, type RailMapHtmlData } from './mapHtml';

/** 铁路足迹卡内嵌地图（静态图，禁用手势避免与页面滚动冲突） */
export function RailMap({ data, height }: { data: RailMapHtmlData; height: number }) {
  const html = useMemo(() => buildRailHtml(data), [data]);
  return (
    <View style={[styles.wrap, { height }]}>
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
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.gold,
  },
  web: { flex: 1, backgroundColor: colors.paper },
});
