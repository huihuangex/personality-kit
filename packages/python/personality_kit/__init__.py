# -*- coding: utf-8 -*-
"""personality-kit Python 入口：公式源与三维成就螺线数据生成器。

与 packages/core（TS 公式）同源（v8e 冻结参数），跨语言 golden 保证逐位一致。
螺线模块按需加载，避免 `python -m personality_kit.spiral_traces` 触发 repeated-import 警告。
"""
from . import common
from .crit import (
    CRIT_BUDGET,
    CRIT_INDEPENDENCE,
    CRIT_PROFILE,
    CRIT_RATE_NEUTRAL,
    CRIT_RISK,
    CRIT_WINDOW,
    crit_for,
)

__all__ = [
    'common',
    'CRIT_BUDGET',
    'CRIT_INDEPENDENCE',
    'CRIT_PROFILE',
    'CRIT_RATE_NEUTRAL',
    'CRIT_RISK',
    'CRIT_WINDOW',
    'crit_for',
    'COLOR_MAP',
    'PARAMS_FILE',
    'build_all_traces',
    'build_traces',
    'load_params',
    'write_html',
]

_LAZY = frozenset(__all__) - {'common'}


def __getattr__(name):
    if name in _LAZY:
        from . import spiral_traces
        return getattr(spiral_traces, name)
    raise AttributeError(f'module {__name__!r} has no attribute {name!r}')
