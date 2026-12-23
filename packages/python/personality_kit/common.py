"""人格理论项目共享层：常量、公式、解析器与工具函数。

Purpose:
- 定义 16 类型功能栈、J/PT/PF 分组与原始推进轴（公理 1）
- 实现核心公式：包络函数、Rodrigues 旋转矩阵、8 功能方向向量（条件性 Z 贡献，公理 5）、
  轨迹生成（含椭圆压缩/脉冲）、体积计算、努力值与效率值
- 提供中间产物解析器：parse_optimized_params、parse_tier_file、parse_multi_section_tier_file
- 提供档位与推进轴工具：rank_to_tier、propulsion_axis_idx、get_first_perception
- 提供日志清理工具：cleanup_old_logs（保留最近 30 天 + 同名脚本 5 份）
- 提供统一日志输出：log / format_log_record / install_excepthook（`[时间] [级别] [模块名] 消息`）

Linked files:
- 被 backend/joint_optimize.py 与 backend/plot_16_types.py 同目录 import（唯一公式来源）
- 被 ui/desktop_app.py import（只取 parse_optimized_params，禁止重算公式）
- 被 tests/ 直接 import 做单元测试
- 解析 process/optimized_params.txt 与 input/*.txt，不写入任何产物

Technology:
- Python 标准库（os、re、sys、time、traceback）
- numpy（向量化公式计算，无 Python 级热点循环）

说明：本模块是本项目的「单一数据源」——优化器 / 可视化 / UI / 测试一律调用这里的公式与解析器，
禁止在调用方重写公式（见 docs/数学建模规范.md 阶段 5 与第六章「架构系统」）。
"""
import os
import re
import sys
import time
import traceback

import numpy as np


# ============================================================
# 16 类型功能栈（公理 1）
# ============================================================
function_stacks = {
    'INTJ': ['Ni', 'Te', 'Fi', 'Se'],
    'ENTJ': ['Te', 'Ni', 'Se', 'Fi'],
    'INTP': ['Ti', 'Ne', 'Si', 'Fe'],
    'ENTP': ['Ne', 'Ti', 'Fe', 'Si'],
    'INFJ': ['Ni', 'Fe', 'Ti', 'Se'],
    'ENFJ': ['Fe', 'Ni', 'Se', 'Ti'],
    'INFP': ['Fi', 'Ne', 'Si', 'Te'],
    'ENFP': ['Ne', 'Fi', 'Te', 'Si'],
    'ISTJ': ['Si', 'Te', 'Fi', 'Ne'],
    'ESTJ': ['Te', 'Si', 'Ne', 'Fi'],
    'ISTP': ['Ti', 'Se', 'Ni', 'Fe'],
    'ESTP': ['Se', 'Ti', 'Fe', 'Ni'],
    'ISFJ': ['Si', 'Fe', 'Ti', 'Ne'],
    'ESFJ': ['Fe', 'Si', 'Ne', 'Ti'],
    'ISFP': ['Fi', 'Se', 'Ni', 'Te'],
    'ESFP': ['Se', 'Fi', 'Te', 'Ni'],
}

ALL_TYPES = list(function_stacks.keys())

# ---------- 类型分组 ----------
J_types_list = ['INTJ', 'ENTJ', 'INFJ', 'ENFJ', 'ISTJ', 'ESTJ', 'ISFJ', 'ESFJ']
PT_types_list = ['INTP', 'ENTP', 'ISTP', 'ESTP']
PF_types_list = ['INFP', 'ENFP', 'ISFP', 'ESFP']


def build_original_main_axes():
    """返回 {mbti -> np.array([x,y,z])} 原始推进轴方向（未旋转）。

    J 人 → Z 轴；P-T 人 → Y 轴；P-F 人 → X 轴。
    """
    axes = {}
    for t in J_types_list:  axes[t] = np.array([0, 0, 1], dtype=float)
    for t in PT_types_list: axes[t] = np.array([0, 1, 0], dtype=float)
    for t in PF_types_list: axes[t] = np.array([1, 0, 0], dtype=float)
    return axes


# ============================================================
# 包络函数（公理 3）
# ============================================================
def envelope(s):
    """人生包络 B(s) = 4s(1-s)，仅作用于 P 人。支持标量与数组。"""
    return 4 * s * (1 - s)


# ============================================================
# Rodrigues 旋转矩阵
# ============================================================
def rotation_matrix(a, b):
    """返回将向量 a 旋转到向量 b 方向的旋转矩阵（Rodrigues 公式）。

    与 joint_optimize.py 中的实现完全一致，确保优化结果可重现。
    """
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    c = np.dot(a, b)
    if c > 0.9999:
        return np.eye(3)
    if c < -0.9999:
        if abs(a[0]) < 0.9:
            v = np.cross(a, [1, 0, 0])
        else:
            v = np.cross(a, [0, 1, 0])
        v = v / np.linalg.norm(v)
        return 2 * np.outer(v, v) - np.eye(3)
    v = np.cross(a, b)
    sn = np.linalg.norm(v)
    v = v / sn
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + sn * vx + (1 - c) * (vx @ vx)


# ============================================================
# 8 功能方向向量（公理 5 - 功能能量流向原理）
# ============================================================
# 6 个倾斜角的标准顺序（与 unpack(raw) 中 params[6:12] 一致）
THETA_ORDER = ('theta_T', 'theta_F', 'theta_Ni', 'theta_Ne', 'theta_Se', 'theta_Si')


def func_vec(func, mbti, thetas):
    """计算功能方向向量（条件性 Z 贡献规则，见公理5 功能能量流向原理）。

    参数：
        func: 'Te'/'Ti'/'Fe'/'Fi'/'Ni'/'Ne'/'Se'/'Si'
        mbti: 人格类型，如 'INTJ'
        thetas: 6 个倾斜角的元组/数组，顺序为 (theta_T, theta_F, theta_Ni,
                theta_Ne, theta_Se, theta_Si)，单位弧度

    返回：np.array([x, y, z])

    规则要点：
    - Te：J 人全量推 Z；P 人第3位稍推（减半）；P 人第4位不推
    - Ti：总不推 Z
    - Fe：NJ 型（ENFJ/INFJ）推 Z；SJ 型（ESFJ/ISFJ）不推 Z
    - Fi：J 人第3位全量推 Z（INTJ/ISTJ，内在价值为成就提供方向，行动链闭环加成）；J 人第4位和 P 人不推 Z
    - Ni：INTJ/ENTJ 全量推 Z；INFJ/ENFJ 系数 0.6；P 人全量推 Z
    - Si：总是推 Z
    - Ne：ENTP/INTP 全量推 Z（NP-T 爆发）；ESTJ/ESFJ 稍推（减半）；其他不推
    - Se：ESTP/ISTP 全量推 Z（SP-T 爆发）；ENTJ/ENFJ 稍推（减半）；其他不推
    """
    theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si = thetas

    if func == 'Te':
        if mbti in ['ENFP', 'ESFP']:  # P 人 Te 第3位
            return np.array([0, np.cos(theta_T), np.sin(theta_T) * FUNC_HALF_WEIGHT])
        elif mbti in ['INTP', 'ISTP', 'ISFP']:  # P 人 Te 第4位
            return np.array([0, np.cos(theta_T), 0])
        else:  # J 人（INTJ/ENTJ/ISTJ/ESTJ）
            return np.array([0, np.cos(theta_T), np.sin(theta_T)])
    if func == 'Ti':
        return np.array([0, 1, 0])
    if func == 'Fe':
        if mbti in ['ENFJ', 'INFJ']:  # NJ 型 Fe 推 Z
            return np.array([np.sin(theta_F), np.cos(theta_F), np.sin(theta_F)])
        else:  # SJ 型 Fe 不推 Z
            return np.array([np.sin(theta_F), np.cos(theta_F), 0])
    if func == 'Fi':
        # Fi 对 J 人（Z 推进轴=成就轴）有 Z 加成：内在价值为成就提供方向和动力
        # 第3位全量推 Z（行动链完整：Ni/Si→Te→Fi 闭环），第4位不推（权重衰减）
        # P 人（X/Y 推进轴）Fi 不推 Z：Z 是振荡维，Fi 已在 X 方向贡献（P-F）或为劣势（P-T）
        if mbti in ['INTJ', 'ISTJ']:  # J 人 Fi 第3位，全量推 Z
            return np.array([1, 0, np.sin(theta_F)])
        # ENTJ/ESTJ（Fi 第4位）和 P 人不推 Z
        return np.array([1, 0, 0])
    if func == 'Ni':
        if mbti in ['INTJ', 'ENTJ']:
            return np.array([0, 0, np.sin(theta_Ni)])
        elif mbti in ['INFJ', 'ENFJ']:
            return np.array([0, 0, np.sin(theta_Ni) * NI_PROPAGATION_LOSS])
        else:  # P 人 Ni 全量推 Z
            return np.array([0, 0, np.sin(theta_Ni)])
    if func == 'Si':
        return np.array([0, 0, np.sin(theta_Si)])
    if func == 'Ne':
        if mbti in ['ENTP', 'INTP']:  # NP-T 爆发推 Z
            return np.array([np.cos(theta_Ne) * NSE_XY_SCALE, np.sin(theta_Ne) * NSE_XY_SCALE, np.sin(theta_Ne)])
        elif mbti in ['ESTJ', 'ESFJ']:  # J 人 Ne 第3位稍推
            return np.array([np.cos(theta_Ne) * NSE_XY_SCALE, np.sin(theta_Ne) * NSE_XY_SCALE, np.sin(theta_Ne) * FUNC_HALF_WEIGHT])
        elif mbti in ['ENFP', 'INFP']:  # NP-F：只帮 X（情感广度），不污染 Y 逻辑轴
            return np.array([np.cos(theta_Ne) * NSE_XY_SCALE, 0, 0])
        else:  # ISTJ, ISFJ 不推 Z
            return np.array([np.cos(theta_Ne) * NSE_XY_SCALE, np.sin(theta_Ne) * NSE_XY_SCALE, 0])
    if func == 'Se':
        if mbti in ['ESTP', 'ISTP']:  # SP-T 爆发推 Z
            return np.array([np.cos(theta_Se) * NSE_XY_SCALE, np.sin(theta_Se) * NSE_XY_SCALE, np.sin(theta_Se)])
        elif mbti in ['ENTJ', 'ENFJ']:  # J 人 Se 第3位稍推
            return np.array([np.cos(theta_Se) * NSE_XY_SCALE, np.sin(theta_Se) * NSE_XY_SCALE, np.sin(theta_Se) * FUNC_HALF_WEIGHT])
        elif mbti in ['ESFP', 'ISFP']:  # SP-F：只帮 X（情感广度），不污染 Y 逻辑轴
            return np.array([np.cos(theta_Se) * NSE_XY_SCALE, 0, 0])
        else:  # INTJ, INFJ 不推 Z
            return np.array([np.cos(theta_Se) * NSE_XY_SCALE, np.sin(theta_Se) * NSE_XY_SCALE, 0])
    return np.array([0.0, 0.0, 0.0])


def compute_axis_values(mbti, thetas, weights):
    """计算指定类型的主轴方向向量 = w1*v1 + w2*v2 + w3*v3 + w4*v4。

    参数：
        mbti: 人格类型
        thetas: 6 个倾斜角（弧度）
        weights: 4 个权重 (w1, w2, w3, w4)
    """
    stack = function_stacks[mbti]
    vec = np.zeros(3)
    for i, func in enumerate(stack):
        vec += weights[i] * func_vec(func, mbti, thetas)
    return vec


# ============================================================
# optimized_params.txt 解析器
# ============================================================
# 15 个参数的标准顺序（与 joint_optimize.py 的 unpack(raw) 一致）
PARAMS_ORDER = (
    'alpha_T', 'alpha_F', 'gamma_N', 'R_S', 'epsilon', 'A',  # 6 螺线
    'theta_T', 'theta_F', 'theta_Ni', 'theta_Ne', 'theta_Se', 'theta_Si',  # 6 倾斜角
    'w1', 'w2', 'w3', 'w4',  # 4 权重
)

SPIRAL_KEYS = ('alpha_T', 'alpha_F', 'gamma_N', 'R_S', 'epsilon', 'A')
ANGLE_KEYS = ('theta_T', 'theta_F', 'theta_Ni', 'theta_Ne', 'theta_Se', 'theta_Si')
WEIGHT_KEYS = ('w1', 'w2', 'w3', 'w4')


def parse_optimized_params(file_path):
    """解析 process/optimized_params.txt，返回统一结构的 dict。

    返回：
        {
            'spiral':       {key: float}            # 6 个螺线参数
            'angles_deg':   {key: float}            # 6 个倾斜角（度）
            'angles_rad':   {key: float}            # 6 个倾斜角（弧度）
            'weights':      {key: float}            # 4 个权重
            'func_vectors': {func: (x,y,z)}         # 8 功能向量（NJ 型 Fe 版本）
            'axis_values':  {mbti: np.array([x,y,z])}  # 16 类型主轴方向
            'volume_values':{mbti: float}           # 16 类型体积
            'match_status': {key: str}              # 4 张表匹配状态
            'mismatch_details': {'X':[str], 'Y':[str], 'Z':[str]}  # 三轴不匹配项
            'z_errors':     [str]                   # Z 轴偏差详情（= mismatch_details['Z']）
            'params_flat':  np.array([15 floats])   # 按 PARAMS_ORDER 顺序的扁平数组
        }

    若文件不存在或格式异常，返回 None。
    """
    if not os.path.exists(file_path):
        return None

    result = {
        'spiral': {},
        'angles_deg': {},
        'angles_rad': {},
        'weights': {},
        'func_vectors': {},
        'axis_values': {},
        'volume_values': {},
        'match_status': {},
        'mismatch_details': {'X': [], 'Y': [], 'Z': []},
        'z_errors': [],
    }

    with open(file_path, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    section = None
    detail_axis = None  # [偏差详情] 章节内当前的轴标记（'X'/'Y'/'Z'）
    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            continue

        # 章节识别
        if line.startswith('[') and line.endswith(']'):
            section = line.strip('[]').strip()
            detail_axis = None
            continue
        # 偏差详情章节（[偏差详情] / [Z 轴结构性偏差详情]）里以 # 开头的行是
        # X/Y/Z 分段标记，不能按普通注释丢弃
        is_detail_section = bool(section) and '偏差' in section
        if line.startswith('===') or line.startswith('#'):
            if is_detail_section and not line.startswith('==='):
                pass  # 留到下面处理
            else:
                continue

        # [最优参数]
        if section and '最优参数' in section:
            if '=' in line and not line.startswith('#'):
                key, val = line.split('=', 1)
                key = key.strip()
                val = val.strip()
                try:
                    num = float(val.replace('deg', '').strip())
                except ValueError:
                    continue
                if key in SPIRAL_KEYS:
                    result['spiral'][key] = num
                elif key in ANGLE_KEYS:
                    result['angles_deg'][key] = num
                    result['angles_rad'][key] = np.radians(num)
                elif key in WEIGHT_KEYS:
                    result['weights'][key] = num
            continue

        # [8 功能方向向量]
        if section and '8 功能方向向量' in section:
            parts = line.split()
            if len(parts) >= 4 and parts[0] in ['Te', 'Ti', 'Fe', 'Fi', 'Ni', 'Ne', 'Se', 'Si']:
                result['func_vectors'][parts[0]] = (
                    float(parts[1]), float(parts[2]), float(parts[3]))
            continue

        # [16 类型三轴值]
        if section and '16 类型三轴值' in section:
            if line.startswith('类型') or line.startswith('-'):
                continue
            parts = line.split()
            if len(parts) >= 5 and parts[0] in ALL_TYPES:
                mbti = parts[0]
                result['axis_values'][mbti] = np.array(
                    [float(parts[1]), float(parts[2]), float(parts[3])])
                result['volume_values'][mbti] = float(parts[4])
            continue

        # [4 张表匹配状态]
        if section and '4 张表匹配状态' in section:
            if '匹配' in line and '=' in line:
                key, val = line.split('=', 1)
                result['match_status'][key.strip()] = val.strip()
            continue

        # [偏差详情]（X/Y/Z 三轴，optimized_params.txt 现格式）
        # [Z 轴结构性偏差详情]（旧格式，仅 Z 轴，兼容保留）
        if is_detail_section:
            if line.startswith('#'):
                # 分段标记：如 '# X 轴不匹配项（目标档 vs 计算档）'
                for axis_key in ('X', 'Y', 'Z'):
                    if f'{axis_key} 轴' in line:
                        detail_axis = axis_key
                        break
                continue
            if line.startswith('-'):
                continue
            axis_key = detail_axis
            if axis_key is None and ('Z 轴' in section or 'Z轴' in section):
                axis_key = 'Z'  # 旧格式无分段标记，全部归入 Z 轴
            if axis_key is None:
                continue
            result['mismatch_details'][axis_key].append(line)
            if axis_key == 'Z':
                result['z_errors'].append(line)
            continue

    # 构建扁平参数数组（按 PARAMS_ORDER）
    params_flat = []
    for key in PARAMS_ORDER:
        if key in SPIRAL_KEYS:
            params_flat.append(result['spiral'].get(key, 0.0))
        elif key in ANGLE_KEYS:
            params_flat.append(result['angles_rad'].get(key, 0.0))
        elif key in WEIGHT_KEYS:
            params_flat.append(result['weights'].get(key, 0.0))
    result['params_flat'] = np.array(params_flat)

    return result


# ============================================================
# 共享常量（理论固定值，不可优化）
# ============================================================
L = 1.0                  # 推进轴基准长度
beta = 8 * np.pi         # SP 脉冲频率（与 ω 错开，让 5 个波峰清晰可见）
omega = 10 * np.pi       # 旋转角频率
TIER_BOUNDS = [2, 6, 10, 14, 16]  # X/Y 轴 5 档边界 2-4-4-4-2

# 功能方向向量系数（公理 5 - 功能能量流向原理，详见 人格理论.md）
NI_PROPAGATION_LOSS = 0.6    # INFJ/ENFJ 的 Ni 传播损耗（0.8×0.8 两跳：主导→辅助→输出）
FUNC_HALF_WEIGHT = 0.5       # 辅助位功能的 Z 贡献减半（Te/Ne/Se 第3位）
NSE_XY_SCALE = 0.3           # Ne/Se 的 X/Y 分量缩放（感知发散 < 判断聚焦）
FI_CLOSURE_BOOST = 1.25      # INTJ/ISTJ 的 Fi 闭环加成（1/(1-0.2) 反馈系统，Ni/Si→Te→Fi 行动链）

# 感知功能集合（用于 get_first_perception）
PERCEPTION_FUNCS = {'Ni', 'Ne', 'Si', 'Se'}


# ============================================================
# 目标表解析（支持"档N"/"自由"/"小于"三种格式 + 旧版排名）
# ============================================================
def parse_tier_file(file_path):
    """解析分档文件，返回 (target_tier dict, free_types set, less_than list)

    支持三种格式:
        档1: ENTJ, INTJ
        档2: ENFJ
        ...
        自由: ISTP, ISTJ
        小于: A, B   # 表示 A 的体积必须严格小于 B
    或（旧版体积排名）:
        1. ENTJ
        2. INTJ
        ...
    """
    target_tier = {}
    free_types = set()
    less_than = []  # list of (A, B) 表示 A < B
    if not os.path.exists(file_path):
        log(f"未找到 {file_path}，使用空约束", level='WARNING', module='common')
        return target_tier, free_types, less_than
    with open(file_path, 'r', encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            # 格式1: "档N: types" / "自由: types" / "小于: A, B"
            if ':' in line and (line.startswith('档') or line.startswith('自由') or line.startswith('小于')):
                key, val = line.split(':', 1)
                key = key.strip()
                types_list = [t.strip() for t in val.split(',') if t.strip()]
                if key == '自由':
                    free_types.update(types_list)
                elif key.startswith('档'):
                    tier = int(key.replace('档', '').strip())
                    for t in types_list:
                        target_tier[t] = tier
                elif key == '小于':
                    # 小于: A, B, C, D 表示 A<B<C<D
                    for i in range(len(types_list) - 1):
                        less_than.append((types_list[i], types_list[i+1]))
                continue
            # 格式2 (旧版): "N. TYPE"
            if '.' in line[:4]:
                parts = line.split('.', 1)
                try:
                    rank = int(parts[0].strip())
                    t = parts[1].strip()
                    if t and t in function_stacks:
                        target_tier[t] = rank
                except ValueError:
                    pass
    return target_tier, free_types, less_than


def parse_multi_section_tier_file(file_path, section_names):
    """解析多分段分档文件，返回 {section_name: (target_tier, free_types)} 字典

    支持格式：
        【X 情感 投影极值目标档】
        # 注释
        档1: INFP, ISFP
        档2: ENFJ, ENFP
        自由: INTP, ISTP
        ...
        【Y 逻辑 投影极值目标档】
        ...
    section_names: 区段名列表，如 ['X', 'Y', 'Z']
    """
    result = {name: ({}, set()) for name in section_names}
    if not os.path.exists(file_path):
        log(f"未找到 {file_path}，使用空约束", level='WARNING', module='common')
        return result
    with open(file_path, 'r', encoding='utf-8') as f:
        current_section = None
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            # 检测区段标题【X ...】
            if line.startswith('【') and '】' in line:
                for name in section_names:
                    if name in line:
                        current_section = name
                        break
                continue
            if current_section is None:
                continue
            # 解析 档N: / 自由:
            if ':' in line and (line.startswith('档') or line.startswith('自由')):
                key, val = line.split(':', 1)
                key = key.strip()
                types_list = [t.strip() for t in val.split(',') if t.strip()]
                tier_dict, free_set = result[current_section]
                if key == '自由':
                    free_set.update(types_list)
                elif key.startswith('档'):
                    tier = int(key.replace('档', '').strip())
                    for t in types_list:
                        tier_dict[t] = tier
    return result


# ============================================================
# 排名转档次
# ============================================================
def rank_to_tier(rank_idx, bounds=None):
    """排名（0-based）转档次（1-based）。bounds 默认为 TIER_BOUNDS。"""
    if bounds is None:
        bounds = TIER_BOUNDS
    for i, bound in enumerate(bounds):
        if rank_idx < bound:
            return i + 1
    return len(bounds) + 1  # 超出范围（自由区）


# ============================================================
# 推进轴索引
# ============================================================
def propulsion_axis_idx(t):
    """推进轴索引：J->2(Z), P-T->1(Y), P-F->0(X)。"""
    if t in J_types_list:
        return 2
    if t in PT_types_list:
        return 1
    return 0


# ============================================================
# 感知功能查找
# ============================================================
def get_first_perception(mbti):
    """返回功能栈中第一个感知功能（Ni/Ne/Si/Se）及其权重索引。

    主导位可能是判断功能（如 ENTJ 主导 Te，Ni 在辅助位 w2），
    所以需要遍历功能栈找第一个感知功能，返回它所在的位置索引。
    """
    stack = function_stacks[mbti]
    for i, func in enumerate(stack):
        if func in PERCEPTION_FUNCS:
            return func, i
    return None, None


# ============================================================
# 日志清理（规范 4.3：保留最近 30 天 + 同名脚本最多 5 份）
# ============================================================
def _log_group_key(stem, script_names):
    """由日志文件名推断所属脚本名。

    优先与已知脚本名做「最长前缀匹配」（如 joint_optimize_v8b → joint_optimize），
    无已知脚本名时退化为启发式：取文件名首个下划线前的片段。
    """
    if script_names:
        matched = [s for s in script_names if stem == s or stem.startswith(s + '_')]
        if matched:
            return max(matched, key=len)
    return stem.split('_')[0]


def cleanup_old_logs(log_dir, max_age_days=30, keep_per_script=5,
                     script_names=None, now=None, dry_run=False):
    """清理日志目录下的历史日志，返回被删除（或将被删除）的文件路径列表。

    规则（见 docs/数学建模规范.md 4.3）：
    1. 只处理 `*.log`，不碰 `.err` / `.tmp` 等其他文件
    2. 最后修改时间超过 `max_age_days` 天的日志删除
    3. 同名脚本的日志只保留最新 `keep_per_script` 份（按 mtime 排序）

    参数：
        log_dir: 日志目录（不存在时直接返回空列表）
        max_age_days: 超期天数
        keep_per_script: 每个脚本保留的份数上限
        script_names: 已知脚本名列表（如 ['joint_optimize', 'plot_16_types']），
                      便于把 joint_optimize_v8b.log 归到 joint_optimize 组
        now: 当前时间戳（供测试注入，默认 time.time()）
        dry_run: True 时只统计不删除，便于预览与测试

    返回：被删除的文件路径列表（已排序）。
    """
    removed = []
    if not os.path.isdir(log_dir):
        return removed
    now = time.time() if now is None else now

    log_files = [os.path.join(log_dir, name)
                 for name in sorted(os.listdir(log_dir))
                 if name.endswith('.log') and os.path.isfile(os.path.join(log_dir, name))]

    # 规则 2：超期删除
    survivors = []
    for path in log_files:
        age_days = (now - os.path.getmtime(path)) / 86400.0
        if age_days > max_age_days:
            removed.append(path)
        else:
            survivors.append(path)

    # 规则 3：同名脚本只保留最新 keep_per_script 份
    groups = {}
    for path in survivors:
        stem = os.path.splitext(os.path.basename(path))[0]
        groups.setdefault(_log_group_key(stem, script_names), []).append(path)
    for paths in groups.values():
        if len(paths) <= keep_per_script:
            continue
        paths.sort(key=os.path.getmtime)
        removed.extend(paths[:-keep_per_script])

    removed = sorted(set(removed))
    if not dry_run:
        for path in removed:
            try:
                os.remove(path)
            except OSError:
                pass
    return removed


# ============================================================
# 日志输出（规范 4.3 + py-qt 规范 5.8：格式四要素 / 级别 / 异常兜底）
# ============================================================
LOG_TIME_FORMAT = '%Y-%m-%d %H:%M:%S'
LOG_LEVELS = ('DEBUG', 'INFO', 'WARNING', 'ERROR', 'EXCEPTION')

# 历史日志里大量以 `WARNING: ` / `ERROR: ` 开头，级别可由前缀推断，避免改造时逐条判级
_LEVEL_PREFIX = re.compile(r'^(DEBUG|INFO|WARNING|ERROR)[:：]\s*', re.IGNORECASE)

_DEFAULT_LOG_MODULE = ''


def set_log_module(name):
    """设置当前进程的默认模块名（脚本启动时调用一次）。"""
    global _DEFAULT_LOG_MODULE
    _DEFAULT_LOG_MODULE = name or ''
    return _DEFAULT_LOG_MODULE


def format_log_record(message, level='INFO', module='', when=None):
    """生成日志行：`[时间] [级别] [模块名] 消息`。

    when: 时间戳（time.time()），默认取当前时间；供测试注入。
    """
    stamp = time.strftime(LOG_TIME_FORMAT, time.localtime(
        time.time() if when is None else when))
    return f'[{stamp}] [{level}] [{module}] {message}'


def log(message='', level=None, module=None, flush=True, file=None):
    """统一日志输出，返回写出的整行文本（便于测试断言）。

    - 级别：显式 `level` 优先；否则由消息前缀推断（`WARNING:` / `ERROR:`…），推断不出按 INFO
    - 落点：默认 stdout——被 `run_app.py` 重定向到 `logs/<脚本名>_run.log`，
      被 GUI 的 `script_worker` 转成 Qt 信号进日志区，因此**不需要业务代码自己写文件**
    - `sys.stdout` 为 None 时（pythonw 无重定向）静默返回，绝不抛异常
    """
    text = str(message)
    if level is None:
        matched = _LEVEL_PREFIX.match(text)
        if matched:
            level = matched.group(1).upper()
            text = text[matched.end():]
        else:
            level = 'INFO'
    if module is None:
        module = _DEFAULT_LOG_MODULE
    line = format_log_record(text, level, module)

    stream = file if file is not None else sys.stdout
    if stream is None:
        return line
    try:
        stream.write(line + '\n')
        if flush:
            stream.flush()
    except (ValueError, OSError):
        pass  # 管道/文件已关闭（如父进程退出），不能让日志反过来搞崩业务
    return line


def install_excepthook(module=None):
    """兜底未捕获异常：完整 traceback 以 ERROR 级写 stderr。

    stderr 在两个入口都并入了 stdout（`run_app.py` 用 `stderr=subprocess.STDOUT`，
    GUI 的 `script_worker` 同样），所以栈信息一定进 `logs/` 或 GUI 日志区，不会丢。
    """
    module_name = module if module is not None else _DEFAULT_LOG_MODULE

    def _hook(exc_type, exc, tb):
        trace = ''.join(traceback.format_exception(exc_type, exc, tb))
        log(f'未捕获异常：{exc_type.__name__}: {exc}\n{trace}',
            level='ERROR', module=module_name, file=sys.stderr)

    sys.excepthook = _hook
    return _hook


# ============================================================
# 原始轨迹生成（16 类型公式，含椭圆压缩/脉冲）
# ============================================================
def generate_raw_trajectory(t, spiral_params, s, _precomp=None):
    """生成原始轨迹（未旋转）。

    参数：
        t: 人格类型，如 'INTJ'
        spiral_params: 6 个螺线参数的元组/数组
                       (alpha_T, alpha_F, gamma_N, R_S, epsilon, A)
        s: 参数化变量数组 np.linspace(0, 1, N)
        _precomp: 预计算字典，包含 _cos_om, _sin_om, _env_s, _sin_beta。
                  若为 None 则内部计算（适合一次性调用）。

    返回：np.array shape (3, len(s))，[x, y, z] 三轴轨迹

    理论依据：
        - 公理5 推论5.4：P 型振荡面椭圆对称压缩
        - 公理5：Se+Ti 爆发推 Z（ISTP/ESTP 脉冲）；
                Se+Fi 不爆发（ISFP/ESFP 用 NP-F 球面公式）
    """
    alpha_T, alpha_F, gamma_N, R_S, epsilon, A = spiral_params

    if _precomp is None:
        _cos_om = np.cos(omega * s)
        _sin_om = np.sin(omega * s)
        _env_s = envelope(s)
        _sin_beta = np.maximum(0, np.sin(beta * s))
    else:
        _cos_om = _precomp['_cos_om']
        _sin_om = _precomp['_sin_om']
        _env_s = _precomp['_env_s']
        _sin_beta = _precomp['_sin_beta']

    if t == 'INTJ':
        # Fi 第3位加成：Ni→Te→Fi 行动链闭环为成就积累提供 25% 额外推动
        # 理论依据：Fi 内在价值方向让 INTJ 的成就积累比纯 Te 执行（ENTJ）更深更持久
        z = s * L * (1 + epsilon) * FI_CLOSURE_BOOST
        R = np.exp(gamma_N * s) * (1 - epsilon)
        return np.array([R * alpha_T * _cos_om, R * _sin_om, z])
    if t == 'ENTJ':
        z = s * L * (1 - epsilon)
        R = np.exp(gamma_N * s) * (1 + epsilon)
        return np.array([R * alpha_T * _cos_om, R * _sin_om, z])
    if t == 'INFJ':
        z = s * L * (1 + epsilon)
        R = np.exp(gamma_N * s) * (1 - epsilon)
        return np.array([R * _sin_om, R * alpha_F * _cos_om, z])
    if t == 'ENFJ':
        z = s * L * (1 - epsilon)
        R = np.exp(gamma_N * s) * (1 + epsilon)
        return np.array([R * _sin_om, R * alpha_F * _cos_om, z])
    if t == 'ISTJ':
        # Fi 第3位加成：Si->Te->Fi 行动链闭环为成就积累提供 25% 额外推动（v8e 恢复）
        z = s * L * (1 + epsilon) * FI_CLOSURE_BOOST
        R = np.full_like(s, R_S * (1 - epsilon))
        return np.array([R * alpha_T * _cos_om, R * _sin_om, z])
    if t == 'ESTJ':
        z = s * L * (1 - epsilon)
        R = np.full_like(s, R_S * (1 + epsilon))
        return np.array([R * alpha_T * _cos_om, R * _sin_om, z])
    if t == 'ISFJ':
        z = s * L * (1 + epsilon)
        R = np.full_like(s, R_S * (1 - epsilon))
        return np.array([R * _sin_om, R * alpha_F * _cos_om, z])
    if t == 'ESFJ':
        z = s * L * (1 - epsilon)
        R = np.full_like(s, R_S * (1 + epsilon))
        return np.array([R * _sin_om, R * alpha_F * _cos_om, z])
    if t == 'INTP':
        y = s * L * (1 + epsilon)
        R_ball = _env_s * (1 + gamma_N * s) * (1 - epsilon)
        # P-T 振荡面椭圆：X（情感）被 α_F 压缩（F 是劣势），Z（成就）被 α_T 压缩
        return np.array([R_ball * _sin_om * alpha_F, y, R_ball * _cos_om * alpha_T])
    if t == 'ENTP':
        y = s * L * (1 - epsilon)
        R_ball = _env_s * (1 + gamma_N * s) * (1 + epsilon)
        return np.array([R_ball * _sin_om * alpha_F, y, R_ball * _cos_om * alpha_T])
    if t == 'INFP':
        x = s * L * (1 + epsilon)
        R_ball = _env_s * (1 + gamma_N * s) * (1 - epsilon)
        # P-F 振荡面椭圆：Y（逻辑）被 α_T 压缩（T 是劣势），Z（成就）被 α_F 压缩
        return np.array([x, R_ball * _sin_om * alpha_T, R_ball * _cos_om * alpha_F])
    if t == 'ENFP':
        x = s * L * (1 - epsilon)
        R_ball = _env_s * (1 + gamma_N * s) * (1 + epsilon)
        return np.array([x, R_ball * _sin_om * alpha_T, R_ball * _cos_om * alpha_F])
    if t == 'ISTP':
        y = s * L * (1 + epsilon)
        R_base = _env_s * R_S * (1 - epsilon)
        pulse = A * _sin_beta * _env_s * (1 - epsilon)
        # P-T 振荡面椭圆：X（情感）被 α_F 压缩
        # 脉冲直接加在 Z 上（符合公理5：Se+Ti 爆发推 Z），不污染 X
        return np.array([R_base * _cos_om * alpha_F, y, R_base * _sin_om * alpha_T + pulse])
    if t == 'ESTP':
        y = s * L * (1 - epsilon)
        R_base = _env_s * R_S * (1 + epsilon)
        pulse = A * _sin_beta * _env_s * (1 + epsilon)
        # 脉冲直接加在 Z 上
        return np.array([R_base * _cos_om * alpha_F, y, R_base * _sin_om * alpha_T + pulse])
    if t == 'ISFP':
        # SP-F 脉冲型：Se+Fi 爆发影响情感轴（X），不影响成就轴（Z）
        x = s * L * (1 + epsilon)
        R_base = _env_s * R_S * (1 - epsilon)
        pulse = A * _sin_beta * _env_s * (1 - epsilon)
        # 脉冲加在 X（情感轴/推进轴）上，Z 被 α_F 压短无脉冲
        return np.array([x + pulse, R_base * _sin_om * alpha_T, R_base * _cos_om * alpha_F])
    if t == 'ESFP':
        # SP-F 脉冲型：Se+Fi 爆发影响情感轴（X），不影响成就轴（Z）
        x = s * L * (1 - epsilon)
        R_base = _env_s * R_S * (1 + epsilon)
        pulse = A * _sin_beta * _env_s * (1 + epsilon)
        return np.array([x + pulse, R_base * _sin_om * alpha_T, R_base * _cos_om * alpha_F])
    return np.zeros((3, len(s)))


def make_precomputed_arrays(s):
    """预计算 generate_raw_trajectory 所需的派生数组（性能优化）。

    在批量调用 generate_raw_trajectory 时，传入预计算字典可避免重复计算。
    """
    return {
        '_cos_om': np.cos(omega * s),
        '_sin_om': np.sin(omega * s),
        '_env_s': envelope(s),
        '_sin_beta': np.maximum(0, np.sin(beta * s)),
    }


# ============================================================
# 体积计算（16 类型的体积积分公式）
# ============================================================
# 体积积分用更密的点
_VOL_POINTS = 400
_s_v = np.linspace(0, 1, _VOL_POINTS)
_ds_v = _s_v[1] - _s_v[0]
_env_v = envelope(_s_v)
_sin_beta_v = np.maximum(0, np.sin(beta * _s_v))


def compute_volume(t, spiral_params):
    """计算指定类型的体积。

    参数：
        t: 人格类型，如 'INTJ'
        spiral_params: 6 个螺线参数 (alpha_T, alpha_F, gamma_N, R_S, epsilon, A)

    返回：float 体积值

    理论依据：
        - 椭圆截面系数 alpha_factor：J 型按 T/F 决定竖/横椭圆，P 型双压缩
        - 体积公式：V = π · alpha_factor · R²积分 · k_IE · L
        - 公理5：ISFP/ESFP 用 NP-F 球面公式（无脉冲）
        - Fi 闭环加成（FI_CLOSURE_BOOST=1.25）只影响轨迹 Z 方向高度（投影极值），
          不参与体积计算——体积代表空间占据，Fi 加成代表成就方向积累效率
    """
    alpha_T, alpha_F, gamma_N, R_S, epsilon, A = spiral_params
    is_T = (t[2] == 'T')
    is_I = (t[0] == 'I')
    k_IE = (1 + epsilon) if is_I else (1 - epsilon)
    k_IE_inv = (1 - epsilon) if is_I else (1 + epsilon)

    # 椭圆截面系数 alpha_factor
    if is_T:
        if t[3] == 'J':
            alpha_factor = alpha_T             # J 人 T 型：截面系数 = α_T（竖椭圆 X 短）
        else:  # INTP, ENTP, ISTP, ESTP
            alpha_factor = alpha_T * alpha_F   # P 人 T 型：振荡面双压缩（X·α_F, Z·α_T）
    elif t[3] == 'J':  # J 人 F 型（is_T 已为 False，t[2]=='F'；t[1] 必为 N/S）
        alpha_factor = alpha_F             # J 人 F 型：截面系数 = α_F（横椭圆 Y 短）
    else:  # INFP, ENFP, ISFP, ESFP
        alpha_factor = alpha_T * alpha_F   # P 人 F 型：振荡面双压缩（Y·α_T, Z·α_F）

    if gamma_N > 0.001:
        K_NJ = (np.exp(2 * gamma_N) - 1) / (2 * gamma_N)
    else:
        K_NJ = 1.0
    K_SJ = R_S ** 2

    R_NP_I = _env_v * (1 + gamma_N * _s_v) * (1 - epsilon)
    R_NP_E = _env_v * (1 + gamma_N * _s_v) * (1 + epsilon)
    K_NP_I = np.sum(R_NP_I ** 2) * _ds_v
    K_NP_E = np.sum(R_NP_E ** 2) * _ds_v

    R_SP_base_I = _env_v * R_S * (1 - epsilon)
    R_SP_pulse_I = A * _sin_beta_v * _env_v * (1 - epsilon)
    K_SP_I = np.sum(R_SP_base_I * (R_SP_base_I * alpha_T + R_SP_pulse_I)) * _ds_v
    R_SP_base_E = _env_v * R_S * (1 + epsilon)
    R_SP_pulse_E = A * _sin_beta_v * _env_v * (1 + epsilon)
    K_SP_E = np.sum(R_SP_base_E * (R_SP_base_E * alpha_T + R_SP_pulse_E)) * _ds_v

    # 体积公式：V = π · alpha_factor · R²积分 · k_IE · L
    if t in ['INTJ','ENTJ','INFJ','ENFJ']:
        return np.pi * alpha_factor * k_IE_inv**2 * k_IE * L * K_NJ
    if t in ['ISTJ','ESTJ','ISFJ','ESFJ']:
        return np.pi * alpha_factor * k_IE_inv**2 * k_IE * L * K_SJ
    if t in ['INTP','ENTP','INFP','ENFP']:
        K = K_NP_I if is_I else K_NP_E
        return np.pi * alpha_factor * K * k_IE * L
    if t in ['ISTP','ESTP']:
        K = K_SP_I if is_I else K_SP_E
        return np.pi * alpha_F * K * k_IE * L  # alpha_T 已在 K_SP 中，补 alpha_F
    if t in ['ISFP','ESFP']:
        # SP-F 脉冲型：与 SP-T 同结构，脉冲加在 X（情感轴）
        K = K_SP_I if is_I else K_SP_E
        return np.pi * alpha_T * K * k_IE * L  # alpha_F 已在 K_SP 中（Z 被 α_F 压短），补 alpha_T
    return 0.0


# ============================================================
# 努力值与效率值计算（感知功能主导贡献，方案C）
# ============================================================
AXIS_NAMES = {0: 'X', 1: 'Y', 2: 'Z'}
AXIS_FULL_NAMES = {0: 'X 情感', 1: 'Y 逻辑', 2: 'Z 成就'}


def compute_effort_efficiency(types_list, spiral_params, angles_rad, weights_list,
                               axis_values, traj_proj):
    """计算所有类型的努力值和效率值。

    参数：
        types_list: 16 类型列表
        spiral_params: 6 个螺线参数 (alpha_T, alpha_F, gamma_N, R_S, epsilon, A)
        angles_rad: 6 个倾斜角弧度 dict {key: float}
        weights_list: 4 个权重列表 [w1, w2, w3, w4]
        axis_values: {mbti: np.array([x,y,z])} 主轴方向
        traj_proj: {mbti: (max_x, max_y, max_z)} 旋转后轨迹投影极值

    返回：(effort, efficiency, debug_lines)
        effort: {mbti: (ex, ey, ez)}  每轴都填相同值，只有推进轴对应的会被使用
        efficiency: {mbti: (fx, fy, fz)}
        debug_lines: list[str] 调试日志

    方案C：感知功能主导贡献
        推进轴长度 = L × (1±ε) + |v_感知,推进轴方向| × w_感知 × L
        效率值 = 投影峰值 / 努力值
    """
    alpha_T, alpha_F, gamma_N, R_S, epsilon, A = spiral_params
    theta_T = angles_rad['theta_T']
    theta_F = angles_rad['theta_F']
    theta_Ni = angles_rad['theta_Ni']
    theta_Ne = angles_rad['theta_Ne']
    theta_Se = angles_rad['theta_Se']
    theta_Si = angles_rad['theta_Si']
    thetas = (theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si)

    effort = {}
    efficiency = {}
    debug_lines = []

    for t in types_list:
        is_I = (t[0] == 'I')
        base_length = L * (1 + epsilon) if is_I else L * (1 - epsilon)

        perc_func, perc_idx = get_first_perception(t)
        perc_weight = weights_list[perc_idx]
        perc_vec = func_vec(perc_func, t, thetas)
        prop_idx = propulsion_axis_idx(t)
        perc_component = abs(perc_vec[prop_idx])
        perc_contribution = perc_component * perc_weight * L

        e_val = base_length + perc_contribution
        effort[t] = (e_val, e_val, e_val)

        px, py, pz = traj_proj[t]
        fx = px / e_val if e_val > 1e-9 else 0.0
        fy = py / e_val if e_val > 1e-9 else 0.0
        fz = pz / e_val if e_val > 1e-9 else 0.0
        efficiency[t] = (fx, fy, fz)

        axis_label = AXIS_NAMES[prop_idx]
        debug_lines.append(
            f"{t}: 推进轴={axis_label}, 基础长度={base_length:.4f}, "
            f"感知功能={perc_func}(w{perc_idx+1}={perc_weight:.4f}), "
            f"|v_感知,{axis_label}|={perc_component:.4f}, 感知贡献={perc_contribution:.4f}, "
            f"努力值={e_val:.4f}"
        )

    return effort, efficiency, debug_lines
