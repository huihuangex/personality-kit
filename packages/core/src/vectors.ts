/**
 * 三维向量与 3×3 矩阵工具（无第三方依赖）
 *
 * 与 shared/personality/formulas.ts 联动：提供 Rodrigues 旋转矩阵，用于把原始推进轴
 * 旋转到人格主轴方向。移植自 人格理论/backend/common.py 的 rotation_matrix（第 87-108 行）。
 */

import type { Vec3 } from './types.js';

/** 3×3 行主序矩阵（9 个元素） */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** 点积 */
export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** 叉积 */
export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/** 模长 */
export function norm(a: Vec3): number {
  return Math.sqrt(dot(a, a));
}

/** 单位化（零向量返回 [0,0,0]，避免 NaN） */
export function normalize(a: Vec3): Vec3 {
  const n = norm(a);
  if (n < 1e-12) return [0, 0, 0];
  return [a[0] / n, a[1] / n, a[2] / n];
}

/** 数乘 */
export function scale(a: Vec3, k: number): Vec3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}

/** 相加 */
export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/** 两向量夹角（度），零向量返回 0 */
export function angleDeg(a: Vec3, b: Vec3): number {
  const na = norm(a);
  const nb = norm(b);
  if (na < 1e-12 || nb < 1e-12) return 0;
  const cos = Math.min(1, Math.max(-1, dot(a, b) / (na * nb)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** 反对称矩阵（skew），用于 Rodrigues 公式 */
function skew(v: Vec3): Mat3 {
  return [0, -v[2], v[1], v[2], 0, -v[0], -v[1], v[0], 0];
}

/** 矩阵乘法 */
function matMul(a: Mat3, b: Mat3): Mat3 {
  const out = new Array<number>(9).fill(0);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      out[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
  }
  return out as Mat3;
}

/** 矩阵左乘向量 */
export function applyMatrix(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** 外积矩阵 outer(v, v) */
function outer(v: Vec3): Mat3 {
  return [
    v[0] * v[0], v[0] * v[1], v[0] * v[2],
    v[1] * v[0], v[1] * v[1], v[1] * v[2],
    v[2] * v[0], v[2] * v[1], v[2] * v[2],
  ];
}

/**
 * 返回把向量 a 旋转到向量 b 方向的旋转矩阵（Rodrigues 公式）
 *
 * 与 Python 端实现完全一致，确保参数结果可复现（gosgolden 回归依赖此函数）。
 */
export function rotationMatrix(a: Vec3, b: Vec3): Mat3 {
  const an = normalize(a);
  const bn = normalize(b);
  const c = dot(an, bn);

  if (c > 0.9999) return IDENTITY;
  if (c < -0.9999) {
    // 反向：绕与 a 垂直的轴旋转 180°
    const axisRef: Vec3 = Math.abs(an[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const v = normalize(cross(an, axisRef));
    const o = outer(v);
    return [2 * o[0] - 1, 2 * o[1], 2 * o[2],
      2 * o[3], 2 * o[4] - 1, 2 * o[5],
      2 * o[6], 2 * o[7], 2 * o[8] - 1];
  }

  const cr = cross(an, bn);
  const sn = norm(cr);
  const v = normalize(cr);
  const k = skew(v);
  // R = I + sn·[v]× + (1-c)·[v]×²
  const k2 = matMul(k, k);
  const out: Mat3 = [...IDENTITY];
  for (let i = 0; i < 9; i += 1) {
    out[i] = IDENTITY[i] + sn * k[i] + (1 - c) * k2[i];
  }
  return out;
}
