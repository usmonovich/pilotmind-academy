import type { Config } from '../trainers/types'

export interface ProfileStep { trainerId: string; config?: Config }
export interface Profile {
  id: string
  title: string
  description: string
  /** verified — состав подтверждён открытым документом; unverified — шаблон, ждёт проверенных требований */
  status: 'documented' | 'unverified' | 'training-set'
  source?: string
  steps: ProfileStep[]
}

export const PROFILES: Profile[] = [
  {
    id: 'sprint',
    title: 'Быстрый спринт (4 теста)',
    description: 'Короткий прогон самых частых методик: кольца Ландольта, шкалы, компасы, КЧТ. Сокращённое время.',
    status: 'training-set',
    steps: [
      { trainerId: 'landolt', config: { time: 120, rows: 20 } },
      { trainerId: 'scales', config: { count: 5, time: 180 } },
      { trainerId: 'compasses', config: { count: 20, time: 120 } },
      { trainerId: 'kct' },
    ],
  },
  {
    id: 'ru-57r-group',
    title: 'Россия: групповое обследование по Руководству 57-р',
    description: 'Перечень бланковых и автоматизированных методик группового обследования пилотов и диспетчеров из Руководства, утверждённого распоряжением Минтранса России № 57-р. Время — тренировочное, близкое к указанному в Руководстве.',
    status: 'documented',
    source: 'Распоряжение Минтранса России от 31.10.2000 № 57-р (п. 3.2)',
    steps: [
      { trainerId: 'bourdon', config: { variant: 'rings', time: 300 } },
      { trainerId: 'landolt', config: { time: 300 } },
      { trainerId: 'tangle', config: { time: 600 } },
      { trainerId: 'scales', config: { time: 360 } },
      { trainerId: 'kct', config: { variant: 'classic' } },
      { trainerId: 'compasses', config: { count: 50, time: 420 } },
      { trainerId: 'patterns', config: { time: 540 } },
      { trainerId: 'quantitative', config: { count: 18, time: 600 } },
      { trainerId: 'coding', config: { time: 300 } },
      { trainerId: 'matrices', config: { count: 12, time: 300 } },
      { trainerId: 'directions', config: { count: 50, time: 90 } },
      { trainerId: 'dictation', config: { variant: '1' } },
      { trainerId: 'rdo', config: { variant: 'line', trials: 20 } },
    ],
  },
  {
    id: 'ru-344-pvk',
    title: 'Россия: ПВК по приказу № 344 (тренировочный набор)',
    description: 'По одному тренажёру на каждую группу профессионально важных качеств из приказа Минтранса № 344 (с 01.03.2026). Приказ задаёт качества, а не конкретные бланки, поэтому набор — тренировочный.',
    status: 'training-set',
    source: 'Приказ Минтранса России от 17.10.2025 № 344',
    steps: [
      { trainerId: 'kct' }, { trainerId: 'scales' }, { trainerId: 'maze' }, { trainerId: 'rdo', config: { variant: 'hide' } },
      { trainerId: 'compasses', config: { count: 30, time: 180 } }, { trainerId: 'cubes' }, { trainerId: 'arithmetic' },
      { trainerId: 'multitask' }, { trainerId: 'stroop' }, { trainerId: 'sorting' }, { trainerId: 'patterns', config: { rows: 15, time: 240 } },
    ],
  },
  {
    id: 'uz-aviation',
    title: 'Узбекистан: профиль авиационного отбора (настраиваемый)',
    description: 'Шаблон для подготовки к отбору в Узбекистане. Официальный перечень методик в открытых источниках не проверен: состав ниже — тренировочный, его нужно заменить проверенными требованиями (раздел «Материалы» → импорт профиля). Российские процедуры не считаются идентичными узбекистанским.',
    status: 'unverified',
    steps: [
      { trainerId: 'landolt' }, { trainerId: 'kct' }, { trainerId: 'compasses' }, { trainerId: 'scales' },
      { trainerId: 'horizons' }, { trainerId: 'matrices' }, { trainerId: 'arithmetic' }, { trainerId: 'rdo' }, { trainerId: 'digit-memory' },
    ],
  },
]

export function validateProfile(p: unknown, knownIds: string[]): p is Profile {
  const x = p as Profile
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.steps) && x.steps.length > 0 &&
    x.steps.every((s) => typeof s.trainerId === 'string' && knownIds.includes(s.trainerId))
}
