import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  CATEGORIES,
  parseAmount,
  toISODate,
  validate,
  type Category,
  type Draft,
  type Errors,
  type Expense,
} from './expenses'

interface Props {
  /** Leave out to add a new expense. */
  expense?: Expense
  onSave: (values: Omit<Expense, 'id'>) => void
  onCancel: () => void
}

const FIELDS = ['title', 'amount', 'date'] as const
type Field = (typeof FIELDS)[number]

export function ExpenseForm({ expense, onSave, onCancel }: Props) {
  const today = toISODate(new Date())
  const [draft, setDraft] = useState<Draft>({
    title: expense?.title ?? '',
    amount: expense ? (expense.amount / 100).toFixed(2) : '',
    category: expense?.category ?? 'Food',
    date: expense?.date ?? today,
  })
  const [errors, setErrors] = useState<Errors>({})
  const id = useId()
  const form = useRef<HTMLFormElement>(null)

  const focus = (name: Field) => (form.current?.elements.namedItem(name) as HTMLElement | null)?.focus()
  useEffect(() => focus('title'), [])

  const change = (name: keyof Draft, value: string) => {
    setDraft({ ...draft, [name]: value })
    setErrors({ ...errors, [name]: undefined })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validate(draft, today)
    setErrors(found)
    const first = FIELDS.find((name) => found[name])
    if (first) return focus(first)
    onSave({ ...draft, title: draft.title.trim(), amount: parseAmount(draft.amount)! })
  }

  const input = (name: Field) => ({
    id: `${id}-${name}`,
    name,
    value: draft[name],
    onChange: (event: { target: { value: string } }) => change(name, event.target.value),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  })
  const error = (name: Field) =>
    errors[name] && (
      <p className="error" id={`${id}-${name}-error`}>
        {errors[name]}
      </p>
    )

  return (
    <form
      ref={form}
      onSubmit={submit}
      onKeyDown={(event) => event.key === 'Escape' && onCancel()}
      aria-label={expense ? `Edit ${expense.title}` : 'New expense'}
      noValidate
    >
      <div className="field wide">
        <label htmlFor={`${id}-title`}>Paid for</label>
        <input {...input('title')} maxLength={80} autoComplete="off" />
        {error('title')}
      </div>
      <div className="field">
        <label htmlFor={`${id}-amount`}>Amount in ₹</label>
        <input {...input('amount')} inputMode="decimal" autoComplete="off" />
        {error('amount')}
      </div>
      <div className="field">
        <label htmlFor={`${id}-category`}>Category</label>
        <select
          id={`${id}-category`}
          value={draft.category}
          onChange={(event) => change('category', event.target.value as Category)}
        >
          {CATEGORIES.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${id}-date`}>Date</label>
        <input {...input('date')} type="date" max={today} />
        {error('date')}
      </div>
      <div className="actions">
        <button className="primary">{expense ? 'Save changes' : 'Save expense'}</button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
