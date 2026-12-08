/* ═════ 20 тренируемых способностей: тренажёр, три уровня сложности и научная основа методики ═════
 * Уровни — тренировочные наборы параметров платформы. Они не являются нормативами или критериями годности ВЛЭК. */
import type { L10n } from '../lib/i18n'
import type { Config } from '../trainers/types'

export type Level = 1 | 2 | 3
export interface Ability {
  id: string
  title: L10n
  trainerId: string
  /** параметры тренажёра для уровней 1, 2, 3 */
  levels: [Config, Config, Config]
  /** ориентировочная длительность одного прохождения на уровнях 1–3, с (для комплексной тренировки) */
  estSec: [number, number, number]
  /** научная основа: автор, год, источник */
  source: string
}

export const ABILITIES: Ability[] = [
  { id: 'concentration', title: { ru: 'Концентрация внимания', uz: 'Diqqatni jamlash', en: 'Concentration' }, trainerId: 'landolt',
    levels: [{ time: 120, rows: 15, cols: 8 }, { time: 180, rows: 25, cols: 9 }, { time: 300, rows: 40, cols: 10 }], estSec: [120, 180, 300],
    source: 'Landolt E. (1888), Landolt ring optotype; cancellation format after Bourdon B. (1895)' },
  { id: 'distribution', title: { ru: 'Распределение внимания', uz: 'Diqqatni taqsimlash', en: 'Divided attention' }, trainerId: 'dual-attention',
    levels: [{ count: 30, interval: 2000 }, { count: 60, interval: 1500 }, { count: 90, interval: 1000 }], estSec: [70, 100, 100],
    source: 'Wickens C. D. (2002). Multiple resources and performance prediction. Theoretical Issues in Ergonomics Science, 3(2), 159–177' },
  { id: 'switching', title: { ru: 'Переключение внимания', uz: 'Diqqatni almashtirish', en: 'Attention switching' }, trainerId: 'switching',
    levels: [{ count: 24, switchP: 20 }, { count: 48, switchP: 40 }, { count: 72, switchP: 60 }], estSec: [45, 80, 120],
    source: 'Monsell S. (2003). Task switching. Trends in Cognitive Sciences, 7(3), 134–140' },
  { id: 'schulte', title: { ru: 'Таблицы Шульте', uz: 'Shulte jadvallari', en: 'Schulte tables' }, trainerId: 'schulte',
    levels: [{ size: 4, reshuffle: false }, { size: 5, reshuffle: false }, { size: 6, reshuffle: true }], estSec: [40, 60, 120],
    source: 'Schulte W. (1920s), Schulte tables; standard visual search test of attention tempo and stability' },
  { id: 'cancellation', title: { ru: 'Корректурные пробы', uz: 'Korrektura sinovlari', en: 'Cancellation tests' }, trainerId: 'bourdon',
    levels: [{ time: 180, targets: 1, rows: 20, cols: 10, variant: 'letters' }, { time: 240, targets: 2, rows: 30, cols: 10, variant: 'letters' }, { time: 300, targets: 3, rows: 40, cols: 12, variant: 'letters' }], estSec: [180, 240, 300],
    source: 'Bourdon B. (1895). Observations comparatives sur la reconnaissance, la discrimination et l’association. Revue philosophique, 40' },
  { id: 'visual-memory', title: { ru: 'Зрительная память', uz: 'Ko‘rish xotirasi', en: 'Visual memory' }, trainerId: 'figure-memory',
    levels: [{ rounds: 3, show: 8 }, { rounds: 6, show: 5 }, { rounds: 9, show: 3 }], estSec: [60, 110, 150],
    source: 'Luck S. J., Vogel E. K. (1997). The capacity of visual working memory for features and conjunctions. Nature, 390, 279–281' },
  { id: 'auditory-memory', title: { ru: 'Слуховая память', uz: 'Eshitish xotirasi', en: 'Auditory memory' }, trainerId: 'auditory-memory',
    levels: [{ trials: 6, order: 'forward' }, { trials: 10, order: 'forward' }, { trials: 10, order: 'backward' }], estSec: [80, 130, 150],
    source: 'Baddeley A. D., Hitch G. (1974). Working memory. Psychology of Learning and Motivation, 8, 47–89' },
  { id: 'working-memory', title: { ru: 'Оперативная память', uz: 'Operativ xotira', en: 'Working memory' }, trainerId: 'nback',
    levels: [{ level: 1, count: 25, isi: 2500 }, { level: 2, count: 30, isi: 2500 }, { level: 3, count: 35, isi: 2200 }], estSec: [65, 80, 80],
    source: 'Kirchner W. K. (1958). Age differences in short-term retention of rapidly changing information. J. Exp. Psychol., 55(4), 352–358; Owen A. M. et al. (2005). Human Brain Mapping, 25, 46–59' },
  { id: 'spatial', title: { ru: 'Пространственное мышление', uz: 'Fazoviy tafakkur', en: 'Spatial thinking' }, trainerId: 'cubes',
    levels: [{ count: 8, time: 300 }, { count: 15, time: 300 }, { count: 25, time: 300 }], estSec: [150, 250, 300],
    source: 'Ekstrom R. B., French J. W., Harman H. H. (1976). Kit of Factor-Referenced Cognitive Tests. ETS (Surface Development, Paper Folding)' },
  { id: 'simple-reaction', title: { ru: 'Простая реакция', uz: 'Oddiy reaksiya', en: 'Simple reaction' }, trainerId: 'simple-reaction',
    levels: [{ trials: 10, window: 2000 }, { trials: 20, window: 1000 }, { trials: 30, window: 500 }], estSec: [40, 70, 100],
    source: 'Donders F. C. (1868/1969). On the speed of mental processes. Acta Psychologica, 30, 412–431' },
  { id: 'choice-reaction', title: { ru: 'Сложная реакция', uz: 'Murakkab reaksiya', en: 'Choice reaction' }, trainerId: 'choice-reaction',
    levels: [{ trials: 15, choices: 2, window: 2000 }, { trials: 30, choices: 3, window: 1200 }, { trials: 40, choices: 4, window: 900 }], estSec: [55, 100, 130],
    source: 'Hick W. E. (1952). On the rate of gain of information. Quarterly Journal of Experimental Psychology, 4, 11–26' },
  { id: 'coordination', title: { ru: 'Психомоторная координация', uz: 'Psixomotor koordinatsiya', en: 'Psychomotor coordination' }, trainerId: 'tracking',
    levels: [{ time: 40, speed: 3 }, { time: 60, speed: 5 }, { time: 90, speed: 8 }], estSec: [40, 60, 90],
    source: 'Poulton E. C. (1974). Tracking Skill and Manual Control. Academic Press' },
  { id: 'arithmetic', title: { ru: 'Устный счёт', uz: 'Og‘zaki hisob', en: 'Mental arithmetic' }, trainerId: 'arithmetic',
    levels: [{ level: 1, count: 20, time: 180 }, { level: 2, count: 30, time: 180 }, { level: 3, count: 30, time: 180 }], estSec: [120, 180, 180],
    source: 'Ashcraft M. H. (1992). Cognitive arithmetic: A review of data and theory. Cognition, 44, 75–106' },
  { id: 'logic', title: { ru: 'Логическое мышление', uz: 'Mantiqiy tafakkur', en: 'Logical reasoning' }, trainerId: 'series',
    levels: [{ level: 1, count: 10, time: 300 }, { level: 2, count: 15, time: 420 }, { level: 3, count: 15, time: 420 }], estSec: [200, 360, 420],
    source: 'Thurstone L. L. (1938). Primary Mental Abilities. Psychometric Monographs, 1 (number series as an inductive reasoning test)' },
  { id: 'multitasking', title: { ru: 'Многозадачность', uz: 'Ko‘p vazifalilik', en: 'Multitasking' }, trainerId: 'multitask',
    levels: [{ time: 90, pace: 70 }, { time: 120, pace: 100 }, { time: 180, pace: 140 }], estSec: [90, 120, 180],
    source: 'Comstock J. R., Arnegard R. J. (1992). The Multi-Attribute Task Battery for human operator workload and strategic behavior research. NASA TM-104174' },
  { id: 'rotation', title: { ru: 'Мысленное вращение фигур', uz: 'Shakllarni xayolan aylantirish', en: 'Mental rotation' }, trainerId: 'rotation',
    levels: [{ level: 1, count: 12, time: 180 }, { level: 2, count: 16, time: 180 }, { level: 3, count: 20, time: 180 }], estSec: [90, 140, 180],
    source: 'Shepard R. N., Metzler J. (1971). Mental rotation of three-dimensional objects. Science, 171, 701–703' },
  { id: 'orientation', title: { ru: 'Ориентация в пространстве', uz: 'Fazoda mo‘ljal olish', en: 'Spatial orientation' }, trainerId: 'orientation',
    levels: [{ level: 1, count: 12, time: 180 }, { level: 2, count: 15, time: 180 }, { level: 3, count: 20, time: 180 }], estSec: [80, 120, 180],
    source: 'Hegarty M., Waller D. (2004). A dissociation between mental rotation and perspective-taking spatial abilities. Intelligence, 32, 175–191' },
  { id: 'decision', title: { ru: 'Принятие решений при ограниченном времени', uz: 'Cheklangan vaqtda qaror qabul qilish', en: 'Decisions under time pressure' }, trainerId: 'decision',
    levels: [{ level: 1, count: 15, deadline: 6000 }, { level: 2, count: 20, deadline: 4000 }, { level: 3, count: 25, deadline: 3000 }], estSec: [80, 90, 90],
    source: 'Edland A., Svenson O. (1993). Judgment and decision making under time pressure. In: Svenson O., Maule A. J. (eds.) Time Pressure and Stress in Human Judgment and Decision Making. Plenum; FAA AC 60-22 Aeronautical Decision Making (1991)' },
  { id: 'distractors', title: { ru: 'Устойчивость внимания при отвлекающих факторах', uz: 'Chalg‘ituvchi omillarda diqqat barqarorligi', en: 'Sustained attention under distraction' }, trainerId: 'distractor',
    levels: [{ level: 1, count: 60, isi: 1200 }, { level: 2, count: 80, isi: 1000 }, { level: 3, count: 100, isi: 850 }], estSec: [75, 85, 90],
    source: 'Rosvold H. E. et al. (1956). A continuous performance test of brain damage. J. Consult. Psychol., 20(5), 343–350; Eriksen B. A., Eriksen C. W. (1974). Perception & Psychophysics, 16, 143–149' },
  { id: 'dual-task', title: { ru: 'Выполнение нескольких задач одновременно', uz: 'Bir nechta vazifani bir vaqtda bajarish', en: 'Doing several tasks at once' }, trainerId: 'dual-task',
    levels: [{ level: 1, time: 60 }, { level: 2, time: 90 }, { level: 3, time: 120 }], estSec: [60, 90, 120],
    source: 'Pashler H. (1994). Dual-task interference in simple tasks: Data and theory. Psychological Bulletin, 116(2), 220–244' },
]

export const abilityById = (id: string) => ABILITIES.find((a) => a.id === id)
export const abilityOfTrainer = (trainerId: string) => ABILITIES.find((a) => a.trainerId === trainerId)
/** Параметры уровня (поверх параметров по умолчанию); ключ __level сохраняется в результате для истории. */
export const levelConfig = (a: Ability, level: Level): Config => ({ ...a.levels[level - 1], __level: level })
/** Определить уровень по параметрам: совпадают со значениями одного из пресетов (поверх значений по умолчанию). */
export function detectLevel(a: Ability, cfg: Config): Level | null {
  const hit = ([1, 2, 3] as Level[]).filter((l) => Object.entries(a.levels[l - 1]).every(([k, v]) => cfg[k] === v))
  if (!hit.length) return null
  return typeof cfg.__level === 'number' && hit.includes(cfg.__level as Level) ? (cfg.__level as Level) : hit[0]
}
