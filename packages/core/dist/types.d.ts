/**
 * 人格理论核心类型契约（从消费方共享类型中抽取，保持结构一致）
 *
 * 唯一真源：本文件定义人格公式与三维成就螺线所需的最小类型集合，
 * 消费方（关系网系统 / 人格理论项目）可自行扩展业务类型，但不得重写这些结构。
 */
/** 三维向量 [x, y, z] */
export type Vec3 = [number, number, number];
/** 16 型 MBTI */
export type Mbti = 'INTJ' | 'ENTJ' | 'INFJ' | 'ENFJ' | 'INTP' | 'ENTP' | 'INFP' | 'ENFP' | 'ISTJ' | 'ESTJ' | 'ISFJ' | 'ESFJ' | 'ISTP' | 'ESTP' | 'ISFP' | 'ESFP';
/** 推进轴（J→Z 成就；P-T→Y 逻辑；P-F→X 情感） */
export type PropulsionAxis = 'X' | 'Y' | 'Z';
/** 气质层（N/S + J/P） */
export type Temperament = 'NJ' | 'SJ' | 'NP' | 'SP';
/** 亲和结论：高互补 / 一般 / 不适合 */
export type AffinityVerdict = 'high' | 'normal' | 'unsuitable';
/** 由 MBTI 推导的人格参数（派生数据，不落盘） */
export interface PersonParams {
    mbti: Mbti;
    /** 主轴方向向量 d = Σwᵢvᵢ（功能栈心理能量合力） */
    axis: Vec3;
    /** 主轴与 Z 轴（成就轴）夹角（度） */
    axisAngleToZ: number;
    /** 旋转后轨迹的三轴投影极值（客观现实成就） */
    projection: Vec3;
    /** 体积（人生轨迹扫过的总空间） */
    volume: number;
    /** 努力值（推进轴实际长度，含感知功能主导贡献） */
    effort: number;
    /** 效率 η = 投影峰值 / 努力值（三轴各一个） */
    efficiency: Vec3;
    propulsionAxis: PropulsionAxis;
    temperament: Temperament;
}
/** 两人亲和度结果（主轴夹角 + 因子重合经验规则） */
export interface AffinityResult {
    /** 主轴夹角（度） */
    angleDeg: number;
    /** 亲和评分 0~1（1 - 夹角/180），越大越接近 */
    score: number;
    /** MBTI 四因子相同个数 0~4 */
    sameFactors: number;
    verdict: AffinityVerdict;
}
/** 成就螺线单条 Plotly trace（形状对齐 Python 端输出，字段宽类型） */
export type SpiralTrace = Record<string, unknown>;
/** 成就螺线元信息 */
export interface SpiralInfo {
    mbti: string;
    /** 轨迹体积（冻结参数下的确定性值） */
    volume: number;
    /** 旋转后主轴方向 */
    mainAxis: number[];
    /** 三轴极值标注文案 */
    extremeLabels: string[];
    /** 轨迹采样点数 */
    points: number;
}
/** 成就螺线数据（Plotly traces + 元信息；由 packages/python 生成） */
export interface SpiralData {
    traces: SpiralTrace[];
    info: SpiralInfo;
}
//# sourceMappingURL=types.d.ts.map