import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { aircraftModelName } from '../services/aircraft';
import { colors } from '../theme';

/** 机型名 → Wikipedia 条目标题（个别机型需特判）。 */
export function aircraftWikiTitle(modelName: string): string {
  if (modelName.startsWith('COMAC C919')) return 'Comac_C919';
  if (modelName.startsWith('COMAC ARJ21')) return 'Comac_ARJ21';
  if (modelName.includes('MA60')) return "Xi'an_MA60";
  return modelName.replace(/\s+/g, '_');
}

const cache = new Map<string, string | null>();

async function fetchAircraftImage(modelName: string): Promise<string | null> {
  const cached = cache.get(modelName);
  if (cached !== undefined) return cached;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(aircraftWikiTitle(modelName))}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { thumbnail?: { source?: string } };
    const url = data.thumbnail?.source ?? null;
    cache.set(modelName, url);
    return url;
  } catch {
    cache.set(modelName, null);
    return null;
  }
}

/** 机型示意图：按机型查 Wikimedia Commons 图片，查不到显示飞机图标占位。 */
export function AircraftImage({
  typeCode,
  modelText,
  width = 72,
  height = 48,
  radius = 10,
}: {
  typeCode?: string | null;
  modelText?: string | null;
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
}) {
  const modelName = modelText ?? aircraftModelName(typeCode);
  const [loaded, setLoaded] = useState<{ name: string; url: string | null } | null>(null);
  const uri = loaded && loaded.name === modelName ? loaded.url : null;

  useEffect(() => {
    let alive = true;
    if (modelName && modelName !== typeCode) {
      void fetchAircraftImage(modelName).then((url) => {
        if (alive) setLoaded({ name: modelName, url });
      });
    }
    return () => {
      alive = false;
    };
  }, [modelName, typeCode]);

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width, height, borderRadius: radius }}
        resizeMode="cover"
        accessibilityLabel={modelName ?? undefined}
      />
    );
  }
  return (
    <View style={[styles.placeholder, { width, height, borderRadius: radius }]}>
      <Ionicons name="airplane" size={Math.round(height * 0.42)} color={colors.textFaint} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: colors.surfaceHi,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
