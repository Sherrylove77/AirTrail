import type { ReactNode } from 'react';
import { Image, StyleSheet } from 'react-native';
import type { AircraftArtSlug, TrainArtSlug } from '../services/modelImages';
import { colors, radius } from '../theme';

/**
 * 机型/车型品牌插画（assets/models，米纸底深绿线鎏金，预裁横构图 WebP）。
 * slug 为 null 时回退 children（原创 SVG 示意），不显示错图。
 */
const AIRCRAFT_ART: Record<AircraftArtSlug, number> = {
  '737-800': require('../../assets/models/aircraft-737-800.webp'),
  '737-max-8': require('../../assets/models/aircraft-737-max-8.webp'),
  a319: require('../../assets/models/aircraft-a319.webp'),
  a320: require('../../assets/models/aircraft-a320.webp'),
  a321: require('../../assets/models/aircraft-a321.webp'),
  e190: require('../../assets/models/aircraft-e190.webp'),
  c919: require('../../assets/models/aircraft-c919.webp'),
  arj21: require('../../assets/models/aircraft-arj21.webp'),
  a330: require('../../assets/models/aircraft-a330.webp'),
  '767': require('../../assets/models/aircraft-767.webp'),
  '777': require('../../assets/models/aircraft-777.webp'),
  '787': require('../../assets/models/aircraft-787.webp'),
  a350: require('../../assets/models/aircraft-a350.webp'),
  '747': require('../../assets/models/aircraft-747.webp'),
  a380: require('../../assets/models/aircraft-a380.webp'),
  a340: require('../../assets/models/aircraft-a340.webp'),
};

const TRAIN_ART: Record<TrainArtSlug, number> = {
  cr400af: require('../../assets/models/emu-cr400af.webp'),
  cr400bf: require('../../assets/models/emu-cr400bf.webp'),
  cr300af: require('../../assets/models/emu-cr300af.webp'),
  cr300bf: require('../../assets/models/emu-cr300bf.webp'),
  crh380a: require('../../assets/models/emu-crh380a.webp'),
  crh380b: require('../../assets/models/emu-crh380b.webp'),
  crh380d: require('../../assets/models/emu-crh380d.webp'),
  crh3c: require('../../assets/models/emu-crh3c.webp'),
  crh1a: require('../../assets/models/emu-crh1a.webp'),
  crh1e: require('../../assets/models/emu-crh1e.webp'),
  crh2a: require('../../assets/models/emu-crh2a.webp'),
  crh2c: require('../../assets/models/emu-crh2c.webp'),
  crh5a: require('../../assets/models/emu-crh5a.webp'),
  crh6a: require('../../assets/models/emu-crh6a.webp'),
  cr200j: require('../../assets/models/emu-cr200j.webp'),
  crh2g: require('../../assets/models/emu-crh2g.webp'),
};

/** 预裁后宽高比：飞机 634×320，动车 634×400 */
const AIRCRAFT_ASPECT = 634 / 320;
const TRAIN_ASPECT = 634 / 400;

export function AircraftArt({
  slug,
  width,
  height,
  children,
}: {
  slug: AircraftArtSlug | null;
  width: number;
  height?: number;
  children: ReactNode;
}) {
  if (!slug) return <>{children}</>;
  return (
    <Image
      source={AIRCRAFT_ART[slug]}
      style={[styles.art, { width, height: height ?? Math.round(width / AIRCRAFT_ASPECT) }]}
      resizeMode="cover"
      accessibilityLabel="机型插画"
    />
  );
}

export function TrainArt({
  slug,
  width,
  height,
  children,
}: {
  slug: TrainArtSlug | null;
  width: number;
  height?: number;
  children: ReactNode;
}) {
  if (!slug) return <>{children}</>;
  return (
    <Image
      source={TRAIN_ART[slug]}
      style={[styles.art, { width, height: height ?? Math.round(width / TRAIN_ASPECT) }]}
      resizeMode="cover"
      accessibilityLabel="车型插画"
    />
  );
}

const styles = StyleSheet.create({
  art: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F5EFE3',
  },
});
