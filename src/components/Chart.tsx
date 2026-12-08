import { x } from '../lib/i18n'
export interface Series { points: { x: number; y: number; title?: string }[]; color?: string; label?: string }
/** Простой линейный график без внешних библиотек. По умолчанию шкала 0–100; max задаёт свою верхнюю границу. */
export function LineChart({ points, series, target, height = 180, label, max = 100 }: { points?: { x: number; y: number; title?: string }[]; series?: Series[]; target?: number; height?: number; label?: string; max?: number }) {
  const all: Series[] = series ?? [{ points: points ?? [] }]
  const n = Math.max(0, ...all.map((s) => s.points.length))
  if (n === 0) return <div className="py-6 text-center text-sm text-muted">{x('Нет данных для графика')}</div>
  const W = 600, H = height, P = 28
  const px = (i: number) => P + (n === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (n - 1))
  const y = (v: number) => H - P - (Math.max(0, Math.min(max, v)) / max) * (H - 2 * P)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(k * max))
  const colors = ['#0ea5e9', '#22c55e', '#f97316']
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label ?? x('График результатов')}>
        {ticks.map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={2} y={y(v) + 4} fontSize={10} fill="var(--muted)">{v}</text></g>)}
        {target != null && <line x1={P} x2={W - P} y1={y(target)} y2={y(target)} stroke="#f59e0b" strokeDasharray="5 4" />}
        {all.map((s, k) => {
          const c = s.color ?? colors[k % colors.length]
          const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${px(i)},${y(p.y)}`).join(' ')
          return <g key={k}><path d={d} fill="none" stroke={c} strokeWidth={2.5} />{s.points.map((p, i) => <circle key={i} cx={px(i)} cy={y(p.y)} r={3.5} fill={c}><title>{p.title ?? String(p.y)}</title></circle>)}</g>
        })}
      </svg>
      {all.some((s) => s.label) && <div className="flex flex-wrap justify-center gap-3 text-xs text-muted">{all.map((s, k) => s.label && <span key={k}><span className="mr-1 inline-block h-2 w-3 rounded" style={{ background: s.color ?? colors[k % colors.length] }} />{s.label}</span>)}</div>}
    </div>
  )
}
