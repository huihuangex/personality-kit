import { ALL_TYPES, FI_CLOSURE_BOOST, FUNCTION_STACKS, FUNC_HALF_WEIGHT, J_TYPES, L, BETA, NSE_XY_SCALE, NI_PROPAGATION_LOSS, OMEGA, PERCEPTION_FUNCS, PT_TYPES, SPIRAL, THETAS_RAD, WEIGHTS, } from './constants.js';
import { angleDeg, applyMatrix, rotationMatrix } from './vectors.js';
/** 轨迹采样点数（与 Python 端 N_POINTS 一致） */
const TRAJ_POINTS = 1500;
/** 体积积分采样点数（与 Python 端 _VOL_POINTS 一致） */
const VOL_POINTS = 400;
/** 生成 [start, end] 的等距采样（等价 numpy.linspace） */
function linspace(start, end, count) {
    const out = new Float64Array(count);
    const step = count > 1 ? (end - start) / (count - 1) : 0;
    for (let i = 0; i < count; i += 1)
        out[i] = start + step * i;
    return out;
}
/** 人生包络 B(s) = 4s(1-s)，仅作用于 P 人（公理 3） */
export function envelope(s) {
    return 4 * s * (1 - s);
}
// ===== 功能方向向量（公理 5：功能能量流向原理，条件性 Z 贡献）=====
/**
 * 计算功能方向向量
 *
 * @param func 功能名（Te/Ti/Fe/Fi/Ni/Ne/Se/Si）
 * @param mbti 人格类型（Z 贡献规则依赖类型）
 * @param thetas 6 个倾斜角（弧度），顺序 (theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si)
 */
export function funcVec(func, mbti, thetas) {
    const [theta_T, theta_F, theta_Ni, theta_Ne, theta_Se, theta_Si] = thetas;
    switch (func) {
        case 'Te':
            // P 人第 3 位稍推（减半）；P 人第 4 位不推；J 人全量推 Z
            if (mbti === 'ENFP' || mbti === 'ESFP')
                return [0, Math.cos(theta_T), Math.sin(theta_T) * FUNC_HALF_WEIGHT];
            if (mbti === 'INTP' || mbti === 'ISTP' || mbti === 'ISFP')
                return [0, Math.cos(theta_T), 0];
            return [0, Math.cos(theta_T), Math.sin(theta_T)];
        case 'Ti':
            // 内倾思维：纯 Y 逻辑，总不推 Z
            return [0, 1, 0];
        case 'Fe':
            // NJ 型（ENFJ/INFJ）推 Z；SJ 型（ESFJ/ISFJ）不推 Z
            if (mbti === 'ENFJ' || mbti === 'INFJ')
                return [Math.sin(theta_F), Math.cos(theta_F), Math.sin(theta_F)];
            return [Math.sin(theta_F), Math.cos(theta_F), 0];
        case 'Fi':
            // J 人第 3 位（INTJ/ISTJ）全量推 Z；J 人第 4 位与 P 人不推 Z
            if (mbti === 'INTJ' || mbti === 'ISTJ')
                return [1, 0, Math.sin(theta_F)];
            return [1, 0, 0];
        case 'Ni':
            // INTJ/ENTJ 全量推 Z；INFJ/ENFJ 系数 0.6；P 人全量推 Z
            if (mbti === 'INTJ' || mbti === 'ENTJ')
                return [0, 0, Math.sin(theta_Ni)];
            if (mbti === 'INFJ' || mbti === 'ENFJ')
                return [0, 0, Math.sin(theta_Ni) * NI_PROPAGATION_LOSS];
            return [0, 0, Math.sin(theta_Ni)];
        case 'Si':
            // 内倾感觉：总是推 Z
            return [0, 0, Math.sin(theta_Si)];
        case 'Ne':
            // NP-T 爆发推 Z；J 人第 3 位（ESTJ/ESFJ）稍推；NP-F 只帮 X（不污染 Y 逻辑轴）；ISTJ/ISFJ 不推 Z
            if (mbti === 'ENTP' || mbti === 'INTP') {
                return [Math.cos(theta_Ne) * NSE_XY_SCALE, Math.sin(theta_Ne) * NSE_XY_SCALE, Math.sin(theta_Ne)];
            }
            if (mbti === 'ESTJ' || mbti === 'ESFJ') {
                return [Math.cos(theta_Ne) * NSE_XY_SCALE, Math.sin(theta_Ne) * NSE_XY_SCALE, Math.sin(theta_Ne) * FUNC_HALF_WEIGHT];
            }
            if (mbti === 'ENFP' || mbti === 'INFP')
                return [Math.cos(theta_Ne) * NSE_XY_SCALE, 0, 0];
            return [Math.cos(theta_Ne) * NSE_XY_SCALE, Math.sin(theta_Ne) * NSE_XY_SCALE, 0];
        case 'Se':
            // SP-T 爆发推 Z；J 人第 3 位（ENTJ/ENFJ）稍推；SP-F 只帮 X；INTJ/INFJ 不推 Z
            if (mbti === 'ESTP' || mbti === 'ISTP') {
                return [Math.cos(theta_Se) * NSE_XY_SCALE, Math.sin(theta_Se) * NSE_XY_SCALE, Math.sin(theta_Se)];
            }
            if (mbti === 'ENTJ' || mbti === 'ENFJ') {
                return [Math.cos(theta_Se) * NSE_XY_SCALE, Math.sin(theta_Se) * NSE_XY_SCALE, Math.sin(theta_Se) * FUNC_HALF_WEIGHT];
            }
            if (mbti === 'ESFP' || mbti === 'ISFP')
                return [Math.cos(theta_Se) * NSE_XY_SCALE, 0, 0];
            return [Math.cos(theta_Se) * NSE_XY_SCALE, Math.sin(theta_Se) * NSE_XY_SCALE, 0];
        default:
            return [0, 0, 0];
    }
}
/** 主轴方向向量 d = w₁v₁ + w₂v₂ + w₃v₃ + w₄v₄（公理 5 主轴方向计算） */
export function computeAxis(mbti, thetas, weights) {
    const stack = FUNCTION_STACKS[mbti];
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < stack.length; i += 1) {
        const v = funcVec(stack[i], mbti, thetas);
        const w = weights[i];
        x += w * v[0];
        y += w * v[1];
        z += w * v[2];
    }
    return [x, y, z];
}
/** 推进轴索引：J→2(Z)，P-T→1(Y)，P-F→0(X)（公理 4） */
export function propulsionAxisIdx(t) {
    if (J_TYPES.includes(t))
        return 2;
    if (PT_TYPES.includes(t))
        return 1;
    return 0;
}
/** 原始推进轴方向（未旋转）：J→Z，P-T→Y，P-F→X */
export function originalMainAxis(t) {
    const idx = propulsionAxisIdx(t);
    if (idx === 2)
        return [0, 0, 1];
    if (idx === 1)
        return [0, 1, 0];
    return [1, 0, 0];
}
/** 推进轴名（X/Y/Z） */
export function propulsionAxisName(t) {
    return ['X', 'Y', 'Z'][propulsionAxisIdx(t)];
}
/** 功能栈中第一个感知功能（Ni/Ne/Si/Se）及其权重索引 */
export function getFirstPerception(t) {
    const stack = FUNCTION_STACKS[t];
    for (let i = 0; i < stack.length; i += 1) {
        if (PERCEPTION_FUNCS.includes(stack[i]))
            return { func: stack[i], weightIndex: i };
    }
    // 每种类型功能栈前 4 位必含感知功能，此处仅为类型完整性兜底
    return { func: stack[0], weightIndex: 0 };
}
/**
 * 生成原始轨迹（未旋转）
 *
 * @param t 人格类型
 * @param spiral 6 个螺线参数 [alpha_T, alpha_F, gamma_N, R_S, epsilon, A]
 * @param s 参数化变量数组（0~1）
 */
export function generateRawTrajectory(t, spiral, s) {
    const [alpha_T, alpha_F, gamma_N, R_S, epsilon, A] = spiral;
    const n = s.length;
    const x = new Float64Array(n);
    const y = new Float64Array(n);
    const z = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
        const si = s[i];
        const cosOm = Math.cos(OMEGA * si);
        const sinOm = Math.sin(OMEGA * si);
        const env = envelope(si);
        const pulse = A * Math.max(0, Math.sin(BETA * si)) * env;
        switch (t) {
            case 'INTJ':
                z[i] = si * L * (1 + epsilon) * FI_CLOSURE_BOOST;
                x[i] = Math.exp(gamma_N * si) * (1 - epsilon) * alpha_T * cosOm;
                y[i] = Math.exp(gamma_N * si) * (1 - epsilon) * sinOm;
                break;
            case 'ENTJ':
                z[i] = si * L * (1 - epsilon);
                x[i] = Math.exp(gamma_N * si) * (1 + epsilon) * alpha_T * cosOm;
                y[i] = Math.exp(gamma_N * si) * (1 + epsilon) * sinOm;
                break;
            case 'INFJ':
                z[i] = si * L * (1 + epsilon);
                x[i] = Math.exp(gamma_N * si) * (1 - epsilon) * sinOm;
                y[i] = Math.exp(gamma_N * si) * (1 - epsilon) * alpha_F * cosOm;
                break;
            case 'ENFJ':
                z[i] = si * L * (1 - epsilon);
                x[i] = Math.exp(gamma_N * si) * (1 + epsilon) * sinOm;
                y[i] = Math.exp(gamma_N * si) * (1 + epsilon) * alpha_F * cosOm;
                break;
            case 'ISTJ':
                z[i] = si * L * (1 + epsilon) * FI_CLOSURE_BOOST;
                x[i] = R_S * (1 - epsilon) * alpha_T * cosOm;
                y[i] = R_S * (1 - epsilon) * sinOm;
                break;
            case 'ESTJ':
                z[i] = si * L * (1 - epsilon);
                x[i] = R_S * (1 + epsilon) * alpha_T * cosOm;
                y[i] = R_S * (1 + epsilon) * sinOm;
                break;
            case 'ISFJ':
                z[i] = si * L * (1 + epsilon);
                x[i] = R_S * (1 - epsilon) * sinOm;
                y[i] = R_S * (1 - epsilon) * alpha_F * cosOm;
                break;
            case 'ESFJ':
                z[i] = si * L * (1 - epsilon);
                x[i] = R_S * (1 + epsilon) * sinOm;
                y[i] = R_S * (1 + epsilon) * alpha_F * cosOm;
                break;
            case 'INTP': {
                const rBall = env * (1 + gamma_N * si) * (1 - epsilon);
                x[i] = rBall * sinOm * alpha_F;
                y[i] = si * L * (1 + epsilon);
                z[i] = rBall * cosOm * alpha_T;
                break;
            }
            case 'ENTP': {
                const rBall = env * (1 + gamma_N * si) * (1 + epsilon);
                x[i] = rBall * sinOm * alpha_F;
                y[i] = si * L * (1 - epsilon);
                z[i] = rBall * cosOm * alpha_T;
                break;
            }
            case 'INFP': {
                const rBall = env * (1 + gamma_N * si) * (1 - epsilon);
                x[i] = si * L * (1 + epsilon);
                y[i] = rBall * sinOm * alpha_T;
                z[i] = rBall * cosOm * alpha_F;
                break;
            }
            case 'ENFP': {
                const rBall = env * (1 + gamma_N * si) * (1 + epsilon);
                x[i] = si * L * (1 - epsilon);
                y[i] = rBall * sinOm * alpha_T;
                z[i] = rBall * cosOm * alpha_F;
                break;
            }
            case 'ISTP': {
                const rBase = env * R_S * (1 - epsilon);
                const p = pulse * (1 - epsilon);
                x[i] = rBase * cosOm * alpha_F;
                y[i] = si * L * (1 + epsilon);
                z[i] = rBase * sinOm * alpha_T + p;
                break;
            }
            case 'ESTP': {
                const rBase = env * R_S * (1 + epsilon);
                const p = pulse * (1 + epsilon);
                x[i] = rBase * cosOm * alpha_F;
                y[i] = si * L * (1 - epsilon);
                z[i] = rBase * sinOm * alpha_T + p;
                break;
            }
            case 'ISFP': {
                const rBase = env * R_S * (1 - epsilon);
                const p = pulse * (1 - epsilon);
                // Se+Fi 爆发影响情感轴（X），脉冲加在 X 上，不影响 Z
                x[i] = si * L * (1 + epsilon) + p;
                y[i] = rBase * sinOm * alpha_T;
                z[i] = rBase * cosOm * alpha_F;
                break;
            }
            case 'ESFP': {
                const rBase = env * R_S * (1 + epsilon);
                const p = pulse * (1 + epsilon);
                x[i] = si * L * (1 - epsilon) + p;
                y[i] = rBase * sinOm * alpha_T;
                z[i] = rBase * cosOm * alpha_F;
                break;
            }
            default:
                break;
        }
    }
    return { x, y, z };
}
// ===== 体积计算（V = π · alpha_factor · R²积分 · k_IE · L）=====
/**
 * 计算指定类型的体积
 *
 * 理论依据：椭圆截面系数 alpha_factor 按 T/F 与 J/P 决定；
 * Fi 闭环加成只影响轨迹 Z 高度（投影极值），不参与体积计算。
 */
export function computeVolume(t, spiral) {
    const [alpha_T, alpha_F, gamma_N, R_S, epsilon, A] = spiral;
    const isT = t[2] === 'T';
    const isI = t[0] === 'I';
    const kIE = isI ? 1 + epsilon : 1 - epsilon;
    const kIEInv = isI ? 1 - epsilon : 1 + epsilon;
    let alphaFactor;
    if (isT)
        alphaFactor = t[3] === 'J' ? alpha_T : alpha_T * alpha_F;
    else
        alphaFactor = t[3] === 'J' ? alpha_F : alpha_T * alpha_F;
    const K_NJ = gamma_N > 0.001 ? (Math.exp(2 * gamma_N) - 1) / (2 * gamma_N) : 1.0;
    const K_SJ = R_S ** 2;
    const s = linspace(0, 1, VOL_POINTS);
    const ds = s[1] - s[0];
    let K_NP_I = 0;
    let K_NP_E = 0;
    let K_SP_I = 0;
    let K_SP_E = 0;
    for (let i = 0; i < VOL_POINTS; i += 1) {
        const si = s[i];
        const env = envelope(si);
        const sinBetaPos = Math.max(0, Math.sin(BETA * si));
        const rNpI = env * (1 + gamma_N * si) * (1 - epsilon);
        const rNpE = env * (1 + gamma_N * si) * (1 + epsilon);
        K_NP_I += rNpI * rNpI * ds;
        K_NP_E += rNpE * rNpE * ds;
        const rSpBaseI = env * R_S * (1 - epsilon);
        const rSpPulseI = A * sinBetaPos * env * (1 - epsilon);
        K_SP_I += rSpBaseI * (rSpBaseI * alpha_T + rSpPulseI) * ds;
        const rSpBaseE = env * R_S * (1 + epsilon);
        const rSpPulseE = A * sinBetaPos * env * (1 + epsilon);
        K_SP_E += rSpBaseE * (rSpBaseE * alpha_T + rSpPulseE) * ds;
    }
    if (t === 'INTJ' || t === 'ENTJ' || t === 'INFJ' || t === 'ENFJ') {
        return Math.PI * alphaFactor * kIEInv ** 2 * kIE * L * K_NJ;
    }
    if (t === 'ISTJ' || t === 'ESTJ' || t === 'ISFJ' || t === 'ESFJ') {
        return Math.PI * alphaFactor * kIEInv ** 2 * kIE * L * K_SJ;
    }
    if (t === 'INTP' || t === 'ENTP' || t === 'INFP' || t === 'ENFP') {
        return Math.PI * alphaFactor * (isI ? K_NP_I : K_NP_E) * kIE * L;
    }
    if (t === 'ISTP' || t === 'ESTP') {
        return Math.PI * alpha_F * (isI ? K_SP_I : K_SP_E) * kIE * L;
    }
    // ISFP / ESFP
    return Math.PI * alpha_T * (isI ? K_SP_I : K_SP_E) * kIE * L;
}
// ===== 三轴投影极值（旋转后轨迹的 max|·|）=====
/** 计算旋转后轨迹在 X/Y/Z 三轴上的投影极值 */
export function computeProjection(t, spiral, axis) {
    const s = linspace(0, 1, TRAJ_POINTS);
    const traj = generateRawTrajectory(t, spiral, s);
    const rot = rotationMatrix(originalMainAxis(t), axis);
    let mx = 0;
    let my = 0;
    let mz = 0;
    for (let i = 0; i < s.length; i += 1) {
        const p = applyMatrix(rot, [traj.x[i], traj.y[i], traj.z[i]]);
        if (Math.abs(p[0]) > mx)
            mx = Math.abs(p[0]);
        if (Math.abs(p[1]) > my)
            my = Math.abs(p[1]);
        if (Math.abs(p[2]) > mz)
            mz = Math.abs(p[2]);
    }
    return [mx, my, mz];
}
/** 努力值 E = L·(1±ε) + |v_感知,推进轴方向|·w_感知·L（公理 4 方案 C） */
export function computeEffort(t, spiral, thetas, weights) {
    const epsilon = spiral[4];
    const isI = t[0] === 'I';
    const base = L * (isI ? 1 + epsilon : 1 - epsilon);
    const { func, weightIndex } = getFirstPerception(t);
    const v = funcVec(func, t, thetas);
    const propIdx = propulsionAxisIdx(t);
    return base + Math.abs(v[propIdx]) * weights[weightIndex] * L;
}
/** 气质层（N/S + J/P） */
export function temperamentOf(t) {
    return `${t[1]}${t[3]}`;
}
// ===== 对外：单类型完整参数（带缓存）=====
const paramsCache = new Map();
/** 计算某类型的全部派生参数（结果按类型缓存，MVP 只需 16 次计算） */
export function computePersonParams(t) {
    const cached = paramsCache.get(t);
    if (cached)
        return cached;
    const axis = computeAxis(t, THETAS_RAD, WEIGHTS);
    const projection = computeProjection(t, SPIRAL, axis);
    const volume = computeVolume(t, SPIRAL);
    const effort = computeEffort(t, SPIRAL, THETAS_RAD, WEIGHTS);
    const efficiency = [projection[0] / effort, projection[1] / effort, projection[2] / effort];
    const result = {
        mbti: t,
        axis,
        axisAngleToZ: angleDeg(axis, [0, 0, 1]),
        projection,
        volume,
        effort,
        efficiency,
        propulsionAxis: propulsionAxisName(t),
        temperament: temperamentOf(t),
    };
    paramsCache.set(t, result);
    return result;
}
/** 16 型全部参数（顺序同 ALL_TYPES） */
export function computeAllParams() {
    return ALL_TYPES.map((t) => computePersonParams(t));
}
// ===== 亲和度（主轴夹角 + 因子重合经验规则）=====
/** MBTI 四因子相同个数（0~4） */
export function countSameFactors(a, b) {
    let same = 0;
    for (let i = 0; i < 4; i += 1)
        if (a[i] === b[i])
            same += 1;
    return same;
}
/** 因子重合结论：3 同=高互补，2 同=一般/适合当下属，≤1 同=不适合（xmind「个体分析·匹配」） */
export function verdictOfSameFactors(same) {
    if (same >= 3)
        return 'high';
    if (same === 2)
        return 'normal';
    return 'unsuitable';
}
/** 计算两类型的亲和度（主轴夹角为主，因子重合为辅） */
export function computeAffinity(a, b) {
    const angle = angleDeg(computePersonParams(a).axis, computePersonParams(b).axis);
    const sameFactors = countSameFactors(a, b);
    return {
        angleDeg: angle,
        score: 1 - angle / 180,
        sameFactors,
        verdict: verdictOfSameFactors(sameFactors),
    };
}
//# sourceMappingURL=formulas.js.map