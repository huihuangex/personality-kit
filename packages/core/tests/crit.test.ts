/**
 * 暴露量—稳健性配平模型 golden 回归（与 packages/python/tests/test_crit.py 同一基准）
 */
import { describe, expect, it } from 'vitest';

import { ALL_TYPES, CRIT_BUDGET, CRIT_PROFILE, critFor, type Mbti } from '../src';

const TOL = 1e-3;

/** v1 基准：16 型 [暴击率, 暴击伤害, 稳定性, 建议] */
const GOLDEN: Record<Mbti, [number, number, number, string]> = {
  INTJ: [0.8250, 1.1500, 0.7854, 'balanced'],
  ENTJ: [0.7840, 1.2320, 0.8277, 'damage'],
  INTP: [1.0000, 0.8000, 1.0000, 'rate'],
  ENTP: [0.8030, 1.1940, 0.8046, 'balanced'],
  INFJ: [0.8250, 1.1500, 0.7854, 'balanced'],
  ENFJ: [0.7840, 1.2320, 0.8277, 'damage'],
  INFP: [1.0000, 0.8000, 1.0000, 'rate'],
  ENFP: [0.8030, 1.1940, 0.8046, 'balanced'],
  ISTJ: [1.0000, 0.8000, 1.0000, 'rate'],
  ESTJ: [0.7950, 1.2100, 0.8140, 'damage'],
  ISTP: [1.0000, 0.8000, 1.0000, 'rate'],
  ESTP: [0.8170, 1.1660, 0.7920, 'balanced'],
  ISFJ: [1.0000, 0.8000, 1.0000, 'rate'],
  ESFJ: [0.7950, 1.2100, 0.8140, 'damage'],
  ISFP: [1.0000, 0.8000, 1.0000, 'rate'],
  ESFP: [0.8170, 1.1660, 0.7920, 'balanced'],
};

describe('暴击配置模型 golden', () => {
  it.each(ALL_TYPES)('%s 配平结果 = v1 基准', (mbti) => {
    const r = critFor(mbti);
    const [rate, dmg, stability, advice] = GOLDEN[mbti];
    expect(Math.abs(r.critRate - rate)).toBeLessThan(TOL);
    expect(Math.abs(r.critDamage - dmg)).toBeLessThan(TOL);
    expect(Math.abs(r.stability - stability)).toBeLessThan(TOL);
    expect(r.advice).toBe(advice);
    // 预算守恒 2c + d = B
    expect(Math.abs(2 * r.critRate + r.critDamage - CRIT_BUDGET)).toBeLessThan(1e-9);
    expect(Math.abs(r.exposure - CRIT_PROFILE[mbti].frequency * CRIT_PROFILE[mbti].breadth * 0.7)).toBeLessThan(1e-9);
  });

  it('暴露量越大，最优暴击率越低（大数定律允许偏向暴击伤害）', () => {
    const low = critFor('ISTP');
    const high = critFor('ENTJ');
    expect(low.exposure).toBeLessThan(high.exposure);
    expect(low.critRate).toBeGreaterThan(high.critRate);
  });
});
