# -*- coding: utf-8 -*-
"""螺线 traces 契约与独立 HTML 导出测试。"""
import json
import subprocess
import sys

import pytest

from personality_kit.spiral_traces import build_all_traces, build_traces


def test_single_traces_contract():
    payload = build_traces('INTJ', points=120)
    assert payload['info']['mbti'] == 'INTJ'
    assert payload['info']['points'] == 120
    assert len(payload['traces']) == 7
    assert payload['traces'][0]['type'] == 'scatter3d'
    assert 'INTJ' in payload['traces'][0]['name']
    # 严格 JSON（无 NaN/Inf）
    assert json.loads(json.dumps(payload, allow_nan=False))


def test_single_traces_deterministic():
    assert build_traces('ENTJ', points=60) == build_traces('ENTJ', points=60)


def test_all_traces_covers_16_types():
    payload = build_all_traces(points=60)
    assert len(payload['traces']) == 16
    assert payload['info']['mbti'] == 'ALL'
    assert len(payload['info']['types']) == 16


def test_cli_json():
    proc = subprocess.run(
        [sys.executable, '-m', 'personality_kit.spiral_traces', 'INTJ', '--points', '60'],
        capture_output=True, text=True, check=True,
    )
    assert json.loads(proc.stdout)['info']['mbti'] == 'INTJ'


def test_write_html(tmp_path):
    pytest.importorskip('plotly')
    from personality_kit.spiral_traces import write_html

    out = tmp_path / 'spiral.html'
    write_html(build_all_traces(points=60), out)
    html = out.read_text(encoding='utf-8')
    assert 'plotly' in html.lower()
    assert 'INTJ' in html
