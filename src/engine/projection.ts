export const tileW = 32
export const tileH = 16
export function project(gx: number, gy: number): { x: number; y: number } {
  return { x: (gx - gy) * tileW, y: (gx + gy) * tileH }
}
