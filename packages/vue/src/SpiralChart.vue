<script setup lang="ts">
/**
 * 三维成就螺线壳（plotly.js 交互渲染，跨项目共用）
 *
 * 纯展示组件：只接 traces / overlay / 标题，不耦合业务 store 与路由；
 * plotly.js 体积大（~4.7MB），动态 import 懒加载，不进主包；
 * 卸载竞态：render 为异步流程，await 后复核 alive 标志，不向已 purge 的 DOM 写入。
 */
import { onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue';

import type { SpiralTrace } from '@huihuangex/personality-core';

import { baseLayout } from './layout';

const props = withDefaults(defineProps<{
  /** Plotly traces（由 packages/python/spiral_traces.py 生成） */
  traces: SpiralTrace[];
  title?: string;
  hint?: string;
  /** 非空时显示遮罩文案（未选中 / 计算中 / 错误），由宿主决定语义 */
  overlay?: string | null;
  /** 遮罩选择器类名（供宿主的 E2E 钩子复用） */
  overlayClass?: string;
  /** 显式指定暗色；不传则跟随 html.dark */
  dark?: boolean;
}>(), {
  title: '成就螺线（3D）',
  hint: '拖动旋转 · 滚轮缩放 · 悬停查看',
  overlay: null,
  overlayClass: 'pk-spiral__overlay',
  dark: undefined,
});

const plotEl = ref<HTMLDivElement | null>(null);
let Plotly: typeof import('plotly.js') | null = null;
let alive = false;

/** 确保渲染器就绪（懒加载一次） */
async function ensurePlotly(): Promise<void> {
  if (!Plotly) {
    const mod = await import('plotly.js/dist/plotly.min.js');
    Plotly = (mod as unknown as { default: typeof import('plotly.js') }).default;
  }
}

async function render(): Promise<void> {
  if (!plotEl.value || !alive) return;
  await ensurePlotly();
  if (!Plotly || !alive || !plotEl.value) return;
  await Plotly.react(
    plotEl.value,
    props.traces as never,
    baseLayout({ dark: props.dark }) as never,
    { displaylogo: false, responsive: true },
  );
}

watch(() => props.traces, () => void render());
watch(() => props.dark, () => void render());

const themeMq = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function onThemeChange(): void {
  void render();
}

let resizeObs: ResizeObserver | null = null;
onMounted(() => {
  alive = true;
  void render();
  if (typeof ResizeObserver !== 'undefined' && plotEl.value) {
    resizeObs = new ResizeObserver(() => {
      if (!alive || !plotEl.value || !Plotly) return;
      void Plotly.Plots.resize(plotEl.value);
    });
    resizeObs.observe(plotEl.value);
  }
  themeMq?.addEventListener('change', onThemeChange);
});
onUnmounted(() => {
  themeMq?.removeEventListener('change', onThemeChange);
});
onBeforeUnmount(() => {
  alive = false;
  resizeObs?.disconnect();
  if (plotEl.value && Plotly) void Plotly.purge(plotEl.value);
});
</script>

<template>
  <section class="pk-spiral" :class="{ 'pk-spiral--dark': dark }">
    <header class="pk-spiral__head">
      <span class="pk-spiral__title">{{ title }}</span>
      <span class="pk-spiral__hint">{{ hint }}</span>
    </header>
    <div class="pk-spiral__body">
      <div ref="plotEl" class="pk-spiral__plot"></div>
      <div v-if="overlay" :class="['pk-spiral__overlay', overlayClass]">{{ overlay }}</div>
    </div>
  </section>
</template>

<style scoped>
.pk-spiral {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  overflow: hidden;
  border: 1px solid var(--color-edge, #e3e6ea);
  border-radius: var(--radius-md, 8px);
  background: var(--color-panel, #ffffff);
  color: var(--color-ink, #1e232b);
}
.pk-spiral--dark {
  --color-panel: #0d1117;
  --color-edge: #2a3441;
  --color-ink: #e6edf3;
}
.pk-spiral__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-edge, #e3e6ea);
}
.pk-spiral__title { font-size: 15px; font-weight: 600; }
.pk-spiral__hint { font-size: 11px; opacity: 0.65; }
.pk-spiral__body { position: relative; flex: 1; min-height: 0; }
.pk-spiral__plot { width: 100%; height: 100%; }
.pk-spiral__overlay {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  text-align: center;
  font-size: 13px;
  pointer-events: none;
  background: color-mix(in srgb, var(--color-panel, #ffffff) 60%, transparent);
}
@media (max-width: 768px) {
  .pk-spiral { flex: none; height: 460px; }
}
</style>
