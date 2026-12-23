/**
 * 人格理论移植正确性测试（golden 回归）
 *
 * 与 packages/python/personality_kit/common.py 联动：以 v8e 冻结参数表的
 * 16 型主轴三轴值 / 体积 / 8 功能方向向量为基准，逐位验证 TS 移植无损。
 * 基准值精度 4 位小数，断言容差取 1e-3。
 */
import { describe, expect, it } from 'vitest';

import {
  ALL_TYPES, SPIRAL, THETAS_RAD, WEIGHTS,
  computeAffinity, computeAxis, computePersonParams, computeVolume, countSameFactors, envelope, funcVec,
  propulsionAxisName, temperamentOf,
} from '../src';
import type { FunctionName } from '../src/constants';
import { angleDeg, applyMatrix, norm, rotationMatrix } from '../src/vectors';
import type { Mbti, PropulsionAxis, Temperament, Vec3 } from '../src/types';

/** 容差断言：golden 值 4 位小数 → 1e-3 */
const TOL = 1e-3;

/** golden：16 型主轴方向向量 d = Σwᵢvᵢ（optimized_params.txt [16 类型三轴值]） */
const GOLDEN_AXIS: Record<Mbti, Vec3> = {
  INTJ: [0.1374, 0.1364, 0.8186],
  ENTJ: [0.1174, 0.4596, 0.6481],
  INTP: [0.1114, 0.7104, 0.1232],
  ENTP: [0.2297, 0.3659, 0.4412],
  INFJ: [0.1581, 0.2320, 0.4993],
  ENFJ: [0.5377, 0.4704, 0.6499],
  INFP: [0.6587, 0.0642, 0.0710],
  ENFP: [0.3011, 0.0821, 0.0462],
  ISTJ: [0.1371, 0.1367, 0.2453],
  ESTJ: [0.1169, 0.4601, 0.4943],
  ISTP: [0.1121, 0.7097, 0.2290],
  ESTP: [0.2322, 0.3633, 0.5171],
  ISFJ: [0.1577, 0.2323, 0.0286],
  ESFJ: [0.5372, 0.4709, 0.0489],
  ISFP: [0.6594, 0.0642, 0.1135],
  ESFP: [0.3036, 0.0821, 0.1307],
};

/** golden：16 型体积（同表第 5 列） */
const GOLDEN_VOLUME: Record<Mbti, number> = {
  INTJ: 2.7296, ENTJ: 3.3194, INTP: 1.0776, ENTP: 1.3104,
  INFJ: 2.4785, ENFJ: 3.0139, INFP: 1.0776, ENFP: 1.3104,
  ISTJ: 0.9573, ESTJ: 1.1642, ISTP: 0.5758, ESTP: 0.7002,
  ISFJ: 0.8692, ESFJ: 1.0570, ISFP: 0.6341, ESFP: 0.7711,
};

/** golden：8 功能方向向量（表注「Fe 显示 NJ 型版本」；需按类型取对应分支） */
const GOLDEN_FUNC_VEC: Array<{ func: FunctionName; mbti: Mbti; expected: Vec3 }> = [
  { func: 'Te', mbti: 'INTJ', expected: [0.0000, 0.6991, 0.7151] },
  { func: 'Ti', mbti: 'INTJ', expected: [0.0000, 1.0000, 0.0000] },
  { func: 'Fe', mbti: 'ENFJ', expected: [0.8223, 0.5690, 0.8223] },
  { func: 'Fi', mbti: 'INTJ', expected: [1.0000, 0.0000, 0.8223] },
  { func: 'Ni', mbti: 'INTJ', expected: [0.0000, 0.0000, 0.9665] },
  { func: 'Ne', mbti: 'INTJ', expected: [0.2138, 0.2105, 0.0000] },
  { func: 'Se', mbti: 'INTJ', expected: [0.2178, 0.2063, 0.0000] },
  { func: 'Si', mbti: 'INTJ', expected: [0.0000, 0.0000, 0.0459] },
];

describe('golden 回归：主轴方向向量（Σwᵢvᵢ）', () => {
  for (const t of ALL_TYPES) {
    it(`${t} 主轴 = optimized_params.txt`, () => {
      const axis = computeAxis(t, THETAS_RAD, WEIGHTS);
      const g = GOLDEN_AXIS[t];
      expect(Math.abs(axis[0] - g[0])).toBeLessThan(TOL);
      expect(Math.abs(axis[1] - g[1])).toBeLessThan(TOL);
      expect(Math.abs(axis[2] - g[2])).toBeLessThan(TOL);
    });
  }
});

describe('golden 回归：体积', () => {
  for (const t of ALL_TYPES) {
    it(`${t} 体积 = optimized_params.txt`, () => {
      expect(Math.abs(computeVolume(t, SPIRAL) - GOLDEN_VOLUME[t])).toBeLessThan(TOL);
    });
  }
});

describe('golden 回归：8 功能方向向量', () => {
  for (const { func, mbti, expected } of GOLDEN_FUNC_VEC) {
    it(`${func}@${mbti} 方向向量`, () => {
      const v = funcVec(func, mbti, THETAS_RAD);
      expect(Math.abs(v[0] - expected[0])).toBeLessThan(TOL);
      expect(Math.abs(v[1] - expected[1])).toBeLessThan(TOL);
      expect(Math.abs(v[2] - expected[2])).toBeLessThan(TOL);
    });
  }
});

describe('派生参数结构', () => {
  const cases: Array<[Mbti, PropulsionAxis, Temperament]> = [
    ['INTJ', 'Z', 'NJ'],
    ['ISTJ', 'Z', 'SJ'],
    ['INTP', 'Y', 'NP'],
    ['ISTP', 'Y', 'SP'],
    ['INFP', 'X', 'NP'],
    ['ESFP', 'X', 'SP'],
  ];
  for (const [t, axisName, temperament] of cases) {
    it(`${t} 推进轴=${axisName} 气质层=${temperament}`, () => {
      expect(propulsionAxisName(t)).toBe(axisName);
      expect(temperamentOf(t)).toBe(temperament);
      expect(computePersonParams(t).propulsionAxis).toBe(axisName);
      expect(computePersonParams(t).temperament).toBe(temperament);
    });
  }

  it('努力值与效率值均为有限正数', () => {
    for (const t of ALL_TYPES) {
      const p = computePersonParams(t);
      expect(Number.isFinite(p.effort)).toBe(true);
      expect(p.effort).toBeGreaterThan(0);
      for (const e of p.efficiency) {
        expect(Number.isFinite(e)).toBe(true);
        expect(e).toBeGreaterThanOrEqual(0);
      }
      expect(p.volume).toBeGreaterThan(0);
    }
  });

  it('缓存返回同一对象（不重复计算）', () => {
    expect(computePersonParams('INTJ')).toBe(computePersonParams('INTJ'));
  });
});

describe('基础数学', () => {
  it('envelope(0)=0, envelope(0.5)=1, envelope(1)=0', () => {
    expect(envelope(0)).toBeCloseTo(0, 10);
    expect(envelope(0.5)).toBeCloseTo(1, 10);
    expect(envelope(1)).toBeCloseTo(0, 10);
  });

  it('rotationMatrix 保长度（正交）且把 a 转到 b 方向', () => {
    const a: Vec3 = [0, 0, 1];
    const b: Vec3 = [0.3, 0.5, 0.8];
    const r = rotationMatrix(a, b);
    const moved = applyMatrix(r, a);
    // 方向对齐（夹角≈0）
    expect(angleDeg(moved, b)).toBeLessThan(1e-6);
    // 长度保持
    expect(Math.abs(norm(moved) - norm(a))).toBeLessThan(1e-9);
    // 任取一个向量，旋转后长度不变
    const v: Vec3 = [0.7, -0.2, 0.55];
    expect(Math.abs(norm(applyMatrix(r, v)) - norm(v))).toBeLessThan(1e-9);
  });

  it('rotationMatrix 同向时为单位矩阵', () => {
    const r = rotationMatrix([0, 0, 1], [0, 0, 1]);
    expect(applyMatrix(r, [1, 2, 3])).toEqual([1, 2, 3]);
  });
});

describe('亲和度（主轴夹角 + 因子重合）', () => {
  it('同类型夹角为 0、评分为 1、四因子重合', () => {
    const r = computeAffinity('INTJ', 'INTJ');
    expect(r.angleDeg).toBeLessThan(1e-4);
    expect(r.score).toBeGreaterThan(1 - 1e-6);
    expect(r.sameFactors).toBe(4);
    expect(r.verdict).toBe('high');
  });

  it('夹角对称：θ(A,B) = θ(B,A)', () => {
    expect(computeAffinity('INTJ', 'INTP').angleDeg).toBeCloseTo(computeAffinity('INTP', 'INTJ').angleDeg, 6);
    expect(computeAffinity('ESFP', 'ESTJ').angleDeg).toBeCloseTo(computeAffinity('ESTJ', 'ESFP').angleDeg, 6);
  });

  it('理论预期：INTJ 与 INFJ（聊得来）夹角小于 INTJ 与 ESFP（相性最差）', () => {
    const close = computeAffinity('INTJ', 'INFJ').angleDeg;
    const far = computeAffinity('INTJ', 'ESFP').angleDeg;
    expect(close).toBeLessThan(far);
  });

  it('因子重合计数与结论映射', () => {
    // INTJ=I,N,T,J
    expect(countSameFactors('INTJ', 'INFJ')).toBe(3); // I,N,J 同
    expect(countSameFactors('INTJ', 'ENTJ')).toBe(3); // N,T,J 同
    expect(countSameFactors('INTJ', 'ENTP')).toBe(2); // N,T 同
    expect(countSameFactors('INTJ', 'ESFP')).toBe(0); // 全不同
    expect(computeAffinity('INTJ', 'INFJ').verdict).toBe('high');
    expect(computeAffinity('INTJ', 'ENTP').verdict).toBe('normal');
    expect(computeAffinity('INTJ', 'ESFP').verdict).toBe('unsuitable');
  });
});
