# -*- coding: utf-8 -*-
"""三维成就螺线数据生成器（Plotly traces JSON / 独立交互 HTML）。

与 packages/core（TS 公式）及 packages/vue（Plotly 渲染壳）同源：
  - 公式来自 common.py（v8e 冻结参数，与上游人格理论项目同源）
  - 轨迹组装复刻 plot_16_types.py，供 Web 应用与上游浏览器看板共用

CLI：
  python -m personality_kit.spiral_traces INTJ            # 单类型 traces JSON（stdout）
  python -m personality_kit.spiral_traces --all           # 16 类型叠加 traces JSON
  python -m personality_kit.spiral_traces --html out.html [--mbti INTJ | --all]
"""
import argparse
import json
import os
import sys

import numpy as np

from .common import (
    build_original_main_axes,
    generate_raw_trajectory,
    make_precomputed_arrays,
    parse_optimized_params,
    rotation_matrix,
)

PARAMS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'optimized_params.txt')

# 16 类型固定色（与上游 plot_16_types.py color_map 一致）
COLOR_MAP = {
    'INTJ': '#1f77b4', 'ENTJ': '#ff7f0e', 'INFJ': '#2ca02c', 'ENFJ': '#d62728',
    'ISTJ': '#9467bd', 'ESTJ': '#8c564b', 'ISFJ': '#e377c2', 'ESFJ': '#7f7f7f',
    'INTP': '#17becf', 'ENTP': '#bcbd22', 'INFP': '#ff69b4', 'ENFP': '#00ced1',
    'ISTP': '#ff4500', 'ESTP': '#9370db', 'ISFP': '#32cd32', 'ESFP': '#ffd700',
}

AXIS_LABELS = {0: 'X 情感最远', 1: 'Y 逻辑最远', 2: 'Z 成就最高'}
DEFAULT_POINTS = 3000


def load_params(params_file=None):
    """读取冻结参数表；缺失时返回 None（由调用方给友好文案）"""
    return parse_optimized_params(params_file or PARAMS_FILE)


def build_bias_axes(mbti: str, rotation):
    """偏向轴（复刻 plot_16_types.py：J-T 偏 Y / J-F 偏 X / P-T 面 XZ / P-F 面 YZ）"""
    if mbti in ('INTJ', 'ENTJ', 'ISTJ', 'ESTJ'):
        return [rotation @ np.array([0, 1, 0], dtype=float)]
    if mbti in ('INFJ', 'ENFJ', 'ISFJ', 'ESFJ'):
        return [rotation @ np.array([1, 0, 0], dtype=float)]
    if mbti[1] == 'T':  # P-T：振荡面 XZ
        return [rotation @ np.array([1, 0, 0], dtype=float), rotation @ np.array([0, 0, 1], dtype=float)]
    return [rotation @ np.array([0, 1, 0], dtype=float), rotation @ np.array([0, 0, 1], dtype=float)]  # P-F：YZ


def line_trace(points_list, name, color, width=3, dash=None):
    """把若干条 [from, to] 线段组装成一条 scatter3d（None 断开分段）"""
    xs, ys, zs = [], [], []
    for pts in points_list:
        if xs:
            xs.append(None); ys.append(None); zs.append(None)
        xs += [float(pts[0][0]), float(pts[1][0])]
        ys += [float(pts[0][1]), float(pts[1][1])]
        zs += [float(pts[0][2]), float(pts[1][2])]
    line = {'color': color, 'width': width}
    if dash:
        line['dash'] = dash
    return {
        'type': 'scatter3d', 'mode': 'lines', 'name': name,
        'x': xs, 'y': ys, 'z': zs, 'line': line,
        'hoverinfo': 'name',
    }


def rotated_trajectory(mbti: str, data, points=DEFAULT_POINTS):
    """组装单类型旋转后轨迹（原始轨迹 → Rodrigues 旋转矩阵）"""
    sp = data['spiral']
    spiral_params = (
        sp['alpha_T'], sp['alpha_F'], sp['gamma_N'], sp['R_S'], sp['epsilon'], sp['A'],
    )
    s = np.linspace(0, 1, points)
    precomp = make_precomputed_arrays(s)
    original_axes = build_original_main_axes()
    rotation = rotation_matrix(original_axes[mbti], np.array(data['axis_values'][mbti], dtype=float))
    return rotation @ generate_raw_trajectory(mbti, spiral_params, s, precomp), rotation, s


def build_traces(mbti: str, params_file=None, points=DEFAULT_POINTS):
    """单类型完整 traces + info（与关系网后端契约完全一致）"""
    data = load_params(params_file)
    if data is None:
        raise FileNotFoundError(f'未找到冻结参数文件 {params_file or PARAMS_FILE}')
    axis_values = data['axis_values']
    volume_values = data['volume_values']
    if mbti not in axis_values:
        raise ValueError(f'未知 MBTI 类型: {mbti}')

    rotated, rotation, s = rotated_trajectory(mbti, data, points)
    main_axis = np.array(axis_values[mbti], dtype=float)
    main_axis = main_axis / np.linalg.norm(main_axis)
    bias_axes = build_bias_axes(mbti, rotation)

    extremes = []
    for axis_idx in range(3):
        idx = int(np.argmax(np.abs(rotated[axis_idx])))
        point = rotated[:, idx]
        extremes.append({
            'label': AXIS_LABELS[axis_idx],
            'point': [float(point[0]), float(point[1]), float(point[2])],
            'value': float(rotated[axis_idx][idx]),
        })

    color = COLOR_MAP[mbti]
    origin = [0.0, 0.0, 0.0]
    traces = [
        {
            'type': 'scatter3d', 'mode': 'lines', 'name': f'成就螺线 {mbti}',
            'x': rotated[0].tolist(), 'y': rotated[1].tolist(), 'z': rotated[2].tolist(),
            'line': {'color': color, 'width': 5},
            'hovertemplate': f'{mbti} · x=%{{x:.3f}}, y=%{{y:.3f}}, z=%{{z:.3f}}<extra></extra>',
        },
        line_trace([(origin, [main_axis[0] * 1.6, main_axis[1] * 1.6, main_axis[2] * 1.6])],
                   f'主轴 ({mbti})', '#e11d48', width=5),
        line_trace([(origin, [b[0] * 1.2, b[1] * 1.2, b[2] * 1.2]) for b in bias_axes],
                   '偏向轴', '#f59e0b', width=4),
        {
            'type': 'scatter3d', 'mode': 'markers+text', 'name': '三轴极值',
            'x': [e['point'][0] for e in extremes],
            'y': [e['point'][1] for e in extremes],
            'z': [e['point'][2] for e in extremes],
            'text': [e['label'] for e in extremes],
            'textposition': 'top center',
            'textfont': {'size': 11},
            'marker': {'size': 5, 'color': '#facc15'},
            'hovertemplate': '%{text}<extra></extra>',
        },
        # 三坐标面投影
        {
            'type': 'scatter3d', 'mode': 'lines', 'name': '投影 XY',
            'x': rotated[0].tolist(), 'y': rotated[1].tolist(),
            'z': [0.0] * len(s),
            'line': {'color': color, 'width': 1, 'dash': 'dash'}, 'opacity': 0.35,
            'hoverinfo': 'skip',
        },
        {
            'type': 'scatter3d', 'mode': 'lines', 'name': '投影 XZ',
            'x': rotated[0].tolist(), 'y': [0.0] * len(s),
            'z': rotated[2].tolist(),
            'line': {'color': color, 'width': 1, 'dash': 'dash'}, 'opacity': 0.35,
            'hoverinfo': 'skip',
        },
        {
            'type': 'scatter3d', 'mode': 'lines', 'name': '投影 YZ',
            'x': [0.0] * len(s), 'y': rotated[1].tolist(),
            'z': rotated[2].tolist(),
            'line': {'color': color, 'width': 1, 'dash': 'dash'}, 'opacity': 0.35,
            'hoverinfo': 'skip',
        },
    ]
    info = {
        'mbti': mbti,
        'volume': float(volume_values[mbti]),
        'mainAxis': [float(v) for v in main_axis],
        'extremeLabels': [e['label'] for e in extremes],
        'points': int(len(s)),
    }
    return {'traces': traces, 'info': info}


def build_all_traces(mbtis=None, params_file=None, points=DEFAULT_POINTS):
    """多类型叠加 traces（供上游理论项目看 16 型全量对比）"""
    data = load_params(params_file)
    if data is None:
        raise FileNotFoundError(f'未找到冻结参数文件 {params_file or PARAMS_FILE}')
    types = list(mbtis or data['axis_values'].keys())
    traces = []
    for mbti in types:
        rotated, _, _ = rotated_trajectory(mbti, data, points)
        traces.append({
            'type': 'scatter3d', 'mode': 'lines', 'name': mbti,
            'x': rotated[0].tolist(), 'y': rotated[1].tolist(), 'z': rotated[2].tolist(),
            'line': {'color': COLOR_MAP[mbti], 'width': 4},
            'hovertemplate': f'{mbti} · x=%{{x:.3f}}, y=%{{y:.3f}}, z=%{{z:.3f}}<extra></extra>',
        })
    return {'traces': traces, 'info': {'mbti': 'ALL', 'types': types, 'points': int(points)}}


def write_html(payload, out_path, title='人格理论三维成就螺线'):
    """写出单文件离线交互 HTML（内嵌 plotly.js；需安装 plotly）"""
    try:
        import plotly.graph_objects as go
        import plotly.io as pio
    except ImportError as exc:
        raise RuntimeError('生成交互 HTML 需要安装 plotly：pip install plotly') from exc

    fig = go.Figure(data=payload['traces'])
    fig.update_layout(
        title=title,
        paper_bgcolor='#0d1117',
        plot_bgcolor='#0d1117',
        font={'family': 'Microsoft YaHei, Segoe UI', 'color': '#e6edf3'},
        legend={'bgcolor': 'rgba(22,27,34,.78)', 'bordercolor': '#2a3441', 'borderwidth': 1, 'font': {'size': 11}},
        scene={
            'xaxis': {'title': 'X 情感', 'gridcolor': '#2a3441', 'zerolinecolor': '#4a5766'},
            'yaxis': {'title': 'Y 逻辑', 'gridcolor': '#2a3441', 'zerolinecolor': '#4a5766'},
            'zaxis': {'title': 'Z 成就', 'gridcolor': '#2a3441', 'zerolinecolor': '#4a5766'},
            'aspectmode': 'cube',
            'camera': {'eye': {'x': 1.65, 'y': 1.5, 'z': 1.0}},
        },
        margin={'l': 0, 'r': 0, 't': 40, 'b': 0},
    )
    pio.write_html(fig, file=out_path, full_html=True, include_plotlyjs=True, auto_open=False)


def main(argv=None):
    parser = argparse.ArgumentParser(description='人格理论三维成就螺线数据生成')
    parser.add_argument('mbti', nargs='?', help='MBTI 类型（单类型模式，输出 JSON 到 stdout）')
    parser.add_argument('--all', action='store_true', help='输出 16 类型叠加 traces JSON')
    parser.add_argument('--html', metavar='PATH', help='写出独立交互 HTML 文件')
    parser.add_argument('--params', default=PARAMS_FILE, help='冻结参数文件路径')
    parser.add_argument('--points', type=int, default=DEFAULT_POINTS, help='轨迹采样点数')
    args = parser.parse_args(argv)

    try:
        if args.all:
            payload = build_all_traces(params_file=args.params, points=args.points)
        elif args.mbti:
            payload = build_traces(args.mbti.strip().upper(), params_file=args.params, points=args.points)
        else:
            parser.error('缺少 MBTI 参数（或使用 --all）')
            return 2

        if args.html:
            title = '人格理论 16 类型叠加' if args.all else f'人格理论成就螺线 {payload["info"]["mbti"]}'
            write_html(payload, args.html, title=title)
        else:
            sys.stdout.write(json.dumps(payload, ensure_ascii=False, allow_nan=False))
        return 0
    except (FileNotFoundError, ValueError, RuntimeError) as exc:
        print(json.dumps({'error': str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
