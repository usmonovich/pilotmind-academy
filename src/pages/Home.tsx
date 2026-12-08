import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Btn, Card, Stat } from '../components/ui'
import { getProfiles } from '../lib/content'
import { tr, useLang, useT, x } from '../lib/i18n'
import { useSettings } from '../lib/settings'
import { recommend, scored, streak, summarize } from '../lib/stats'
import { useResults } from '../lib/useResults'
import { byId, TRAINERS } from '../trainers/registry'

export function Home() {
  const t = useT()
  const lang = useLang()
  const { s } = useSettings()
  const results = useResults()
  const unscored = useMemo(() => new Set(TRAINERS.filter((d) => d.unscored).map((d) => d.id)), [])
  const real = useMemo(() => scored(results ?? [], unscored), [results, unscored])
  const sums = useMemo(() => summarize(real), [real])
  const profile = getProfiles(TRAINERS.map((d) => d.id)).find((p) => p.id === s.profileId) ?? getProfiles([])[0]
  const recs = recommend(profile.steps.map((x) => x.trainerId), sums, s.target).slice(0, 4)
  const today = real.filter((r) => new Date(r.startedAt).toDateString() === new Date().toDateString()).length
  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-gradient-to-br from-sky-600/20 via-card to-card p-5 sm:p-8">
        <h1 className="text-2xl font-black sm:text-4xl">{x('Подготовка к психологическому отбору в авиации')}</h1>
        <p className="mt-2 max-w-2xl text-muted">{x('{0} тренажёров внимания, памяти, пространственного мышления, логики, реакции и координации. Бесплатно, без регистрации, работает офлайн. Задания генерируются заново при каждом запуске.', TRAINERS.length)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/pilot"><Btn>{x('✈ Пошаговая подготовка: пилот')}</Btn></Link>
          <Link to="/abilities"><Btn variant="ghost" data-testid="home-abilities">{x('20 способностей')}</Btn></Link>
          <Link to="/workout"><Btn variant="ghost">{x('Комплексная тренировка 30 / 60 / 90 мин')}</Btn></Link>
          <Link to="/catalog"><Btn variant="ghost">{x('Все тренажёры')}</Btn></Link>
          <Link to="/exam"><Btn variant="ghost">{x('Пробный комплекс')}</Btn></Link>
          <Link to="/plan"><Btn variant="ghost">{x('План и календарь')}</Btn></Link>
          <Link to="/psy"><Btn variant="ghost">{x('Психологический опросник')}</Btn></Link>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={x('Попыток всего')} value={real.length} />
        <Stat label={x('Сегодня')} value={today} />
        <Stat label={x('Дней подряд')} value={streak(real)} />
        <Stat label={x('Освоено методик')} value={`${sums.length}/${TRAINERS.filter((d) => !d.unscored).length}`} />
      </div>
      <Card>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">{x('Рекомендовано сейчас')}</h2><Link className="text-sm text-sky-500" to="/settings">{x('Профиль')}: {x(profile.title).split(':')[0]}</Link></div>
        {recs.length === 0 ? <p className="text-sm text-muted">{x('Все методики профиля выше ориентира {0}% и недавно тренировались. Отличная работа — пройдите полный комплекс.', s.target)}</p> : (
          <div className="grid gap-2 sm:grid-cols-2">{recs.map((r) => { const d = byId(r.trainerId)!; return (
            <Link key={r.trainerId} to={`/t/${r.trainerId}`} className="rounded-xl bg-card2 p-3 hover:ring-2 hover:ring-sky-500"><div className="font-semibold">{tr(d.title, lang)}</div><div className="text-xs text-muted">{x(r.tpl, ...r.args)}</div></Link>) })}</div>
        )}
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">{x('Последние результаты')}</h2>
        {real.length === 0 ? <p className="text-sm text-muted">{t('noData')}</p> : (
          <ul className="divide-y divide-line">{real.slice(-6).reverse().map((r) => (
            <li key={r.id}><Link to={`/result/${r.id}`} className="flex justify-between py-2 text-sm"><span>{tr(byId(r.trainerId)?.title ?? { ru: r.trainerId }, lang)}</span><span className="tabular-nums">{r.score}% · {t(r.rating)}</span></Link></li>
          ))}</ul>
        )}
      </Card>
      <p className="text-center text-xs text-muted">{t('disclaimer')} <Link className="text-sky-500" to="/about">{t('about')}</Link></p>
    </div>
  )
}
