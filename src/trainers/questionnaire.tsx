import { x } from '../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { Btn } from '../components/ui'
import { allPacks } from '../lib/storage'
import type { TrainerDef } from './types'

export interface Questionnaire {
  id: string
  title: string
  instructions?: string
  /** Варианты ответа, общие для всех вопросов */
  options: string[]
  items: { id: string; text: string }[]
  source?: string
}
export function validateQuestionnaire(q: unknown): q is Questionnaire {
  const x = q as Questionnaire
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.options) && x.options.length >= 2 &&
    Array.isArray(x.items) && x.items.length > 0 && x.items.every((i) => typeof i.id === 'string' && typeof i.text === 'string')
}
/** Встроенный ознакомительный опросник платформы: нейтральные вопросы о подготовке, без клинических шкал и без интерпретации. */
export const DEMO_QUESTIONNAIRE: Questionnaire = {
  id: 'pm-demo-habits',
  title: 'Ознакомительный опросник: формат и темп ответов',
  instructions: 'Это тренировка самого формата «прочитал — ответил». Вопросы собственные и нейтральные; клинические опросники (MMPI/СМИЛ и др.) здесь не воспроизводятся. Отвечайте честно и без долгих раздумий — так же стоит отвечать и на реальном обследовании.',
  options: ['Верно', 'Неверно'],
  items: [
    'Я обычно планирую день заранее.', 'Мне легче учиться утром, чем вечером.', 'Перед важным делом я стараюсь хорошо выспаться.',
    'Я предпочитаю работать в команде, а не в одиночку.', 'Я занимаюсь спортом хотя бы раз в неделю.', 'Мне нравится разбираться в технике.',
    'Я довожу начатое дело до конца.', 'Я часто читаю книги или статьи об авиации.', 'Я спокойно отношусь к работе по строгому расписанию.',
    'Я легко запоминаю номера телефонов.', 'В незнакомом городе я быстро ориентируюсь.', 'Я предпочитаю заранее знать формат экзамена.',
  ].map((text, i) => ({ id: `q${i + 1}`, text })),
}

export const questionnaire: TrainerDef = {
  id: 'questionnaire', category: 'personality',
  title: { ru: 'Психологические опросники (ознакомление)', uz: 'So‘rovnomalar bilan tanishish', en: 'Questionnaire familiarization' },
  short: { ru: 'Привыкните к формату длинного опросника; можно загрузить свой разрешённый опросник', en: 'Get used to long questionnaires; import your own authorized one' },
  instructions: [
    { ru: 'Опросник показывает утверждения по одному. Отвечайте сразу, честно, не пытаясь «угадать правильный ответ»: у личностных опросников есть шкалы достоверности, и попытки приукрасить себя видны.' },
    { ru: 'Платформа не содержит клинических вопросов MMPI/СМИЛ и не интерпретирует ответы. Если у вас есть опросник с правом использования, импортируйте его в разделе «Материалы» (формат JSON).' },
  ],
  criteria: [{ ru: 'Оценка не выставляется. Сохраняются только время прохождения и средний темп ответа — для привыкания к объёму.' }],
  criteriaSource: 'platform', unscored: true,
  settings: [],
  metricLabels: { secPerItem: { ru: 'Секунд на вопрос' } },
  rate: () => 'norm',
  Run: ({ onFinish }) => {
    const [list, setList] = useState<Questionnaire[]>([DEMO_QUESTIONNAIRE])
    const [q, setQ] = useState<Questionnaire | null>(null)
    const [i, setI] = useState(0)
    const ans = useRef<string[]>([])
    const t0 = useRef(0)
    useEffect(() => { allPacks().then((ps) => setList([DEMO_QUESTIONNAIRE, ...ps.filter((p) => p.kind === 'questionnaire' && validateQuestionnaire(p.data)).map((p) => p.data as Questionnaire)])) }, [])
    if (!q) return (
      <div className="mx-auto max-w-lg space-y-2">
        {list.map((x) => <Btn key={x.id} variant="ghost" className="w-full text-left" onClick={() => { setQ(x); t0.current = performance.now() }}>{x.title} · {x.items.length} вопр.</Btn>)}
      </div>
    )
    const pick = (o: string) => {
      ans.current[i] = o
      if (i + 1 >= q.items.length) {
        const ms = performance.now() - t0.current
        onFinish({ durationMs: ms, total: q.items.length, correct: q.items.length, wrong: 0, missed: 0, accuracy: 1, score: 100, rating: 'norm', metrics: { secPerItem: Math.round((ms / 1000 / q.items.length) * 10) / 10 },
          summary: x('Ответы сохранены только как факт прохождения. Интерпретация не проводится.'), details: q.items.map((it, k) => ({ label: it.text, given: ans.current[k] })) })
      } else setI(i + 1)
    }
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="text-sm text-muted">{q.title} · {i + 1}/{q.items.length}</div>
        {i === 0 && q.instructions && <p className="rounded-xl bg-card2 p-3 text-sm">{q.instructions}</p>}
        <div className="rounded-2xl border border-line p-5 text-xl">{q.items[i].text}</div>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(q.options.length, 3)}, minmax(0,1fr))` }}>{q.options.map((o) => <Btn key={o} variant="soft" onClick={() => pick(o)}>{o}</Btn>)}</div>
      </div>
    )
  },
}
