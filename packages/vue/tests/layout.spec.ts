import { describe, expect, it } from 'vitest';

import { baseLayout } from '../src/layout';

describe('baseLayout', () => {
  it('暗色主题使用深色画板', () => {
    const layout = baseLayout({ dark: true }) as { paper_bgcolor: string; scene: { xaxis: { gridcolor: string } } };
    expect(layout.paper_bgcolor).toBe('#0d1117');
    expect(layout.scene.xaxis.gridcolor).toBe('#2a3441');
  });

  it('亮色主题使用白色画板', () => {
    const layout = baseLayout({ dark: false }) as { paper_bgcolor: string };
    expect(layout.paper_bgcolor).toBe('#ffffff');
  });
});
