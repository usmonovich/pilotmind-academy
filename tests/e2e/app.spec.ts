import { expect, test, type Page } from '@playwright/test'

const errorsOf = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(x.message)); return e }

async function solveSequence(page: Page, seq: { n: number; red: boolean }[]) {
  for (const s of seq) await page.locator(`[data-testid=seq-grid] button[data-n="${s.n}"][data-red="${s.red}"]`).click()
}
const kctSeq = () => { const r: { n: number; red: boolean }[] = []; for (let i = 0; i < 25; i++) { r.push({ n: i + 1, red: false }); if (i < 24) r.push({ n: 24 - i, red: true }) } return r }

test('главная и каталог: все тренажёры перечислены, поиск работает', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('психологическому отбору')
  await page.goto('./#/catalog')
  const cards = page.locator('[data-testid=catalog-list] > a')
  expect(await cards.count()).toBeGreaterThanOrEqual(38)
  await page.getByTestId('search').fill('компас')
  await expect(cards).toHaveCount(1)
  expect(errs).toEqual([])
})

test('каждый тренажёр открывается и запускается без ошибок', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./#/catalog')
  const ids = await page.locator('[data-testid=catalog-list] > a').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('/t/')[1]))
  for (const id of ids) {
    await page.goto(`./#/t/${id}`)
    await expect(page.getByTestId('trainer-title')).toBeVisible()
    await page.getByTestId('start-timed').click()
    await page.waitForTimeout(150)
    await expect(page.locator('main')).not.toBeEmpty()
  }
  expect(errs).toEqual([])
})

test('КЧТ: полное прохождение без ошибок даёт результат, он попадает в историю и статистику', async ({ page }) => {
  await page.goto('./#/t/kct')
  await page.getByTestId('start-timed').click()
  await solveSequence(page, kctSeq())
  await expect(page.getByTestId('result')).toBeVisible()
  await expect(page.getByTestId('rating')).toHaveText('Отлично')
  await expect(page.getByTestId('score')).toHaveText('100%')
  await page.goto('./#/history')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.goto('./#/stats')
  await expect(page.getByTestId('stats-table')).toContainText('КЧТ')
})

test('ошибочное нажатие в таблице Шульте считается и показывается в результате', async ({ page }) => {
  await page.goto('./#/t/schulte')
  await page.getByTestId('start-timed').click()
  await page.locator('[data-testid=seq-grid] button[data-n="5"]').click() // ошибка
  await solveSequence(page, Array.from({ length: 25 }, (_, i) => ({ n: i + 1, red: false })))
  await expect(page.getByTestId('result')).toContainText('Ошибки')
  await expect(page.getByTestId('result').locator('text=Ошибки').locator('..')).toContainText('1')
})

test('компасы: верные и неверные ответы засчитываются', async ({ page }) => {
  await page.goto('./#/t/compasses')
  await page.locator('label:has-text("Количество заданий") input').fill('10')
  await page.getByTestId('start-timed').click()
  await expect(page.locator('[data-testid=compass-sheet] > div')).toHaveCount(10)
  for (let i = 0; i < 10; i++) await page.getByTestId(`c${i}-opt-${i % 8}`).click()
  await expect(page.getByTestId('progress')).toHaveText('10/10')
  await page.getByTestId('sheet-finish').click()
  await expect(page.getByTestId('result')).toBeVisible()
  const rows = page.locator('[data-testid=result] tbody tr')
  await expect(rows).toHaveCount(10)
})

test('конструктор комплекса: два тренажёра подряд и общий итог', async ({ page }) => {
  await page.goto('./#/exam')
  await page.getByText('Конструктор').click()
  await page.getByLabel('КЧТ — красно-чёрная таблица').check()
  await page.getByLabel('Таблицы Шульте').check()
  await page.getByTestId('start-exam').click()
  await page.getByTestId('exam-step-start').click()
  await solveSequence(page, kctSeq())
  await page.getByTestId('exam-step-start').click()
  await solveSequence(page, Array.from({ length: 25 }, (_, i) => ({ n: i + 1, red: false })))
  await expect(page.getByTestId('exam-summary')).toBeVisible()
  await expect(page.getByTestId('exam-summary')).toContainText('Ориентир 75% достигнут')
})

test('переключение языка и темы', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Язык').selectOption('en')
  await expect(page.locator('nav').first()).toContainText(/Trainers|Home/)
  await page.getByLabel('Theme').click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByLabel('Language').selectOption('uz')
  await expect(page.locator('html')).toHaveAttribute('lang', 'uz')
})

test('экспорт резервной копии скачивает JSON', async ({ page }) => {
  await page.goto('./#/settings')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()])
  expect(dl.suggestedFilename()).toMatch(/pilotmind-backup-.*\.json/)
})

test('нет горизонтальной прокрутки на ключевых страницах', async ({ page }) => {
  for (const r of ['', '#/catalog', '#/exam', '#/stats', '#/plan', '#/t/scales', '#/t/kct', '#/t/landolt', '#/t/clocks', '#/settings', '#/materials', '#/psy', '#/abilities', '#/workout', '#/t/nback', '#/t/rotation', '#/t/orientation', '#/t/decision', '#/t/distractor', '#/t/dual-task']) {
    await page.goto('./' + r)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over, r).toBeLessThanOrEqual(1)
  }
})

test('после первой загрузки работает офлайн', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.goto('./#/t/compasses')
  await expect(page.getByTestId('trainer-title')).toHaveText('Компасы')
  await page.getByTestId('start-timed').click()
  await expect(page.getByTestId('c0-opt-0')).toBeVisible()
  await context.setOffline(false)
})

test('пошаговая подготовка «Пилот»: КЧТ закрывает пункт, резерв заблокирован, пресет варианта применяется', async ({ page }) => {
  await page.goto('./#/pilot')
  await expect(page.getByTestId('pilot-progress')).toHaveText('0 / 8 · 0%')
  await expect(page.getByTestId('step-rdo-hide')).toContainText('Пока закрыт')
  await expect(page.getByTestId('step-compasses2')).toContainText('Нет материалов')
  await page.getByTestId('step-kct').click()
  await expect(page.getByTestId('trainer-title')).toContainText('КЧТ')
  await page.getByTestId('start-timed').click()
  await solveSequence(page, kctSeq())
  await expect(page.getByTestId('rating')).toHaveText('Отлично')
  await page.goto('./#/pilot')
  await expect(page.getByTestId('pilot-progress')).toHaveText('1 / 8 · 13%')
  await expect(page.getByTestId('step-kct')).toContainText('Закрыт')
  await expect(page.getByTestId('step-kct')).toContainText('1 попытка')
  await page.goto('./#/t/rdo?variant=circle')
  await expect(page.locator('label:has-text("Вариант") select')).toHaveValue('circle')
})

test('РДО: тренировочная серия не идёт в зачёт, итог по доле точных попаданий', async ({ page }) => {
  await page.goto('./#/t/rdo')
  await page.locator('label:has-text("Тренировочных попыток") input').fill('1')
  await page.locator('label:has-text("Число попыток") input').fill('5')
  await page.getByTestId('start-timed').click()
  await expect(page.getByTestId('rdo-attempt')).toHaveText('Попытка 1 из 1')
  await page.getByTestId('rdo-stop').dispatchEvent('pointerdown')
  await page.waitForTimeout(250)
  await page.getByTestId('rdo-stop').dispatchEvent('pointerdown') // остановка в тренировке — подсказка в мс
  await expect(page.getByTestId('rdo-feedback')).toContainText('мс')
  await expect(page.getByTestId('rdo-attempt')).toHaveText('Попытка 1 из 5', { timeout: 5000 })
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 30000 }) // без нажатий все 5 — промахи
  await expect(page.getByTestId('rating')).toHaveText('Слабо')
  await expect(page.locator('[data-testid=result] tbody tr')).toHaveCount(5)
})

test('чувство времени: видимый отсчёт в тренировке, затем зачёт вслепую', async ({ page }) => {
  await page.clock.install()
  await page.goto('./#/t/time-sense')
  await page.locator('label:has-text("Число попыток") input').fill('5')
  await page.getByTestId('start-timed').click()
  await page.getByTestId('time-practice').click()
  await page.clock.runFor(3200)
  await expect(page.getByTestId('time-count')).toHaveText('3')
  await page.clock.runFor(12500)
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('time-btn').click() // СТАРТ
    await page.clock.runFor(15300)
    await page.getByTestId('time-btn').click() // СТОП
  }
  await expect(page.getByTestId('rating')).toHaveText('Отлично')
})

test('диктант: записи 1–3 подключены и загружаются', async ({ page, request }) => {
  for (const n of [1, 2, 3]) {
    await page.goto('./#/catalog')
    await page.goto('./#/t/dictation')
    await page.locator('label:has-text("Вариант") select').selectOption(String(n))
    await page.getByTestId('start-timed').click()
    const audio = page.getByTestId('dict-audio')
    await expect(audio).toBeVisible()
    const src = await audio.getAttribute('src')
    expect(src).toContain(`dictation-${n}.mp3`)
    const r = await request.get(new URL(src!, page.url()).href)
    expect(r.status()).toBe(200)
    expect((await r.body()).length).toBeGreaterThan(100_000)
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.duration), { timeout: 15000 }).toBeGreaterThan(30)
  }
})

test('узбекский: все страницы и описания тренажёров без русского текста (кроме меток в самих заданиях)', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Язык').selectOption('uz')
  await page.goto('./#/catalog')
  const ids = await page.locator('[data-testid=catalog-list] > a').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('/t/')[1]))
  // допустимо: метки внутри заданий (стороны света на компасе, А/Б/В, пример слова, надписи кнопок тренажёра) и название языка
  const allowed = new Set(['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ', 'А', 'Б', 'Д', 'П', 'О', 'окно', 'СТАРТ', 'СТОП', 'Русский'])
  const bad: Record<string, string[]> = {}
  for (const r of ['', 'pilot', 'catalog', 'exam', 'stats', 'plan', 'settings', 'materials', 'about', 'history', 'psy', 'abilities', 'workout', ...ids.map((i) => `t/${i}`)]) {
    await page.goto(`./#/${r}`)
    await expect(page.locator('main')).not.toBeEmpty()
    const text = await page.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('option')].map((o) => o.textContent).join(' '))
    const words = [...new Set(text.match(/[А-Яа-яЁё][А-Яа-яЁё-]*/g) ?? [])].filter((w) => !allowed.has(w))
    if (words.length) bad[r || 'home'] = words
  }
  expect(bad).toEqual({})
})

test('опросник: прохождение демо-банка, автосохранение и продолжение после перезагрузки, пропуски, результаты, экспорт', async ({ page }) => {
  const errs = errorsOf(page)
  page.on('dialog', (d) => d.accept())
  await page.goto('./#/psy')
  await page.getByTestId('open-pm-demo-24').click()
  await expect(page.getByTestId('psy-position')).toContainText('1')
  for (let i = 0; i < 3; i++) await page.getByTestId('psy-true').click()
  await page.getByTestId('psy-next').click() // вопрос 5 пропущен
  await page.getByTestId('psy-false').click()
  await expect(page.getByTestId('psy-saved')).toBeVisible()
  await page.waitForTimeout(600)
  await page.reload()
  await expect(page.getByTestId('open-pm-demo-24')).toContainText('6')
  await page.getByTestId('open-pm-demo-24').click()
  await expect(page.getByTestId('psy-position')).toHaveText(/^\D*6\D+24\D*$/)
  await expect(page.getByTestId('psy-finish')).toBeDisabled()
  await page.getByTestId('psy-goto-skipped').click()
  await expect(page.getByTestId('psy-position')).toHaveText(/^\D*4\D+24\D*$/)
  await page.getByTestId('psy-grid-toggle').click()
  await expect(page.locator('[data-testid=psy-grid] button')).toHaveCount(24)
  // ответить на все оставшиеся
  for (let i = 0; i < 40; i++) {
    if (await page.getByTestId('psy-finish').isEnabled()) break
    await page.getByTestId(i % 2 ? 'psy-true' : 'psy-false').click()
  }
  await page.getByTestId('psy-finish').click()
  await expect(page.getByTestId('psy-results')).toBeVisible()
  await expect(page.getByTestId('demo-badge')).toBeVisible()
  await expect(page.getByTestId('scale-chart')).toBeVisible()
  await expect(page.getByTestId('psy-answered')).toContainText('24')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('psy-export-csv').click()])
  expect(dl.suggestedFilename()).toBe('answers-pm-demo-24.csv')
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(over).toBeLessThanOrEqual(1)
  expect(errs).toEqual([])
})

test('опросник: банк с пропуском номеров не загружается, корректный банк без авторизованного подсчёта не показывает шкалы', async ({ page }) => {
  page.on('dialog', (d) => d.accept())
  await page.goto('./#/psy')
  const bank = (nums: number[]) => JSON.stringify({ format: 'pilotmind-bank-v1', id: 'synthetic-e2e', version: '1', title: 'Synthetic E2E', license: { status: 'licensed' }, items: nums.map((n) => ({ n, text: `Synthetic statement ${n}` })) })
  await page.getByTestId('bank-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(bank([1, 2, 4])) })
  await expect(page.getByTestId('psy-msg')).toContainText('3')
  await expect(page.getByTestId('bank-synthetic-e2e')).toHaveCount(0)
  await page.getByTestId('bank-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(bank([1, 2])) })
  await page.getByTestId('open-synthetic-e2e').click()
  await page.getByTestId('psy-true').click()
  await page.getByTestId('psy-false').click()
  await page.getByTestId('psy-finish').click()
  await expect(page.getByTestId('no-scoring')).toBeVisible()
  await expect(page.getByTestId('scale-chart')).toHaveCount(0)
})

test('опросник на узбекском: экран вопроса и результатов без русского текста', async ({ page }) => {
  await page.goto('./')
  await page.getByLabel('Язык').selectOption('uz')
  await page.goto('./#/psy')
  const cyr = async () => [...new Set((await page.locator('main').innerText()).match(/[А-Яа-яЁё][А-Яа-яЁё-]*/g) ?? [])]
  await page.getByTestId('open-pm-demo-24').click()
  expect(await cyr()).toEqual([])
  for (let i = 0; i < 24; i++) await page.getByTestId('psy-true').click()
  await page.getByTestId('psy-finish').click()
  await expect(page.getByTestId('scale-chart')).toBeVisible()
  expect(await cyr()).toEqual([])
})

/* ═════ 20 способностей, новые тренажёры, комплексная тренировка ═════ */
test('20 способностей: список, переход по уровню применяет пресет, уровень меняется кнопкой', async ({ page }) => {
  await page.goto('./#/abilities')
  await expect(page.locator('[data-testid=abilities-list] > div')).toHaveCount(20)
  await page.getByTestId('ability-working-memory-l2').click()
  await expect(page.getByTestId('trainer-title')).toContainText('n-back')
  await expect(page.getByTestId('level-2')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('level-3').click()
  await expect(page.getByTestId('level-3')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('progress-empty')).toBeVisible()
})

async function finishAndCheckHistory(page: Page, id: string) {
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 40000 })
  await page.goto('./#/catalog'); await page.goto(`./#/t/${id}`)
  await expect(page.getByTestId('trainer-progress')).toBeVisible()
  await expect(page.locator('[data-testid=trainer-history] tbody tr')).toHaveCount(1)
}

test('оперативная память (n-back): серия проходит до результата, результат попадает в историю', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./#/t/nback?count=15&isi=1200')
  await page.getByTestId('start-timed').click()
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(2000); await page.keyboard.press('Space') }
  await finishAndCheckHistory(page, 'nback')
  expect(errs).toEqual([])
})

test('мысленное вращение, ориентация и решения: проходятся с клавиатуры и мышью', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./#/t/rotation?count=8')
  await page.getByTestId('start-timed').click()
  for (let i = 0; i < 4; i++) await page.getByTestId('rot-same').click()
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await finishAndCheckHistory(page, 'rotation')

  await page.goto('./#/t/orientation?count=8')
  await page.getByTestId('start-timed').click()
  for (let i = 0; i < 8; i++) { await page.keyboard.press(i % 2 ? 'ArrowUp' : 'ArrowLeft'); await page.waitForTimeout(800) }
  await finishAndCheckHistory(page, 'orientation')

  await page.goto('./#/t/decision?count=8&deadline=1500')
  await page.getByTestId('start-timed').click()
  await expect(page.getByTestId('decision-card')).toBeVisible()
  for (let i = 0; i < 3; i++) { await page.getByTestId('decision-go').click(); await page.waitForTimeout(900) }
  await finishAndCheckHistory(page, 'decision') // остальные — по истечении времени
  await page.getByRole('link', { name: /\d{2}\.\d{2}\.\d{4}/ }).first().click()
  await expect(page.getByTestId('result')).toContainText(/1500/)
  expect(errs).toEqual([])
})

test('внимание при помехах и двойная задача', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./#/t/distractor?count=30&isi=700&level=2')
  await page.getByTestId('start-timed').click()
  await expect(page.getByTestId('cpt-box')).toBeVisible()
  for (let i = 0; i < 5; i++) { await page.waitForTimeout(1500); await page.getByTestId('cpt-press').click() }
  await finishAndCheckHistory(page, 'distractor')

  await page.goto('./#/t/dual-task?time=30')
  await page.getByTestId('start-timed').click()
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(600); await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('Space')
  await page.getByTestId('dual-hit').click()
  await page.getByTestId('finish').click()
  await finishAndCheckHistory(page, 'dual-task')
  expect(errs).toEqual([])
})

test('сложная реакция: уровень 3 — четыре сигнала и короткое окно ответа', async ({ page }) => {
  await page.goto('./#/t/choice-reaction?level=3')
  await expect(page.getByTestId('level-3')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('start-timed').click()
  await page.getByTestId('ready').click()
  await expect(page.getByRole('button', { name: /4/ })).toHaveCount(1)
})

test('комплексная тренировка: план 30/60/90, пропуск, продолжение после перезагрузки и итог', async ({ page }) => {
  const errs = errorsOf(page)
  await page.goto('./#/workout')
  for (const m of ['30', '60', '90']) {
    await page.getByRole('button', { name: new RegExp(`^${m} мин$`) }).click()
    await expect(page.getByTestId('workout-plan')).toContainText(/≈ \d+ мин/)
  }
  await page.getByRole('button', { name: /^30 мин$/ }).click()
  const n = await page.locator('[data-testid=workout-plan] li').count()
  expect(n).toBeGreaterThan(8)
  await page.getByTestId('workout-start').click()
  await expect(page.getByTestId('workout-step')).toBeVisible()
  await expect(page.getByTestId('workout-clock')).toContainText('/ 30:00')
  await page.getByTestId('workout-skip').click()
  await page.reload()
  await page.getByTestId('workout-continue').click()
  await expect(page.getByText(`Задание 2 из ${n}`)).toBeVisible()
  await page.getByTestId('workout-stop').click()
  await expect(page.getByTestId('workout-summary')).toBeVisible()
  await expect(page.getByTestId('workout-summary')).toContainText('ВЛЭК')
  await page.getByTestId('workout-new').click()
  await expect(page.getByTestId('workout-start')).toBeVisible()
  expect(errs).toEqual([])
})

test('узбекский: экраны прохождения тренажёров 20 способностей без русского текста интерфейса', async ({ page }) => {
  test.setTimeout(240000)
  await page.goto('./')
  await page.getByLabel('Язык').selectOption('uz')
  // допускаются отдельные буквы-стимулы (корректурная проба), стороны света на заданиях
  const allowed = new Set(['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'])
  const ids = ['landolt', 'dual-attention', 'switching', 'schulte', 'bourdon', 'figure-memory', 'auditory-memory', 'nback', 'cubes', 'simple-reaction', 'choice-reaction', 'tracking', 'arithmetic', 'series', 'multitask', 'rotation', 'orientation', 'decision', 'distractor', 'dual-task']
  const bad: Record<string, string[]> = {}
  for (const id of ids) {
    await page.goto('./#/catalog'); await page.goto(`./#/t/${id}`)
    await page.getByTestId('start-timed').click()
    await page.waitForTimeout(1300)
    if (await page.getByTestId('ready').isVisible().catch(() => false)) { await page.getByTestId('ready').click(); await page.waitForTimeout(300) }
    const text = await page.locator('main').innerText()
    const words = [...new Set(text.match(/[А-Яа-яЁё][А-Яа-яЁё-]*/g) ?? [])].filter((w) => w.length > 1 && !allowed.has(w))
    if (words.length) bad[id] = words
  }
  expect(bad).toEqual({})
})
