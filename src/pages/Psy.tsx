import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Btn, Card } from '../components/ui'
import { x } from '../lib/i18n'
import { download } from './Settings'
import { BANK_FORMAT, DEMO_BANK, importBank, isBank, loadBanks, removeBank, type AnswerValue, type QuestionBank } from '../psy/bank'
import { autosaver, deleteSession, exportCsv, exportJson, loadSession, saveSession } from '../psy/answerStorage'
import { answer, clearAnswer, complete, goToNumber, isComplete, newSession, next, goToSkipped, prev, type Session } from '../psy/engine'
import { progressOf } from '../psy/progress'
import { IssueList, ResultsDashboard } from '../psy/ResultsDashboard'
import { loadLicensedConfig, providersFor, saveLicensedConfig, type LicensedConfig, type ScoringResult } from '../psy/scoring'
import { checkCompatibility, hasErrors, validateBank, type Issue } from '../psy/validation'

const labelsOf = (b: QuestionBank) => ({ true: b.labels?.true ? x(b.labels.true) : x('Верно'), false: b.labels?.false ? x(b.labels.false) : x('Неверно') })
const LICENSE_NAMES = { demo: 'ДЕМО', licensed: 'права подтверждены пользователем', unverified: 'права не подтверждены' } as const

/** Пример формата банка — синтетический, для заполнения своим лицензированным материалом. */
const FORMAT_EXAMPLE: QuestionBank = {
  format: BANK_FORMAT, id: 'my-bank', version: '1.0', title: 'Название опросника', edition: 'Точная редакция, как у правообладателя',
  origin: 'Источник и год издания', license: { status: 'licensed', holder: 'Правообладатель', note: 'Номер и дата лицензии / разрешения' },
  labels: { true: 'Верно', false: 'Неверно' }, expectedCount: 3, missing: [], illegible: [],
  items: [{ n: 1, text: 'Текст утверждения 1 — дословно по источнику' }, { n: 2, text: 'Текст утверждения 2' }, { n: 3, text: 'Текст утверждения 3' }],
}

export function PsyPage() {
  const [banks, setBanks] = useState<QuestionBank[] | null>(null)
  const [sessions, setSessions] = useState<Record<string, Session | undefined>>({})
  const [active, setActive] = useState<{ bank: QuestionBank; session: Session; view: 'run' | 'results' } | null>(null)
  const [msg, setMsg] = useState<{ text: string; issues?: Issue[] } | null>(null)
  const refresh = useCallback(async () => {
    const list = await loadBanks()
    const ss: Record<string, Session | undefined> = {}
    for (const b of list) ss[b.id] = await loadSession(b.id)
    setBanks(list); setSessions(ss)
  }, [])
  useEffect(() => { refresh() }, [refresh])

  const open = async (bank: QuestionBank, fresh: boolean) => {
    let s = fresh ? undefined : sessions[bank.id]
    if (s && hasErrors(checkCompatibility(bank, s))) { setMsg({ text: x('Сохранённые ответы несовместимы с текущей версией банка'), issues: checkCompatibility(bank, s) }); return }
    if (!s) { s = newSession(bank); await saveSession(s) }
    setActive({ bank, session: s, view: s.completedAt ? 'results' : 'run' })
  }
  const onFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text())
      if (!isBank(data)) { setMsg({ text: x('Файл не похож на банк вопросов (format: pilotmind-bank-v1)') }); return }
      const issues = validateBank(data)
      if (hasErrors(issues)) { setMsg({ text: x('Банк не загружен: исправьте ошибки'), issues }); return }
      await importBank(data); setMsg({ text: x('Банк загружен на это устройство'), issues }); refresh()
    } catch { setMsg({ text: x('Не удалось прочитать JSON') }) }
  }

  if (active) return <Runner key={active.bank.id} {...active} onExit={() => { setActive(null); refresh() }} onView={(view, session) => setActive({ ...active, view, session })} />
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{x('Психологический опросник')}</h1>
        <p className="text-muted">{x('Модуль прохождения опросников «Верно / Неверно». Ответы сохраняются автоматически и только на этом устройстве. Платформа не содержит клинических опросников, ключей и норм: свой лицензированный банк и механизм подсчёта подключаются отдельно.')}</p>
      </div>
      {msg && <Card data-testid="psy-msg"><div className="mb-1 font-semibold">{msg.text}</div>{msg.issues && <IssueList issues={msg.issues} />}</Card>}
      <div className="space-y-3">
        {banks == null ? <div className="text-muted">…</div> : banks.map((b) => {
          const s = sessions[b.id]
          const p = s ? progressOf(b, s) : null
          const issues = validateBank(b)
          return (
            <Card key={b.id} data-testid={`bank-${b.id}`}>
              <div className="flex flex-wrap items-baseline gap-2">
                <b>{b.id === DEMO_BANK.id ? x(b.title) : b.title}</b>
                <span className={`rounded px-1.5 text-xs ${b.license.status === 'demo' ? 'bg-violet-500/20 text-violet-400' : b.license.status === 'licensed' ? 'bg-emerald-500/20 text-emerald-500' : 'bg-amber-500/20 text-amber-500'}`}>{x(LICENSE_NAMES[b.license.status])}</span>
              </div>
              <div className="text-sm text-muted">{b.edition ? `${b.id === DEMO_BANK.id ? x(b.edition) : b.edition} · ` : ''}{x('{0} вопросов', b.items.length)} · v{b.version}</div>
              {b.license.note && <div className="text-xs text-muted">{b.id === DEMO_BANK.id ? x(b.license.note) : b.license.note}</div>}
              <div className="mt-2"><IssueList issues={issues.filter((i) => i.level !== 'info')} /></div>
              {p && <div className="mt-2 text-sm">{s?.completedAt ? x('Завершено') : x('Отвечено {0} из {1}', p.answered, p.total)}<div className="mt-1 h-2 overflow-hidden rounded-full bg-card2"><div className="h-full bg-sky-500" style={{ width: `${p.pct}%` }} /></div></div>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn onClick={() => open(b, false)} data-testid={`open-${b.id}`}>{!s ? x('Начать') : s.completedAt ? x('Результаты') : x('Продолжить с вопроса {0}', p!.current)}</Btn>
                {s && <Btn variant="ghost" onClick={async () => { if (confirm(x('Удалить ответы на этот опросник?'))) { await deleteSession(b.id); refresh() } }} data-testid={`reset-${b.id}`}>{x('Удалить ответы')}</Btn>}
                {b.id !== DEMO_BANK.id && <Btn variant="ghost" onClick={async () => { if (confirm(x('Удалить банк с этого устройства?'))) { await removeBank(b.id); await deleteSession(b.id); refresh() } }}>{x('Удалить банк')}</Btn>}
              </div>
            </Card>
          )
        })}
      </div>
      <Card>
        <h2 className="mb-1 font-semibold">{x('Подключить свой банк вопросов')}</h2>
        <p className="text-sm text-muted">{x('Загрузите JSON с банком, на использование которого у вас есть права. Он сохраняется только в этом браузере и не попадает в репозиторий или на сервер. Перед загрузкой проверяются нумерация, дубликаты и пропуски.')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="cursor-pointer rounded-xl bg-sky-600 px-4 py-2.5 font-semibold text-white">{x('Загрузить JSON')}<input type="file" accept=".json,application/json" className="hidden" data-testid="bank-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} /></label>
          <Btn variant="ghost" onClick={() => download('bank-format-example.json', FORMAT_EXAMPLE)}>{x('Пример формата')}</Btn>
        </div>
      </Card>
      <LicensedConfigCard />
    </div>
  )
}

function LicensedConfigCard() {
  const [cfg, setCfg] = useState<LicensedConfig | null>(() => loadLicensedConfig())
  const [form, setForm] = useState({ name: cfg?.name ?? '', endpoint: cfg?.endpoint ?? '', bankIds: cfg?.bankIds.join(', ') ?? '', header: cfg?.header ?? 'Authorization', token: '', license: cfg?.license ?? '' })
  const valid = /^https:\/\/\S+$/.test(form.endpoint) && form.name.trim() && form.bankIds.trim() && form.license.trim()
  const inp = 'w-full min-w-0 rounded-lg border border-line bg-card2 p-2 text-sm'
  return (
    <Card data-testid="licensed-card">
      <h2 className="mb-1 font-semibold">{x('Подсчёт результатов (лицензированный сервис)')}</h2>
      <p className="text-sm text-muted">{x('Шкалы рассчитывает только авторизованный механизм правообладателя или его лицензиата. Укажите адрес сервиса: после завершения опросника ответы будут отправлены туда только по вашему подтверждению. Ожидаемый ответ: { license, scales: [{ id, name, value, min, max }], validity?, notes? }.')}</p>
      {cfg && <div className="mt-2 text-sm text-emerald-500">{x('Подключено')}: {cfg.name} · {cfg.endpoint}</div>}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <input className={inp} placeholder={x('Название сервиса')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={inp} placeholder="https://…" value={form.endpoint} onChange={(e) => setForm({ ...form, endpoint: e.target.value })} />
        <input className={inp} placeholder={x('ID банков через запятую')} value={form.bankIds} onChange={(e) => setForm({ ...form, bankIds: e.target.value })} />
        <input className={inp} placeholder={x('Номер лицензии')} value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value })} />
        <input className={inp} placeholder={x('Заголовок ключа')} value={form.header} onChange={(e) => setForm({ ...form, header: e.target.value })} />
        <input className={inp} type="password" placeholder={x('Ключ доступа (хранится только в этом браузере)')} value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} />
      </div>
      <div className="mt-2 flex gap-2">
        <Btn disabled={!valid} onClick={() => { const c = { name: form.name.trim(), endpoint: form.endpoint.trim(), bankIds: form.bankIds.split(',').map((s) => s.trim()).filter(Boolean), header: form.header.trim() || undefined, token: form.token || cfg?.token, license: form.license.trim() }; saveLicensedConfig(c); setCfg(c) }}>{x('Сохранить')}</Btn>
        {cfg && <Btn variant="ghost" onClick={() => { saveLicensedConfig(null); setCfg(null) }}>{x('Отключить')}</Btn>}
      </div>
    </Card>
  )
}

function Runner({ bank, session: s0, view, onExit, onView }: { bank: QuestionBank; session: Session; view: 'run' | 'results'; onExit: () => void; onView: (v: 'run' | 'results', s: Session) => void }) {
  const [s, setS] = useState(s0)
  const [grid, setGrid] = useState(false)
  const saver = useMemo(() => autosaver(200), [])
  const shownAt = useRef(performance.now())
  const labels = labelsOf(bank)
  const isDemo = bank.id === DEMO_BANK.id
  const update = (ns: Session) => { setS(ns); saver.save(ns) }
  useEffect(() => { shownAt.current = performance.now() }, [s.index])
  useEffect(() => {
    const h = () => { saver.flush() }
    document.addEventListener('visibilitychange', h); window.addEventListener('pagehide', h)
    return () => { document.removeEventListener('visibilitychange', h); window.removeEventListener('pagehide', h); saver.flush() }
  }, [saver])
  const p = progressOf(bank, s)
  const item = bank.items[s.index]
  const respond = (v: AnswerValue) => update(answer(bank, s, v, performance.now() - shownAt.current))
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e) => {
    if (view !== 'run' || e.target instanceof HTMLInputElement) return
    if (e.key === '1') respond('true'); else if (e.key === '2') respond('false')
    else if (e.key === 'ArrowRight') update(next(bank, s)); else if (e.key === 'ArrowLeft') update(prev(bank, s))
  }
  useEffect(() => { const h = (e: KeyboardEvent) => keyRef.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [])

  if (view === 'results') return <Results bank={bank} session={s} onBack={() => onView('run', s)} onExit={onExit} />
  const done = isComplete(bank, s)
  const illegible = bank.illegible?.includes(item.n)
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2 text-sm"><button type="button" className="text-sky-500" onClick={async () => { await saver.flush(); onExit() }}>← {x('К списку опросников')}</button><span className="ml-auto text-muted" data-testid="psy-saved">{x('Сохраняется автоматически')}</span></div>
      <div className="sticky top-0 z-10 -mx-3 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex justify-between text-sm"><span data-testid="psy-position">{x('Вопрос {0} из {1}', item.n, bank.items.length)}</span><span className="tabular-nums" data-testid="psy-progress">{p.answered}/{p.total} · {p.pct}%</span></div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-card2"><div className="h-full bg-sky-500 transition-all" style={{ width: `${p.pct}%` }} /></div>
      </div>
      {isDemo && <div className="rounded-lg bg-violet-500/15 px-3 py-1.5 text-sm text-violet-400">{x('ДЕМО — синтетический опросник для проверки модуля.')}</div>}
      {s.index === 0 && bank.instructions && <Card className="text-sm text-muted">{isDemo ? x(bank.instructions) : bank.instructions}</Card>}
      <Card className="min-h-36">
        <div className="text-xs text-muted">№ {item.n}{illegible ? ` · ${x('текст в источнике читается не полностью')}` : ''}</div>
        <div className="mt-2 text-xl leading-snug sm:text-2xl" data-testid="psy-text">{isDemo ? x(item.text) : item.text}</div>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        {(['true', 'false'] as AnswerValue[]).map((v, k) => (
          <Btn key={v} variant={s.answers[item.n] === v ? 'primary' : 'ghost'} className={`!py-5 text-lg ${s.answers[item.n] === v ? '' : ''}`} onClick={() => respond(v)} data-testid={`psy-${v}`} aria-pressed={s.answers[item.n] === v}>
            {labels[v]} <span className="text-xs opacity-60">({k + 1})</span>
          </Btn>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Btn variant="ghost" onClick={() => update(prev(bank, s))} disabled={s.index === 0} data-testid="psy-prev">← {x('Назад')}</Btn>
        <Btn variant="ghost" onClick={() => update(next(bank, s))} disabled={s.index === bank.items.length - 1} data-testid="psy-next">{x('Далее')} →</Btn>
        {s.answers[item.n] && <Btn variant="ghost" onClick={() => update(clearAnswer(bank, s))}>{x('Снять ответ')}</Btn>}
        <Btn variant="ghost" onClick={() => setGrid(!grid)} data-testid="psy-grid-toggle">{x('Все вопросы')}</Btn>
      </div>
      {p.unanswered.length > 0 && p.answered > 0 && (
        <div className="text-sm text-amber-500" data-testid="psy-skipped">{x('Без ответа')}: {p.unanswered.length} · <button type="button" className="underline" onClick={() => update(goToSkipped(bank, s))} data-testid="psy-goto-skipped">{x('к следующему пропущенному')}</button></div>
      )}
      {grid && (
        <Card><div className="grid grid-cols-8 gap-1 sm:grid-cols-12" data-testid="psy-grid">
          {bank.items.map((it, i) => (
            <button key={it.n} type="button" onClick={() => { update(goToNumber(bank, s, it.n)); setGrid(false) }} data-n={it.n}
              className={`rounded-md border py-1 text-xs tabular-nums ${i === s.index ? 'border-sky-500' : 'border-line'} ${s.answers[it.n] ? 'bg-sky-600/30' : 'bg-card2 text-amber-500'}`}>{it.n}</button>
          ))}
        </div></Card>
      )}
      <Btn className="w-full !py-3" disabled={!done} onClick={async () => { const c = complete(bank, s); setS(c); await saveSession(c); onView('results', c) }} data-testid="psy-finish">
        {done ? x('Завершить и перейти к результатам') : x('Завершить можно после ответа на все вопросы ({0} осталось)', p.unanswered.length)}
      </Btn>
    </div>
  )
}

function Results({ bank, session, onBack, onExit }: { bank: QuestionBank; session: Session; onBack: () => void; onExit: () => void }) {
  const providers = providersFor(bank)
  const [result, setResult] = useState<ScoringResult | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const run = async (i: number) => {
    const pr = providers[i]
    if (pr.kind === 'licensed' && !confirm(x('Отправить ответы в сервис «{0}» для расчёта по лицензии?', pr.name))) return
    setBusy(true); setErr('')
    try { setResult(await pr.score(bank, session)) } catch (e) { setErr(x((e as Error).message)) } finally { setBusy(false) }
  }
  useEffect(() => { const d = providers.findIndex((p) => p.kind === 'demo'); if (d >= 0) run(d) /* демо считается локально */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const labels = labelsOf(bank)
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex gap-3 text-sm"><button type="button" className="text-sky-500" onClick={onExit}>← {x('К списку опросников')}</button><button type="button" className="text-sky-500" onClick={onBack}>{x('Просмотреть ответы')}</button></div>
      <h1 className="text-2xl font-bold">{bank.id === DEMO_BANK.id ? x(bank.title) : bank.title}</h1>
      {providers.filter((p) => p.kind === 'licensed').map((p) => <Btn key={p.id} disabled={busy} onClick={() => run(providers.indexOf(p))}>{x('Рассчитать через «{0}»', p.name)}</Btn>)}
      {err && <Card className="text-rose-400">{err}</Card>}
      <ResultsDashboard bank={bank} session={session} result={result} />
      <Card>
        <h2 className="mb-2 font-semibold">{x('Экспорт ответов')}</h2>
        <p className="mb-2 text-xs text-muted">{x('Файл с ответами — персональные данные. Храните его в надёжном месте и передавайте только специалисту.')}</p>
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" onClick={() => download(`answers-${bank.id}.json`, exportJson(session, bank.title))} data-testid="psy-export-json">JSON</Btn>
          <Btn variant="ghost" onClick={() => { const blob = new Blob(['﻿' + exportCsv(bank.items, session, labels)], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `answers-${bank.id}.csv`; a.click(); URL.revokeObjectURL(a.href) }} data-testid="psy-export-csv">CSV</Btn>
        </div>
      </Card>
    </div>
  )
}
