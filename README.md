# personality-kit

跨项目人格理论公共层：公式（v8e 冻结参数）+ 暴露量—稳健性配平模型 + 三维成就螺线数据与浏览器渲染壳。
参照 `canvas-kit` 的多包单仓模式，**Web 线与 Python 线各自发版**：

- Web 线：`v0.1.4` → `@huihuangex/personality-core`、`@huihuangex/personality-vue`
- Python 线：`py-v0.1.1` → `personality-kit-py`

## 包结构

```text
packages/
  core/    # 纯 TS、零框架依赖：人格公式 + 冻结常量 + 暴击配平模型 + 类型契约（与 Python 同源）
  vue/     # Vue 3 三维成就螺线壳 SpiralChart（props 驱动，宿主提供 plotly.js）
  python/  # common.py（唯一公式源）+ crit.py（暴击配平模型）+ data/optimized_params.txt（v8e）
           # + spiral_traces.py（单类型 JSON / 16 型叠加 / 独立交互 HTML）
```

## 暴击配平模型（暴露量—稳健性）

`critFor(mbti)` / `personality_kit.crit_for(mbti)` 由 MBTI 查表给出行动频率 `f` 与对象广度 `b`，
导出暴露量 `n = f·b·T·ρ`、预算守恒 `2c + d = B` 下的风险调整最优暴击率 `c*` 与暴击伤害 `d*`、
成就期望、稳定性及配平建议（`rate` / `balanced` / `damage`）。两端 v1 参数与 16 型结果由跨语言 golden 对齐。

## 消费方式

Web：

```json
"@huihuangex/personality-core": "github:huihuangex/personality-kit#v0.1.3&path:/packages/core",
"@huihuangex/personality-vue": "github:huihuangex/personality-kit#v0.1.3&path:/packages/vue"
```

宿主入口需引入一次样式：`@huihuangex/personality-vue/style.css`。

Python（`requirements.txt`）：

```text
personality-kit-py @ git+ssh://git@github.com/huihuangex/personality-kit.git@py-v0.1.0#subdirectory=packages/python
```

> 无 GitHub SSH 密钥的环境可把 `git+ssh://git@github.com/` 换成 `git+https://github.com/`。

单文件离线交互 HTML（需额外安装 `plotly`）：

```bash
python -m personality_kit.spiral_traces --all --html output/picture/spiral_3d.html
```

`packages/core`、`packages/vue` 的 `dist` 产物随仓库提交，供 Git 子目录依赖直接解析；改源码后先 `pnpm build` 再提交。

## 使用项目

| 项目 | 使用包 | 用途 |
| --- | --- | --- |
| `node-web-关系网系统` | `@huihuangex/personality-core`、`@huihuangex/personality-vue`、`personality-kit-py` | 参数面板 / 相性分析 / 成就螺线 |
| `py-web-人格理论` | `personality-kit-py` | 参数优化 / 三维轨迹 / 浏览器交互图 |

## 命令

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build

$env:PYTHONPATH = "packages/python"
python -m pytest packages/python/tests -q
```

## 一致性保证

- `packages/core/tests/golden.test.ts` 与 `packages/python/tests/test_golden.py` 使用同一份 v8e 基准（16 型主轴三轴值、体积、8 功能方向向量，容差 1e-3）。
- `packages/python/personality_kit/common.py` 是公式唯一源，上游项目与消费方均不得本地修改。
- 公式变更流程：在 kit 修改 → 跨语言 golden 全绿 → 分别打 `vX.Y.Z` 与 `py-vX.Y.Z` → 消费方各 bump 一行依赖号。
