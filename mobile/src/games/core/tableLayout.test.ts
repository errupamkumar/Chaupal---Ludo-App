import { isWideWindow, sidePanelWidth } from './tableLayout';

describe('P0-5 table layout', () => {
  it('uses the side-by-side layout only when the window is wider than tall', () => {
    expect(isWideWindow(360, 640)).toBe(false); // phone, portrait
    expect(isWideWindow(800, 1280)).toBe(false); // tablet, portrait
    expect(isWideWindow(640, 360)).toBe(true); // phone window in split screen
    expect(isWideWindow(1280, 800)).toBe(true); // tablet held sideways
    expect(isWideWindow(500, 500)).toBe(false); // square: the tall layout still fits
  });

  it('keeps the side panel between 260 and 380 dp and leaves the board the rest', () => {
    expect(sidePanelWidth(480)).toBe(260);
    expect(sidePanelWidth(800)).toBe(304);
    expect(sidePanelWidth(1280)).toBe(380);
    for (const width of [480, 640, 800, 1024, 1280]) {
      const board = width - sidePanelWidth(width);
      expect(board).toBeGreaterThanOrEqual(width * 0.45);
    }
  });
});
