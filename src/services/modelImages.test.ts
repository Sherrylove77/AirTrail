import { describe, expect, it } from 'vitest';
import {
  AIRCRAFT_IMAGES,
  TRAIN_IMAGES,
  aircraftArtSlug,
  aircraftImage,
  commonsThumbUrl,
  modelImageCredit,
  trainArtSlug,
  trainImage,
} from './modelImages';

describe('modelImages 机型/车型 Commons 图映射', () => {
  it('常用机型与车型都有图且带作者许可', () => {
    expect(Object.keys(AIRCRAFT_IMAGES).length).toBeGreaterThanOrEqual(14);
    expect(Object.keys(TRAIN_IMAGES).length).toBeGreaterThanOrEqual(4);
    for (const img of [...Object.values(AIRCRAFT_IMAGES), ...Object.values(TRAIN_IMAGES)]) {
      expect(img.file).toMatch(/\.(jpe?g|png)$/i);
      expect(img.author.length).toBeGreaterThan(0);
      expect(img.license).toMatch(/CC/);
    }
  });

  it('机型代码与细分型名都能命中', () => {
    expect(aircraftImage('B738')?.file).toContain('737-800');
    expect(aircraftImage(null, 'Boeing 737-85N')?.file).toContain('737-800');
    expect(aircraftImage('A21N')?.author).toBe('Wiki.cullin');
    expect(aircraftImage('C919')).not.toBeNull();
    expect(aircraftImage('ZZZZ')).toBeNull();
  });

  it('车型精确与前缀命中，未知回退 null', () => {
    expect(trainImage('CR400AF')).not.toBeNull();
    expect(trainImage('CR400AF-A')).toEqual(trainImage('CR400AF'));
    expect(trainImage('CRH380A')).toBeNull(); // 许可未核实，回退 SVG
    expect(trainImage('HXD1')).toBeNull();
    expect(trainImage(null)).toBeNull();
  });

  it('缩略图 URL 与署名', () => {
    expect(commonsThumbUrl('Swiss A320.jpg', 640)).toBe(
      'https://commons.wikimedia.org/wiki/Special:FilePath/Swiss%20A320.jpg?width=640',
    );
    expect(modelImageCredit(AIRCRAFT_IMAGES['Airbus A320'])).toContain('Wikimedia Commons');
  });
});

describe('modelArt 品牌插画映射', () => {
  it('飞机变体归一到族内代表型', () => {
    expect(aircraftArtSlug('B737')).toBe('737-800');
    expect(aircraftArtSlug('B739')).toBe('737-800');
    expect(aircraftArtSlug('B39M')).toBe('737-max-8');
    expect(aircraftArtSlug('A20N')).toBe('a320');
    expect(aircraftArtSlug('A21N')).toBe('a321');
    expect(aircraftArtSlug('B788')).toBe('787');
    expect(aircraftArtSlug('B78X')).toBe('787');
    expect(aircraftArtSlug('A35K')).toBe('a350');
    expect(aircraftArtSlug('B772')).toBe('777');
    expect(aircraftArtSlug(null, 'Boeing 737-85N')).toBe('737-800');
    expect(aircraftArtSlug('C919')).toBe('c919');
    expect(aircraftArtSlug('A388')).toBe('a380');
    expect(aircraftArtSlug('BCS3')).toBeNull();
    expect(aircraftArtSlug(null, null)).toBeNull();
  });

  it('动车变体归一，未知回退 null', () => {
    expect(trainArtSlug('CR400AF-Z')).toBe('cr400af');
    expect(trainArtSlug('CRH380AL')).toBe('crh380a');
    expect(trainArtSlug('CRH2B')).toBe('crh2a');
    expect(trainArtSlug('CRH2E')).toBe('crh2a');
    expect(trainArtSlug('CRH5G')).toBe('crh5a');
    expect(trainArtSlug('CR200J')).toBe('cr200j');
    expect(trainArtSlug('CRH2G')).toBe('crh2g');
    expect(trainArtSlug('HXD1')).toBeNull();
    expect(trainArtSlug(null)).toBeNull();
  });
});
