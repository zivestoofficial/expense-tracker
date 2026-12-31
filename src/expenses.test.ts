import {
  addMonths, byCategory, formatMoney, load, parseAmount, save, seed, STORAGE_KEY, toISODate, total, validate, visible,
  type Draft, type Expense,
} from './expenses'

const make = (over: Partial<Expense> = {}): Expense => ({
  id: '1', title: 'Lunch', amount: 1250, category: 'Food', date: '2030-05-06', ...over,
})
const draft = (over: Partial<Draft> = {}): Draft => ({
  title: 'Lunch', amount: '12.50', category: 'Food', date: '2030-05-06', ...over,
})
const TODAY = '2030-05-10'

beforeEach(() => localStorage.clear())

describe('money', () => {
  it.each([
    ['12.50', 1250], ['12.5', 1250], ['12', 1200], ['0.01', 1], ['1,250.75', 125075], [' 7 ', 700],
    // 1.15 * 100 is 114.99999999999999 in JavaScript.
    ['1.15', 115],
  ])('reads %s as %i paise', (text, paise) => expect(parseAmount(text)).toBe(paise))

  it.each(['', 'abc', '-5', '1.234', '1e3', '.', '12.', '1.2.3'])('does not accept "%s"', (text) =>
    expect(parseAmount(text)).toBeNull())

  it('adds up exactly', () => {
    expect(total([make({ amount: 10 }), make({ amount: 20 })])).toBe(30)
    expect(formatMoney(30)).toBe('₹0.30')
    expect(formatMoney(12345678)).toBe('₹1,23,456.78')
  })
})

describe('dates', () => {
  it('uses the local day, not the UTC day', () => {
    expect(toISODate(new Date(2030, 0, 5, 0, 30))).toBe('2030-01-05')
    expect(toISODate(new Date(2030, 0, 5, 23, 30))).toBe('2030-01-05')
  })
  it('moves across years', () => {
    expect(addMonths('2030-01', -1)).toBe('2029-12')
    expect(addMonths('2029-12', 1)).toBe('2030-01')
  })
})

describe('validate', () => {
  it('accepts a good expense', () => expect(validate(draft(), TODAY)).toEqual({}))
  it.each([
    ['title', { title: '   ' }], ['amount', { amount: '0' }], ['amount', { amount: '-5' }],
    ['amount', { amount: '99999999' }], ['date', { date: '' }], ['date', { date: '2030-05-11' }],
  ])('points at the %s for %o', (field, over) => expect(Object.keys(validate(draft(over), TODAY))).toEqual([field]))
})

describe('lists', () => {
  const list = [
    make({ id: 'a', date: '2030-05-02' }),
    make({ id: 'b', date: '2030-05-06', category: 'Bills', amount: 90000 }),
    make({ id: 'c', date: '2030-04-30' }),
    make({ id: 'd', date: '2030-05-06', amount: 500 }),
  ]
  const ids = (month: string, category: string) => visible(list, month, category).map((e) => e.id)

  it('shows one month, newest day first and the last added first within a day', () => {
    expect(ids('2030-05', '')).toEqual(['d', 'b', 'a'])
  })
  it('filters by category', () => expect(ids('2030-05', 'Food')).toEqual(['d', 'a']))
  it('totals categories, biggest first, without empty ones', () => {
    expect(byCategory(visible(list, '2030-05', ''))).toEqual([
      { category: 'Bills', amount: 90000 }, { category: 'Food', amount: 1750 },
    ])
  })
})

describe('storage', () => {
  it('gives sample data that follows the rules on a first visit', () => {
    const { expenses, damaged } = load(TODAY)
    expect(damaged).toBe(false)
    expect(expenses).toEqual(seed(TODAY))
    expect(expenses.every((e) => e.amount > 0 && e.date <= TODAY)).toBe(true)
  })
  it('keeps an empty list empty', () => {
    save([])
    expect(load(TODAY).expenses).toEqual([])
  })
  it('reads back what was saved', () => {
    save([make()])
    expect(load(TODAY)).toEqual({ expenses: [make()], damaged: false })
  })
  it.each(['{broken', '{"a":1}', 'null'])('survives damaged data: %s', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw)
    expect(load(TODAY)).toEqual({ expenses: [], damaged: true })
    expect(localStorage.getItem(`${STORAGE_KEY}-damaged`)).toBe(raw)
  })
  it('keeps the good expenses when one is damaged', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([make(), { ...make(), amount: '12' }]))
    expect(load(TODAY)).toEqual({ expenses: [make()], damaged: true })
  })
})
