/**
 * 人格理论常量：冻结参数（v8e）+ 固定常量 + 16 型功能栈
 *
 * 与 packages/python/personality_kit/data/optimized_params.txt 保持一致（只读，勿手改）；
 * 是 formulas.ts 的唯一参数来源，禁止在别处重复定义。
 * Update: v0.1.0 移植自 人格理论/backend/common.py（第 34-380 行）
 */
import type { Mbti } from './types.js';
/** 认知功能名 */
export type FunctionName = 'Te' | 'Ti' | 'Fe' | 'Fi' | 'Ni' | 'Ne' | 'Se' | 'Si';
/** 推进轴基准长度 */
export declare const L = 1;
/** SP 脉冲频率（与 ω 错开，让 5 个波峰清晰可见） */
export declare const BETA: number;
/** 旋转角频率 */
export declare const OMEGA: number;
/** 投影极值 5 档边界 2-4-4-4-2 */
export declare const TIER_BOUNDS: readonly number[];
/** INFJ/ENFJ 的 Ni 传播损耗（0.8×0.8 两跳：主导→辅助→输出） */
export declare const NI_PROPAGATION_LOSS = 0.6;
/** 辅助位功能的 Z 贡献减半（Te/Ne/Se 第 3 位） */
export declare const FUNC_HALF_WEIGHT = 0.5;
/** Ne/Se 的 X/Y 分量缩放（感知发散 < 判断聚焦） */
export declare const NSE_XY_SCALE = 0.3;
/** INTJ/ISTJ 的 Fi 闭环加成（1/(1-0.2) 反馈系统，Ni/Si→Te→Fi 行动链） */
export declare const FI_CLOSURE_BOOST = 1.25;
export declare const SPIRAL_KEYS: readonly ["alpha_T", "alpha_F", "gamma_N", "R_S", "epsilon", "A"];
export declare const ANGLE_KEYS: readonly ["theta_T", "theta_F", "theta_Ni", "theta_Ne", "theta_Se", "theta_Si"];
export declare const WEIGHT_KEYS: readonly ["w1", "w2", "w3", "w4"];
export type SpiralKey = (typeof SPIRAL_KEYS)[number];
export type AngleKey = (typeof ANGLE_KEYS)[number];
export type WeightKey = (typeof WEIGHT_KEYS)[number];
/**
 * 冻结参数 v8e（15 个原生参数）
 *
 * 来源：optimized_params.txt（体积匹配 6/8、X 8/16、Y 4/16、Z 9/11）。
 */
export declare const FROZEN_PARAMS: Record<SpiralKey | AngleKey | WeightKey, number>;
/** 度转弧度 */
export declare function toRad(deg: number): number;
/** 6 个倾斜角（弧度），顺序 (theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si) */
export declare const THETAS_RAD: readonly number[];
/** 4 个权重 [w1, w2, w3, w4] */
export declare const WEIGHTS: readonly number[];
/** 6 个螺线参数 [alpha_T, alpha_F, gamma_N, R_S, epsilon, A] */
export declare const SPIRAL: readonly number[];
export declare const FUNCTION_STACKS: Record<Mbti, readonly FunctionName[]>;
/** 全部 16 型（顺序与 optimized_params.txt 的「16 类型三轴值」表一致） */
export declare const ALL_TYPES: readonly Mbti[];
/** J 人（立螺，推进轴 Z） */
export declare const J_TYPES: readonly Mbti[];
/** P-T 人（卧震荡，推进轴 Y 逻辑） */
export declare const PT_TYPES: readonly Mbti[];
/** P-F 人（卧震荡，推进轴 X 情感） */
export declare const PF_TYPES: readonly Mbti[];
/** 感知功能集合（用于查找功能栈里第一个感知功能） */
export declare const PERCEPTION_FUNCS: readonly FunctionName[];
//# sourceMappingURL=constants.d.ts.map