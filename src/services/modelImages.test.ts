import { describe, expect, it } from 'vitest';
import {
  AIRCRAFT_IMAGES,
  TRAIN_IMAGES,
  aircraftImage,
  commonsThumbUrl,
  modelImageCredit,
  trainImage,
} from './modelImages';

describe('modelImages 机型/车型 Commons 图映射', () => {
  it('常用机型与车型都有图且带作者许可', () => {
    expect(Object.keys(AIRCRAFT_IMAGES).length).toBeGreaterThanOrEqual(14);
    expect(Object.keys(TRAIN_IMAGES).length).toBeGreaterThanOrEqual(13);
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
    expect(trainImage('CRH380AL')).toEqual(trainImage('CRH380A'));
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
