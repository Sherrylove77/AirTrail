import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  commonsThumbUrl,
  modelImageCredit,
  type ModelImage,
} from '../services/modelImages';
import { colors, radius } from '../theme';

/**
 * 机型/车型真实照片（Commons 自由许可）：有图显示照片并标注来源，
 * 无图或加载失败回退 children（原创 SVG 示意）。
 */
export function ModelPhoto({
  image,
  width,
  height,
  showCredit = true,
  children,
}: {
  image: ModelImage | null;
  width: number;
  height: number;
  showCredit?: boolean;
  children: ReactNode;
}) {
  const [failedFile, setFailedFile] = useState<string | null>(null);
  if (!image || failedFile === image.file) return <>{children}</>;
  return (
    <View style={{ width }}>
      <Image
        source={{ uri: commonsThumbUrl(image.file, width >= 400 ? 1024 : 640) }}
        style={[styles.photo, { width, height }]}
        resizeMode="cover"
        onError={() => setFailedFile(image.file)}
        accessibilityLabel="机型照片"
      />
      {showCredit ? <Text style={styles.credit}>{modelImageCredit(image)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgDeep,
  },
  credit: {
    color: colors.textFaint,
    fontSize: 10,
    marginTop: 4,
    textAlign: 'right',
  },
});
