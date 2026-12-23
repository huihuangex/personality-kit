/**
 * personality-kit 核心入口（纯 TS，零框架依赖）
 *
 * 唯一公式源：与 packages/python/common.py 同源（v8e 冻结参数），
 * 由跨语言 golden 测试逐位校验。消费方只从本入口导入，不深入内部实现。
 */
export * from './constants.js';
export * from './crit.js';
export { computeAffinity, computeAllParams, computeAxis, computeEffort, computePersonParams, computeProjection, computeVolume, countSameFactors, envelope, funcVec, generateRawTrajectory, getFirstPerception, originalMainAxis, propulsionAxisIdx, propulsionAxisName, temperamentOf, verdictOfSameFactors, } from './formulas.js';
//# sourceMappingURL=index.js.map