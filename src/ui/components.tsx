import { useEffect, useState, type ReactNode } from 'react'
import { parseDecimal } from '../lib/dates'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent-600 text-white active:bg-accent-500',
  success: 'bg-accent-600 text-white active:bg-accent-500',
  secondary: 'bg-zinc-800 text-zinc-100 active:bg-zinc-700',
  danger: 'bg-accent2-600 text-white active:bg-accent2-500',
  ghost: 'bg-transparent text-zinc-300 active:bg-zinc-800',
}

export function Button({
  children, onClick, variant = 'secondary', className = '', disabled, type = 'button', ...rest
}: {
  children: ReactNode
  onClick?: () => void
  variant?: Variant
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
  'aria-label'?: string
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-xl px-4 font-medium transition-colors disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Chip({
  children, selected, onClick, className = '', 'aria-label': ariaLabel,
}: { children: ReactNode; selected?: boolean; onClick?: () => void; className?: string; 'aria-label'?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={selected}
      className={`min-h-10 rounded-full px-3 text-sm font-medium transition-colors ${
        selected ? 'bg-accent-600 text-white' : 'bg-zinc-800 text-zinc-100 active:bg-zinc-700'
      } ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-zinc-900 p-4 ${className}`}>{children}</section>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-5 flex items-center justify-between first:mt-0">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">{children}</h2>
      {action}
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <span className="mb-1 block text-xs font-medium text-zinc-400">{children}</span>
}

const inputClass =
  'min-h-11 w-full rounded-xl border border-zinc-700 bg-black px-3 text-base text-zinc-100 outline-none focus:border-accent-500'

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ''}`} />
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputClass} min-h-20 py-2 ${props.className ?? ''}`} />
}

/**
 * Campo numerico che accetta la virgola decimale (tastiera italiana).
 * Mostra il testo digitato finché ha il focus, così "62," non viene cancellato.
 */
export function NumberInput({
  value, onChange, placeholder, className = '', step, 'aria-label': ariaLabel,
}: {
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
  className?: string
  step?: 'int' | 'decimal'
  'aria-label'?: string
}) {
  const [text, setText] = useState(value === null ? '' : String(value).replace('.', ','))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(value === null ? '' : String(value).replace('.', ','))
  }, [value, focused])
  return (
    <input
      inputMode={step === 'int' ? 'numeric' : 'decimal'}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onFocus={(e) => {
        setFocused(true)
        e.target.select()
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseDecimal(e.target.value))
      }}
      className={`${inputClass} text-center ${className}`}
    />
  )
}

export function Stepper({
  value, onChange, min = 0, max = 999, label,
}: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <Button className="w-11 px-0 text-lg" onClick={() => onChange(Math.max(min, value - 1))} aria-label={`${label} meno uno`}>−</Button>
      <span className="w-8 text-center text-lg font-semibold tabular-nums">{value}</span>
      <Button className="w-11 px-0 text-lg" onClick={() => onChange(Math.min(max, value + 1))} aria-label={`${label} più uno`}>+</Button>
    </div>
  )
}

/** Pannello che sale dal basso, a tutto schermo su telefono. */
export function Sheet({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl bg-zinc-900 pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button variant="ghost" className="px-3" onClick={onClose} aria-label="Chiudi">✕</Button>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-700" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-zinc-500">{children}</p>
}
