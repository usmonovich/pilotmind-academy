/* ═════ Тренажёры способностей: оперативная память (n-back), мысленное вращение, ориентация, решения при дефиците времени,
 *       устойчивость внимания при помехах (CPT), двойная задача. Все задания оригинальные и генерируются заново. ═════ */
import { useEffect, useRef, useState } from 'react'
import { Btn, RunBar } from '../components/ui'
import { useKey, useTimer } from '../lib/hooks'
import { x as tx } from '../lib/i18n'
import { createRng } from '../lib/rng'
import { mean, num, sd, useGen } from './common'
import { DECISION_RULES, genCpt, genDecision, genDualDigits, genNback, genOrientation, genRotation, rtSlope, SECTORS4, SECTORS8, signalScore, type Cell, type Sector } from './gen/abilities'
import { beep } from './reactionTrainers'
import { rateByScore, type Outcome, type SettingDef, type TrainerDef } from './types'

export const levelSetting = (max = 3): SettingDef => ({ key: 'level', label: { ru: 'Уровень сложности', uz: 'Murakkablik darajasi', en: 'Difficulty level' }, type: 'number', min: 1, max, step: 1, default: 1 })
const lvl = (c: Record<string, unknown>) => Math.max(1, Math.min(3, num(c as never, 'level', 1)))
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

/** Поток стимулов с фиксированным интервалом: ответ «цель» засчитывается для текущего стимула. */
function useStream(count: number, isiMs: number, onEnd: () => void) {
  const [i, setI] = useState(-1)
  const end = useRef(onEnd); end.current = onEnd
  useEffect(() => {
    if (i >= count) { end.current(); return }
    const t = setTimeout(() => setI((v) => v + 1), i < 0 ? 800 : isiMs)
    return () => clearTimeout(t)
  }, [i, count, isiMs])
  return i
}

/* ═════ 8. Оперативная память: n-back ═════ */
function NbackRun({ n, count, isi, seed, onFinish }: { n: number; count: number; isi: number; seed: number; onFinish: (o: Outcome) => void }) {
  const seq = useGen(seed, (r) => genNback(r, n, count))
  const resp = useRef<Map<number, number>>(new Map())
  const shownAt = useRef(0)
  const timer = useTimer(null)
  const [flash, setFlash] = useState<boolean | null>(null)
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    const targets = seq.filter((s) => s.target).length, non = seq.length - targets
    let hits = 0, fa = 0
    const rts: number[] = []
    resp.current.forEach((rt, k) => { if (seq[k].target) { hits++; rts.push(rt) } else fa++ })
    const sc = signalScore(hits, targets, fa, non)
    onFinish({ durationMs: timer.getElapsed(), total: seq.length, correct: hits + (non - fa), wrong: fa, missed: targets - hits, accuracy: (hits + non - fa) / seq.length,
      score: Math.round(sc * 100), metrics: { n, hitRate: pct(hits, targets), faRate: pct(fa, non), meanRtMs: Math.round(mean(rts)) },
      details: seq.map((s, k) => ({ label: `${k + 1}: ${s.letter}`, given: resp.current.has(k) ? tx('нажато') : '—', expected: s.target ? tx('цель') : '', ok: resp.current.has(k) === s.target })) })
  }
  const i = useStream(seq.length, isi, finish)
  useEffect(() => { shownAt.current = performance.now(); setFlash(null) }, [i])
  const press = () => {
    if (i < 0 || i >= seq.length || resp.current.has(i)) return
    resp.current.set(i, performance.now() - shownAt.current)
    setFlash(seq[i].target)
  }
  useKey((e) => { if (e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'm') { e.preventDefault(); press() } }, [i])
  const visible = i >= 0 && i < seq.length
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.max(0, Math.min(i + 1, seq.length))}/${seq.length}`} />
      <div className="flex flex-col items-center gap-4">
        <div className="text-sm text-muted">{tx('Нажмите, если буква совпадает с буквой {0} шаг(а) назад', n)}</div>
        <div className={`grid h-48 w-48 place-items-center rounded-3xl border-4 text-8xl font-black ${flash === true ? 'border-emerald-500' : flash === false ? 'border-rose-500' : 'border-line'}`} style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }} data-testid="nback-letter">
          {visible ? <NbackLetter key={i} letter={seq[i].letter} ms={Math.min(1000, isi - 300)} /> : ''}
        </div>
        <Btn className="w-full max-w-sm !py-5 text-xl" onPointerDown={press} data-testid="nback-match">{tx('Совпадает')} <span className="text-sm opacity-70">(␣)</span></Btn>
      </div>
    </div>
  )
}
function NbackLetter({ letter, ms }: { letter: string; ms: number }) {
  const [on, setOn] = useState(true)
  useEffect(() => { const t = setTimeout(() => setOn(false), ms); return () => clearTimeout(t) }, [ms])
  return <span>{on ? letter : ''}</span>
}
export const nback: TrainerDef = {
  id: 'nback', category: 'memory',
  title: { ru: 'Оперативная память (n-back)', uz: 'Operativ xotira (n-back)', en: 'Working memory (n-back)' },
  short: { ru: 'Совпадает ли буква с той, что была n шагов назад?', uz: 'Harf n qadam oldingi harf bilan bir xilmi?', en: 'Does the letter match the one n steps back?' },
  instructions: [
    { ru: 'Буквы появляются по одной. Нажмите «Совпадает» (пробел), если текущая буква такая же, как буква n шагов назад. Иначе ничего не нажимайте.', uz: 'Harflar birma-bir chiqadi. Joriy harf n qadam oldingi harf bilan bir xil bo‘lsa, «Mos keladi» (probel) tugmasini bosing. Aks holda hech narsa bosmang.', en: 'Letters appear one by one. Press “Match” (space) if the current letter equals the one n steps back.' },
    { ru: 'Уровень 1 — 1 шаг назад, уровень 2 — 2 шага, уровень 3 — 3 шага и более быстрый темп.', uz: '1-daraja — 1 qadam oldin, 2-daraja — 2 qadam, 3-daraja — 3 qadam va tezroq sur’at.', en: 'Level 1: 1-back, level 2: 2-back, level 3: 3-back at a faster pace.' },
  ],
  criteria: [{ ru: 'Балл = доля найденных совпадений минус доля ложных нажатий (скорректированное узнавание). Тренировочный ориентир: ≥ 80 % — отлично, ≥ 60 % — норма.', uz: 'Ball = topilgan mosliklar ulushi minus noto‘g‘ri bosishlar ulushi. Mashq mo‘ljali: ≥ 80 % — a’lo, ≥ 60 % — me’yor.', en: 'Score = hit rate − false-alarm rate. Training target: ≥ 80% excellent, ≥ 60% normal.' }],
  criteriaSource: 'platform', needsKeyboard: false,
  settings: [levelSetting(), { key: 'count', label: { ru: 'Букв в серии', uz: 'Seriyadagi harflar', en: 'Letters per series' }, type: 'number', min: 15, max: 80, step: 5, default: 25 },
    { key: 'isi', label: { ru: 'Интервал, мс', uz: 'Interval, ms', en: 'Interval, ms' }, type: 'number', min: 1200, max: 4000, step: 100, default: 2500 }],
  metricLabels: { n: { ru: 'n (шагов назад)', uz: 'n (qadam orqaga)' }, hitRate: { ru: 'Найдено совпадений, %', uz: 'Topilgan mosliklar, %' }, faRate: { ru: 'Ложные нажатия, %', uz: 'Noto‘g‘ri bosishlar, %' }, meanRtMs: { ru: 'Среднее время ответа, мс', uz: 'O‘rtacha javob vaqti, ms' } },
  rate: (o) => rateByScore(o.score, 80, 60),
  Run: ({ config, seed, onFinish }) => <NbackRun seed={seed} n={lvl(config)} count={num(config, 'count', 25)} isi={num(config, 'isi', 2500)} onFinish={onFinish} />,
}

/* ═════ 16. Мысленное вращение фигур ═════ */
function Shape({ cells, angle, flip, size = 150, color = '#0ea5e9' }: { cells: Cell[]; angle: number; flip?: boolean; size?: number; color?: string }) {
  const c = 22
  return (
    <svg viewBox="-60 -60 120 120" width={size} height={size} role="img" aria-label={tx('Фигура')}>
      <g transform={`rotate(${angle}) ${flip ? 'scale(-1,1)' : ''} translate(${-c * 2} ${-c * 2})`}>
        {cells.map(([a, b], k) => <rect key={k} x={a * c} y={b * c} width={c} height={c} fill={color} stroke="var(--stim-ink)" strokeWidth={2} />)}
      </g>
    </svg>
  )
}
function RotationRun({ level, count, timeSec, mode, seed, onFinish }: { level: number; count: number; timeSec: number | null; mode: string; seed: number; onFinish: (o: Outcome) => void }) {
  const trials = useGen(seed, (r) => genRotation(r, level, count))
  const [i, setI] = useState(0)
  const res = useRef<{ ok: boolean; rt: number; angle: number }[]>([])
  const shown = useRef(performance.now())
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    const r = res.current, ok = r.filter((v) => v.ok)
    onFinish({ durationMs: timer.getElapsed(), total: trials.length, correct: ok.length, wrong: r.length - ok.length, missed: trials.length - r.length, accuracy: ok.length / trials.length,
      score: Math.round((ok.length / trials.length) * 100), metrics: { meanRtMs: Math.round(mean(ok.map((v) => v.rt))), msPerDeg: Math.round(rtSlope(ok) * 10) / 10 },
      details: r.map((v, k) => ({ label: `${k + 1} · ${v.angle}°`, given: v.ok ? tx('верно') : tx('ошибка'), ok: v.ok, ms: v.rt })) })
  }
  const fr = useRef(finish); fr.current = finish
  const timer = useTimer(mode === 'familiar' ? null : timeSec, () => fr.current())
  const answer = (mirrored: boolean) => {
    if (done.current) return
    const t = trials[i]
    res.current.push({ ok: mirrored === t.mirrored, rt: performance.now() - shown.current, angle: t.angle })
    if (i + 1 >= trials.length) return finish()
    setI(i + 1); shown.current = performance.now()
  }
  useKey((e) => { if (['ArrowLeft', 'f', 'а', '1'].includes(e.key)) answer(false); if (['ArrowRight', 'j', 'о', '2'].includes(e.key)) answer(true) }, [i])
  const t = trials[i]
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={`${i + 1}/${trials.length}`} onFinish={finish} />
      <div className="flex flex-col items-center gap-3">
        <div className="text-sm text-muted">{tx('Правую фигуру можно получить поворотом левой или это зеркальное отражение?')}</div>
        <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-line p-3" style={{ background: 'var(--stim-paper)' }}>
          <Shape cells={t.shape} angle={t.baseAngle} />
          <Shape cells={t.shape} angle={t.baseAngle + t.angle} flip={t.mirrored} color="#f59e0b" />
        </div>
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <Btn className="!py-5 text-lg" onClick={() => answer(false)} data-testid="rot-same">← {tx('Та же (поворот)')}</Btn>
          <Btn variant="soft" className="!py-5 text-lg" onClick={() => answer(true)} data-testid="rot-mirror">{tx('Зеркальная')} →</Btn>
        </div>
      </div>
    </div>
  )
}
export const rotation: TrainerDef = {
  id: 'rotation', category: 'spatial',
  title: { ru: 'Мысленное вращение фигур', uz: 'Shakllarni xayolan aylantirish', en: 'Mental rotation' },
  short: { ru: 'Поворот или зеркальное отражение?', uz: 'Burilishmi yoki ko‘zgu aksi?', en: 'Rotated or mirrored?' },
  instructions: [
    { ru: 'Слева — эталонная фигура, справа — та же фигура после поворота или её зеркальное отражение. Решите мысленно, не наклоняя голову: ← «Та же», → «Зеркальная».', uz: 'Chapda — namunaviy shakl, o‘ngda — o‘sha shakl burilgan holda yoki uning ko‘zgu aksi. Boshni egmasdan xayolan hal qiling: ← «O‘sha», → «Ko‘zgu».', en: 'Left: reference figure; right: the same figure rotated, or its mirror image. ← same, → mirror.' },
    { ru: 'Уровень 1 — 5 клеток, повороты на 90°; уровень 2 — 6 клеток, шаг 45°; уровень 3 — 7 клеток, шаг 30°, эталон тоже повёрнут.', uz: '1-daraja — 5 katak, 90° burilish; 2-daraja — 6 katak, 45° qadam; 3-daraja — 7 katak, 30° qadam, namuna ham burilgan.', en: 'Level 1: 5 cells, 90° steps; level 2: 6 cells, 45°; level 3: 7 cells, 30°, reference also rotated.' },
  ],
  criteria: [{ ru: 'Балл = доля верных ответов. Тренировочный ориентир: ≥ 90 % — отлично, ≥ 75 % — норма. Дополнительно показывается рост времени ответа с углом поворота (мс на градус).', uz: 'Ball = to‘g‘ri javoblar ulushi. Mashq mo‘ljali: ≥ 90 % — a’lo, ≥ 75 % — me’yor. Qo‘shimcha ravishda javob vaqtining burilish burchagiga bog‘liq o‘sishi (ms/gradus) ko‘rsatiladi.', en: 'Score = share correct. Target: ≥ 90% excellent, ≥ 75% normal. RT slope (ms/degree) shown for reference.' }],
  criteriaSource: 'platform',
  settings: [levelSetting(), { key: 'count', label: { ru: 'Количество заданий', uz: 'Topshiriqlar soni', en: 'Number of tasks' }, type: 'number', min: 8, max: 60, step: 1, default: 16 },
    { key: 'time', label: { ru: 'Лимит времени, с', uz: 'Vaqt chegarasi, s', en: 'Time limit, s' }, type: 'number', min: 30, max: 600, step: 30, default: 180 }],
  timeKey: 'time',
  metricLabels: { meanRtMs: { ru: 'Среднее время верного ответа, мс', uz: 'To‘g‘ri javobning o‘rtacha vaqti, ms' }, msPerDeg: { ru: 'Рост времени, мс на градус', uz: 'Vaqt o‘sishi, ms/gradus' } },
  rate: (o) => rateByScore(o.score, 90, 75),
  Run: ({ config, seed, mode, onFinish }) => <RotationRun level={lvl(config)} count={num(config, 'count', 16)} timeSec={num(config, 'time', 180)} mode={mode} seed={seed} onFinish={onFinish} />,
}

/* ═════ 17. Ориентация в пространстве ═════ */
const SECTOR_RU: Record<Sector, string> = { ahead: 'Впереди', 'ahead-right': 'Впереди справа', right: 'Справа', 'behind-right': 'Сзади справа', behind: 'Сзади', 'behind-left': 'Сзади слева', left: 'Слева', 'ahead-left': 'Впереди слева' }
const SECTOR_KEYS: Record<string, Sector> = { ArrowUp: 'ahead', ArrowRight: 'right', ArrowDown: 'behind', ArrowLeft: 'left', '8': 'ahead', '9': 'ahead-right', '6': 'right', '3': 'behind-right', '2': 'behind', '1': 'behind-left', '4': 'left', '7': 'ahead-left' }
const LANDMARKS = ['▲', '●', '■', '◆']
const LANDMARK_RU = ['гора', 'озеро', 'город', 'маяк']
const LANDMARK_COLORS = ['#7c3aed', '#0284c7', '#64748b', '#dc2626']
function OrientationRun({ level, count, timeSec, mode, seed, onFinish }: { level: number; count: number; timeSec: number; mode: string; seed: number; onFinish: (o: Outcome) => void }) {
  const trials = useGen(seed, (r) => genOrientation(r, level, count))
  const [i, setI] = useState(0)
  const [fb, setFb] = useState<boolean | null>(null)
  const res = useRef<{ ok: boolean; rt: number; given: Sector; t: number }[]>([])
  const shown = useRef(performance.now())
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    const r = res.current, ok = r.filter((v) => v.ok)
    onFinish({ durationMs: timer.getElapsed(), total: trials.length, correct: ok.length, wrong: r.length - ok.length, missed: trials.length - r.length, accuracy: ok.length / trials.length,
      score: Math.round((ok.length / trials.length) * 100), metrics: { meanRtMs: Math.round(mean(ok.map((v) => v.rt))) },
      details: r.map((v) => ({ label: `${v.t + 1}`, given: tx(SECTOR_RU[v.given]), expected: tx(SECTOR_RU[trials[v.t].answer]), ok: v.ok, ms: v.rt })) })
  }
  const fr = useRef(finish); fr.current = finish
  const timer = useTimer(mode === 'familiar' ? null : timeSec, () => fr.current())
  const sectors = level === 3 ? SECTORS8 : SECTORS4
  const answer = (s: Sector) => {
    if (done.current || fb !== null || !sectors.includes(s as never)) return
    const ok = s === trials[i].answer
    res.current.push({ ok, rt: performance.now() - shown.current, given: s, t: i })
    setFb(ok)
    setTimeout(() => { setFb(null); if (i + 1 >= trials.length) finish(); else { setI(i + 1); shown.current = performance.now() } }, ok ? 200 : 700)
  }
  useKey((e) => { const s = SECTOR_KEYS[e.key]; if (s) { e.preventDefault(); answer(s) } }, [i, fb])
  const t = trials[i]
  // кнопки — по кругу вокруг значка самолёта, как на часах
  const pos: Record<Sector, string> = { 'ahead-left': 'col-start-1 row-start-1', ahead: 'col-start-2 row-start-1', 'ahead-right': 'col-start-3 row-start-1', left: 'col-start-1 row-start-2', right: 'col-start-3 row-start-2', 'behind-left': 'col-start-1 row-start-3', behind: 'col-start-2 row-start-3', 'behind-right': 'col-start-3 row-start-3' }
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={`${i + 1}/${trials.length}`} onFinish={finish} />
      <div className="mx-auto grid max-w-3xl items-center gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-center text-sm text-muted">{tx('Где {0} относительно самолёта?', tx(LANDMARK_RU[t.landmarkKind]))}</div>
          <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-xs rounded-2xl border border-line" style={{ background: 'var(--stim-paper)' }} data-testid="orient-map">
            <text x={150} y={16} textAnchor="middle" fontSize={14} fill="var(--stim-ink)">N</text>
            <g transform={`translate(${t.plane[0]} ${t.plane[1]}) rotate(${t.heading})`}>
              <path d="M0,-22 L5,-6 L20,2 L20,7 L5,3 L4,15 L10,20 L10,23 L0,20 L-10,23 L-10,20 L-4,15 L-5,3 L-20,7 L-20,2 L-5,-6 Z" fill="#0ea5e9" stroke="var(--stim-ink)" strokeWidth={1} />
            </g>
            <text x={t.landmark[0]} y={t.landmark[1] + 9} textAnchor="middle" fontSize={26} fill={LANDMARK_COLORS[t.landmarkKind]}>{LANDMARKS[t.landmarkKind]}</text>
          </svg>
          <div className="mt-1 flex flex-wrap justify-center gap-x-3 text-xs text-muted">{LANDMARKS.map((m, k) => <span key={k}><span style={{ color: LANDMARK_COLORS[k] }}>{m}</span> {tx(LANDMARK_RU[k])}</span>)}</div>
        </div>
        <div className="grid grid-cols-3 grid-rows-3 gap-2">
          {sectors.map((s) => <Btn key={s} variant="ghost" className={`${pos[s]} !px-1 !py-3 text-sm`} onClick={() => answer(s)} data-testid={`orient-${s}`}>{tx(SECTOR_RU[s])}</Btn>)}
          <div className="col-start-2 row-start-2 grid place-items-center text-3xl">{fb === true ? <span className="text-emerald-500">✓</span> : fb === false ? <span className="text-rose-500">✗</span> : '✈'}</div>
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">{tx('Клавиши: стрелки; на уровне 3 — цифры 1–9 как на цифровом блоке.')}</p>
    </div>
  )
}
export const orientation: TrainerDef = {
  id: 'orientation', category: 'spatial',
  title: { ru: 'Ориентация в пространстве', uz: 'Fazoda mo‘ljal olish', en: 'Spatial orientation' },
  short: { ru: 'Определите, где ориентир относительно самолёта и его курса', uz: 'Mo‘ljal samolyot va uning kursiga nisbatan qayerda ekanini aniqlang', en: 'Where is the landmark relative to the aircraft and its heading?' },
  instructions: [
    { ru: 'На карте (север сверху) показан самолёт и ориентир. Представьте, что вы в кабине и смотрите по курсу самолёта. Где находится ориентир: впереди, справа, сзади или слева?', uz: 'Xaritada (shimol tepada) samolyot va mo‘ljal ko‘rsatilgan. Kabinada o‘tirib, samolyot kursi bo‘yicha qarayotganingizni tasavvur qiling. Mo‘ljal qayerda: oldinda, o‘ngda, orqada yoki chapdami?', en: 'Map with north up. Imagine sitting in the cockpit looking along the heading. Where is the landmark?' },
    { ru: 'Уровень 1 — курс только по сторонам света, 4 варианта; уровень 2 — курс кратен 45°; уровень 3 — любой курс с шагом 15° и 8 вариантов ответа.', uz: '1-daraja — kurs faqat dunyo tomonlari bo‘yicha, 4 variant; 2-daraja — kurs 45° ga karrali; 3-daraja — 15° qadamli istalgan kurs va 8 ta javob varianti.', en: 'Level 1: cardinal headings, 4 options; level 2: 45° headings; level 3: 15° steps and 8 options.' },
  ],
  criteria: [{ ru: 'Балл = доля верных ответов. Тренировочный ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.', uz: 'Ball = to‘g‘ri javoblar ulushi. Mashq mo‘ljali: ≥ 90 % — a’lo, ≥ 75 % — me’yor.', en: 'Score = share correct. Target: ≥ 90% excellent, ≥ 75% normal.' }],
  criteriaSource: 'platform',
  settings: [levelSetting(), { key: 'count', label: { ru: 'Количество заданий', uz: 'Topshiriqlar soni', en: 'Number of tasks' }, type: 'number', min: 8, max: 60, step: 1, default: 15 },
    { key: 'time', label: { ru: 'Лимит времени, с', uz: 'Vaqt chegarasi, s', en: 'Time limit, s' }, type: 'number', min: 30, max: 600, step: 30, default: 180 }],
  timeKey: 'time',
  metricLabels: { meanRtMs: { ru: 'Среднее время верного ответа, мс', uz: 'To‘g‘ri javobning o‘rtacha vaqti, ms' } },
  rate: (o) => rateByScore(o.score, 90, 75),
  Run: ({ config, seed, mode, onFinish }) => <OrientationRun level={lvl(config)} count={num(config, 'count', 15)} timeSec={num(config, 'time', 180)} mode={mode} seed={seed} onFinish={onFinish} />,
}

/* ═════ 18. Принятие решений при ограниченном времени ═════ */
const RULE_RU: Record<string, string> = { vis: 'Видимость', wind: 'Боковой ветер', fuel: 'Топливо', ceiling: 'Нижняя граница облаков' }
function DecisionRun({ level, count, deadlineMs, seed, onFinish }: { level: number; count: number; deadlineMs: number; seed: number; onFinish: (o: Outcome) => void }) {
  const trials = useGen(seed, (r) => genDecision(r, level, count))
  const rules = DECISION_RULES.slice(0, level + 1)
  const [i, setI] = useState(0)
  const [left, setLeft] = useState(deadlineMs)
  const [fb, setFb] = useState<'ok' | 'bad' | 'late' | null>(null)
  const res = useRef<{ ok: boolean; rt: number | null; given: boolean | null }[]>([])
  const shown = useRef(performance.now())
  const timer = useTimer(null)
  const finish = () => {
    const r = res.current, ok = r.filter((v) => v.ok)
    onFinish({ durationMs: timer.getElapsed(), total: trials.length, correct: ok.length, wrong: r.filter((v) => !v.ok && v.rt != null).length, missed: r.filter((v) => v.rt == null).length, accuracy: ok.length / trials.length,
      score: Math.round((ok.length / trials.length) * 100), metrics: { meanRtMs: Math.round(mean(ok.map((v) => v.rt!))), timeouts: r.filter((v) => v.rt == null).length, deadlineMs },
      details: r.map((v, k) => ({ label: `${k + 1}`, given: v.given == null ? tx('нет ответа') : v.given ? tx('Разрешить') : tx('Запретить'), expected: trials[k].go ? tx('Разрешить') : tx('Запретить'), ok: v.ok, ms: v.rt ?? undefined, note: trials[k].violated.map((id) => tx(RULE_RU[id])).join(', ') })) })
  }
  const decide = (go: boolean | null) => {
    if (fb !== null || i >= trials.length) return
    const rt = go == null ? null : performance.now() - shown.current
    const ok = go === trials[i].go
    res.current.push({ ok, rt, given: go })
    setFb(go == null ? 'late' : ok ? 'ok' : 'bad')
    setTimeout(() => { setFb(null); if (i + 1 >= trials.length) finish(); else { setI(i + 1); shown.current = performance.now(); setLeft(deadlineMs) } }, ok ? 250 : 800)
  }
  const dr = useRef(decide); dr.current = decide
  useEffect(() => {
    if (fb !== null) return
    const id = setInterval(() => { const l = deadlineMs - (performance.now() - shown.current); setLeft(Math.max(0, l)); if (l <= 0) dr.current(null) }, 50)
    return () => clearInterval(id)
  }, [i, fb, deadlineMs])
  useKey((e) => { if (['ArrowLeft', 'y', 'н', '1'].includes(e.key)) decide(true); if (['ArrowRight', 'n', 'т', '2'].includes(e.key)) decide(false) }, [i, fb])
  const t = trials[Math.min(i, trials.length - 1)]
  const unit = (id: string) => tx(DECISION_RULES.find((r) => r.id === id)!.unit)
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.min(i + 1, trials.length)}/${trials.length}`} />
      <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-[1fr_1.3fr]">
        <div className="rounded-2xl border border-line p-3 text-sm">
          <div className="mb-1 font-semibold">{tx('Правила (условные, тренировочные)')}</div>
          <ul className="space-y-1">{rules.map((r) => <li key={r.id}>{tx(RULE_RU[r.id])} {r.min != null ? '≥' : '≤'} {r.min ?? r.max} {unit(r.id)}</li>)}</ul>
          <div className="mt-2 text-xs text-muted">{tx('Разрешить — только если выполнены все правила.')}</div>
        </div>
        <div className="space-y-3">
          <div className="h-2 overflow-hidden rounded-full bg-card2"><div className={`h-full ${left < deadlineMs * 0.3 ? 'bg-rose-500' : 'bg-sky-500'}`} style={{ width: `${(left / deadlineMs) * 100}%` }} data-testid="decision-deadline" /></div>
          <div className={`rounded-2xl border-4 p-4 ${fb === 'ok' ? 'border-emerald-500' : fb === 'bad' || fb === 'late' ? 'border-rose-500' : 'border-line'}`} style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }} data-testid="decision-card">
            {rules.map((r) => <div key={r.id} className="flex justify-between py-1 text-lg"><span>{tx(RULE_RU[r.id])}</span><b className="tabular-nums">{t.values[r.id]} {unit(r.id)}</b></div>)}
            {fb === 'late' && <div className="mt-1 text-center font-semibold text-rose-600">{tx('Время вышло')}</div>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Btn className="!py-5 text-lg" onClick={() => decide(true)} data-testid="decision-go">← {tx('Разрешить')}</Btn>
            <Btn variant="danger" className="!py-5 text-lg" onClick={() => decide(false)} data-testid="decision-nogo">{tx('Запретить')} →</Btn>
          </div>
        </div>
      </div>
    </div>
  )
}
export const decision: TrainerDef = {
  id: 'decision', category: 'logic',
  title: { ru: 'Решения при дефиците времени', uz: 'Vaqt tanqisligida qaror qabul qilish', en: 'Decisions under time pressure' },
  short: { ru: 'Разрешить или запретить вылет по условным правилам, пока не истекло время', uz: 'Vaqt tugaguncha shartli qoidalar bo‘yicha uchishga ruxsat bering yoki taqiqlang', en: 'Go / no-go by simple rules before the deadline' },
  instructions: [
    { ru: 'Слева — набор правил, справа — карточка условий. Если все условия соответствуют правилам — «Разрешить» (←), если хотя бы одно нарушено — «Запретить» (→). На каждую карточку отведено ограниченное время.', uz: 'Chapda — qoidalar, o‘ngda — shartlar kartochkasi. Barcha shartlar qoidalarga mos bo‘lsa — «Ruxsat berish» (←), kamida bittasi buzilgan bo‘lsa — «Taqiqlash» (→). Har bir kartochkaga cheklangan vaqt beriladi.', en: 'If all conditions meet the rules, press Go (←); if any is violated, No-go (→). Each card has a deadline.' },
    { ru: 'Правила и значения условные и служат только для тренировки скорости и точности решений — это не авиационные нормативы. Уровень 1 — 2 правила и 6 с; уровень 2 — 3 правила и 4 с; уровень 3 — 4 правила и 3 с.', uz: 'Qoidalar va qiymatlar shartli bo‘lib, faqat qaror tezligi va aniqligini mashq qilish uchun — bu aviatsiya me’yorlari emas. 1-daraja — 2 qoida va 6 s; 2-daraja — 3 qoida va 4 s; 3-daraja — 4 qoida va 3 s.', en: 'Rules and values are fictional training material, not aviation limits.' },
  ],
  criteria: [{ ru: 'Балл = доля верных решений (неуспел — ошибка). Тренировочный ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.', uz: 'Ball = to‘g‘ri qarorlar ulushi (ulgurmaslik — xato). Mashq mo‘ljali: ≥ 90 % — a’lo, ≥ 75 % — me’yor.', en: 'Score = share of correct decisions (timeouts count as errors).' }],
  criteriaSource: 'platform',
  settings: [levelSetting(), { key: 'count', label: { ru: 'Количество заданий', uz: 'Topshiriqlar soni', en: 'Number of tasks' }, type: 'number', min: 8, max: 80, step: 1, default: 20 },
    { key: 'deadline', label: { ru: 'Время на решение, мс', uz: 'Qaror uchun vaqt, ms', en: 'Decision time, ms' }, type: 'number', min: 1500, max: 10000, step: 500, default: 6000 }],
  metricLabels: { meanRtMs: { ru: 'Среднее время верного решения, мс', uz: 'To‘g‘ri qarorning o‘rtacha vaqti, ms' }, timeouts: { ru: 'Не успели', uz: 'Ulgurilmadi' }, deadlineMs: { ru: 'Лимит на решение, мс', uz: 'Qaror chegarasi, ms' } },
  rate: (o) => rateByScore(o.score, 90, 75),
  Run: ({ config, seed, onFinish }) => <DecisionRun level={lvl(config)} count={num(config, 'count', 20)} deadlineMs={num(config, 'deadline', 6000)} seed={seed} onFinish={onFinish} />,
}

/* ═════ 19. Устойчивость внимания при отвлекающих факторах (CPT) ═════ */
function Distractors({ level, tick, sound }: { level: number; tick: number; sound: boolean }) {
  const r = createRng(tick * 7919 + 13)
  useEffect(() => { if (sound && level >= 3 && r.chance(0.25)) beep(300 + r.int(0, 600), 80) }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  if (level < 2) return null
  const blobs = Array.from({ length: level === 2 ? 3 : 7 }, () => ({ x: r.int(0, 95), y: r.int(0, 90), s: r.int(14, 36), c: r.pick(['#f43f5e', '#22c55e', '#eab308', '#a855f7']), ch: r.pick(['X', 'A', '★', '●', '7']) }))
  return <div className="pointer-events-none absolute inset-0 overflow-hidden">{blobs.map((b, k) => <span key={k} className="absolute font-bold opacity-60 transition-all duration-700" style={{ left: `${b.x}%`, top: `${b.y}%`, fontSize: b.s, color: b.c }}>{b.ch}</span>)}</div>
}
function CptRun({ level, count, isi, sound, seed, onFinish }: { level: number; count: number; isi: number; sound: boolean; seed: number; onFinish: (o: Outcome) => void }) {
  const items = useGen(seed, (r) => genCpt(r, level, count))
  const resp = useRef<Map<number, number>>(new Map())
  const shownAt = useRef(0)
  const timer = useTimer(null)
  const [fb, setFb] = useState<boolean | null>(null)
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    const targets = items.filter((s) => s.target).length, non = items.length - targets
    let hits = 0, fa = 0
    const rts: number[] = []
    resp.current.forEach((rt, k) => { if (items[k].target) { hits++; rts.push(rt) } else fa++ })
    onFinish({ durationMs: timer.getElapsed(), total: items.length, correct: hits + non - fa, wrong: fa, missed: targets - hits, accuracy: (hits + non - fa) / items.length,
      score: Math.round(signalScore(hits, targets, fa, non) * 100),
      metrics: { omissions: targets - hits, commissions: fa, meanRtMs: Math.round(mean(rts)), rtSdMs: Math.round(sd(rts)) } })
  }
  const i = useStream(items.length, isi, finish)
  useEffect(() => { shownAt.current = performance.now(); setFb(null) }, [i])
  const press = () => {
    if (i < 0 || i >= items.length || resp.current.has(i)) return
    resp.current.set(i, performance.now() - shownAt.current)
    setFb(items[i].target)
  }
  useKey((e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press() } }, [i])
  const it = items[Math.max(0, Math.min(i, items.length - 1))]
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.max(0, Math.min(i + 1, items.length))}/${items.length}`} />
      <div className="flex flex-col items-center gap-4">
        <div className="text-sm text-muted">{level === 1 ? tx('Нажимайте только на букву X') : tx('Нажимайте на X, только если перед ней была A')}</div>
        <div className={`relative grid h-56 w-full max-w-md place-items-center overflow-hidden rounded-3xl border-4 ${fb === true ? 'border-emerald-500' : fb === false ? 'border-rose-500' : 'border-line'} ${level >= 2 && i % 3 === 0 ? 'animate-pulse' : ''}`} style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }} data-testid="cpt-box">
          <Distractors level={level} tick={i} sound={sound} />
          {i >= 0 && i < items.length && <NbackLetter key={i} letter={`${it.flankers.slice(0, 1)} ${it.letter} ${it.flankers.slice(1)}`} ms={Math.min(500, isi - 200)} />}
        </div>
        <Btn className="w-full max-w-sm !py-5 text-xl" onPointerDown={press} data-testid="cpt-press">{tx('Цель')} <span className="text-sm opacity-70">(␣)</span></Btn>
      </div>
    </div>
  )
}
export const distractor: TrainerDef = {
  id: 'distractor', category: 'attention',
  title: { ru: 'Внимание при отвлекающих факторах', uz: 'Chalg‘ituvchi omillarda diqqat', en: 'Attention under distraction' },
  short: { ru: 'Длительное слежение за потоком букв среди помех (CPT)', uz: 'Xalaqitlar orasida harflar oqimini uzoq kuzatish (CPT)', en: 'Sustained monitoring of a letter stream among distractors (CPT)' },
  instructions: [
    { ru: 'В центре по одной появляются буквы. Уровень 1: нажимайте (пробел или кнопка «Цель») только на X. Уровни 2–3: только на X, если перед ней была A.', uz: 'Markazda harflar birma-bir chiqadi. 1-daraja: faqat X da bosing (probel yoki «Nishon» tugmasi). 2–3-darajalar: faqat oldidan A kelgan X da.', en: 'Level 1: press only for X. Levels 2–3: press for X only when preceded by A.' },
    { ru: 'Вокруг буквы — отвлекающие символы, мигание и движущиеся фигуры, на уровне 3 — ещё и короткие звуки. Не реагируйте на них.', uz: 'Harf atrofida — chalg‘ituvchi belgilar, miltillash va harakatlanuvchi shakllar, 3-darajada — qisqa tovushlar ham. Ularga e’tibor bermang.', en: 'Ignore flankers, flashing and moving shapes (and short sounds on level 3).' },
  ],
  criteria: [{ ru: 'Балл = доля найденных целей минус доля ложных нажатий. Пропуски — признак утомления или отвлечения, ложные нажатия — импульсивности. Тренировочный ориентир: ≥ 85 % — отлично, ≥ 70 % — норма.', uz: 'Ball = topilgan nishonlar ulushi minus noto‘g‘ri bosishlar ulushi. O‘tkazib yuborish — charchoq yoki chalg‘ish, noto‘g‘ri bosish — impulsivlik belgisi. Mashq mo‘ljali: ≥ 85 % — a’lo, ≥ 70 % — me’yor.', en: 'Score = hit rate − false-alarm rate. Target: ≥ 85% excellent, ≥ 70% normal.' }],
  criteriaSource: 'platform',
  settings: [levelSetting(), { key: 'count', label: { ru: 'Букв в серии', uz: 'Seriyadagi harflar', en: 'Letters per series' }, type: 'number', min: 30, max: 300, step: 10, default: 60 },
    { key: 'isi', label: { ru: 'Интервал, мс', uz: 'Interval, ms', en: 'Interval, ms' }, type: 'number', min: 700, max: 2500, step: 50, default: 1200 },
    { key: 'sound', label: { ru: 'Звуковые помехи (уровень 3)', uz: 'Tovushli xalaqitlar (3-daraja)', en: 'Sound distractors (level 3)' }, type: 'boolean', default: true }],
  metricLabels: { omissions: { ru: 'Пропуски целей', uz: 'O‘tkazib yuborilgan nishonlar' }, commissions: { ru: 'Ложные нажатия', uz: 'Noto‘g‘ri bosishlar' }, meanRtMs: { ru: 'Среднее время реакции, мс', uz: 'O‘rtacha reaksiya vaqti, ms' }, rtSdMs: { ru: 'Разброс времени (σ), мс', uz: 'Vaqt tarqoqligi (σ), ms' } },
  rate: (o) => rateByScore(o.score, 85, 70),
  Run: ({ config, seed, onFinish }) => <CptRun level={lvl(config)} count={num(config, 'count', 60)} isi={num(config, 'isi', 1200)} sound={config.sound !== false} seed={seed} onFinish={onFinish} />,
}

/* ═════ 20. Выполнение нескольких задач одновременно (двойная задача) ═════ */
function DualTaskRun({ level, timeSec, mode, seed, onFinish }: { level: number; timeSec: number; mode: string; seed: number; onFinish: (o: Outcome) => void }) {
  const rng = useRef(createRng(seed)).current
  const isi = level === 1 ? 2200 : level === 2 ? 1800 : 1400
  const digits = useGen(seed, (r) => genDualDigits(r, level, Math.ceil((timeSec * 1000) / isi) + 5))
  const [pos, setPos] = useState(0) // −1..1, 0 — центр
  const st = useRef({ pos: 0, vel: 0, push: 0, inZone: 0, ticks: 0, devs: [] as number[] })
  const resp = useRef<Map<number, number>>(new Map())
  const [di, setDi] = useState(0)
  const shownAt = useRef(performance.now())
  const [fb, setFb] = useState<boolean | null>(null)
  const done = useRef(false)
  const zone = level === 3 ? 0.2 : 0.25
  const drift = level === 1 ? 0.0025 : level === 2 ? 0.004 : 0.0055
  const finish = () => {
    if (done.current) return
    done.current = true
    const s = st.current
    const shown = digits.slice(0, di + 1)
    const targets = shown.filter((d) => d.target).length, non = shown.length - targets
    let hits = 0, fa = 0
    resp.current.forEach((_, k) => { if (digits[k].target) hits++; else fa++ })
    const track = s.ticks ? s.inZone / s.ticks : 0
    const sec = signalScore(hits, targets, fa, non)
    onFinish({ durationMs: timer.getElapsed(), total: shown.length, correct: hits + non - fa, wrong: fa, missed: targets - hits, accuracy: shown.length ? (hits + non - fa) / shown.length : 0,
      score: Math.round(((track + sec) / 2) * 100),
      metrics: { trackPct: Math.round(track * 100), meanDev: Math.round(mean(s.devs) * 100), secondaryPct: Math.round(sec * 100) } })
  }
  const fr = useRef(finish); fr.current = finish
  const timer = useTimer(mode === 'familiar' ? 90 : timeSec, () => fr.current())
  useEffect(() => {
    const id = setInterval(() => {
      const s = st.current
      s.vel += (rng.next() - 0.5) * drift + s.pos * drift * 0.15 + s.push * 0.006
      s.vel *= 0.94
      s.pos = Math.max(-1, Math.min(1, s.pos + s.vel))
      if (Math.abs(s.pos) >= 1) s.vel = 0
      s.ticks++; if (Math.abs(s.pos) <= zone) s.inZone++
      s.devs.push(Math.abs(s.pos))
      setPos(s.pos)
    }, 40)
    return () => clearInterval(id)
  }, [rng, drift, zone])
  useEffect(() => {
    const id = setInterval(() => { setDi((v) => v + 1); shownAt.current = performance.now(); setFb(null) }, isi)
    return () => clearInterval(id)
  }, [isi])
  const hit = () => { if (resp.current.has(di) || done.current) return; resp.current.set(di, performance.now() - shownAt.current); setFb(digits[di].target) }
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); st.current.push = -1 } else if (e.key === 'ArrowRight') { e.preventDefault(); st.current.push = 1 } else if (e.key === ' ' && !e.repeat) { e.preventDefault(); hitRef.current() }
    }
    const up = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') st.current.push = 0 }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])
  const hitRef = useRef(hit); hitRef.current = hit
  const hold = (v: number) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); st.current.push = v }, onPointerUp: () => { st.current.push = 0 }, onPointerLeave: () => { st.current.push = 0 }, onPointerCancel: () => { st.current.push = 0 } })
  const inZone = Math.abs(pos) <= zone
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} onFinish={finish} />
      <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line p-3">
          <div className="mb-2 text-sm text-muted">{tx('Задача 1: держите шарик в зелёной зоне (← →)')}</div>
          <div className="relative h-16 rounded-full bg-card2" data-testid="dual-track">
            <div className="absolute inset-y-0 rounded-full bg-emerald-500/30" style={{ left: `${50 - zone * 50}%`, right: `${50 - zone * 50}%` }} />
            <div className={`absolute top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full ${inZone ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ left: `${50 + pos * 50}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 select-none" style={{ touchAction: 'none' }}>
            <Btn variant="ghost" className="!py-4 text-2xl" {...hold(-1)} aria-label={tx('Влево')}>◀</Btn>
            <Btn variant="ghost" className="!py-4 text-2xl" {...hold(1)} aria-label={tx('Вправо')}>▶</Btn>
          </div>
        </div>
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line p-3">
          <div className="text-sm text-muted">{level === 1 ? tx('Задача 2: нажмите «Цель» (пробел), когда появится 7') : tx('Задача 2: нажмите «Цель» (пробел), если цифра такая же, как предыдущая')}</div>
          <div className={`grid h-28 w-28 place-items-center rounded-2xl border-4 text-6xl font-black ${fb === true ? 'border-emerald-500' : fb === false ? 'border-rose-500' : 'border-line'}`} style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }} data-testid="dual-digit">{digits[di]?.digit}</div>
          <Btn className="w-full !py-4 text-lg" onPointerDown={hit} data-testid="dual-hit">{tx('Цель')} <span className="text-sm opacity-70">(␣)</span></Btn>
        </div>
      </div>
    </div>
  )
}
export const dualTask: TrainerDef = {
  id: 'dual-task', category: 'coordination',
  title: { ru: 'Одновременное выполнение задач', uz: 'Vazifalarni bir vaqtda bajarish', en: 'Dual-task performance' },
  short: { ru: 'Удерживайте шарик в зоне и одновременно следите за цифрами', uz: 'Sharchani zonada ushlab turing va bir vaqtda raqamlarni kuzating', en: 'Keep the ball centred while monitoring digits' },
  instructions: [
    { ru: 'Задача 1 (слева): шарик постоянно сносит в сторону — удерживайте его в зелёной зоне стрелками ← → или кнопками ◀ ▶ (удерживайте нажатыми).', uz: '1-vazifa (chapda): sharcha doim chetga suriladi — uni ← → strelkalari yoki ◀ ▶ tugmalari (bosib turing) bilan yashil zonada ushlang.', en: 'Task 1: keep the drifting ball in the green zone with ← → or ◀ ▶ (hold).' },
    { ru: 'Задача 2 (справа): уровень 1 — нажимайте «Цель» (пробел) на цифру 7; уровни 2–3 — когда цифра повторяет предыдущую. С уровнем растут снос шарика и темп цифр.', uz: '2-vazifa (o‘ngda): 1-daraja — 7 raqamida «Nishon» (probel) ni bosing; 2–3-darajalar — raqam oldingisini takrorlaganda. Daraja oshgan sari sharcha siljishi va raqamlar sur’ati ortadi.', en: 'Task 2: level 1 — press Target (space) on 7; levels 2–3 — when a digit repeats the previous one.' },
  ],
  criteria: [{ ru: 'Балл = среднее из доли времени в зоне и точности второй задачи (найденные минус ложные). Тренировочный ориентир: ≥ 85 % — отлично, ≥ 70 % — норма.', uz: 'Ball = zonadagi vaqt ulushi va 2-vazifa aniqligining (topilganlar minus noto‘g‘rilar) o‘rtachasi. Mashq mo‘ljali: ≥ 85 % — a’lo, ≥ 70 % — me’yor.', en: 'Score = mean of time-in-zone and secondary-task accuracy. Target: ≥ 85% excellent, ≥ 70% normal.' }],
  criteriaSource: 'platform', needsKeyboard: true,
  settings: [levelSetting(), { key: 'time', label: { ru: 'Длительность, с', uz: 'Davomiyligi, s', en: 'Duration, s' }, type: 'number', min: 30, max: 600, step: 30, default: 60 }],
  timeKey: 'time',
  metricLabels: { trackPct: { ru: 'Время в зоне, %', uz: 'Zonadagi vaqt, %' }, meanDev: { ru: 'Среднее отклонение, %', uz: 'O‘rtacha og‘ish, %' }, secondaryPct: { ru: 'Точность второй задачи, %', uz: 'Ikkinchi vazifa aniqligi, %' } },
  rate: (o) => rateByScore(o.score, 85, 70),
  Run: ({ config, seed, mode, onFinish }) => <DualTaskRun level={lvl(config)} timeSec={num(config, 'time', 60)} mode={mode} seed={seed} onFinish={onFinish} />,
}

export const ABILITY_TRAINERS = [nback, rotation, orientation, decision, distractor, dualTask]
