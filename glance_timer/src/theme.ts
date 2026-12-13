/** Tokens 自 preview/feature/style-bridge.md。镜上单绿；半透明档预乘到黑底（State 颜色不支持 alpha）。 */
export const G = {
  w: 540,
  h: 220,
  padX: 16,
  padY: 12,
  green: 0x44ff66, // 100%
  green40: 0x1b6629, // 40% on black
  green20: 0x0e3314, // 20% on black
  black: 0x000000,
  primary: 32,
  meta: 18,
  small: 16,
} as const;

export const P = {
  bg: 0x000000,
  surface: 0x1c1c1e,
  text1: 0xffffff,
  text3: 0x8a8a8e,
  accent: 0x02a97b,
  warn: 0xff9f0a,
} as const;
