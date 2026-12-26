import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FirstRunGuide } from '../components/FirstRunGuide';
import { AppProvider } from '../state/AppContext';
import { colors } from '../theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.bg },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="flight/[id]" options={{ title: '航班详情' }} />
          <Stack.Screen name="passport" options={{ title: '护照与签证' }} />
          <Stack.Screen name="doc-edit" options={{ title: '证件' }} />
          <Stack.Screen name="stats/mileage" options={{ title: '飞行里程' }} />
          <Stack.Screen name="stats/airports" options={{ title: '到访机场' }} />
          <Stack.Screen name="stats/airport/[iata]" options={{ title: '机场详情' }} />
          <Stack.Screen name="stats/airlines" options={{ title: '常飞航司' }} />
          <Stack.Screen name="stats/aircraft" options={{ title: '机型收藏' }} />
          <Stack.Screen name="stats/travel-passport" options={{ title: '旅行护照' }} />
          <Stack.Screen name="tickets/index" options={{ title: '票根册' }} />
          <Stack.Screen name="tickets/[id]" options={{ title: '票根详情' }} />
          <Stack.Screen name="tickets/edit" options={{ title: '票根' }} />
          <Stack.Screen name="train/[id]" options={{ title: '动车详情' }} />
          <Stack.Screen name="train/edit" options={{ title: '编辑动车记录' }} />
          <Stack.Screen name="rail/index" options={{ title: '铁路足迹' }} />
          <Stack.Screen name="rail/station/[name]" options={{ title: '车站' }} />
        </Stack>
        <FirstRunGuide />
      </AppProvider>
    </SafeAreaProvider>
  );
}
