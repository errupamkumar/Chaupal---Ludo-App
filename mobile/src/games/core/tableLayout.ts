/**
 * Layout rules shared by the Ludo and Snakes tables. The app is locked to portrait, but a window
 * can still be wider than tall: split screen, freeform windows and some tablets. Then the board
 * keeps a full square on the left and everything else moves to a side panel.
 */

/** True when the window is wider than tall and the side-by-side layout should be used. */
export function isWideWindow(width: number, height: number): boolean {
  return width > height;
}

/** Width of the side panel in the side-by-side layout: 38 % of the window, 260–380 dp. */
export function sidePanelWidth(windowWidth: number): number {
  return Math.round(Math.min(380, Math.max(260, windowWidth * 0.38)));
}
