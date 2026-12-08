import { x } from '../lib/i18n'
import { useEffect } from 'react'
import { QuizRunner } from '../components/QuizRunner'
import { CompassSheet } from './CompassSheet'
import { AircraftIcon, AttitudeSvg, ClockSvg, CompassSvg, CubeNetSvg, CubeViewSvg, FlagSvg, GaugeLineIcon, GaugeSvg, PolySvg } from '../components/svg'
import { countSetting, limit, num, str, timeSetting, useGen, worst } from './common'
import { DIR_WORDS, DIRS, SCALE_DIVS, genClock, genCompass, genCube, genCutout, genDirection, genFlag, genHorizon, genScales, horizonKey, viewKey, type Bank, type Pitch } from './gen'
import { rateByScore, type Outcome, type Rating, type TrainerDef } from './types'

/* ═════ Компасы ═════ */
export const compasses: TrainerDef = {
  id: 'compasses', category: 'spatial',
  title: { ru: 'Компасы', uz: 'Kompaslar', en: 'Compasses' },
  short: { ru: 'Определите направление стрелки по одной подписанной метке шкалы', en: 'Find the arrow direction from one labelled mark', uz: 'Bitta belgi bo‘yicha strelka yo‘nalishini aniqlang' },
  instructions: [
    { ru: 'На каждом компасе подписана только одна метка (например, «СВ»). Остальные направления нужно восстановить мысленно: по часовой стрелке они идут С → СВ → В → ЮВ → Ю → ЮЗ → З → СЗ с шагом 45°.', en: 'Only one mark is labelled. Directions go clockwise N → NE → E … with 45° steps.' },
    { ru: 'Определите, куда указывает остриё стрелки, и нажмите кнопку направления под этим компасом. Компасы стоят листом по два в ряд: отвечайте в любом порядке, ответ можно исправить до нажатия «Завершить». В режиме «по одному» — кнопки или клавиши 1–8.', en: 'Pick the direction under each compass (sheet of two per row), or one-by-one with keys 1–8.' },
    { ru: 'Пример: метка «СВ» стоит слева вверху, стрелка смотрит вправо вверх — это на 90° по часовой от метки, значит ответ «ЮВ».', en: 'Example: label NE at upper-left, arrow up-right = 90° clockwise → SE.' },
  ],
  criteria: [
    { ru: 'Точность: 0–2 ошибки — отлично, 3–5 — норма, 6 и более или меньше 80 % отвеченных за время — слабо.' },
    { ru: 'Скорость S = (P − n) / T × 60 (P — ответы, n — ошибки, T — время, с): > 9,5 комп/мин — отлично, 7–9,5 — норма, < 7 — слабо. Итог — худшая из двух оценок.' },
    { ru: 'По Руководству 57-р бланковый вариант: 50 компасов, 7 минут; распространённый тренировочный формат — 50 компасов за 5 минут.' },
  ],
  criteriaSource: 'aviaknow-public',
  settings: [countSetting(50, 10, 100), timeSetting(300),
    { key: 'layout', label: { ru: 'Подача' }, type: 'select', default: 'sheet', options: [{ value: 'sheet', label: { ru: 'Листом: по 2 компаса в ряд' } }, { value: 'single', label: { ru: 'По одному' } }] }],
  timeKey: 'time',
  metricLabels: { speedS: { ru: 'Скорость S, комп/мин' } },
  rate: (o: Outcome, c) => {
    const n = o.wrong, count = num(c, 'count', 50)
    const acc: Rating = n <= 2 ? 'excellent' : n <= 5 ? 'norm' : 'weak'
    const answered = o.correct + o.wrong
    const S = o.metrics.speedS ?? 0
    const sp: Rating = S > 9.5 ? 'excellent' : S >= 7 ? 'norm' : 'weak'
    return answered < count * 0.8 ? 'weak' : worst(acc, sp)
  },
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 50) }, (_, i) => {
      const t = genCompass(rng)
      return { ...t, label: `${i + 1}`, options: DIRS.map((d) => ({ value: d, label: d })) }
    }))
    const withSpeed = (o: Outcome) => onFinish({ ...o, metrics: { ...o.metrics, speedS: o.durationMs ? Math.round(((o.correct + o.wrong - o.wrong) / (o.durationMs / 1000)) * 60 * 10) / 10 : 0 } })
    if (str(config, 'layout', 'sheet') === 'sheet')
      return <CompassSheet items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 300))} onFinish={withSpeed} />
    return (
      <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 300))} input="choice" optionsCols={4}
        render={(t) => <CompassSvg {...t} />} keyHint="1–8: С СВ В ЮВ Ю ЮЗ З СЗ"
        onFinish={withSpeed}
        score={(c, total) => Math.round((c / total) * 100)} />
    )
  },
}

/* ═════ Шкалы ═════ */
export const scales: TrainerDef = {
  id: 'scales', category: 'memory',
  title: { ru: 'Шкалы', uz: 'Shkalalar', en: 'Measurement scales' },
  short: { ru: 'Считайте показания девяти приборов и складывайте отмеченные линией', en: 'Read nine gauges and add the ones crossed by the line' },
  instructions: [
    { ru: 'Вверху — 9 стрелочных приборов. У каждого шкала с нулём посередине: слева от нуля значения отрицательные, справа — положительные.' },
    { ru: 'Цену деления определите по подписи: число стоит над одним из делений. Например, «10» над десятым делением — цена деления 1; «2» над десятым — 0,2.' },
    { ru: 'В каждом задании схема 3×3 показывает линией, какие приборы взять. Сложите их показания и введите сумму (можно отрицательную и дробную, через «±» и «,»).' },
    { ru: 'Работайте без бумаги: запоминайте цену деления и промежуточные суммы.' },
  ],
  criteria: [
    { ru: 'Отлично — 0–1 ошибка из 10; норма — 2–3 ошибки; слабо — 4 и более ошибок или решено менее 6 заданий из 10.' },
    { ru: 'Лимит — 6 минут (как в Руководстве 57-р для этой методики).' },
  ],
  criteriaSource: 'aviaknow-public',
  settings: [countSetting(10, 5, 24), timeSetting(360),
    { key: 'difficulty', label: { ru: 'Цены деления' }, type: 'select', default: 'all', options: [{ value: 'easy', label: { ru: 'Простые (0,2–1), шкала до 10' } }, { value: 'all', label: { ru: 'Все (0,2–2), шкала до 20' } }] }],
  timeKey: 'time',
  rate: (o, c) => {
    const count = num(c, 'count', 10)
    if (o.correct + o.wrong < count * 0.6 || o.wrong >= 4) return 'weak'
    return o.wrong <= 1 ? 'excellent' : 'norm'
  },
  Run: ({ config, seed, mode, onFinish }) => {
    const board = useGen(seed, (rng) => genScales(rng, num(config, 'count', 10), str(config, 'difficulty', 'all') === 'easy' ? 3 : SCALE_DIVS))
    const items = board.tasks.map((t, i) => ({ ...t, label: x('{0}: приборы {1}', i + 1, t.cells.map((c) => c + 1).join('+')) }))
    return (
      <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 360))} input="number" allowBack onFinish={onFinish}
        render={(t) => (
          <div className="flex w-full flex-col items-center gap-3">
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              {board.gauges.map((g, i) => <GaugeSvg key={i} g={g} width={window.innerWidth < 480 ? 108 : 160} />)}
            </div>
            <div className="flex items-center gap-3 text-sm text-muted"><GaugeLineIcon cells={t.cells} reversed={t.reversed} size={84} /> {x('Сложите показания приборов, отмеченных линией')}</div>
          </div>
        )} />
    )
  },
}

/* ═════ Авиагоризонты ═════ */
const PITCH_NAMES: Record<number, string> = { 1: 'Кабрирование', 0: 'Горизонт', [-1]: 'Пикирование' }
const BANK_NAMES: Record<number, string> = { [-1]: 'левый крен', 0: 'без крена', 1: 'правый крен' }
export const horizons: TrainerDef = {
  id: 'horizons', category: 'spatial',
  title: { ru: 'Авиагоризонты', uz: 'Aviagorizontlar', en: 'Attitude indicator' },
  short: { ru: 'Определите положение самолёта (тангаж и крен) по авиагоризонту', en: 'Identify pitch and bank from an attitude indicator' },
  instructions: [
    { ru: 'Посмотрите на прибор и выберите, в каком положении находится самолёт: нос поднят (кабрирование), горизонтально или опущен (пикирование), и есть ли крен влево/вправо.' },
    { ru: 'Тип индикации задаётся в параметрах. «Вид с самолёта на землю» (западный тип): силуэт неподвижен, наклоняется линия горизонта — при правом крене правый край горизонта поднимается.' },
    { ru: '«Вид с земли на самолёт» (тип АГД, отечественный): линия горизонта не наклоняется, кренится сам силуэт — при правом крене опускается правое крыло. В обоих типах при кабрировании горизонт уходит вниз (больше «неба»).' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма. Официальных нормативов для этого тренажёра в открытых источниках не найдено.' }],
  criteriaSource: 'platform',
  settings: [countSetting(30, 5, 100), timeSetting(180),
    { key: 'style', label: { ru: 'Тип прибора' }, type: 'select', default: 'western', options: [{ value: 'western', label: { ru: 'Вид с самолёта на землю' } }, { value: 'ground', label: { ru: 'Вид с земли на самолёт (АГД)' } }, { value: 'mixed', label: { ru: 'Вперемешку' } }] }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const style = str(config, 'style', 'western')
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 30) }, (_, i) => {
      const t = genHorizon(rng)
      const st = style === 'mixed' ? (rng.chance(0.5) ? 'western' : 'ground') : style
      const options = ([1, 0, -1] as Pitch[]).flatMap((p) => ([-1, 0, 1] as Bank[]).map((b) => ({ value: horizonKey(p, b), label: <span className="flex flex-col items-center text-xs font-normal"><AircraftIcon pitch={p} bank={b} size={40} />{PITCH_NAMES[p]}, {BANK_NAMES[b]}</span> })))
      return { ...t, st: st as 'western' | 'ground', label: `${i + 1}: ${PITCH_NAMES[t.pitch]}, ${BANK_NAMES[t.bank]}`, options }
    }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 180))} input="choice" optionsCols={3} onFinish={onFinish}
      render={(t) => <div className="text-center"><AttitudeSvg pitchDeg={t.pitchDeg} bankDeg={t.bankDeg} style={t.st} /><div className="text-xs text-muted">{t.st === 'western' ? x('вид с самолёта на землю') : x('вид с земли на самолёт')}</div></div>} />
  },
}

/* ═════ Часы ═════ */
export const clocks: TrainerDef = {
  id: 'clocks', category: 'spatial',
  title: { ru: 'Часы', uz: 'Soatlar', en: 'Clocks' },
  short: { ru: 'Определите время по циферблату без цифр, в том числе в зеркальном отражении', en: 'Read the time from a numberless or mirrored dial' },
  instructions: [
    { ru: 'Циферблат без цифр: толстые риски — 12, 3, 6 и 9 часов. Определите время и выберите вариант ответа.' },
    { ru: 'В режиме «зеркало» часы показаны в зеркальном отражении. Нужно назвать реальное время. Подсказка: отражённое время = 12:00 − реальное.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(20, 5, 60), timeSetting(180),
    { key: 'variant', label: { ru: 'Вариант' }, type: 'select', default: 'mixed', options: [{ value: 'normal', label: { ru: 'Обычные' } }, { value: 'mirror', label: { ru: 'Зеркальные' } }, { value: 'mixed', label: { ru: 'Вперемешку' } }] },
    { key: 'step', label: { ru: 'Шаг минут' }, type: 'select', default: '5', options: [{ value: '5', label: { ru: '5 минут' } }, { value: '1', label: { ru: '1 минута' } }] }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const v = str(config, 'variant', 'mixed')
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 20) }, (_, i) => {
      const t = genClock(rng, v === 'mirror' || (v === 'mixed' && rng.chance(0.5)), Number(str(config, 'step', '5')))
      return { ...t, label: `${i + 1}${t.mirror ? ` (${x('зеркало')})` : ''}`, options: t.options.map((o) => ({ value: o, label: o })) }
    }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 180))} input="choice" onFinish={onFinish}
      render={(t) => <div className="text-center"><ClockSvg h={t.shown.h} m={t.shown.m} mirror={t.mirror} /><div className="mt-1 text-sm font-semibold">{t.mirror ? x('Зеркальное отражение — какое реальное время?') : x('Сколько времени?')}</div></div>} />
  },
}

/* ═════ Кубы ═════ */
export const cubes: TrainerDef = {
  id: 'cubes', category: 'spatial',
  title: { ru: 'Кубы', uz: 'Kublar', en: 'Cubes' },
  short: { ru: 'Какой куб можно сложить из развёртки?', en: 'Which cube can be folded from the net?' },
  instructions: [
    { ru: 'Слева — развёртка куба (крест). Сверните её мысленно и выберите единственный вариант, который мог бы получиться.' },
    { ru: 'Подсказки: противоположные грани (через одну в ряду, верх и низ креста) никогда не видны одновременно; порядок трёх граней вокруг угла нельзя «отзеркалить».' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(15, 5, 50), timeSetting(300)],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 15) }, (_, i) => {
      const t = genCube(rng)
      return { ...t, label: `${i + 1}`, options: t.options.map((v, k) => ({ value: viewKey(v), label: <span className="flex flex-col items-center"><CubeViewSvg view={v} symbols={t.symbols} size={window.innerWidth < 480 ? 76 : 120} /><span className="text-xs">{k + 1}</span></span> })) }
    }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 300))} input="choice" optionsCols={4} onFinish={onFinish}
      render={(t) => <CubeNetSvg symbols={t.symbols} size={240} />} />
  },
}

/* ═════ Флаги ═════ */
export const flags: TrainerDef = {
  id: 'flags', category: 'spatial',
  title: { ru: 'Флаги', uz: 'Bayroqchalar', en: 'Flags' },
  short: { ru: 'Совпадают ли флажки при повороте или один из них зеркальный?', en: 'Same flag rotated, or a mirror image?' },
  instructions: [
    { ru: 'Показаны два флажка. Если правый можно получить из левого поворотом в плоскости экрана — нажмите «Одинаковые» (клавиша 1).' },
    { ru: 'Если для совмещения его нужно перевернуть (зеркально отразить) — нажмите «Зеркальные» (клавиша 2).' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма; учитывается и среднее время ответа.' }],
  criteriaSource: 'platform',
  settings: [countSetting(32, 8, 100), timeSetting(180)],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 32) }, (_, i) => ({ ...genFlag(rng), label: `${i + 1}`, options: [{ value: 'same', label: x('Одинаковые') }, { value: 'mirror', label: x('Зеркальные') }] })))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 180))} input="choice" optionsCols={2} onFinish={onFinish}
      render={(t) => <div className="flex gap-4"><FlagSvg angle={t.angleA} mirrored={false} variant={t.variant} /><FlagSvg angle={t.angleB} mirrored={t.mirrored} variant={t.variant} /></div>} />
  },
}

/* ═════ Совмещение фигур и вырезов ═════ */
export const cutouts: TrainerDef = {
  id: 'cutouts', category: 'spatial',
  title: { ru: 'Совмещение вырезов', uz: 'Kesiklarni moslash', en: 'Shapes and cut-outs' },
  short: { ru: 'Какая фигура точно войдёт в вырез при повороте (без переворота)?', en: 'Which piece fits the hole when rotated (no flipping)?' },
  instructions: [
    { ru: 'Слева — вырез в пластине. Выберите фигуру, которая полностью его заполнит. Фигуры можно поворачивать в плоскости, но нельзя переворачивать на другую сторону.' },
    { ru: 'Среди вариантов всегда есть зеркальная копия правильной фигуры — она не подходит.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(15, 5, 50), timeSetting(240),
    { key: 'size', label: { ru: 'Размер фигур (клеток)' }, type: 'number', min: 5, max: 8, step: 1, default: 6 }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 15) }, (_, i) => {
      const t = genCutout(rng, num(config, 'size', 6))
      return { ...t, label: `${i + 1}`, answer: String(Number(t.answer) + 1), options: t.options.map((c, k) => ({ value: String(k + 1), label: <span className="flex flex-col items-center"><PolySvg cells={c} size={80} /><span className="text-xs">{k + 1}</span></span> })) }
    }))
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 240))} input="choice" optionsCols={4} onFinish={onFinish}
      render={(t) => <PolySvg cells={t.hole} size={150} hole />} />
  },
}

/* ═════ Установление направлений ═════ */
export const directions: TrainerDef = {
  id: 'directions', category: 'spatial',
  title: { ru: 'Установление направлений', uz: 'Yo‘nalishlarni aniqlash', en: 'Direction finding' },
  short: { ru: 'Верно ли указано направление от А к Б? Серии на скорость, в т.ч. с речевыми помехами', en: 'Is B in the stated direction from A? Speed series, optional speech noise' },
  instructions: [
    { ru: 'На схеме север вверху. Прочитайте утверждение «Б находится к … от А» и ответьте «Да» (клавиша 1) или «Нет» (клавиша 2).' },
    { ru: 'Серия короткая и на скорость. В варианте с помехами голос синтезатора речи произносит случайные названия сторон света — не отвлекайтесь на них.' },
    { ru: 'Механика восстановлена по описанию Руководства 57-р (серии по 50 задач с ответами «Да/Нет», серия с речевыми помехами, 90 секунд на серию). Точный вид бланка не публиковался.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма; результат = доля верных от всех 50 задач серии.' }],
  criteriaSource: 'order-57r',
  settings: [countSetting(50, 10, 100), timeSetting(90, 600),
    { key: 'noise', label: { ru: 'Речевые помехи' }, type: 'boolean', default: false }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const noise = config.noise === true
    const items = useGen(seed, (rng) => Array.from({ length: num(config, 'count', 50) }, (_, i) => {
      const t = genDirection(rng)
      return { ...t, label: `${i + 1}: Б к ${DIR_WORDS[t.askDir]}у от А?`, options: [{ value: 'yes', label: x('Да') }, { value: 'no', label: x('Нет') }] }
    }))
    return (
      <>
        {noise && <SpeechNoise words={['север', 'юг', 'запад', 'восток', 'северо-запад', 'юго-восток']} />}
        <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 90))} input="choice" optionsCols={2} onFinish={onFinish}
          render={(t) => (
            <div className="text-center">
              <svg viewBox="0 0 100 100" width={200} height={200} style={{ background: 'var(--stim-paper)', borderRadius: 10 }}>
                <text x={92} y={12} fontSize={9} textAnchor="middle" fill="var(--stim-ink)">С</text><path d="M92 14 v12" stroke="var(--stim-ink)" /><path d="M92 14 l-3 5 h6z" fill="var(--stim-ink)" />
                <circle cx={t.ax} cy={t.ay} r={5} fill="var(--stim-ink)" /><text x={t.ax} y={t.ay - 8} fontSize={9} textAnchor="middle" fill="var(--stim-ink)" fontWeight={700}>А</text>
                <rect x={t.bx - 4} y={t.by - 4} width={8} height={8} fill="#0ea5e9" /><text x={t.bx} y={t.by - 8} fontSize={9} textAnchor="middle" fill="var(--stim-ink)" fontWeight={700}>Б</text>
              </svg>
              <div className="mt-2 text-lg font-semibold">Б находится к {DIR_WORDS[t.askDir]}у от А?</div>
            </div>
          )} />
      </>
    )
  },
}

/** Речевые помехи через синтезатор речи браузера (если доступен). */
export function SpeechNoise({ words, intervalMs = 1400 }: { words: string[]; intervalMs?: number }) {
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const id = setInterval(() => {
      const u = new SpeechSynthesisUtterance(words[Math.floor(Math.random() * words.length)])
      u.lang = 'ru-RU'
      u.rate = 1.1
      speechSynthesis.speak(u)
    }, intervalMs)
    return () => { clearInterval(id); speechSynthesis.cancel() }
  }, [words, intervalMs])
  return null
}
