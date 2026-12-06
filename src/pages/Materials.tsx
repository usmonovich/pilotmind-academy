import { x } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Btn, Card } from '../components/ui'
import { validateProfile } from '../content/profiles'
import { loadContent } from '../lib/content'
import { newId } from '../lib/run'
import { allPacks, deletePack, savePack, type ImportedPack } from '../lib/storage'
import { validateQuestionnaire } from '../trainers/questionnaire'
import { TRAINERS } from '../trainers/registry'
import { download } from './Settings'

/** Проверка импортируемого пакета. Возвращает текст ошибки или null. */
export function checkPack(kind: ImportedPack['kind'], data: unknown): string | null {
  if (kind === 'questionnaire') return validateQuestionnaire(data) ? null : x('Нужны поля id, title, options (≥2), items[{id,text}]')
  if (kind === 'profile') return validateProfile(data, TRAINERS.map((t) => t.id)) ? null : x('Нужны id, title, steps[{trainerId}] с существующими тренажёрами')
  if (kind === 'words') return Array.isArray(data) && data.length > 0 && data.every((w) => typeof w === 'string') ? null : x('Нужен массив слов')
  return x('Неизвестный тип')
}
const EXAMPLES: Record<string, unknown> = {
  profile: { kind: 'profile', verified: true, title: 'Пример профиля', data: { id: 'uz-aviation', title: 'Узбекистан: проверенный профиль', description: 'Состав по документу …', source: 'Документ, дата', steps: [{ trainerId: 'landolt', config: { time: 300 } }, { trainerId: 'compasses' }] } },
  questionnaire: { kind: 'questionnaire', verified: true, title: 'Пример опросника', data: { id: 'my-q', title: 'Мой опросник', options: ['Да', 'Нет'], items: [{ id: '1', text: 'Утверждение 1' }] } },
  words: { kind: 'words', verified: true, title: 'Пример словаря', data: ['пилот', 'штурман'] },
}

export function Materials() {
  const [packs, setPacks] = useState<ImportedPack[]>([])
  const [msg, setMsg] = useState('')
  const refresh = () => allPacks().then(setPacks).then(loadContent)
  useEffect(() => { refresh() }, [])
  const onFile = async (f: File) => {
    try {
      const j = JSON.parse(await f.text())
      const list = Array.isArray(j) ? j : [j]
      let ok = 0
      const errs: string[] = []
      for (const p of list) {
        const err = checkPack(p.kind, p.data)
        if (err) { errs.push(`${p.title ?? p.kind}: ${err}`); continue }
        const id = `${p.kind}:${(p.data as { id?: string }).id ?? newId()}`
        await savePack({ id, kind: p.kind, title: String(p.title ?? id), verified: p.verified === true, importedAt: Date.now(), data: p.data, trainerId: p.trainerId })
        ok++
      }
      setMsg(x('Загружено: {0}', ok) + (errs.length ? '. ' + x('Ошибки: {0}', errs.join('; ')) : ''))
      refresh()
    } catch { setMsg(x('Не удалось прочитать JSON')) }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{x('Материалы')}</h1>
      <p className="text-muted">{x('Сюда загружаются ваши проверенные материалы: профили отбора (например, подтверждённые требования Узбекистана), опросники с правом использования, словари. Проверенные материалы имеют приоритет над встроенными и никогда не перезаписываются генерацией. Всё хранится на устройстве.')}</p>
      <Card className="space-y-3">
        <label className="inline-block cursor-pointer rounded-xl bg-sky-600 px-4 py-2.5 font-semibold text-white">{x('Загрузить JSON')}<input type="file" accept=".json,application/json" className="hidden" data-testid="pack-file" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} /></label>
        {msg && <div className="text-sm" data-testid="pack-msg">{msg}</div>}
        <div className="text-sm text-muted">{x('Форматы (можно загрузить один объект или массив):')}</div>
        <div className="flex flex-wrap gap-2">{Object.entries(EXAMPLES).map(([k, v]) => <Btn key={k} variant="ghost" className="!py-1.5 text-sm" onClick={() => download(`example-${k}.json`, v)}>{x('Пример')}: {k}</Btn>)}</div>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">{x('Загруженные материалы')}</h2>
        {packs.length === 0 ? <p className="text-sm text-muted">{x('Пока ничего не загружено.')}</p> : (
          <ul className="divide-y divide-line">{packs.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-2 text-sm"><span className="rounded bg-card2 px-1.5 text-xs">{p.kind}</span><span className="flex-1">{p.title}</span>{p.verified ? <span className="text-xs text-emerald-500">{x('проверено')}</span> : <span className="text-xs text-amber-500">{x('не проверено')}</span>}<button type="button" className="text-rose-500" onClick={() => deletePack(p.id).then(refresh)}>✕</button></li>
          ))}</ul>
        )}
      </Card>
      <Card>
        <h2 className="mb-1 font-semibold">{x('Аудио, скриншоты, PDF')}</h2>
        <p className="text-sm text-muted">{x('Такие материалы (например, записи диктантов, бланки, разборы) интегрируются в исходный код платформы после проверки разработчиком: передайте их в репозиторий проекта, и соответствующий тренажёр будет обновлён.')}</p>
      </Card>
    </div>
  )
}
