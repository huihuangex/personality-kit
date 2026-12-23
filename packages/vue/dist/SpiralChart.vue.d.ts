import type { SpiralTrace } from '@huihuangex/personality-core';
type __VLS_Props = {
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
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {
    dark: boolean;
    title: string;
    hint: string;
    overlay: string | null;
    overlayClass: string;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
//# sourceMappingURL=SpiralChart.vue.d.ts.map