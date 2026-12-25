import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** 悬浮胶囊导航：高度与左右留白 */
const BAR_HEIGHT = 64;
const BAR_MARGIN = 16;

function tabIcon(active: IconName, inactive: IconName) {
  function TabIcon({
    focused,
    color,
    size,
  }: {
    focused: boolean;
    color: ColorValue;
    size: number;
  }) {
    return (
      <Ionicons
        name={focused ? active : inactive}
        color={typeof color === 'string' ? color : undefined}
        size={size}
      />
    );
  }
  return TabIcon;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarActiveBackgroundColor: colors.surfaceAlt,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          position: 'absolute',
          left: BAR_MARGIN,
          right: BAR_MARGIN,
          bottom: bottomOffset,
          height: BAR_HEIGHT,
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.xl,
          backgroundColor: colors.paper,
          paddingTop: 10,
          paddingBottom: 10,
          paddingHorizontal: 6,
          ...shadow.card,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
        // 为悬浮导航预留空间，避免内容被遮挡
        sceneStyle: {
          backgroundColor: colors.bg,
          paddingBottom: BAR_HEIGHT + bottomOffset,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: '行程', tabBarIcon: tabIcon('airplane', 'airplane-outline') }}
      />
      <Tabs.Screen
        name="footprint"
        options={{ title: '足迹', tabBarIcon: tabIcon('earth', 'earth-outline') }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: '地图', tabBarIcon: tabIcon('map', 'map-outline') }}
      />
      <Tabs.Screen
        name="add"
        options={{ title: '添加', tabBarIcon: tabIcon('add-circle', 'add-circle-outline') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: '设置', tabBarIcon: tabIcon('settings', 'settings-outline') }}
      />
    </Tabs>
  );
}
