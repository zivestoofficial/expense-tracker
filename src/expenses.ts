export const CATEGORIES = ['Food', 'Transport', 'Home', 'Bills', 'Health', 'Shopping', 'Other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface Expense {
  id: string
  title: string
  /** Whole paise. ₹12.50 is 1250, so sums are always exact. */
  amount: number
  category: Category
  /** YYYY-MM-DD, local time */
  date: string
}

/** What the form holds: the amount is still the text that was typed. */
export interface Draft {
  title: string
  amount: string
  category: Category
  date: string
}
export type Errors = Partial<Record<keyof Draft, string>>

export const STORAGE_KEY = 'expense-tracker'
const MAX_AMOUNT = 1_000_000_000 // ₹1 crore

// Money

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const formatMoney = (paise: number) => rupees.format(paise / 100)

/** Reads the digits as text. Multiplying by 100 would turn 1.15 into 114.99999999999999. */
export function parseAmount(text: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim().replaceAll(',', ''))
  return match && Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export const total = (list: Expense[]) => list.reduce((sum, e) => sum + e.amount, 0)

// Dates

/** The local calendar day. toISOString() would give the UTC day, which can be yesterday or tomorrow. */
export function toISODate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

function parse(iso: string): Date {
  const [year, month, day = 1] = iso.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export const monthOf = (date: string) => date.slice(0, 7)

export function addMonths(month: string, count: number): string {
  const date = parse(month)
  date.setMonth(date.getMonth() + count)
  return monthOf(toISODate(date))
}

export const formatMonth = (month: string) =>
  parse(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export const formatDay = (date: string) =>
  parse(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

// Rules and lists

export function validate(draft: Draft, today: string): Errors {
  const errors: Errors = {}
  if (!draft.title.trim()) errors.title = 'Enter what you paid for.'

  const amount = parseAmount(draft.amount)
  if (!amount) errors.amount = 'Enter an amount above zero, like 250 or 99.50.'
  else if (amount > MAX_AMOUNT) errors.amount = 'Enter an amount up to 1,00,00,000.'

  if (!draft.date) errors.date = 'Choose a date.'
  else if (draft.date > today) errors.date = 'Choose today or an earlier date.'
  return errors
}

/** One month, newest day first. The list is stored in the order it was added, so the last added wins a tie. */
export function visible(list: Expense[], month: string, category: string): Expense[] {
  return list
    .filter((e) => monthOf(e.date) === month && (!category || e.category === category))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function byCategory(list: Expense[]) {
  return CATEGORIES.map((category) => ({ category, amount: total(list.filter((e) => e.category === category)) }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
}

// Storage

function isExpense(value: unknown): value is Expense {
  const e = value as Expense | null
  return (
    typeof e?.id === 'string' &&
    typeof e.title === 'string' &&
    Number.isInteger(e.amount) &&
    e.amount > 0 &&
    CATEGORIES.includes(e.category) &&
    /^\d{4}-\d{2}-\d{2}$/.test(e.date)
  )
}

/** False when the browser refuses, for example because storage is full or blocked. */
function write(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text)
    return true
  } catch {
    return false
  }
}

export const save = (expenses: Expense[]) => write(STORAGE_KEY, JSON.stringify(expenses))

/** Damaged data is copied to a second key before the app writes over it, so nothing is lost silently. */
export function load(today: string): { expenses: Expense[]; damaged: boolean } {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Some browsers block storage completely. Treat it as a first visit.
  }
  if (raw === null) return { expenses: seed(today), damaged: false }

  let saved: unknown
  try {
    saved = JSON.parse(raw)
  } catch {
    // Handled below, like any other data that is not a list.
  }
  const list = Array.isArray(saved) ? saved : null
  const expenses = list?.filter(isExpense) ?? []
  const damaged = expenses.length !== list?.length
  if (damaged) write(`${STORAGE_KEY}-damaged`, raw)
  return { expenses, damaged }
}

/** Made-up expenses for a first visit: days ago, title, paise, category. Oldest first. */
const SAMPLES: [number, string, number, Category][] = [
  [58, 'House rent', 1400000, 'Home'],
  [55, 'Electricity bill', 184000, 'Bills'],
  [49, 'Weekly vegetables', 62050, 'Food'],
  [44, 'Train ticket', 38500, 'Transport'],
  [38, 'Running shoes', 249900, 'Shopping'],
  [33, 'Dentist', 80000, 'Health'],
  [28, 'House rent', 1400000, 'Home'],
  [26, 'Internet', 79900, 'Bills'],
  [22, 'Groceries', 186525, 'Food'],
  [17, 'Bus pass', 55000, 'Transport'],
  [12, 'Birthday gift', 120000, 'Other'],
  [8, 'Dinner with friends', 143000, 'Food'],
  [5, 'Pharmacy', 31275, 'Health'],
  [2, 'Desk lamp', 94900, 'Shopping'],
  [1, 'Groceries', 74200, 'Food'],
  [0, 'Auto rickshaw', 9000, 'Transport'],
  [0, 'Lunch', 18000, 'Food'],
]

export function seed(today: string): Expense[] {
  return SAMPLES.map(([daysAgo, title, amount, category], i) => {
    const date = parse(today)
    date.setDate(date.getDate() - daysAgo)
    return { id: `sample-${i}`, title, amount, category, date: toISODate(date) }
  })
}
