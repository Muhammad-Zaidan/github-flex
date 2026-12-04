import { describe, expect, it } from 'vitest';
import { alpha, clamp, even, hexToRgb, luminance, mix, mulberry32, prog, readableOn, rgbToHex } from './util';

describe('util', () => {
  it('clamps and computes progress', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(prog(0.5, 0, 1)).toBe(0.5);
    expect(prog(-1, 0, 1)).toBe(0);
    expect(prog(9, 0, 1)).toBe(1);
  });
  it('parses and formats hex', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(hexToRgb('#8b5cf6')).toEqual([139, 92, 246]);
    expect(rgbToHex(139, 92, 246)).toBe('#8b5cf6');
  });
  it('mixes colours and builds rgba', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(alpha('#ff0000', 0.5)).toBe('rgba(255,0,0,0.5)');
  });
  it('picks readable text colour', () => {
    expect(readableOn('#000000')).toBe('#ffffff');
    expect(readableOn('#ffffff')).toBe('#0b0b12');
    expect(luminance('#ffffff')).toBeCloseTo(1, 2);
  });
  it('is deterministic for a seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('rounds to even sizes', () => {
    expect(even(1081)).toBe(1082);
    expect(even(1)).toBe(2);
  });
});
