import { useEffect, useRef, useState } from 'react'
import { ExpenseForm } from './ExpenseForm'
import {
  addMonths,
  byCategory,
  CATEGORIES,
  formatDay,
  formatMoney,
  formatMonth,
  load,
  monthOf,
  save,
  STORAGE_KEY,
  toISODate,
  total,
  visible,
  type Expense,
} from './expenses'

export function App() {
  const today = toISODate(new Date())
  const [start] = useState(() => load(today))
  const [expenses, setExpenses] = useState(start.expenses)
  const [damaged, setDamaged] = useState(start.damaged)
  const [saved, setSaved] = useState(true)
  const [month, setMonth] = useState(monthOf(today))
  const [category, setCategory] = useState('')
  /** 'new', the id of the expense being edited, or nothing. */
  const [editing, setEditing] = useState<string>()
  const [undo, setUndo] = useState<{ text: string; expenses: Expense[] }>()
  /** Where the keyboard goes once the screen has changed, so its place is never lost. */
  const focusNext = useRef<string>(undefined)

  useEffect(() => {
    if (!focusNext.current) return
    document.getElementById(focusNext.current)?.focus()
    focusNext.current = undefined
  })

  // Keeps two open tabs the same.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || event.newValue === null) return
      setExpenses(load(toISODate(new Date())).expenses)
      setUndo(undefined)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = (next: Expense[], undoText?: string) => {
    setExpenses(next)
    setSaved(save(next))
    // Undo puts the whole list back, so it only lasts until the next change.
    setUndo(undoText ? { text: undoText, expenses } : undefined)
  }

  const close = (focusId: string) => {
    setEditing(undefined)
    focusNext.current = focusId
  }

  const keep = (values: Omit<Expense, 'id'>, id?: string) => {
    const expense = { ...values, id: id ?? crypto.randomUUID() }
    update(id ? expenses.map((e) => (e.id === id ? expense : e)) : [...expenses, expense])
    // Go to where the expense now is, so saving never looks like losing it.
    setMonth(monthOf(expense.date))
    if (category !== expense.category) setCategory('')
    close(id ? `edit-${id}` : 'add')
  }

  const remove = (expense: Expense) => {
    update(
      expenses.filter((e) => e !== expense),
      `Deleted ${expense.title}, ${formatMoney(expense.amount)}.`,
    )
    focusNext.current = 'undo'
  }

  const inMonth = visible(expenses, month, '')
  const shown = visible(expenses, month, category)
  const categories = byCategory(inMonth)
  const days = [...new Set(shown.map((e) => e.date))]

  return (
    <main>
      <header>
        <h1>Expenses</h1>
        <nav aria-label="Month">
          <button aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            ←
          </button>
          <h2 aria-live="polite">{formatMonth(month)}</h2>
          <button
            aria-label="Next month"
            disabled={month >= monthOf(today)}
            onClick={() => setMonth(addMonths(month, 1))}
          >
            →
          </button>
        </nav>
        <button id="add" className="primary" onClick={() => setEditing('new')}>
          Add expense
        </button>
      </header>

      {damaged && (
        <div className="notice" role="alert">
          Some saved expenses were damaged and could not be shown. A copy is kept in this browser.
          <button onClick={() => setDamaged(false)}>Close</button>
        </div>
      )}
      {!saved && (
        <div className="notice" role="alert">
          Your browser did not save this change. It will be gone when you close the page.
        </div>
      )}

      <div className="columns">
        <section aria-label="Summary" className="summary">
          <p>Spent in {formatMonth(month)}</p>
          <strong className="total">{formatMoney(total(inMonth))}</strong>
          {categories.length > 0 && (
            <>
              <p>
                {`Most on ${categories[0].category}, ${Math.round((categories[0].amount / total(inMonth)) * 100)}% of the month`}
              </p>
              <h3>By category</h3>
              <ul className="chart">
                {categories.map((row) => (
                  <li key={row.category}>
                    <span>{row.category}</span>
                    <span className="money">{formatMoney(row.amount)}</span>
                    <span className="track">
                      <span className="bar" style={{ width: `${(row.amount / categories[0].amount) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section aria-label="Expense list">
          {editing === 'new' && <ExpenseForm onSave={(values) => keep(values)} onCancel={() => close('add')} />}

          <div className="filter">
            <label>
              Show
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {CATEGORIES.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <p role="status">
              {`${shown.length} ${shown.length === 1 ? 'expense' : 'expenses'}`}
              {category && `, ${formatMoney(total(shown))}`}
            </p>
          </div>

          <div role="status">
            {undo && (
              <div className="undo">
                {undo.text}
                <button
                  id="undo"
                  onClick={() => {
                    update(undo.expenses)
                    focusNext.current = 'add'
                  }}
                >
                  Undo
                </button>
              </div>
            )}
          </div>

          {!shown.length && (
            <div className="empty">
              {inMonth.length ? (
                <>
                  <p>Nothing in {category} in {formatMonth(month)}.</p>
                  <button onClick={() => setCategory('')}>Show all categories</button>
                </>
              ) : (
                <p>No expenses in {formatMonth(month)}.</p>
              )}
            </div>
          )}

          {days.map((date) => (
            <div className="day" key={date}>
              <h3>{date === today ? 'Today' : formatDay(date)}</h3>
              <ul>
                {shown
                  .filter((expense) => expense.date === date)
                  .map((expense) =>
                    editing === expense.id ? (
                      <li key={expense.id}>
                        <ExpenseForm
                          expense={expense}
                          onSave={(values) => keep(values, expense.id)}
                          onCancel={() => close(`edit-${expense.id}`)}
                        />
                      </li>
                    ) : (
                      <li key={expense.id} className="expense">
                        <span className="what">
                          <span>{expense.title}</span>
                          <small>{expense.category}</small>
                        </span>
                        <span className="money">{formatMoney(expense.amount)}</span>
                        <span className="buttons">
                          <button
                            id={`edit-${expense.id}`}
                            aria-label={`Edit ${expense.title}`}
                            onClick={() => setEditing(expense.id)}
                          >
                            Edit
                          </button>
                          <button aria-label={`Delete ${expense.title}`} onClick={() => remove(expense)}>
                            Delete
                          </button>
                        </span>
                      </li>
                    ),
                  )}
              </ul>
            </div>
          ))}
        </section>
      </div>

      <footer>
        <p>A sample project by Zivesto. The first expenses are made up. What you add stays in this browser.</p>
        {expenses.length > 0 && (
          <button
            onClick={() => {
              update([], 'Deleted all expenses.')
              setEditing(undefined)
              focusNext.current = 'undo'
            }}
          >
            Delete all expenses
          </button>
        )}
      </footer>
    </main>
  )
}
