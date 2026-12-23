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
export const CRIT_PROFILE = {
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
/** 求某 MBTI 的风险调整最优暴击配平（网格步长 0.001，确定性无随机） */
export function critFor(mbti, options = {}) {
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
//# sourceMappingURL=crit.js.map