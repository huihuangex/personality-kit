/**
 * 暴露量—稳健性配平模型（成就兑现的暴击率 / 暴击伤害类比）
 *
 * 与 Python 端 packages/python/personality_kit/crit.py 同源，跨语言 golden 逐位校验。
 * 输入只有 MBTI：行动频率 f 与对象广度 b 由 16 型查表给出，无需人工填报或外部互动数据。
 *
 * 预算守恒：2c + d = B（c=暴击率/兑现确定性，d=暴击伤害/成就倍率）
 * 有效暴露：n = f · b · T · ρ（T=归一化时间窗，ρ=独立性折扣）
 * 风险调整效用：u = (1 + c·d) - λ·(d/√n)·√(c(1-c))
 * 结论：n 小 → 最优 c 上移（追暴击率）；n 大 → 回落至 1:2 附近（可追暴击伤害）。
 */
import type { Mbti } from './types.js';

/** 16 型行动频率 f 与对象广度 b（v1 标定：J>Z 推进轴频率高，E/N 面向对象广） */
export interface CritProfile {
  /** 行动频率（归一化次数/时间窗） */
  frequency: number;
  /** 面向对象广度（归一化对象数） */
  breadth: number;
}

/** 单类型暴击配平结果 */
export interface CritResult extends CritProfile {
  mbti: Mbti;
  /** 有效暴露量 n = f·b·T·ρ */
  exposure: number;
  /** 风险调整后的最优暴击率 c* */
  critRate: number;
  /** 对应暴击伤害 d* = B - 2c* */
  critDamage: number;
  /** 单位时间成就期望 n·v·(1+c·d)，v 归一化为 1 */
  expectedGain: number;
  /** 相对波动 CV = d·√(c(1-c)/n)/(1+c·d) */
  volatility: number;
  /** 稳定性 = 1 - CV（截断到 [0,1]） */
  stability: number;
  /** 配平建议：rate=追暴击率 / damage=可追暴击伤害 / balanced=均衡 */
  advice: 'rate' | 'damage' | 'balanced';
}

/** 注意力预算 B（v1 标定） */
export const CRIT_BUDGET = 2.8;
/** 风险厌恶系数 λ（v1 标定） */
export const CRIT_RISK = 0.3;
/** 归一化时间窗 T */
export const CRIT_WINDOW = 1.0;
/** 同对象/同质行动的独立性折扣 ρ */
export const CRIT_INDEPENDENCE = 0.7;
/** 纯期望最优暴击率 B/4（1:2 配平基准） */
export const CRIT_RATE_NEUTRAL = CRIT_BUDGET / 4;

/** 16 型 f/b 查表：EJ 1.60/2.00，IJ 1.30/1.20，EP 1.10/2.00，IP 0.80/1.20 等 */
export const CRIT_PROFILE: Record<Mbti, CritProfile> = {
  INTJ: { frequency: 1.30, breadth: 1.20 },
  ENTJ: { frequency: 1.60, breadth: 2.00 },
  INTP: { frequency: 0.80, breadth: 1.20 },
  ENTP: { frequency: 1.10, breadth: 2.00 },
  INFJ: { frequency: 1.30, breadth: 1.20 },
  ENFJ: { frequency: 1.60, breadth: 2.00 },
  INFP: { frequency: 0.80, breadth: 1.20 },
  ENFP: { frequency: 1.10, breadth: 2.00 },
  ISTJ: { frequency: 1.30, breadth: 0.80 },
  ESTJ: { frequency: 1.60, breadth: 1.60 },
  ISTP: { frequency: 0.80, breadth: 0.80 },
  ESTP: { frequency: 1.10, breadth: 1.60 },
  ISFJ: { frequency: 1.30, breadth: 0.80 },
  ESFJ: { frequency: 1.60, breadth: 1.60 },
  ISFP: { frequency: 0.80, breadth: 0.80 },
  ESFP: { frequency: 1.10, breadth: 1.60 },
};

export interface CritOptions {
  budget?: number;
  risk?: number;
  window?: number;
  independence?: number;
}

/** 求某 MBTI 的风险调整最优暴击配平（网格步长 0.001，确定性无随机） */
export function critFor(mbti: Mbti, options: CritOptions = {}): CritResult {
  const budget = options.budget ?? CRIT_BUDGET;
  const risk = options.risk ?? CRIT_RISK;
  const window = options.window ?? CRIT_WINDOW;
  const independence = options.independence ?? CRIT_INDEPENDENCE;
  const { frequency, breadth } = CRIT_PROFILE[mbti];
  const exposure = frequency * breadth * window * independence;

  const maxRate = Math.min(1, budget / 2);
  let bestRate = maxRate;
  let bestUtility = -Infinity;
  for (let step = 0; step <= 1000; step += 1) {
    const c = (maxRate * step) / 1000;
    const d = budget - 2 * c;
    const utility = (1 + c * d) - (risk * d / Math.sqrt(exposure)) * Math.sqrt(c * (1 - c));
    // 并列时取更高 c（更稳），与「小样本追暴击率」一致
    if (utility > bestUtility + 1e-12) {
      bestUtility = utility;
      bestRate = c;
    }
  }
  const critDamage = budget - 2 * bestRate;
  const expectedGain = exposure * (1 + bestRate * critDamage);
  const volatility = (critDamage * Math.sqrt((bestRate * (1 - bestRate)) / exposure))
    / (1 + bestRate * critDamage);
  const stability = Math.max(0, Math.min(1, 1 - volatility));
  const neutral = budget / 4;
  const advice = bestRate >= neutral + 0.15 ? 'rate'
    : bestRate <= neutral + 0.10 ? 'damage' : 'balanced';

  return {
    mbti, frequency, breadth, exposure,
    critRate: bestRate, critDamage, expectedGain, volatility, stability, advice,
  };
}
