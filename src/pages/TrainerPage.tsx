import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ResultView } from '../components/ResultView'
import { TrainerProgress } from '../components/TrainerProgress'
import { abilityOfTrainer, detectLevel, levelConfig, type Level } from '../content/abilities'
import { Btn, Card } from '../components/ui'
import { useLocalStorage } from '../lib/hooks'
import { tr, useLang, useT, x } from '../lib/i18n'
import { randomSeed } from '../lib/rng'
import { finishRun } from '../lib/run'
import { byId, defaultConfig } from '../trainers/registry'
import { categoryNames, sourceNames, type Config, type Mode, type RunResult, type SettingDef, type TrainerDef } from '../trainers/types'

export function SettingInput({ s, value, onChange }: { s: SettingDef; value: Config[string]; onChange: (v: Config[string]) => void }) {
  const lang = useLang()
  const label = <span className="text-sm text-muted">{tr(s.label, lang)}</span>
  if (s.type === 'boolean') return <label className="flex items-center gap-2"><input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5" />{label}</label>
  if (s.type === 'select') return <label className="flex min-w-0 flex-col gap-1">{label}<select value={String(value)} onChange={(e) => onChange(e.target.value)} className="w-full min-w-0 truncate rounded-lg border border-line bg-card2 p-2">{s.options!.map((o) => <option key={o.value} value={o.value}>{tr(o.label, lang)}</option>)}</select></label>
  return <label className="flex min-w-0 flex-col gap-1">{label}<input type="number" inputMode="numeric" min={s.min} max={s.max} step={s.step} value={Number(value)} onChange={(e) => onChange(Math.max(s.min ?? -Infinity, Math.min(s.max ?? Infinity, Number(e.target.value))))} className="w-full min-w-0 rounded-lg border border-line bg-card2 p-2" /></label>
}

export function useTrainerConfig(def: TrainerDef) {
  const [all, setAll] = useLocalStorage<Record<string, Config>>('pm.trainerConfig', {})
  const cfg = { ...defaultConfig(def), ...(all[def.id] ?? {}) }
  return [cfg, (c: Config) => setAll((a) => ({ ...a, [def.id]: c }))] as const
}

/** Прохождение одного тренажёра: инструкция → упражнение → результат. Используется и в комплексе. */
export function TrainerFlow({ def, config, mode, examId, onDone, autoStart }: { def: TrainerDef; config: Config; mode: Mode; examId?: string; onDone?: (r: RunResult) => void; autoStart?: boolean }) {
  const [seed, setSeed] = useState(() => randomSeed())
  const [stage, setStage] = useState<'run' | 'result'>(autoStart ? 'run' : 'run')
  const [startedAt, setStartedAt] = useState(Date.now())
  const [result, setResult] = useState<RunResult | null>(null)
  const Run = def.Run
  if (stage === 'result' && result) return <ResultView r={result} onRetry={onDone ? undefined : () => { setSeed(randomSeed()); setStartedAt(Date.now()); setResult(null); setStage('run') }} />
  return <Run key={seed} config={config} seed={seed} mode={mode} onFinish={async (o) => {
    const r = await finishRun(def, o, { seed, mode, config, startedAt, examId })
    if (onDone) onDone(r)
    else { setResult(r); setStage('result') }
  }} />
}

export function TrainerPage() {
  const { id } = useParams()
  const def = id ? byId(id) : undefined
  if (!def) return <div className="py-20 text-center">{x('Тренажёр не найден.')} <Link className="text-sky-500" to="/catalog">{x('К списку')}</Link></div>
  return <TrainerIntro key={def.id} def={def} />
}

function TrainerIntro({ def }: { def: TrainerDef }) {
  const t = useT()
  const lang = useLang()
  const [cfg, setCfg] = useTrainerConfig(def)
  const [mode, setMode] = useState<Mode | null>(null)
  const ability = abilityOfTrainer(def.id)
  const level = ability ? detectLevel(ability, cfg) : null
  // пресет из ссылки (?variant=hide) — применяется один раз и сохраняется как настройка тренажёра
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (![...params.keys()].length) return
    const ab = abilityOfTrainer(def.id)
    const lv = Number(params.get('level'))
    // ?level=N применяет готовый уровень способности; остальные параметры ссылки накладываются поверх
    const patch: Config = ab && [1, 2, 3].includes(lv) ? levelConfig(ab, lv as Level) : {}
    for (const sd of def.settings) {
      const v = params.get(sd.key)
      if (v == null) continue
      patch[sd.key] = sd.type === 'number' ? Number(v) : sd.type === 'boolean' ? v === 'true' : v
    }
    if (Object.keys(patch).length) setCfg({ ...cfg, ...patch })
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (mode) return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-sm"><button type="button" className="text-sky-500" onClick={() => setMode(null)}>← {tr(def.title, lang)}</button></div>
      <TrainerFlow def={def} config={cfg} mode={mode} />
    </div>
  )
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link to="/catalog" className="text-sm text-sky-500">← {t('catalog')}</Link>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl" data-testid="trainer-title">{tr(def.title, lang)}</h1>
        <div className="text-sm text-muted">{tr(categoryNames[def.category], lang)} · {tr(def.short, lang)}</div>
      </div>
      {(def.needsKeyboard || def.needsAudio) && (
        <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          {def.needsKeyboard && <div>⌨ {x(def.id === 'maze' ? 'Удобнее проходить с физической клавиатурой; на телефоне есть экранные стрелки.' : 'Удобнее проходить с физической клавиатурой.')}</div>}
          {def.needsAudio && <div>🔊 {x(def.id === 'dictation' || def.id === 'auditory-memory' ? 'Нужен звук и встроенный синтезатор речи с русским голосом.' : 'Нужен звук.')}</div>}
        </div>
      )}
      <Card>
        <h2 className="mb-2 font-semibold">{t('instructions')}</h2>
        <div className="space-y-2">{def.instructions.map((p, i) => <p key={i}>{tr(p, lang)}</p>)}</div>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">{t('criteria')}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{def.criteria.map((c, i) => <li key={i}>{tr(c, lang)}</li>)}</ul>
        <div className="mt-2 text-xs text-muted">{x('Источник')}: {tr(sourceNames[def.criteriaSource], lang)}</div>
      </Card>
      {ability && (
        <Card data-testid="levels">
          <h2 className="mb-2 font-semibold">{x('Уровень сложности')}</h2>
          <div className="grid grid-cols-3 gap-2">{([1, 2, 3] as Level[]).map((l) => (
            <button key={l} type="button" onClick={() => setCfg({ ...cfg, ...levelConfig(ability, l) })} data-testid={`level-${l}`} aria-pressed={level === l}
              className={`rounded-xl border p-2 text-sm font-semibold ${level === l ? 'border-sky-500 bg-sky-600 text-white' : 'border-line bg-card2 hover:border-sky-500'}`}>
              {x('Уровень {0}', l)}<div className="text-xs font-normal opacity-80">{x(['лёгкий', 'средний', 'сложный'][l - 1])}</div>
            </button>
          ))}</div>
          <div className="mt-2 text-xs text-muted">{level ? x('Параметры уровня применены. Их можно изменить ниже.') : x('Выбраны свои параметры. Нажмите уровень, чтобы применить готовый набор.')}</div>
          <div className="mt-1 text-xs text-muted">{x('Научная основа')}: {ability.source}</div>
        </Card>
      )}
      {def.settings.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">{t('config')}</h2>
          <div className="grid gap-3 sm:grid-cols-2">{def.settings.map((s) => <SettingInput key={s.key} s={s} value={cfg[s.key]} onChange={(v) => { const { __level: _, ...rest } = cfg; void _; setCfg({ ...rest, [s.key]: v }) }} />)}</div>
          <button type="button" className="mt-3 text-sm text-sky-500" onClick={() => setCfg(defaultConfig(def))}>{x('Сбросить параметры')}</button>
        </Card>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Btn className="flex-1 !py-3.5 text-lg" onClick={() => setMode('timed')} data-testid="start-timed">{def.unscored ? t('start') : t('startTimed')}</Btn>
        {!def.unscored && <Btn variant="ghost" className="flex-1 !py-3.5" onClick={() => setMode('familiar')} data-testid="start-familiar">{t('startFamiliar')}</Btn>}
      </div>
      <p className="text-center text-xs text-muted">{x('Задания генерируются заново при каждом запуске.')} {t('disclaimer')}</p>
      {!def.unscored && <TrainerProgress trainerId={def.id} />}
    </div>
  )
}
