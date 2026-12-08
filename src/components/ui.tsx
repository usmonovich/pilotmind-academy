import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { fmtTime } from '../lib/hooks'
import { useT } from '../lib/i18n'

export function Btn({ variant = 'primary', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft' }) {
  const v = {
    primary: 'bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40',
    ghost: 'border border-line hover:bg-card2',
    danger: 'bg-rose-600/90 text-white hover:bg-rose-500',
    soft: 'bg-card2 hover:brightness-110',
  }[variant]
  return <button type="button" className={`rounded-xl px-4 py-2.5 font-semibold transition select-none ${v} ${className}`} {...p} />
}

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string; 'data-testid'?: string }) {
  return <div {...rest} className={`min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5 ${className}`}>{children}</div>
}

/** Верхняя панель прохождения: таймер, прогресс, кнопка завершения. */
export function RunBar({ remainingMs, elapsedMs, progress, onFinish }: { remainingMs: number | null; elapsedMs: number; progress?: string; onFinish?: () => void }) {
  const t = useT()
  const low = remainingMs != null && remainingMs < 30000
  return (
    <div className="sticky top-0 z-20 -mx-3 mb-3 flex items-center gap-3 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur sm:-mx-0 sm:rounded-xl sm:border">
      <div className="text-sm text-muted">{remainingMs != null ? t('timeLeft') : t('elapsed')}</div>
      <div data-testid="timer" className={`font-mono text-2xl font-bold tabular-nums ${low ? 'text-rose-400' : ''}`}>
        {fmtTime(remainingMs ?? elapsedMs)}
      </div>
      {progress && <div className="ml-auto text-sm font-semibold text-muted" data-testid="progress">{progress}</div>}
      {onFinish && (
        <Btn variant="danger" className={`${progress ? '' : 'ml-auto'} !px-3 !py-1.5 text-sm`} onClick={onFinish} data-testid="finish">
          {t('finish')}
        </Btn>
      )}
    </div>
  )
}

/** Цифровая клавиатура: системная клавиатура телефона не перекрывает задание. */
export function NumPad({ value, onChange, onSubmit, allowNeg = true, allowDot = true, submitLabel }: { value: string; onChange: (v: string) => void; onSubmit: () => void; allowNeg?: boolean; allowDot?: boolean; submitLabel?: string }) {
  const t = useT()
  const press = (k: string) => {
    if (k === '⌫') return onChange(value.slice(0, -1))
    if (k === '±') return onChange(value.startsWith('-') ? value.slice(1) : '-' + value)
    if (k === ',') return value.includes('.') ? undefined : onChange((value === '' || value === '-' ? value + '0' : value) + '.')
    if (value.replace('-', '').replace('.', '').length >= 7) return
    onChange(value + k)
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', allowNeg ? '±' : '', '0', allowDot ? ',' : '']
  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="mb-2 flex items-center gap-2">
        <div data-testid="numpad-value" className="flex h-12 flex-1 items-center justify-end rounded-xl border border-line bg-card2 px-3 font-mono text-2xl">{value.replace('.', ',') || '—'}</div>
        <Btn variant="ghost" className="h-12" onClick={() => press('⌫')} aria-label="Стереть">⌫</Btn>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {keys.map((k, i) =>
          k ? (
            <button key={i} type="button" onClick={() => press(k)} className="h-12 rounded-xl bg-card2 text-xl font-semibold active:scale-95" data-testid={`key-${k}`}>{k}</button>
          ) : <div key={i} />,
        )}
      </div>
      <Btn className="mt-2 w-full" onClick={onSubmit} disabled={value === '' || value === '-'} data-testid="submit">{submitLabel ?? t('next')}</Btn>
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl bg-card2 p-3" title={hint}>
      <div className="text-xs text-muted">{label}</div>
      <div className="text-xl font-bold tabular-nums">{value}</div>
    </div>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl border border-line p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={`rounded-lg px-3 py-1.5 text-sm ${value === o.value ? 'bg-sky-600 text-white' : 'hover:bg-card2'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
