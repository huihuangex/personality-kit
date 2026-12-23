# -*- coding: utf-8 -*-
"""暴露量—稳健性配平模型（成就兑现的暴击率 / 暴击伤害类比）。

与 packages/core/src/crit.ts 同源，跨语言 golden 逐位校验。
输入只有 MBTI：行动频率 f 与对象广度 b 由 16 型查表给出，无需人工填报或外部互动数据。

预算守恒：2c + d = B（c=暴击率/兑现确定性，d=暴击伤害/成就倍率）
有效暴露：n = f · b · T · ρ（T=归一化时间窗，ρ=独立性折扣）
风险调整效用：u = (1 + c·d) - λ·(d/√n)·√(c(1-c))
"""
import math

CRIT_BUDGET = 2.8
CRIT_RISK = 0.3
CRIT_WINDOW = 1.0
CRIT_INDEPENDENCE = 0.7
CRIT_RATE_NEUTRAL = CRIT_BUDGET / 4

# 16 型 f/b 查表（v1 标定：J>Z 推进轴频率高，E/N 面向对象广）
CRIT_PROFILE = {
    'INTJ': (1.30, 1.20), 'ENTJ': (1.60, 2.00),
    'INTP': (0.80, 1.20), 'ENTP': (1.10, 2.00),
    'INFJ': (1.30, 1.20), 'ENFJ': (1.60, 2.00),
    'INFP': (0.80, 1.20), 'ENFP': (1.10, 2.00),
    'ISTJ': (1.30, 0.80), 'ESTJ': (1.60, 1.60),
    'ISTP': (0.80, 0.80), 'ESTP': (1.10, 1.60),
    'ISFJ': (1.30, 0.80), 'ESFJ': (1.60, 1.60),
    'ISFP': (0.80, 0.80), 'ESFP': (1.10, 1.60),
}


def crit_for(mbti, budget=CRIT_BUDGET, risk=CRIT_RISK,
             window=CRIT_WINDOW, independence=CRIT_INDEPENDENCE):
    """求某 MBTI 的风险调整最优暴击配平（网格步长 0.001，与 TS 端一致）。"""
    if mbti not in CRIT_PROFILE:
        raise ValueError(f'未知 MBTI 类型: {mbti}')
    frequency, breadth = CRIT_PROFILE[mbti]
    exposure = frequency * breadth * window * independence

    max_rate = min(1.0, budget / 2)
    best_rate = max_rate
    best_utility = -math.inf
    for step in range(1001):
        c = (max_rate * step) / 1000
        d = budget - 2 * c
        utility = (1 + c * d) - (risk * d / math.sqrt(exposure)) * math.sqrt(c * (1 - c))
        # 并列时取更高 c（更稳），与「小样本追暴击率」一致
        if utility > best_utility + 1e-12:
            best_utility = utility
            best_rate = c

    crit_damage = budget - 2 * best_rate
    expected_gain = exposure * (1 + best_rate * crit_damage)
    volatility = (crit_damage * math.sqrt((best_rate * (1 - best_rate)) / exposure)) / (
        1 + best_rate * crit_damage
    )
    stability = max(0.0, min(1.0, 1 - volatility))
    neutral = budget / 4
    advice = 'rate' if best_rate >= neutral + 0.15 else (
        'damage' if best_rate <= neutral + 0.10 else 'balanced'
    )
    return {
        'mbti': mbti,
        'frequency': frequency,
        'breadth': breadth,
        'exposure': exposure,
        'critRate': best_rate,
        'critDamage': crit_damage,
        'expectedGain': expected_gain,
        'volatility': volatility,
        'stability': stability,
        'advice': advice,
    }
