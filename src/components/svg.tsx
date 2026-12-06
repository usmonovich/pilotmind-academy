import type { Cell, Fig, Gauge, View } from '../trainers/gen'
import { DIRS, gaugeLabel } from '../trainers/gen'

const INK = 'var(--stim-ink)'
const PAPER = 'var(--stim-paper)'

/* Компас: окружность, одна подписанная метка и стрелка-диаметр */
export function CompassSvg({ labelDir, labelAngle, arrowAngle, size = 220 }: { labelDir: number; labelAngle: number; arrowAngle: number; size?: number }) {
  const c = 100, r = 52
  const pt = (deg: number, rr: number) => [c + rr * Math.sin((deg * Math.PI) / 180), c - rr * Math.cos((deg * Math.PI) / 180)]
  const [tx1, ty1] = pt(labelAngle, r - 7), [tx2, ty2] = pt(labelAngle, r + 7)
  const [lx, ly] = pt(labelAngle, r + 24)
  const [hx, hy] = pt(arrowAngle, r - 2), [bx, by] = pt(arrowAngle + 180, r - 2)
  const head = (deg: number) => {
    const [px, py] = pt(arrowAngle, r - 2)
    const a = ((arrowAngle + 180 + deg) * Math.PI) / 180
    return `${px + 13 * Math.sin(a)},${py - 13 * Math.cos(a)}`
  }
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Компас" style={{ background: PAPER, borderRadius: 12 }}>
      <circle cx={c} cy={c} r={r} fill="none" stroke={INK} strokeWidth={3} />
      <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} stroke={INK} strokeWidth={4} />
      <text x={lx} y={ly + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={INK}>{DIRS[labelDir]}</text>
      <line x1={bx} y1={by} x2={hx} y2={hy} stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <polygon points={`${hx},${hy} ${head(-22)} ${head(22)}`} fill={INK} />
    </svg>
  )
}

/* Стрелочный прибор со шкалой −10…+10 делений */
export function GaugeSvg({ g, width = 150, highlight }: { g: Gauge; width?: number; highlight?: boolean }) {
  const W = 200, H = 130, x0 = 20, x1 = 180, y = 34, step = (x1 - x0) / 20, cx = 100, py = 112
  const ticks = []
  for (let i = -10; i <= 10; i++) {
    const x = cx + i * step
    const len = i % 5 === 0 ? 14 : 7
    ticks.push(<line key={i} x1={x} y1={y} x2={x} y2={y + len} stroke={INK} strokeWidth={i === 0 ? 2 : 1.2} />)
  }
  const lx = cx + g.labelSide * g.labelTick * step
  const tipX = cx + g.pointerTick * step
  const ang = Math.atan2(y + 10 - py, tipX - cx)
  const len = Math.hypot(tipX - cx, y + 10 - py)
  const ex = cx + Math.cos(ang) * (len - 4), ey = py + Math.sin(ang) * (len - 4)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={width} role="img" aria-label="Прибор" style={{ background: PAPER, borderRadius: 8, outline: highlight ? '3px solid #0ea5e9' : undefined }}>
      <rect x={6} y={6} width={W - 12} height={H - 12} rx={6} fill="none" stroke={INK} strokeOpacity={0.35} />
      <line x1={x0} y1={y} x2={x1} y2={y} stroke={INK} strokeWidth={1.2} />
      {ticks}
      <text x={cx} y={y - 8} textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>0</text>
      <text x={lx} y={y - 8} textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>{String(gaugeLabel(g)).replace('.', ',')}</text>
      <line x1={cx} y1={py} x2={ex} y2={ey} stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      <circle cx={cx} cy={py} r={4} fill={INK} />
    </svg>
  )
}

/* Схема задания «Шкалы»: 3×3 кружка и линия через выбранные приборы */
export function GaugeLineIcon({ cells, reversed, size = 96 }: { cells: number[]; reversed?: boolean; size?: number }) {
  const pos = (i: number) => [20 + (i % 3) * 30, 20 + Math.floor(i / 3) * 30]
  const seq = reversed ? [...cells].reverse() : cells
  const [sx, sy] = pos(seq[0]), [ex, ey] = pos(seq[seq.length - 1])
  const dx = ex - sx, dy = ey - sy, l = Math.hypot(dx, dy)
  const ux = dx / l, uy = dy / l
  const ax = ex + ux * 10, ay = ey + uy * 10
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ background: PAPER, borderRadius: 8 }} role="img" aria-label="Схема приборов">
      {Array.from({ length: 9 }, (_, i) => { const [x, y] = pos(i); return <circle key={i} cx={x} cy={y} r={11} fill="none" stroke={INK} strokeWidth={1.5} strokeOpacity={cells.includes(i) ? 1 : 0.45} /> })}
      <line x1={sx - ux * 10} y1={sy - uy * 10} x2={ax} y2={ay} stroke={INK} strokeWidth={2.5} />
      <polygon points={`${ax},${ay} ${ax - ux * 8 - uy * 5},${ay - uy * 8 + ux * 5} ${ax - ux * 8 + uy * 5},${ay - uy * 8 - ux * 5}`} fill={INK} />
    </svg>
  )
}

/* Авиагоризонт. western — «вид с самолёта на землю» (движется горизонт); ground — «вид с земли на самолёт» (кренится силуэт). */
export function AttitudeSvg({ pitchDeg, bankDeg, style = 'western', size = 240 }: { pitchDeg: number; bankDeg: number; style?: 'western' | 'ground'; size?: number }) {
  const px = 3 // пикселей на градус тангажа
  const id = `clip${Math.round(pitchDeg * 10)}${bankDeg}${style}`
  const horizonRot = style === 'western' ? -bankDeg : 0
  const planeRot = style === 'western' ? 0 : bankDeg
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Авиагоризонт">
      <defs><clipPath id={id}><circle cx={100} cy={100} r={86} /></clipPath></defs>
      <circle cx={100} cy={100} r={96} fill="#1f2937" />
      <g clipPath={`url(#${id})`}>
        <g transform={`rotate(${horizonRot} 100 100) translate(0 ${pitchDeg * px})`}>
          <rect x={-200} y={-300} width={600} height={400} fill="#38bdf8" />
          <rect x={-200} y={100} width={600} height={400} fill="#a16207" />
          <line x1={-200} y1={100} x2={400} y2={100} stroke="#fff" strokeWidth={2} />
          {[-20, -10, 10, 20].map((d) => (
            <g key={d}>
              <line x1={100 - (Math.abs(d) === 10 ? 18 : 28)} x2={100 + (Math.abs(d) === 10 ? 18 : 28)} y1={100 - d * px} y2={100 - d * px} stroke="#fff" strokeWidth={1.5} />
              <text x={100 + 34} y={100 - d * px + 4} fontSize={9} fill="#fff">{Math.abs(d)}</text>
            </g>
          ))}
        </g>
      </g>
      <g transform={`rotate(${planeRot} 100 100)`}>
        <path d="M52 100 H84 L92 108 L100 100 L108 108 L116 100 H148" fill="none" stroke="#facc15" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={100} cy={100} r={3} fill="#facc15" />
      </g>
      <path d="M100 8 l-6 -6 h12 z" fill="#fff" transform="translate(0 6)" />
    </svg>
  )
}

/* Значок положения ВС для кнопки ответа: вид сзади (крен) + стрелка тангажа */
export function AircraftIcon({ pitch, bank, size = 56 }: { pitch: number; bank: number; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <g transform={`rotate(${bank * 25} 32 36)`}>
        <line x1={8} y1={36} x2={56} y2={36} stroke="currentColor" strokeWidth={4} strokeLinecap="round" />
        <circle cx={32} cy={36} r={6} fill="currentColor" />
        <line x1={32} y1={30} x2={32} y2={22} stroke="currentColor" strokeWidth={3} />
      </g>
      {pitch !== 0 && <path d={pitch > 0 ? 'M32 4 l-7 9 h14 z' : 'M32 62 l-7 -9 h14 z'} fill="#0ea5e9" />}
      {pitch === 0 && <line x1={22} y1={10} x2={42} y2={10} stroke="#0ea5e9" strokeWidth={3} />}
    </svg>
  )
}

/* Часы без цифр, с часовыми рисками; mirror — зеркальное изображение */
export function ClockSvg({ h, m, mirror = false, size = 220, numbers = false }: { h: number; m: number; mirror?: boolean; size?: number; numbers?: boolean }) {
  const ha = ((h % 12) * 30 + m / 2), ma = m * 6
  const hand = (a: number, l: number, w: number) => <line x1={100} y1={100} x2={100 + l * Math.sin((a * Math.PI) / 180)} y2={100 - l * Math.cos((a * Math.PI) / 180)} stroke={INK} strokeWidth={w} strokeLinecap="round" />
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label="Часы" style={{ background: PAPER, borderRadius: 12 }}>
      <g transform={mirror ? 'translate(200 0) scale(-1 1)' : undefined}>
        <circle cx={100} cy={100} r={88} fill="none" stroke={INK} strokeWidth={3} />
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i * 6 * Math.PI) / 180, big = i % 5 === 0
          return <line key={i} x1={100 + (big ? 72 : 80) * Math.sin(a)} y1={100 - (big ? 72 : 80) * Math.cos(a)} x2={100 + 86 * Math.sin(a)} y2={100 - 86 * Math.cos(a)} stroke={INK} strokeWidth={i % 15 === 0 ? 4 : big ? 2.5 : 1} />
        })}
        {numbers && [12, 3, 6, 9].map((n) => { const a = (n * 30 * Math.PI) / 180; return <text key={n} x={100 + 58 * Math.sin(a)} y={106 - 58 * Math.cos(a)} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>{n}</text> })}
        {hand(ha, 48, 6)}
        {hand(ma, 72, 3.5)}
        <circle cx={100} cy={100} r={5} fill={INK} />
      </g>
    </svg>
  )
}

/* Символы граней куба (все симметричны при повороте на 90°) */
export function FaceSymbol({ s, x = 0, y = 0, k = 1 }: { s: number; x?: number; y?: number; k?: number }) {
  const c = { stroke: INK, strokeWidth: 3 / k, fill: 'none' }
  const g = [
    <circle cx={0} cy={0} r={9} fill={INK} />,
    <rect x={-8} y={-8} width={16} height={16} fill={INK} />,
    <path d="M0 -11 V11 M-11 0 H11" {...c} strokeWidth={4} />,
    <path d="M-9 -9 L9 9 M9 -9 L-9 9" {...c} strokeWidth={4} />,
    <circle cx={0} cy={0} r={9} {...c} />,
    <g fill={INK}>{[[-6, -6], [6, -6], [-6, 6], [6, 6]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={3.5} />)}</g>,
    <rect x={-9} y={-9} width={18} height={18} {...c} />,
    <path d="M0 -11 L11 0 L0 11 L-11 0 Z" fill={INK} />,
  ][s]
  return <g transform={`translate(${x} ${y}) scale(${k})`}>{g}</g>
}

/* Развёртка «крест»: верх над фронтом, ряд Л Ф П Т, низ под фронтом */
export function CubeNetSvg({ symbols, size = 220 }: { symbols: number[]; size?: number }) {
  const S = 40
  // грань -> (столбец, строка)
  const place: Record<number, [number, number]> = { 0: [1, 0], 4: [0, 1], 2: [1, 1], 5: [2, 1], 3: [3, 1], 1: [1, 2] }
  return (
    <svg viewBox={`0 0 ${S * 4 + 4} ${S * 3 + 4}`} width={size} role="img" aria-label="Развёртка куба" style={{ background: PAPER, borderRadius: 8 }}>
      {Object.entries(place).map(([f, [cx, cy]]) => (
        <g key={f}>
          <rect x={2 + cx * S} y={2 + cy * S} width={S} height={S} fill="none" stroke={INK} strokeWidth={1.5} />
          <FaceSymbol s={symbols[Number(f)]} x={2 + cx * S + S / 2} y={2 + cy * S + S / 2} k={0.9} />
        </g>
      ))}
    </svg>
  )
}

/* Изометрический вид угла куба: верх, левая (фронт), правая грани */
export function CubeViewSvg({ view, symbols, size = 110 }: { view: View; symbols: number[]; size?: number }) {
  const s = 44
  const c30 = Math.cos(Math.PI / 6) * s, h = s / 2
  const O = [60, 63]
  const top = `${O[0]},${O[1]} ${O[0] - c30},${O[1] - h} ${O[0]},${O[1] - s} ${O[0] + c30},${O[1] - h}`
  const left = `${O[0]},${O[1]} ${O[0] - c30},${O[1] - h} ${O[0] - c30},${O[1] - h + s} ${O[0]},${O[1] + s}`
  const right = `${O[0]},${O[1]} ${O[0] + c30},${O[1] - h} ${O[0] + c30},${O[1] - h + s} ${O[0]},${O[1] + s}`
  const unit = 1 / 40
  // аффинные преобразования квадрата грани [-20..20] в параллелограмм
  const mTop = `matrix(${c30 * unit} ${h * unit} ${-c30 * unit} ${h * unit} ${O[0]} ${O[1] - h})`
  const mLeft = `matrix(${c30 * unit} ${h * unit} 0 ${s * unit} ${O[0] - c30 / 2} ${O[1] - h / 2 + s / 2})`
  const mRight = `matrix(${c30 * unit} ${-h * unit} 0 ${s * unit} ${O[0] + c30 / 2} ${O[1] - h / 2 + s / 2})`
  return (
    <svg viewBox="0 0 120 120" width={size} role="img" aria-label="Куб" style={{ background: PAPER, borderRadius: 8 }}>
      <polygon points={top} fill="none" stroke={INK} strokeWidth={2} />
      <polygon points={left} fill="none" stroke={INK} strokeWidth={1.5} />
      <polygon points={right} fill="none" stroke={INK} strokeWidth={1.5} />
      <g transform={mTop}><FaceSymbol s={symbols[view[0]]} k={1.3} /></g>
      <g transform={mLeft}><FaceSymbol s={symbols[view[1]]} k={1.3} /></g>
      <g transform={mRight}><FaceSymbol s={symbols[view[2]]} k={1.3} /></g>
    </svg>
  )
}

/* Асимметричный «флажок» для мысленного вращения */
const FLAG_PATHS = [
  'M-4 -40 V40 M-4 -40 H34 L24 -26 L34 -12 H-4 M-4 -12 H12',
  'M-4 -40 V40 M-4 -40 H30 V-14 H8 V-26 H-4 M-4 20 H16',
  'M-4 -40 V40 M-4 -40 L34 -26 L-4 -12 M-4 2 H22 V14 H-4',
  'M-4 -40 V40 M-4 -40 H26 L34 -30 L26 -20 H-4 M10 40 H-4 M-4 -4 L14 6',
]
export function FlagSvg({ angle, mirrored, variant, size = 140 }: { angle: number; mirrored: boolean; variant: number; size?: number }) {
  return (
    <svg viewBox="-60 -60 120 120" width={size} height={size} role="img" aria-label="Флажок" style={{ background: PAPER, borderRadius: 8 }}>
      <g transform={`rotate(${angle}) scale(${mirrored ? -1 : 1} 1)`}>
        <path d={FLAG_PATHS[variant]} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={-4} cy={40} r={5} fill={INK} />
      </g>
    </svg>
  )
}

export function PolySvg({ cells, size = 100, hole = false }: { cells: Cell[]; size?: number; hole?: boolean }) {
  const w = Math.max(...cells.map((c) => c[0])) + 1, h = Math.max(...cells.map((c) => c[1])) + 1
  const n = Math.max(w, h) + (hole ? 2 : 0)
  const off = hole ? 1 : 0
  const ox = (n - w) / 2 - off, oy = (n - h) / 2 - off
  return (
    <svg viewBox={`0 0 ${n * 10} ${n * 10}`} width={size} height={size} role="img" aria-label={hole ? 'Вырез' : 'Фигура'} style={{ background: hole ? '#64748b' : PAPER, borderRadius: 8 }}>
      {cells.map(([x, y], i) => (
        <rect key={i} x={(x + ox + off) * 10} y={(y + oy + off) * 10} width={10} height={10} fill={hole ? PAPER : INK} stroke={hole ? PAPER : INK} strokeWidth={0.5} />
      ))}
    </svg>
  )
}

/* Фигура матрицы: форма × количество × заливка */
export function MatrixFigSvg({ f, size = 70 }: { f: Fig; size?: number }) {
  const fill = f.fill === 0 ? 'none' : f.fill === 1 ? 'url(#hatch)' : INK
  const one = (cx: number, cy: number, k: number) => {
    const r = 11 * k
    const p = { fill, stroke: INK, strokeWidth: 2 }
    switch (f.shape) {
      case 0: return <circle cx={cx} cy={cy} r={r} {...p} />
      case 1: return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} {...p} />
      case 2: return <polygon points={`${cx},${cy - r} ${cx + r},${cy + r} ${cx - r},${cy + r}`} {...p} />
      case 3: return <polygon points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`} {...p} />
      default: return <polygon points={Array.from({ length: 6 }, (_, i) => `${cx + r * Math.cos((i * Math.PI) / 3)},${cy + r * Math.sin((i * Math.PI) / 3)}`).join(' ')} {...p} />
    }
  }
  const pos = f.count === 1 ? [[40, 40]] : f.count === 2 ? [[24, 40], [56, 40]] : [[40, 22], [22, 56], [58, 56]]
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} style={{ background: PAPER, borderRadius: 6 }} role="img" aria-label="Фигура">
      <defs><pattern id="hatch" width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1={0} y1={0} x2={0} y2={5} stroke={INK} strokeWidth={2} /></pattern></defs>
      {pos.map(([x, y], i) => <g key={i}>{one(x, y, f.count === 1 ? 1.4 : 1)}</g>)}
    </svg>
  )
}

/* Кольцо Ландольта: разрыв в одном из 8 направлений (0 = вверх, по часовой) */
export function LandoltRing({ dir, size = 40 }: { dir: number; size?: number }) {
  return (
    <svg viewBox="-20 -20 40 40" width={size} height={size} aria-hidden>
      <g transform={`rotate(${dir * 45})`}>
        <circle r={12.5} fill="none" stroke={INK} strokeWidth={5} />
        <rect x={-2.6} y={-19} width={5.2} height={10} fill={PAPER} />
      </g>
    </svg>
  )
}
