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
  for (let i = 0; i < 10; i++) await page.getByTestId('opt-0').click()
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
  for (const r of ['', '#/catalog', '#/exam', '#/stats', '#/plan', '#/t/scales', '#/t/kct', '#/t/landolt', '#/t/clocks', '#/settings', '#/materials']) {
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
  await expect(page.getByTestId('opt-0')).toBeVisible()
  await context.setOffline(false)
})
