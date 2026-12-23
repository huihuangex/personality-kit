# -*- coding: utf-8 -*-
"""Python 端 v8e 冻结参数 golden 回归（与 packages/core/tests/golden.test.ts 同一基准）。"""
import os

import pytest

from personality_kit.common import func_vec, parse_optimized_params

PARAMS_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'personality_kit', 'data', 'optimized_params.txt')
TOL = 1e-3

GOLDEN_AXIS = {
    'INTJ': [0.1374, 0.1364, 0.8186], 'ENTJ': [0.1174, 0.4596, 0.6481],
    'INTP': [0.1114, 0.7104, 0.1232], 'ENTP': [0.2297, 0.3659, 0.4412],
    'INFJ': [0.1581, 0.2320, 0.4993], 'ENFJ': [0.5377, 0.4704, 0.6499],
    'INFP': [0.6587, 0.0642, 0.0710], 'ENFP': [0.3011, 0.0821, 0.0462],
    'ISTJ': [0.1371, 0.1367, 0.2453], 'ESTJ': [0.1169, 0.4601, 0.4943],
    'ISTP': [0.1121, 0.7097, 0.2290], 'ESTP': [0.2322, 0.3633, 0.5171],
    'ISFJ': [0.1577, 0.2323, 0.0286], 'ESFJ': [0.5372, 0.4709, 0.0489],
    'ISFP': [0.6594, 0.0642, 0.1135], 'ESFP': [0.3036, 0.0821, 0.1307],
}

GOLDEN_VOLUME = {
    'INTJ': 2.7296, 'ENTJ': 3.3194, 'INTP': 1.0776, 'ENTP': 1.3104,
    'INFJ': 2.4785, 'ENFJ': 3.0139, 'INFP': 1.0776, 'ENFP': 1.3104,
    'ISTJ': 0.9573, 'ESTJ': 1.1642, 'ISTP': 0.5758, 'ESTP': 0.7002,
    'ISFJ': 0.8692, 'ESFJ': 1.0570, 'ISFP': 0.6341, 'ESFP': 0.7711,
}


@pytest.fixture(scope='module')
def data():
    parsed = parse_optimized_params(PARAMS_FILE)
    assert parsed is not None, f'未找到冻结参数 {PARAMS_FILE}'
    return parsed


@pytest.mark.parametrize('mbti,expected', list(GOLDEN_AXIS.items()))
def test_axis_values(data, mbti, expected):
    actual = data['axis_values'][mbti]
    for got, want in zip(actual, expected):
        assert abs(got - want) < TOL, f'{mbti} 主轴值漂移: {actual} vs {expected}'


@pytest.mark.parametrize('mbti,expected', list(GOLDEN_VOLUME.items()))
def test_volume_values(data, mbti, expected):
    assert abs(data['volume_values'][mbti] - expected) < TOL


def test_func_vec(data):
    thetas = [data['angles_rad'][k] for k in ('theta_T', 'theta_F', 'theta_Ni', 'theta_Ne', 'theta_Se', 'theta_Si')]
    assert abs(func_vec('Te', 'INTJ', thetas)[1] - 0.6991) < TOL
    assert abs(func_vec('Ti', 'INTJ', thetas)[1] - 1.0000) < TOL
    assert abs(func_vec('Fe', 'ENFJ', thetas)[0] - 0.8223) < TOL
    assert abs(func_vec('Fi', 'INTJ', thetas)[2] - 0.8223) < TOL
    assert abs(func_vec('Ni', 'INTJ', thetas)[2] - 0.9665) < TOL
