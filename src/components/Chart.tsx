import { x } from '../lib/i18n'
/** Простой линейный график без внешних библиотек. */
export function LineChart({ points, target, height = 180, label }: { points: { x: number; y: number; title?: string }[]; target?: number; height?: number; label?: string }) {
  if (points.length === 0) return <div className="py-6 text-center text-sm text-muted">{x('Нет данных для графика')}</div>
  const W = 600, H = height, P = 28
  const xs = points.map((_, i) => P + (points.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (points.length - 1)))
  const y = (v: number) => H - P - (Math.max(0, Math.min(100, v)) / 100) * (H - 2 * P)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs[i]},${y(p.y)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label ?? x('График результатов')}>
      {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={4} y={y(v) + 4} fontSize={10} fill="var(--muted)">{v}</text></g>)}
      {target != null && <line x1={P} x2={W - P} y1={y(target)} y2={y(target)} stroke="#f59e0b" strokeDasharray="5 4" />}
      <path d={d} fill="none" stroke="#0ea5e9" strokeWidth={2.5} />
      {points.map((p, i) => <circle key={i} cx={xs[i]} cy={y(p.y)} r={3.5} fill="#0ea5e9"><title>{p.title ?? `${p.y}%`}</title></circle>)}
    </svg>
  )
}
