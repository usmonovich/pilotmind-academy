import { createContext, useContext } from 'react'
import { UZ } from '../content/uz'

export type Lang = 'ru' | 'uz' | 'en'
export type L10n = { ru: string; uz?: string; en?: string }

export const LangContext = createContext<Lang>('ru')
export const useLang = () => useContext(LangContext)

const fill = (s: string, args: (string | number)[]) => args.reduce<string>((a, v, i) => a.split(`{${i}}`).join(String(v)), s)
const uz = (ru: string) => UZ[ru] ?? ru

/** Выбор перевода; при отсутствии — узбекский из словаря UZ (по русскому тексту), иначе русский (основной язык платформы). */
export function tr(v: L10n | string, lang: Lang): string {
  if (typeof v === 'string') return lang === 'uz' ? uz(v) : v
  return v[lang] ?? (lang === 'uz' ? uz(v.ru) : v.ru)
}

/** Текущий язык интерфейса для x(); выставляется SettingsProvider до отрисовки страниц. */
let currentLang: Lang = 'ru'
export const setCurrentLang = (l: Lang) => { currentLang = l }
/** Перевод строки интерфейса по её русскому тексту; {0}, {1}… заменяются аргументами. */
export function x(ru: string, ...args: (string | number)[]): string {
  return fill(currentLang === 'uz' ? uz(ru) : ru, args)
}

const dict = {
  appName: { ru: 'PilotMind Academy', uz: 'PilotMind Academy', en: 'PilotMind Academy' },
  home: { ru: 'Главная', uz: 'Bosh sahifa', en: 'Home' },
  catalog: { ru: 'Тренажёры', uz: 'Trenajyorlar', en: 'Trainers' },
  exam: { ru: 'Комплекс', uz: 'Kompleks', en: 'Exam' },
  stats: { ru: 'Статистика', uz: 'Statistika', en: 'Statistics' },
  history: { ru: 'История', uz: 'Tarix', en: 'History' },
  calendar: { ru: 'План', uz: 'Reja', en: 'Plan' },
  settings: { ru: 'Настройки', uz: 'Sozlamalar', en: 'Settings' },
  import: { ru: 'Материалы', uz: 'Materiallar', en: 'Materials' },
  about: { ru: 'О проекте', uz: 'Loyiha haqida', en: 'About' },
  search: { ru: 'Поиск тренажёра…', uz: 'Trenajyorni qidirish…', en: 'Search trainers…' },
  all: { ru: 'Все', uz: 'Hammasi', en: 'All' },
  start: { ru: 'Начать', uz: 'Boshlash', en: 'Start' },
  startTimed: { ru: 'Тренировка на время', uz: 'Vaqtga mashq', en: 'Timed training' },
  startFamiliar: { ru: 'Ознакомление без таймера', uz: 'Taymersiz tanishish', en: 'Untimed familiarization' },
  instructions: { ru: 'Инструкция', uz: "Yo'riqnoma", en: 'Instructions' },
  criteria: { ru: 'Оценка', uz: 'Baholash', en: 'Scoring' },
  config: { ru: 'Параметры', uz: 'Parametrlar', en: 'Options' },
  finish: { ru: 'Завершить', uz: 'Yakunlash', en: 'Finish' },
  next: { ru: 'Далее', uz: 'Keyingi', en: 'Next' },
  back: { ru: 'Назад', uz: 'Orqaga', en: 'Back' },
  retry: { ru: 'Пройти заново', uz: 'Qayta topshirish', en: 'Try again' },
  toCatalog: { ru: 'К тренажёрам', uz: 'Trenajyorlarga', en: 'To trainers' },
  timeLeft: { ru: 'Осталось', uz: 'Qoldi', en: 'Time left' },
  elapsed: { ru: 'Время', uz: 'Vaqt', en: 'Time' },
  correct: { ru: 'Верно', uz: "To'g'ri", en: 'Correct' },
  wrong: { ru: 'Ошибки', uz: 'Xatolar', en: 'Errors' },
  missed: { ru: 'Пропуски', uz: "O'tkazib yuborilgan", en: 'Missed' },
  accuracy: { ru: 'Точность', uz: 'Aniqlik', en: 'Accuracy' },
  score: { ru: 'Результат', uz: 'Natija', en: 'Score' },
  excellent: { ru: 'Отлично', uz: "A'lo", en: 'Excellent' },
  norm: { ru: 'Норма', uz: 'Me’yor', en: 'Normal' },
  weak: { ru: 'Слабо', uz: 'Zaif', en: 'Weak' },
  theme: { ru: 'Тема', uz: 'Mavzu', en: 'Theme' },
  dark: { ru: 'Тёмная', uz: "Qorong'i", en: 'Dark' },
  light: { ru: 'Светлая', uz: "Yorug'", en: 'Light' },
  language: { ru: 'Язык', uz: 'Til', en: 'Language' },
  noData: { ru: 'Пока нет результатов', uz: "Hozircha natijalar yo'q", en: 'No results yet' },
  answer: { ru: 'Ответ', uz: 'Javob', en: 'Answer' },
  task: { ru: 'Задание', uz: 'Topshiriq', en: 'Task' },
  disclaimer: {
    ru: 'Тренировочная платформа. Результаты не являются официальным заключением профотбора, ВЛЭК или психолога.',
    uz: 'Mashq platformasi. Natijalar rasmiy kasbiy tanlov yoki psixolog xulosasi emas.',
    en: 'Training platform only. Results are not an official selection, medical or psychologist verdict.',
  },
} satisfies Record<string, L10n>

export type DictKey = keyof typeof dict
export function useT() {
  const lang = useLang()
  return (k: DictKey) => tr(dict[k], lang)
}
