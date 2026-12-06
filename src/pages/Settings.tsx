import { useState } from 'react'
import { Btn, Card, Segmented } from '../components/ui'
import { getProfiles } from '../lib/content'
import { useT, type Lang, x } from '../lib/i18n'
import { useSettings } from '../lib/settings'
import { clearResults, exportBackup, importBackup, validateBackup } from '../lib/storage'
import { TRAINERS } from '../trainers/registry'

export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function SettingsPage() {
  const t = useT()
  const { s, set } = useSettings()
  const [msg, setMsg] = useState('')
  const profiles = getProfiles(TRAINERS.map((d) => d.id))
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t('settings')}</h1>
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2"><span>{t('theme')}</span><Segmented value={s.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'dark', label: t('dark') }, { value: 'light', label: t('light') }]} /></div>
        <div className="flex items-center justify-between gap-2"><span>{t('language')}</span><Segmented value={s.lang} onChange={(v) => set({ lang: v as Lang })} options={[{ value: 'ru', label: 'Русский' }, { value: 'uz', label: 'Oʻzbekcha' }, { value: 'en', label: 'English' }]} /></div>
        <p className="text-xs text-muted">{x('Интерфейс переведён на узбекский и английский; тексты инструкций методик пока основные на русском (перевод отображается там, где он готов).')}</p>
        <label className="flex items-center justify-between gap-2">{x('Тренировочный ориентир, %')}<input type="number" min={50} max={100} value={s.target} onChange={(e) => set({ target: Math.max(50, Math.min(100, Number(e.target.value))) })} className="w-20 rounded-lg border border-line bg-card2 p-1.5" /></label>
        <label className="flex flex-col gap-1">{x('Профиль подготовки')}<select value={s.profileId} onChange={(e) => set({ profileId: e.target.value })} className="rounded-lg border border-line bg-card2 p-2">{profiles.map((p) => <option key={p.id} value={p.id}>{x(p.title)}</option>)}</select></label>
      </Card>
      <Card className="space-y-3">
        <h2 className="font-semibold">{x('Данные')}</h2>
        <p className="text-sm text-muted">{x('Все результаты хранятся только на этом устройстве (IndexedDB). Сделайте резервную копию, чтобы перенести прогресс на другое устройство.')}</p>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={async () => download(`pilotmind-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup())} data-testid="export">{x('Экспорт JSON')}</Btn>
          <label className="cursor-pointer rounded-xl border border-line px-4 py-2.5 font-semibold hover:bg-card2">{x('Импорт JSON')}
            <input type="file" accept="application/json,.json" className="hidden" data-testid="import" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return
              try { const data = JSON.parse(await f.text()); if (!validateBackup(data)) throw new Error('format'); const r = await importBackup(data); setMsg(x('Импортировано: {0} результатов, {1} материалов', r.results, r.packs)) } catch { setMsg(x('Файл не похож на резервную копию PilotMind')) }
              e.target.value = ''
            }} />
          </label>
          <Btn variant="danger" onClick={async () => { if (confirm(x('Удалить все результаты на этом устройстве?'))) { await clearResults(); localStorage.removeItem('pm.exams'); setMsg(x('Результаты удалены')) } }}>{x('Удалить результаты')}</Btn>
        </div>
        {msg && <div className="text-sm" data-testid="settings-msg">{msg}</div>}
      </Card>
    </div>
  )
}
