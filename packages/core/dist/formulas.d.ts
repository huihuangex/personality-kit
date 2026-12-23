/**
 * 人格理论核心公式（TS 移植，numpy 依赖已去除）
 *
 * 与 packages/python/personality_kit/common.py 同源：
 *   funcVec(118-190) / computeAxis(193-205) / generateRawTrajectory(685-795)
 *   / computeVolume(822-888) / computeEffortEfficiency(898-960)
 * 正确性由 tests/golden.test.ts 的 golden 回归保证（对照 optimized_params.txt v8e）。
 */
import type { AffinityResult, AffinityVerdict, Mbti, PersonParams, PropulsionAxis, Temperament, Vec3 } from './types.js';
import { type FunctionName } from './constants.js';
/** 人生包络 B(s) = 4s(1-s)，仅作用于 P 人（公理 3） */
export declare function envelope(s: number): number;
/**
 * 计算功能方向向量
 *
 * @param func 功能名（Te/Ti/Fe/Fi/Ni/Ne/Se/Si）
 * @param mbti 人格类型（Z 贡献规则依赖类型）
 * @param thetas 6 个倾斜角（弧度），顺序 (theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si)
 */
export declare function funcVec(func: FunctionName, mbti: Mbti, thetas: readonly number[]): Vec3;
/** 主轴方向向量 d = w₁v₁ + w₂v₂ + w₃v₃ + w₄v₄（公理 5 主轴方向计算） */
export declare function computeAxis(mbti: Mbti, thetas: readonly number[], weights: readonly number[]): Vec3;
/** 推进轴索引：J→2(Z)，P-T→1(Y)，P-F→0(X)（公理 4） */
export declare function propulsionAxisIdx(t: Mbti): 0 | 1 | 2;
/** 原始推进轴方向（未旋转）：J→Z，P-T→Y，P-F→X */
export declare function originalMainAxis(t: Mbti): Vec3;
/** 推进轴名（X/Y/Z） */
export declare function propulsionAxisName(t: Mbti): PropulsionAxis;
/** 功能栈中第一个感知功能（Ni/Ne/Si/Se）及其权重索引 */
export declare function getFirstPerception(t: Mbti): {
    func: FunctionName;
    weightIndex: number;
};
export interface RawTrajectory {
    x: Float64Array;
    y: Float64Array;
    z: Float64Array;
}
/**
 * 生成原始轨迹（未旋转）
 *
 * @param t 人格类型
 * @param spiral 6 个螺线参数 [alpha_T, alpha_F, gamma_N, R_S, epsilon, A]
 * @param s 参数化变量数组（0~1）
 */
export declare function generateRawTrajectory(t: Mbti, spiral: readonly number[], s: Float64Array): RawTrajectory;
/**
 * 计算指定类型的体积
 *
 * 理论依据：椭圆截面系数 alpha_factor 按 T/F 与 J/P 决定；
 * Fi 闭环加成只影响轨迹 Z 高度（投影极值），不参与体积计算。
 */
export declare function computeVolume(t: Mbti, spiral: readonly number[]): number;
/** 计算旋转后轨迹在 X/Y/Z 三轴上的投影极值 */
export declare function computeProjection(t: Mbti, spiral: readonly number[], axis: Vec3): Vec3;
/** 努力值 E = L·(1±ε) + |v_感知,推进轴方向|·w_感知·L（公理 4 方案 C） */
export declare function computeEffort(t: Mbti, spiral: readonly number[], thetas: readonly number[], weights: readonly number[]): number;
/** 气质层（N/S + J/P） */
export declare function temperamentOf(t: Mbti): Temperament;
/** 计算某类型的全部派生参数（结果按类型缓存，MVP 只需 16 次计算） */
export declare function computePersonParams(t: Mbti): PersonParams;
/** 16 型全部参数（顺序同 ALL_TYPES） */
export declare function computeAllParams(): PersonParams[];
/** MBTI 四因子相同个数（0~4） */
export declare function countSameFactors(a: Mbti, b: Mbti): number;
/** 因子重合结论：3 同=高互补，2 同=一般/适合当下属，≤1 同=不适合（xmind「个体分析·匹配」） */
export declare function verdictOfSameFactors(same: number): AffinityVerdict;
/** 计算两类型的亲和度（主轴夹角为主，因子重合为辅） */
export declare function computeAffinity(a: Mbti, b: Mbti): AffinityResult;
//# sourceMappingURL=formulas.d.ts.map