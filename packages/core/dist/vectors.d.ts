/**
 * 三维向量与 3×3 矩阵工具（无第三方依赖）
 *
 * 与 shared/personality/formulas.ts 联动：提供 Rodrigues 旋转矩阵，用于把原始推进轴
 * 旋转到人格主轴方向。移植自 人格理论/backend/common.py 的 rotation_matrix（第 87-108 行）。
 */
import type { Vec3 } from './types.js';
/** 3×3 行主序矩阵（9 个元素） */
export type Mat3 = [number, number, number, number, number, number, number, number, number];
export declare const IDENTITY: Mat3;
/** 点积 */
export declare function dot(a: Vec3, b: Vec3): number;
/** 叉积 */
export declare function cross(a: Vec3, b: Vec3): Vec3;
/** 模长 */
export declare function norm(a: Vec3): number;
/** 单位化（零向量返回 [0,0,0]，避免 NaN） */
export declare function normalize(a: Vec3): Vec3;
/** 数乘 */
export declare function scale(a: Vec3, k: number): Vec3;
/** 相加 */
export declare function add(a: Vec3, b: Vec3): Vec3;
/** 两向量夹角（度），零向量返回 0 */
export declare function angleDeg(a: Vec3, b: Vec3): number;
/** 矩阵左乘向量 */
export declare function applyMatrix(m: Mat3, v: Vec3): Vec3;
/**
 * 返回把向量 a 旋转到向量 b 方向的旋转矩阵（Rodrigues 公式）
 *
 * 与 Python 端实现完全一致，确保参数结果可复现（gosgolden 回归依赖此函数）。
 */
export declare function rotationMatrix(a: Vec3, b: Vec3): Mat3;
//# sourceMappingURL=vectors.d.ts.map