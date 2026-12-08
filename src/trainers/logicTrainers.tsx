import { x as tx } from '../lib/i18n'
import { getWordBank } from '../lib/content'
import { useRef, useState } from 'react'
import { QuizRunner } from '../components/QuizRunner'
import { MatrixFigSvg } from '../components/svg'
import { Btn, RunBar } from '../components/ui'
import { useKey, useTimer } from '../lib/hooks'
import { countSetting, limit, num, str, timeSetting, useGen } from './common'
import { figKey, genArith, genCodeKey, genMatrix, genOdd, genPatternRow, genQuant, genSeries, patternCoefficient, type Rel } from './gen'
import { rateByScore, type Outcome, type Rating, type TrainerDef } from './types'
import type { Rng } from '../lib/rng'

/* ═════ Установление закономерностей ═════ */
export const patterns: TrainerDef = {
  id: 'patterns', category: 'logic',
  title: { ru: 'Установление закономерностей', uz: 'Qonuniyatlarni aniqlash', en: 'Pattern matching' },
  short: { ru: 'Найдите слова, буквенная структура которых совпадает с кодом из знаков', en: 'Find words whose letter structure matches the symbol code' },
  instructions: [
    { ru: 'Слева в каждой строке — код из знаков. Одинаковые знаки обозначают одинаковые буквы, разные знаки — разные буквы.' },
    { ru: 'Отметьте в строке все слова, буквы которых повторяются точно так же, как знаки кода. Например, код «=!X=» подходит к слову «окно» (первая и последняя буквы совпадают, остальные разные).' },
    { ru: 'В строке может быть от нуля до пяти подходящих слов. Повторное нажатие снимает отметку.' },
  ],
  criteria: [
    { ru: 'Коэффициент успешности по Руководству 57-р: A = (Д − П) / (Д + О) × S, где Д — слов, которые нужно отметить, П — пропуски, О — ошибочные отметки, S — просмотрено слов.' },
    { ru: 'Тренировочный балл = (найдено − ошибок) / Д. Ориентир: ≥ 90 % — отлично, ≥ 75 % — норма. Время по 57-р: 8–9 минут.' },
  ],
  criteriaSource: 'order-57r',
  settings: [timeSetting(300), { key: 'rows', label: { ru: 'Строк' }, type: 'number', min: 5, max: 40, step: 1, default: 25 }],
  timeKey: 'time',
  metricLabels: { A: { ru: 'Коэффициент A (57-р)' }, viewedWords: { ru: 'Просмотрено слов' } },
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const rows = useGen(seed, (rng) => Array.from({ length: num(config, 'rows', 25) }, () => genPatternRow(rng, getWordBank())))
    const [sel, setSel] = useState<Set<string>>(new Set())
    const done = useRef(false)
    const finish = () => {
      if (done.current) return
      done.current = true
      const lastRow = Math.max(-1, ...[...sel].map((k) => Number(k.split(':')[0])))
      const viewedRows = mode === 'familiar' ? rows.length : lastRow + 1
      let D = 0, P = 0, O = 0, H = 0
      const details = rows.map((r, ri) => {
        r.words.forEach((_, wi) => {
          if (ri >= viewedRows) return
          const m = r.matches[wi], s = sel.has(`${ri}:${wi}`)
          if (m) { D++; if (s) H++; else P++ } else if (s) O++
        })
        return { label: `${ri + 1}. ${r.code}`, expected: r.words.filter((_, wi) => r.matches[wi]).join(', ') || '—', given: r.words.filter((_, wi) => sel.has(`${ri}:${wi}`)).join(', ') || '—', ok: r.words.every((_, wi) => r.matches[wi] === sel.has(`${ri}:${wi}`)) }
      })
      const S = viewedRows * 5
      onFinish({ durationMs: timer.getElapsed(), total: D, correct: H, wrong: O, missed: P, accuracy: H + O ? H / (H + O) : 0,
        score: D ? Math.max(0, Math.round(((H - O) / D) * 100)) : 0, metrics: { A: patternCoefficient(D, P, O, S), viewedWords: S }, details })
    }
    const fin = useRef(finish); fin.current = finish
    const timer = useTimer(limit(mode, num(config, 'time', 300)), () => fin.current())
    const toggle = (k: string) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
    return (
      <div>
        <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} onFinish={finish} />
        <div className="mx-auto max-w-2xl space-y-2">
          {rows.map((r, ri) => (
            <div key={ri} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-card p-2">
              <span className="w-6 text-xs text-muted">{ri + 1}</span>
              <span className="rounded-lg bg-card2 px-2 py-1 font-mono text-lg font-bold tracking-wider text-amber-500">{r.code}</span>
              {r.words.map((w, wi) => {
                const k = `${ri}:${wi}`
                return <button key={k} type="button" onClick={() => toggle(k)} data-match={import.meta.env.MODE === 'test' ? r.matches[wi] : undefined}
                  className={`rounded-lg border px-2.5 py-1 ${sel.has(k) ? 'border-sky-500 bg-sky-600 text-white' : 'border-line bg-card2'}`}>{w}</button>
              })}
            </div>
          ))}
        </div>
      </div>
    )
  },
}

/* ═════ Количественные отношения ═════ */
export const quantitative: TrainerDef = {
  id: 'quantitative', category: 'logic',
  title: { ru: 'Количественные отношения', uz: 'Miqdoriy munosabatlar', en: 'Quantitative relations' },
  short: { ru: 'По отношениям А–Б и Б–В определите отношение А и В', en: 'Infer A vs C from A–B and B–C' },
  instructions: [
    { ru: 'Даны два утверждения о трёх людях. Определите, как соотносятся первый и третий из них: у первого величина больше, меньше, они равны или однозначно определить нельзя.' },
    { ru: 'Будьте внимательны к порядку слов: «Б младше, чем А» означает, что А старше Б.' },
  ],
  criteria: [{ ru: 'По Руководству 57-р — 18 задач за 10 минут. Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'order-57r',
  settings: [countSetting(18, 5, 60), timeSetting(600),
    { key: 'numeric', label: { ru: 'Задачи с числами' }, type: 'select', default: 'mixed', options: [{ value: 'no', label: { ru: 'Без чисел' } }, { value: 'yes', label: { ru: 'Только с числами' } }, { value: 'mixed', label: { ru: 'Вперемешку' } }] }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const nm = str(config, 'numeric', 'mixed')
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 18) }, (_, i) => {
      const t = genQuant(rng, nm === 'yes' || (nm === 'mixed' && rng.chance(0.5)))
      return { ...t, label: `${i + 1}. ${t.text.join(' ')}`, options: (['>', '<', '=', '?'] as Rel[]).map((r) => ({ value: r, label: r === '?' ? tx('Нельзя определить') : `${t.a} ${r === '>' ? '>' : r === '<' ? '<' : '='} ${t.c}` })) }
    }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 600))} input="choice" optionsCols={2} allowBack onFinish={onFinish}
      render={(t) => <div className="w-full rounded-2xl bg-card2 p-4 text-lg leading-relaxed">{t.text.map((s, k) => <p key={k}>{s}</p>)}<p className="mt-2 font-semibold">{t.question}?</p></div>} />
  },
}

/* ═════ Числовые ряды ═════ */
export const series: TrainerDef = {
  id: 'series', category: 'logic',
  title: { ru: 'Числовые ряды', uz: 'Sonli qatorlar', en: 'Number series' },
  short: { ru: 'Найдите закономерность и продолжите ряд', en: 'Find the rule and continue the series' },
  instructions: [{ ru: 'Определите правило, по которому построен ряд, и введите следующее число. Встречаются арифметические и геометрические прогрессии, чередования, квадраты, два перемежающихся ряда.' }],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(15, 5, 60), timeSetting(420), { key: 'level', label: { ru: 'Сложность' }, type: 'number', min: 1, max: 3, step: 1, default: 2 }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 15) }, (_, i) => { const t = genSeries(rng, num(config, 'level', 2)); return { ...t, answer: String(t.answer), label: `${i + 1}. ${t.shown.join(', ')} (${t.rule})` } }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 420))} input="number" onFinish={onFinish}
      render={(t) => <div className="rounded-2xl bg-card2 px-4 py-6 text-center font-mono text-2xl font-bold sm:text-3xl">{t.shown.join(',  ')},  ?</div>} />
  },
}

/* ═════ Лишнее слово ═════ */
export const oddWord: TrainerDef = {
  id: 'odd-word', category: 'logic',
  title: { ru: 'Лишнее слово', uz: 'Ortiqcha so‘z', en: 'Odd word out' },
  short: { ru: 'Найдите слово, не подходящее к остальным', en: 'Find the word that does not belong' },
  instructions: [{ ru: 'Четыре слова из пяти объединены общим понятием. Выберите лишнее (клавиши 1–5).' }],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(20, 5, 60), timeSetting(240)],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 20) }, (_, i) => { const t = genOdd(rng); return { ...t, label: `${i + 1}. ${t.category}; лишнее — ${t.oddCategory}`, options: t.words.map((w) => ({ value: w, label: w })) } }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 240))} input="choice" optionsCols={1} onFinish={onFinish} render={() => <div className="text-lg font-semibold">{tx('Какое слово лишнее?')}</div>} />
  },
}

/* ═════ Абстрактные матрицы ═════ */
export const matrices: TrainerDef = {
  id: 'matrices', category: 'logic',
  title: { ru: 'Абстрактные матрицы', uz: 'Abstrakt matritsalar', en: 'Abstract matrices' },
  short: { ru: 'Найдите недостающую фигуру матрицы 3×3 (задания в стиле прогрессивных матриц)', en: 'Find the missing cell of a 3×3 matrix' },
  instructions: [
    { ru: 'В каждой строке фигуры изменяются по правилам: форма, количество и заливка могут быть постоянными, нарастать слева направо или перебирать три значения.' },
    { ru: 'Найдите правило и выберите фигуру для пустой клетки (клавиши 1–6). Задания собственные, генерируются автоматически; оригинальные материалы теста Равена не используются.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(12, 4, 60), timeSetting(600), { key: 'level', label: { ru: 'Сложность' }, type: 'number', min: 1, max: 2, step: 1, default: 2 }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 12) }, (_, i) => { const t = genMatrix(rng, num(config, 'level', 2)); return { ...t, label: `${i + 1}`, answer: String(t.options.findIndex((o) => figKey(o) === t.answer) + 1), options: t.options.map((f, k) => ({ value: String(k + 1), label: <span className="flex flex-col items-center"><MatrixFigSvg f={f} size={60} /><span className="text-xs">{k + 1}</span></span> })) } }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 600))} input="choice" optionsCols={3} onFinish={onFinish}
      render={(t) => <div className="grid grid-cols-3 gap-1 rounded-xl bg-card2 p-2">{t.cells.map((f, k) => <MatrixFigSvg key={k} f={f} size={76} />)}<div className="grid h-[76px] w-[76px] place-items-center rounded-md border-2 border-dashed border-sky-500 text-3xl text-sky-500">?</div></div>} />
  },
}

/* ═════ Устный счёт ═════ */
export const arithmetic: TrainerDef = {
  id: 'arithmetic', category: 'math',
  title: { ru: 'Устный счёт', uz: 'Og‘zaki hisob', en: 'Mental arithmetic' },
  short: { ru: 'Решайте примеры в уме на время', en: 'Solve arithmetic in your head against the clock' },
  instructions: [{ ru: 'Решите пример в уме и введите ответ. Ввод — цифровой клавиатурой на экране или с клавиатуры, Enter — ответить.' }],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных от всех заданий — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(30, 5, 100), timeSetting(180), { key: 'level', label: { ru: 'Сложность' }, type: 'number', min: 1, max: 3, step: 1, default: 2 }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 30) }, (_, i) => { const t = genArith(rng, num(config, 'level', 2)); return { ...t, answer: String(t.answer), label: `${i + 1}. ${t.text}` } }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 180))} input="number" onFinish={onFinish}
      render={(t) => <div className="rounded-2xl bg-card2 px-6 py-6 font-mono text-4xl font-bold">{t.text} = ?</div>} />
  },
}

/* ═════ Шифровка ═════ */
export const coding: TrainerDef = {
  id: 'coding', category: 'memory',
  title: { ru: 'Шифровка', uz: 'Shifrlash', en: 'Symbol coding' },
  short: { ru: 'Заменяйте цифры знаками по ключу; во второй серии ключ меняется', en: 'Encode digits with symbols; the key changes in series 2' },
  instructions: [
    { ru: 'Вверху ключ: каждой цифре 1–9 соответствует знак. Для каждой цифры в строке выберите её знак как можно быстрее.' },
    { ru: 'Серия I — с первым ключом, серия II — с новым ключом: проверяется, как быстро вы перестраиваете навык. В варианте «по памяти» ключ во второй серии скрыт — его нужно запомнить заранее.' },
  ],
  criteria: [
    { ru: 'По Руководству 57-р основной показатель — количество знаков во второй серии за 5 минут (по 5 минут на серию).' },
    { ru: 'Тренировочный ориентир: точность ≥ 95 % и ≥ 25 знаков/мин во II серии — отлично; ≥ 90 % и ≥ 15 знаков/мин — норма.' },
  ],
  criteriaSource: 'order-57r',
  settings: [timeSetting(120, 600), { key: 'memory', label: { ru: 'Во II серии ключ скрыт (по памяти)' }, type: 'boolean', default: false }],
  timeKey: 'time',
  metricLabels: { series1: { ru: 'Знаков в I серии' }, series2: { ru: 'Знаков во II серии' }, rate2: { ru: 'Темп II серии, знаков/мин' } },
  rate: (o): Rating => {
    const r = o.metrics.rate2 ?? 0, a = o.accuracy * 100
    return a >= 95 && r >= 25 ? 'excellent' : a >= 90 && r >= 15 ? 'norm' : 'weak'
  },
  Run: ({ config, seed, mode, onFinish }) => <CodingRun seed={seed} mode={mode} sec={num(config, 'time', 120)} memory={config.memory === true} onFinish={onFinish} />,
}
function CodingRun({ seed, mode, sec, memory, onFinish }: { seed: number; mode: string; sec: number; memory: boolean; onFinish: (o: Outcome) => void }) {
  const data = useGen(seed, (rng: Rng) => ({ keys: [genCodeKey(rng), genCodeKey(rng)], digits: [Array.from({ length: 400 }, () => rng.int(1, 9)), Array.from({ length: 400 }, () => rng.int(1, 9))], order: [rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]), rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8])] }))
  const [stage, setStage] = useState<0 | 'pause' | 1>(0)
  const stats = useRef<{ ok: number; bad: number; ms: number }[]>([])
  const done = (s: { ok: number; bad: number; ms: number }) => {
    stats.current.push(s)
    if (stats.current.length === 1) return setStage('pause')
    const [a, b] = stats.current
    const ok = a.ok + b.ok, bad = a.bad + b.bad
    const acc = ok + bad ? ok / (ok + bad) : 0
    const rate2 = Math.round((b.ok / Math.max(0.05, b.ms / 60000)) * 10) / 10
    onFinish({ durationMs: a.ms + b.ms, total: ok + bad, correct: ok, wrong: bad, missed: 0, accuracy: acc,
      score: Math.min(100, Math.round((rate2 / 25) * 100 * acc)), metrics: { series1: a.ok, series2: b.ok, rate2 } })
  }
  if (stage === 'pause') return (
    <div className="mx-auto max-w-md space-y-4 text-center">
      <h3 className="text-xl font-bold">Серия I завершена: {stats.current[0].ok} знаков</h3>
      <p>{memory ? tx('Во II серии будет новый ключ. Во время работы он будет скрыт — запомните его сейчас:') : tx('Во II серии будет новый ключ.')}</p>
      {memory && <KeyTable k={data.keys[1]} />}
      <Btn onClick={() => setStage(1)} data-testid="series2">{tx('Начать серию II')}</Btn>
    </div>
  )
  const sIdx = stage
  return <CodingSeries key={sIdx} k={data.keys[sIdx]} digits={data.digits[sIdx]} order={data.order[sIdx]} hideKey={memory && sIdx === 1} label={sIdx + 1} sec={mode === 'familiar' ? null : sec} onDone={done} />
}
function CodingSeries({ k, digits, order, hideKey, label, sec, onDone }: { k: string[]; digits: number[]; order: number[]; hideKey: boolean; label: number; sec: number | null; onDone: (s: { ok: number; bad: number; ms: number }) => void }) {
  const [pos, setPos] = useState(0)
  const st = useRef({ ok: 0, bad: 0 })
  const fin = useRef(false)
  const end = () => { if (fin.current) return; fin.current = true; onDone({ ...st.current, ms: timer.getElapsed() }) }
  const endRef = useRef(end); endRef.current = end
  const timer = useTimer(sec, () => endRef.current())
  const pick = (sym: string) => {
    if (k[digits[pos] - 1] === sym) st.current.ok++
    else st.current.bad++
    if (pos + 1 >= digits.length) return end()
    setPos(pos + 1)
  }
  useKey((e) => { const n = Number(e.key); if (n >= 1 && n <= 9) pick(k[order[n - 1]]) }, [pos])
  const cur = digits.slice(pos, pos + 8)
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={tx('Серия {0} · {1}', label, st.current.ok)} onFinish={end} />
      <div className="mx-auto max-w-xl space-y-4">
        {!hideKey ? <KeyTable k={k} /> : <div className="text-center text-sm text-muted">{tx('Ключ скрыт — работайте по памяти')}</div>}
        <div className="flex justify-center gap-2 font-mono text-3xl">{cur.map((d, i) => <span key={pos + i} className={`grid h-14 w-11 place-items-center rounded-lg ${i === 0 ? 'bg-sky-600 text-white' : 'bg-card2 opacity-60'}`}>{d}</span>)}</div>
        <div className="grid grid-cols-3 gap-2">{order.map((i) => <button key={i} type="button" data-sym={k[i]} className="h-14 rounded-xl border border-line bg-card2 text-3xl" onClick={() => pick(k[i])}>{k[i]}</button>)}</div>
      </div>
    </div>
  )
}
function KeyTable({ k }: { k: string[] }) {
  return <div className="grid grid-cols-9 overflow-hidden rounded-xl border border-line text-center">{k.map((s, i) => <div key={i} className="border-r border-line last:border-0"><div className="bg-card2 text-sm">{i + 1}</div><div className="text-2xl">{s}</div></div>)}</div>
}
