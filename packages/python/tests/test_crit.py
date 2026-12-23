# -*- coding: utf-8 -*-
"""暴露量—稳健性配平模型 golden 回归（与 packages/core/tests/crit.test.ts 同一基准）。"""
import pytest

from personality_kit.common import ALL_TYPES
from personality_kit.crit import CRIT_BUDGET, CRIT_PROFILE, crit_for

TOL = 1e-3

# v1 基准：16 型 [暴击率, 暴击伤害, 稳定性, 建议]
GOLDEN = {
    'INTJ': (0.8250, 1.1500, 0.7854, 'balanced'),
    'ENTJ': (0.7840, 1.2320, 0.8277, 'damage'),
    'INTP': (1.0000, 0.8000, 1.0000, 'rate'),
    'ENTP': (0.8030, 1.1940, 0.8046, 'balanced'),
    'INFJ': (0.8250, 1.1500, 0.7854, 'balanced'),
    'ENFJ': (0.7840, 1.2320, 0.8277, 'damage'),
    'INFP': (1.0000, 0.8000, 1.0000, 'rate'),
    'ENFP': (0.8030, 1.1940, 0.8046, 'balanced'),
    'ISTJ': (1.0000, 0.8000, 1.0000, 'rate'),
    'ESTJ': (0.7950, 1.2100, 0.8140, 'damage'),
    'ISTP': (1.0000, 0.8000, 1.0000, 'rate'),
    'ESTP': (0.8170, 1.1660, 0.7920, 'balanced'),
    'ISFJ': (1.0000, 0.8000, 1.0000, 'rate'),
    'ESFJ': (0.7950, 1.2100, 0.8140, 'damage'),
    'ISFP': (1.0000, 0.8000, 1.0000, 'rate'),
    'ESFP': (0.8170, 1.1660, 0.7920, 'balanced'),
}


@pytest.mark.parametrize('mbti', ALL_TYPES)
def test_crit_golden(mbti):
    r = crit_for(mbti)
    rate, dmg, stability, advice = GOLDEN[mbti]
    assert abs(r['critRate'] - rate) < TOL
    assert abs(r['critDamage'] - dmg) < TOL
    assert abs(r['stability'] - stability) < TOL
    assert r['advice'] == advice
    assert abs(2 * r['critRate'] + r['critDamage'] - CRIT_BUDGET) < 1e-9
    f, b = CRIT_PROFILE[mbti]
    assert abs(r['exposure'] - f * b * 0.7) < 1e-9


def test_exposure_monotonicity():
    low, high = crit_for('ISTP'), crit_for('ENTJ')
    assert low['exposure'] < high['exposure']
    assert low['critRate'] > high['critRate']
