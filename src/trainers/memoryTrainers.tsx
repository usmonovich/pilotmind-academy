import { x } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn, NumPad, RunBar } from '../components/ui'
import { useTimer } from '../lib/hooks'
import { createRng } from '../lib/rng'
import { NOUNS, DICTATION_WORDS } from '../content/words'
import { num, str, useGen } from './common'
import { rateByScore, type DetailRow, type Outcome, type TrainerDef, type TrainerRunProps } from './types'

export const speechAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export function speak(text: string, rate = 1): Promise<void> {
  return new Promise((res) => {
    if (!speechAvailable()) return res()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ru-RU'; u.rate = rate
    const ru = speechSynthesis.getVoices().find((v) => v.lang.startsWith('ru'))
    if (ru) u.voice = ru
    u.onend = () => res(); u.onerror = () => res()
    speechSynthesis.speak(u)
    setTimeout(res, 4000 + text.length * 150)
  })
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ═════ Запоминание фигур (зрительная память) ═════ */
const FIG = ['●', '■', '▲', '◆']
const FIG_COL = ['#ef4444', '#3b82f6', '#22c55e', '#eab308']
interface FigRound { size: number; items: { cell: number; fig: number }[] }
export function genFigRounds(seed: number, rounds: number): FigRound[] {
  const r = createRng(seed)
  return Array.from({ length: rounds }, (_, k) => {
    const size = k < 3 ? 3 : k < 6 ? 4 : 5
    const count = Math.min(size * size - 1, 3 + k)
    const cells = r.sample(Array.from({ length: size * size }, (_, i) => i), count)
    return { size, items: cells.map((cell) => ({ cell, fig: r.int(0, 3) })) }
  })
}
export const figureMemory: TrainerDef = {
  id: 'figure-memory', category: 'memory',
  title: { ru: 'Зрительная память: фигуры', uz: 'Ko‘rish xotirasi', en: 'Visual memory: figures' },
  short: { ru: 'Запомните, где какие фигуры стояли, и восстановите поле', en: 'Memorize figure positions and rebuild the grid' },
  instructions: [
    { ru: 'На несколько секунд показывается сетка с фигурами. Затем она очищается: выберите фигуру на палитре и поставьте её в нужную клетку. Повторное нажатие очищает клетку.' },
    { ru: 'Раунды усложняются: сетка 3×3 → 4×4 → 5×5, фигур становится больше (до 11).' },
  ],
  criteria: [{ ru: 'Балл раунда = верно поставленные фигуры − лишние. Итог в процентах от числа фигур. Ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [{ key: 'rounds', label: { ru: 'Раундов' }, type: 'number', min: 3, max: 9, step: 1, default: 9 }, { key: 'show', label: { ru: 'Показ, с' }, type: 'number', min: 2, max: 15, step: 1, default: 5 }],
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, onFinish }) => {
    const rounds = useMemo(() => genFigRounds(seed, num(config, 'rounds', 9)), [seed, config])
    const [ri, setRi] = useState(0)
    const [phase, setPhase] = useState<'show' | 'recall'>('show')
    const [placed, setPlaced] = useState<Record<number, number>>({})
    const [brush, setBrush] = useState(0)
    const acc = useRef({ ok: 0, bad: 0, total: 0, details: [] as DetailRow[] })
    const timer = useTimer(null)
    const R = rounds[ri]
    useEffect(() => { setPhase('show'); setPlaced({}); const t = setTimeout(() => setPhase('recall'), num(config, 'show', 5) * 1000); return () => clearTimeout(t) }, [ri, config])
    const submit = () => {
      const truth = new Map(R.items.map((x) => [x.cell, x.fig]))
      let ok = 0, bad = 0
      for (const [c, f] of Object.entries(placed)) truth.get(Number(c)) === f ? ok++ : bad++
      const a = acc.current
      a.ok += ok; a.bad += bad; a.total += R.items.length
      a.details.push({ label: x('Раунд {0} ({1}×{1}, фигур {2})', ri + 1, R.size, R.items.length), given: x('{0} верно, {1} лишних', ok, bad), ok: ok === R.items.length && bad === 0 })
      if (ri + 1 >= rounds.length) {
        onFinish({ durationMs: timer.getElapsed(), total: a.total, correct: a.ok, wrong: a.bad, missed: a.total - a.ok, accuracy: a.ok + a.bad ? a.ok / (a.ok + a.bad) : 0,
          score: Math.max(0, Math.round(((a.ok - a.bad) / a.total) * 100)), metrics: {}, details: a.details })
      } else setRi(ri + 1)
    }
    return (
      <div>
        <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={x('Раунд {0}/{1}', ri + 1, rounds.length)} />
        <div className="flex flex-col items-center gap-3">
          <div className="text-sm text-muted">{phase === 'show' ? x('Запоминайте…') : x('Восстановите расположение')}</div>
          <div className="grid gap-1 rounded-xl p-1" style={{ gridTemplateColumns: `repeat(${R.size}, 3.5rem)`, background: 'var(--stim-paper)' }}>
            {Array.from({ length: R.size * R.size }, (_, c) => {
              const it = phase === 'show' ? R.items.find((x) => x.cell === c)?.fig : placed[c]
              return <button key={c} type="button" disabled={phase === 'show'} data-testid={`cell-${c}`}
                onClick={() => setPlaced((p) => { const n = { ...p }; if (n[c] === brush) delete n[c]; else n[c] = brush; return n })}
                className="grid h-14 w-14 place-items-center rounded-md border border-slate-300 text-3xl" style={{ color: it != null ? FIG_COL[it] : undefined }}>{it != null ? FIG[it] : ''}</button>
            })}
          </div>
          {phase === 'recall' && (
            <>
              <div className="flex gap-2">{FIG.map((f, k) => <button key={k} type="button" onClick={() => setBrush(k)} className={`grid h-12 w-12 place-items-center rounded-xl border-2 text-2xl ${brush === k ? 'border-sky-500' : 'border-line'}`} style={{ color: FIG_COL[k] }}>{f}</button>)}</div>
              <Btn onClick={submit} data-testid="submit-round">{x('Готово')}</Btn>
            </>
          )}
        </div>
      </div>
    )
  },
}

/* ═════ Объём памяти на цифры (зрительный и слуховой) ═════ */
function DigitSpan({ seed, trials, audio, onFinish, backwards }: { seed: number; trials: number; audio: boolean; backwards: boolean; onFinish: (o: Outcome) => void }) {
  const rng = useRef(createRng(seed))
  const [len, setLen] = useState(4)
  const [k, setK] = useState(0)
  const [seq, setSeq] = useState<number[]>([])
  const [phase, setPhase] = useState<'ready' | 'show' | 'input'>('ready')
  const [shown, setShown] = useState<number | null>(null)
  const [typed, setTyped] = useState('')
  const fails = useRef(0)
  const log = useRef<DetailRow[]>([])
  const best = useRef(0)
  const timer = useTimer(null)
  const play = async () => {
    const s = Array.from({ length: len }, () => rng.current.int(0, 9))
    setSeq(s); setPhase('show')
    for (const d of s) {
      if (audio) { setShown(-1); await speak(String(d), 0.9); await sleep(350) }
      else { setShown(d); await sleep(800); setShown(null); await sleep(200) }
    }
    setShown(null); setPhase('input')
  }
  const submit = () => {
    const expected = (backwards ? [...seq].reverse() : seq).join('')
    const ok = typed === expected
    log.current.push({ label: x('{0}: {1} цифр', k + 1, len), given: typed, expected, ok })
    if (ok) { best.current = Math.max(best.current, len); fails.current = 0; setLen(len + 1) } else if (++fails.current >= 2) { fails.current = 0; setLen(Math.max(3, len - 1)) }
    setTyped('')
    if (k + 1 >= trials) {
      const correct = log.current.filter((x) => x.ok).length
      onFinish({ durationMs: timer.getElapsed(), total: trials, correct, wrong: trials - correct, missed: 0, accuracy: correct / trials,
        score: Math.min(100, Math.round((best.current / 9) * 100)), metrics: { span: best.current }, details: log.current })
    } else { setK(k + 1); setPhase('ready') }
  }
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={x('{0}/{1} · длина {2}', k + 1, trials, len)} />
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4">
        {phase === 'ready' && <Btn className="!px-10 !py-4" onClick={play} data-testid="play">{audio ? x('Слушать ряд из {0} цифр', len) : x('Показать ряд из {0} цифр', len)}</Btn>}
        {phase === 'show' && <div className="grid h-40 w-40 place-items-center rounded-3xl text-7xl font-bold" style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }}>{shown === -1 ? '♪' : shown ?? ''}</div>}
        {phase === 'input' && <><div className="text-muted">{backwards ? x('Введите цифры в обратном порядке') : x('Введите цифры по порядку')}</div><NumPad value={typed} onChange={setTyped} onSubmit={submit} allowNeg={false} allowDot={false} /></>}
      </div>
    </div>
  )
}
const spanCrit = [{ ru: 'Адаптивная методика: после верного ответа ряд удлиняется на 1, после двух ошибок подряд — укорачивается. Показатель — максимальная воспроизведённая длина (объём). Ориентир: 7 и более — отлично, 6 — норма.' }]
export const digitMemory: TrainerDef = {
  id: 'digit-memory', category: 'memory',
  title: { ru: 'Запоминание чисел', uz: 'Sonlarni eslab qolish', en: 'Digit memory' },
  short: { ru: 'Удерживайте в памяти ряд цифр и воспроизведите его', en: 'Hold a digit sequence in memory and recall it' },
  instructions: [{ ru: 'Цифры показываются по одной. После показа введите весь ряд. В варианте «в обратном порядке» вводите с конца.' }],
  criteria: spanCrit, criteriaSource: 'standard-method',
  settings: [{ key: 'trials', label: { ru: 'Попыток' }, type: 'number', min: 4, max: 30, step: 1, default: 12 }, { key: 'order', label: { ru: 'Порядок' }, type: 'select', default: 'forward', options: [{ value: 'forward', label: { ru: 'Прямой' } }, { value: 'backward', label: { ru: 'Обратный' } }] }],
  metricLabels: { span: { ru: 'Объём памяти, цифр' } },
  rate: (o) => (o.metrics.span >= 7 ? 'excellent' : o.metrics.span >= 6 ? 'norm' : 'weak'),
  Run: ({ config, seed, onFinish }) => <DigitSpan seed={seed} trials={num(config, 'trials', 12)} audio={false} backwards={str(config, 'order', 'forward') === 'backward'} onFinish={onFinish} />,
}
export const auditoryMemory: TrainerDef = {
  id: 'auditory-memory', category: 'memory',
  title: { ru: 'Слуховая память', uz: 'Eshitish xotirasi', en: 'Auditory memory' },
  short: { ru: 'Прослушайте ряд цифр и воспроизведите его', en: 'Listen to digits and recall them' },
  instructions: [{ ru: 'Цифры произносит синтезатор речи вашего устройства (нужен русский голос; на большинстве телефонов и компьютеров он есть и работает офлайн). Включите звук.' }],
  criteria: spanCrit, criteriaSource: 'standard-method', needsAudio: true,
  settings: digitMemory.settings, metricLabels: digitMemory.metricLabels, rate: digitMemory.rate,
  Run: ({ config, seed, onFinish }) => speechAvailable()
    ? <DigitSpan seed={seed} trials={num(config, 'trials', 12)} audio backwards={str(config, 'order', 'forward') === 'backward'} onFinish={onFinish} />
    : <div className="text-center text-rose-400">{x('Синтез речи недоступен в этом браузере.')}</div>,
}

/* ═════ Запоминание слов ═════ */
export const wordMemory: TrainerDef = {
  id: 'word-memory', category: 'memory',
  title: { ru: 'Запоминание слов', uz: 'So‘zlarni eslab qolish', en: 'Word memory' },
  short: { ru: 'Запомните список слов и найдите их среди похожих', en: 'Memorize words, then pick them out' },
  instructions: [{ ru: 'Запоминайте список слов. Затем отметьте в общем списке только те слова, которые были показаны.' }],
  criteria: [{ ru: 'Балл = (узнанные − ложные) / показанные. Ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [{ key: 'words', label: { ru: 'Слов' }, type: 'number', min: 5, max: 25, step: 1, default: 12 }, { key: 'show', label: { ru: 'Время запоминания, с' }, type: 'number', min: 10, max: 120, step: 5, default: 30 }],
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, onFinish }) => {
    const n = num(config, 'words', 12)
    const { shown, all } = useGen(seed, (r) => { const pool = r.sample(NOUNS.filter((w) => w.length >= 4), n * 2 + 6); return { shown: pool.slice(0, n), all: r.shuffle(pool.slice(0, n * 2 + 6)) } })
    const [phase, setPhase] = useState<'show' | 'recall'>('show')
    const [sel, setSel] = useState<Set<string>>(new Set())
    const timer = useTimer(phase === 'show' ? num(config, 'show', 30) : null, () => setPhase('recall'), phase === 'show')
    const t0 = useRef(performance.now())
    const finish = () => {
      const hits = shown.filter((w) => sel.has(w)).length
      const fa = [...sel].filter((w) => !shown.includes(w)).length
      onFinish({ durationMs: performance.now() - t0.current, total: n, correct: hits, wrong: fa, missed: n - hits, accuracy: hits + fa ? hits / (hits + fa) : 0, score: Math.max(0, Math.round(((hits - fa) / n) * 100)), metrics: {},
        details: all.map((w) => ({ label: w, expected: x(shown.includes(w) ? 'был' : 'не было'), given: sel.has(w) ? x('отмечено') : '—', ok: shown.includes(w) === sel.has(w) })) })
    }
    return phase === 'show' ? (
      <div>
        <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} onFinish={() => setPhase('recall')} />
        <div className="mx-auto grid max-w-md grid-cols-2 gap-2 sm:grid-cols-3">{shown.map((w) => <div key={w} className="rounded-xl bg-card2 p-3 text-center text-lg font-semibold">{w}</div>)}</div>
      </div>
    ) : (
      <div className="mx-auto max-w-xl space-y-3">
        <div className="text-center text-muted">{x('Отметьте слова, которые были в списке')}</div>
        <div className="flex flex-wrap justify-center gap-2">{all.map((w) => <button key={w} type="button" onClick={() => setSel((s) => { const x = new Set(s); if (x.has(w)) x.delete(w); else x.add(w); return x })} className={`rounded-xl border px-3 py-2 ${sel.has(w) ? 'border-sky-500 bg-sky-600 text-white' : 'border-line bg-card2'}`}>{w}</button>)}</div>
        <div className="text-center"><Btn onClick={finish} data-testid="finish-words">{x('Готово')}</Btn></div>
      </div>
    )
  },
}

/* ═════ Диктант ═════ */
export const dictation: TrainerDef = {
  id: 'dictation', category: 'memory',
  title: { ru: 'Диктант', uz: 'Diktant', en: 'Dictation' },
  short: { ru: 'Записывайте слова под диктовку в заданном темпе (в т.ч. задом наперёд)', en: 'Type dictated words at a set pace (incl. reversed)' },
  instructions: [
    { ru: 'Синтезатор речи диктует пяти- и шестибуквенные слова в заданном темпе. Набирайте каждое слово и нажимайте Enter — диктовка не ждёт.' },
    { ru: 'Варианты по Руководству 57-р: Диктант-1 — обычные слова, 25 слов/мин; Диктант-2 — записывать буквы в обратном порядке, 25 слов/мин; Диктант-3 — обычные слова, 40 слов/мин.' },
    { ru: 'Источник «Запись»: звучит аудиозапись диктанта (файлы лежат в папке audio сайта). Пишите на бумаге или в поле ввода; если к записи приложен ключ — слова проверяются автоматически, иначе после записи вы сверяете текст сами (без автоматической оценки).' },
    { ru: 'Источник «Синтез речи»: слова из встроенного словаря диктует голос браузера, проверка автоматическая. Нужна клавиатура и звук.' },
  ],
  criteria: [{ ru: 'Показатель — число верно записанных слов. Тренировочный балл = верно записанные / продиктованные. Ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'order-57r', needsAudio: true, needsKeyboard: true,
  settings: [{ key: 'source', label: { ru: 'Источник' }, type: 'select', default: 'record', options: [{ value: 'record', label: { ru: 'Запись (аудиофайл)' } }, { value: 'synth', label: { ru: 'Синтез речи' } }] },
    { key: 'variant', label: { ru: 'Вариант' }, type: 'select', default: '1', options: [{ value: '1', label: { ru: 'Диктант-1: 25 слов/мин' } }, { value: '2', label: { ru: 'Диктант-2: обратный порядок, 25 слов/мин' } }, { value: '3', label: { ru: 'Диктант-3: 40 слов/мин' } }] },
    { key: 'words', label: { ru: 'Слов' }, type: 'number', min: 10, max: 50, step: 5, default: 25 }],
  rate: (o) => rateByScore(o.score),
  Run: (p) => (str(p.config, 'source', 'record') === 'record' ? <DictationRecord {...p} /> : <DictationSynth {...p} />),
}

/** Запись диктанта из public/audio/dictations.json */
export interface DictationRecordEntry { variant: string; title: string; file: string; words?: string[]; reverse?: boolean }
const normWord = (w: string) => w.trim().toLowerCase().replace(/ё/g, 'е')
/** Сверка записанного с ключом по порядку слов. */
export function checkDictation(key: string[], typed: string, reverse = false) {
  const got = typed.split(/[\s,.;]+/).map(normWord).filter(Boolean)
  return key.map((w, i) => { const exp = reverse ? [...normWord(w)].reverse().join('') : normWord(w); return { label: `${i + 1}. ${w}`, expected: exp, given: got[i] ?? '—', ok: got[i] === exp } })
}
function DictationRecord({ config, onFinish }: TrainerRunProps) {
  const v = str(config, 'variant', '1')
  const [entry, setEntry] = useState<DictationRecordEntry | null | undefined>(undefined)
  const [text, setText] = useState('')
  const [review, setReview] = useState(false)
  const [synth, setSynth] = useState(false)
  const t0 = useRef(performance.now())
  const synthSeed = useRef(Date.now() >>> 0)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}audio/dictations.json`).then((r) => (r.ok ? r.json() : [])).then((list: DictationRecordEntry[]) => setEntry(list.find((e) => e.variant === v) ?? null)).catch(() => setEntry(null))
  }, [v])
  if (synth) return <DictationSynth config={config} seed={synthSeed.current} mode="timed" onFinish={onFinish} />
  if (entry === undefined) return <div className="text-center text-muted">Загрузка…</div>
  if (entry === null) return (
    <div className="mx-auto max-w-md space-y-3 text-center" data-testid="dict-no-record">
      <p>Запись для варианта {v} ещё не добавлена на сайт.</p>
      <Btn onClick={() => setSynth(true)}>Диктовать синтезом речи</Btn>
    </div>
  )
  const finish = () => {
    if (!entry.words?.length) { setReview(true); return }
    const details = checkDictation(entry.words, text, entry.reverse ?? v === '2')
    const correct = details.filter((d) => d.ok).length
    const given = details.filter((d) => d.given !== '—').length
    onFinish({ durationMs: performance.now() - t0.current, total: details.length, correct, wrong: given - correct, missed: details.length - given, accuracy: given ? correct / given : 0, score: Math.round((correct / details.length) * 100), metrics: {}, details })
  }
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <div className="text-center font-bold">{entry.title}</div>
      <audio controls preload="auto" src={`${import.meta.env.BASE_URL}audio/${entry.file}`} className="w-full" data-testid="dict-audio" />
      {v === '2' && <div className="text-center text-sm text-amber-500">Записывайте каждое слово буквами в обратном порядке.</div>}
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} lang="ru" spellCheck={false} autoCapitalize="off" autoComplete="off"
        placeholder="Пишите слова через пробел (или на бумаге)" className="w-full rounded-xl border border-line bg-card2 p-3 text-lg" readOnly={review} />
      {review ? (
        <div className="rounded-xl border border-line bg-card p-3 text-sm">
          К этой записи нет ключа, поэтому автоматической оценки нет. Переслушайте запись и сверьте написанное сами.
          <div className="mt-2"><Btn variant="ghost" onClick={() => { setReview(false); setText(''); t0.current = performance.now() }}>Написать ещё раз</Btn></div>
        </div>
      ) : <div className="text-center"><Btn onClick={finish} data-testid="dict-finish">Завершить</Btn></div>}
    </div>
  )
}

function DictationSynth({ config, seed, onFinish }: TrainerRunProps) {
    const v = str(config, 'variant', '1')
    const wpm = v === '3' ? 40 : 25
    const words = useGen(seed, (r) => r.sample(DICTATION_WORDS, num(config, 'words', 25)))
    const [k, setK] = useState(-1)
    const [typed, setTyped] = useState('')
    const answers = useRef<string[]>([])
    const inputRef = useRef<HTMLInputElement>(null)
    const t0 = useRef(0)
    const finish = () => {
      const exp = words.map((w) => (v === '2' ? [...w].reverse().join('') : w))
      const details = exp.map((e, i) => ({ label: `${i + 1}. ${words[i]}`, expected: e, given: answers.current[i] || '—', ok: (answers.current[i] || '').trim().toLowerCase().replace(/ё/g, 'е') === e }))
      const correct = details.filter((d) => d.ok).length
      const given = answers.current.filter(Boolean).length
      onFinish({ durationMs: performance.now() - t0.current, total: words.length, correct, wrong: given - correct, missed: words.length - given, accuracy: given ? correct / given : 0, score: Math.round((correct / words.length) * 100), metrics: { wpm }, details })
    }
    useEffect(() => {
      if (k < 0) return
      if (k >= words.length) { const t = setTimeout(finish, 4000); return () => clearTimeout(t) }
      speak(words[k], 1)
      const t = setTimeout(() => setK(k + 1), 60000 / wpm)
      return () => clearTimeout(t)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [k])
    if (!speechAvailable()) return <div className="text-center text-rose-400">Синтез речи недоступен в этом браузере.</div>
    if (k < 0) return <div className="text-center"><Btn className="!px-10 !py-4" onClick={() => { t0.current = performance.now(); setK(0); inputRef.current?.focus() }} data-testid="dict-start">Начать диктовку ({wpm} слов/мин)</Btn></div>
    return (
      <div className="mx-auto max-w-md space-y-3 text-center">
        <div className="text-muted">Слово {Math.min(k + 1, words.length)} из {words.length}{v === '2' ? ' · пишите задом наперёд' : ''}</div>
        <input ref={inputRef} autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} lang="ru" autoComplete="off" autoCapitalize="off" spellCheck={false}
          onKeyDown={(e) => { if (e.key === 'Enter') { answers.current[answers.current.length] = typed; setTyped('') } }}
          className="w-full rounded-xl border border-line bg-card2 p-3 text-center text-2xl" placeholder="слово + Enter" />
        <div className="text-sm text-muted">Записано: {answers.current.length}</div>
        <Btn variant="ghost" onClick={finish}>Завершить</Btn>
      </div>
    )
}
