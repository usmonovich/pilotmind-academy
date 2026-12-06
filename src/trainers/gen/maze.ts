import type { Rng } from '../../lib/rng'
export type Pt = [number, number]
export const MAZE_W = 800, MAZE_H = 480
/** Ломаный коридор слева направо: x строго растёт, поэтому участки не пересекаются. */
export function genMaze(rng: Rng, width = 56): { pts: Pt[]; width: number } {
  const pts: Pt[] = [[30, rng.int(60, MAZE_H - 60)]]
  let x = 30
  while (x < MAZE_W - 180) { // шаг ≤ 140, значит последняя вершина левее финиша (MAZE_W − 30)
    x += rng.int(80, 140)
    pts.push([x, rng.int(50, MAZE_H - 50)])
  }
  pts.push([MAZE_W - 30, pts[pts.length - 1][1]])
  return { pts, width }
}
export function distToSeg(p: Pt, a: Pt, b: Pt) {
  const [px, py] = p, [ax, ay] = a, [bx, by] = b
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}
export const distToPath = (p: Pt, pts: Pt[]) => Math.min(...pts.slice(1).map((b, i) => distToSeg(p, pts[i], b)))
/** Касается ли квадрат со стороной s стенки коридора. */
export function touchesWall(c: Pt, s: number, pts: Pt[], width: number) {
  const h = s / 2
  const corners: Pt[] = [[c[0] - h, c[1] - h], [c[0] + h, c[1] - h], [c[0] - h, c[1] + h], [c[0] + h, c[1] + h]]
  return corners.some((q) => distToPath(q, pts) > width / 2)
}
