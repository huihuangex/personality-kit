/**
 * 三维成就螺线 Plotly 布局（亮/暗主题）
 *
 * 纯函数、零 DOM 依赖：支持消费方按系统主题传入 dark，默认跟随 html.dark。
 */
export interface SpiralLayoutOptions {
  dark?: boolean;
}

export function baseLayout(options: SpiralLayoutOptions = {}): Record<string, unknown> {
  const root = typeof document !== 'undefined' ? document.documentElement : null;
  const dark = options.dark ?? root?.classList.contains('dark') ?? false;
  const bg = dark ? '#0d1117' : '#ffffff';
  const fontColor = dark ? '#e6edf3' : '#1e232b';
  const grid = dark ? '#2a3441' : '#e3e6ea';
  const zeroline = dark ? '#4a5766' : '#c3c9d1';
  const axis = {
    showgrid: true,
    gridcolor: grid,
    zerolinecolor: zeroline,
    zerolinewidth: 2,
    showbackground: true,
    backgroundcolor: dark ? '#0b0f16' : '#f5f6f8',
    nticks: 9,
  };
  return {
    paper_bgcolor: bg,
    plot_bgcolor: bg,
    font: { family: 'Microsoft YaHei, Segoe UI', color: fontColor },
    margin: { l: 0, r: 0, t: 10, b: 0 },
    legend: {
      bgcolor: dark ? 'rgba(22,27,34,.78)' : 'rgba(255,255,255,.85)',
      bordercolor: grid,
      borderwidth: 1,
      font: { size: 11 },
    },
    scene: {
      xaxis: { ...axis, title: { text: 'X 情感', font: { size: 12, color: '#8b98a9' } } },
      yaxis: { ...axis, title: { text: 'Y 逻辑', font: { size: 12, color: '#8b98a9' } } },
      zaxis: { ...axis, title: { text: 'Z 成就', font: { size: 12, color: '#8b98a9' } } },
      aspectmode: 'cube',
      camera: { eye: { x: 1.65, y: 1.5, z: 1.0 } },
    },
  };
}
