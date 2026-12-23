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

// ===== 固定常量（理论固定值，不可优化）=====
/** 推进轴基准长度 */
export const L = 1.0;
/** SP 脉冲频率（与 ω 错开，让 5 个波峰清晰可见） */
export const BETA = 8 * Math.PI;
/** 旋转角频率 */
export const OMEGA = 10 * Math.PI;
/** 投影极值 5 档边界 2-4-4-4-2 */
export const TIER_BOUNDS: readonly number[] = [2, 6, 10, 14, 16];

// ===== 派生系数（公理 5 功能能量流向，联调参数）=====
/** INFJ/ENFJ 的 Ni 传播损耗（0.8×0.8 两跳：主导→辅助→输出） */
export const NI_PROPAGATION_LOSS = 0.6;
/** 辅助位功能的 Z 贡献减半（Te/Ne/Se 第 3 位） */
export const FUNC_HALF_WEIGHT = 0.5;
/** Ne/Se 的 X/Y 分量缩放（感知发散 < 判断聚焦） */
export const NSE_XY_SCALE = 0.3;
/** INTJ/ISTJ 的 Fi 闭环加成（1/(1-0.2) 反馈系统，Ni/Si→Te→Fi 行动链） */
export const FI_CLOSURE_BOOST = 1.25;

// ===== 参数键（与 Python 端命名一致，便于交叉核对）=====
export const SPIRAL_KEYS = ['alpha_T', 'alpha_F', 'gamma_N', 'R_S', 'epsilon', 'A'] as const;
export const ANGLE_KEYS = ['theta_T', 'theta_F', 'theta_Ni', 'theta_Ne', 'theta_Se', 'theta_Si'] as const;
export const WEIGHT_KEYS = ['w1', 'w2', 'w3', 'w4'] as const;

export type SpiralKey = (typeof SPIRAL_KEYS)[number];
export type AngleKey = (typeof ANGLE_KEYS)[number];
export type WeightKey = (typeof WEIGHT_KEYS)[number];

/**
 * 冻结参数 v8e（15 个原生参数）
 *
 * 来源：optimized_params.txt（体积匹配 6/8、X 8/16、Y 4/16、Z 9/11）。
 */
export const FROZEN_PARAMS: Record<SpiralKey | AngleKey | WeightKey, number> = {
  // 6 个螺线参数
  alpha_T: 0.8232,
  alpha_F: 0.7475,
  gamma_N: 0.1618,
  R_S: 0.6435,
  epsilon: 0.0975,
  A: 0.8465,
  // 6 个倾斜角（度）
  theta_T: 45.6,
  theta_F: 55.3,
  theta_Ni: 75.1,
  theta_Ne: 44.6,
  theta_Se: 43.5,
  theta_Si: 2.6,
  // 4 个功能栈权重（已归一化）
  w1: 0.6228,
  w2: 0.1680,
  w3: 0.1174,
  w4: 0.0918,
};

/** 度转弧度 */
export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** 6 个倾斜角（弧度），顺序 (theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si) */
export const THETAS_RAD: readonly number[] = ANGLE_KEYS.map((k) => toRad(FROZEN_PARAMS[k]));

/** 4 个权重 [w1, w2, w3, w4] */
export const WEIGHTS: readonly number[] = WEIGHT_KEYS.map((k) => FROZEN_PARAMS[k]);

/** 6 个螺线参数 [alpha_T, alpha_F, gamma_N, R_S, epsilon, A] */
export const SPIRAL: readonly number[] = SPIRAL_KEYS.map((k) => FROZEN_PARAMS[k]);

// ===== 16 型功能栈（公理 1：主导 w₁ / 辅助 w₂ / 第三 w₃ / 劣势 w₄）=====
export const FUNCTION_STACKS: Record<Mbti, readonly FunctionName[]> = {
  INTJ: ['Ni', 'Te', 'Fi', 'Se'],
  ENTJ: ['Te', 'Ni', 'Se', 'Fi'],
  INTP: ['Ti', 'Ne', 'Si', 'Fe'],
  ENTP: ['Ne', 'Ti', 'Fe', 'Si'],
  INFJ: ['Ni', 'Fe', 'Ti', 'Se'],
  ENFJ: ['Fe', 'Ni', 'Se', 'Ti'],
  INFP: ['Fi', 'Ne', 'Si', 'Te'],
  ENFP: ['Ne', 'Fi', 'Te', 'Si'],
  ISTJ: ['Si', 'Te', 'Fi', 'Ne'],
  ESTJ: ['Te', 'Si', 'Ne', 'Fi'],
  ISTP: ['Ti', 'Se', 'Ni', 'Fe'],
  ESTP: ['Se', 'Ti', 'Fe', 'Ni'],
  ISFJ: ['Si', 'Fe', 'Ti', 'Ne'],
  ESFJ: ['Fe', 'Si', 'Ne', 'Ti'],
  ISFP: ['Fi', 'Se', 'Ni', 'Te'],
  ESFP: ['Se', 'Fi', 'Te', 'Ni'],
};

/** 全部 16 型（顺序与 optimized_params.txt 的「16 类型三轴值」表一致） */
export const ALL_TYPES: readonly Mbti[] = [
  'INTJ', 'ENTJ', 'INTP', 'ENTP', 'INFJ', 'ENFJ', 'INFP', 'ENFP',
  'ISTJ', 'ESTJ', 'ISTP', 'ESTP', 'ISFJ', 'ESFJ', 'ISFP', 'ESFP',
];

/** J 人（立螺，推进轴 Z） */
export const J_TYPES: readonly Mbti[] = ['INTJ', 'ENTJ', 'INFJ', 'ENFJ', 'ISTJ', 'ESTJ', 'ISFJ', 'ESFJ'];
/** P-T 人（卧震荡，推进轴 Y 逻辑） */
export const PT_TYPES: readonly Mbti[] = ['INTP', 'ENTP', 'ISTP', 'ESTP'];
/** P-F 人（卧震荡，推进轴 X 情感） */
export const PF_TYPES: readonly Mbti[] = ['INFP', 'ENFP', 'ISFP', 'ESFP'];

/** 感知功能集合（用于查找功能栈里第一个感知功能） */
export const PERCEPTION_FUNCS: readonly FunctionName[] = ['Ni', 'Ne', 'Si', 'Se'];
