/**
 * 三维成就螺线 Plotly 布局（亮/暗主题）
 *
 * 纯函数、零 DOM 依赖：支持消费方按系统主题传入 dark，默认跟随 html.dark。
 */
export interface SpiralLayoutOptions {
    dark?: boolean;
}
export declare function baseLayout(options?: SpiralLayoutOptions): Record<string, unknown>;
//# sourceMappingURL=layout.d.ts.map