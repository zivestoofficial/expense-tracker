import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { App } from './App'
import { addMonths, formatMonth, monthOf, STORAGE_KEY, toISODate, type Expense } from './expenses'

const today = toISODate(new Date())
const lunch: Expense = { id: 'lunch', title: 'Lunch', amount: 18000, category: 'Food', date: today }
const bus: Expense = { id: 'bus', title: 'Bus pass', amount: 54000, category: 'Transport', date: today }

const store = (list: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Expense[]
const open = (list: unknown) => {
  store(list)
  render(<App />)
  return userEvent.setup()
}
const button = (name: string) => screen.getByRole('button', { name })
const summary = () => within(screen.getByRole('region', { name: 'Summary' }))

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

it('adds an expense, updates the total and saves it', async () => {
  const user = open([lunch])
  await user.click(button('Add expense'))
  expect(screen.getByLabelText('Paid for')).toHaveFocus()
  await user.type(screen.getByLabelText('Paid for'), 'Coffee')
  await user.type(screen.getByLabelText('Amount in ₹'), '45.50')
  await user.click(button('Save expense'))

  expect(screen.getByText('Coffee')).toBeInTheDocument()
  // Once as the month total, once in the chart.
  expect(summary().getAllByText('₹225.50')).toHaveLength(2)
  expect(stored()[1]).toMatchObject({ title: 'Coffee', amount: 4550, category: 'Food', date: today })
  expect(button('Add expense')).toHaveFocus()
})

it('explains mistakes under the field and goes to the first one', async () => {
  const user = open([lunch])
  await user.click(button('Add expense'))
  await user.click(button('Save expense'))
  const title = screen.getByLabelText('Paid for')
  expect(title).toHaveFocus()
  expect(title).toBeInvalid()
  expect(title).toHaveAccessibleDescription('Enter what you paid for.')
  expect(screen.getByLabelText('Amount in ₹')).toBeInvalid()
  expect(stored()).toEqual([lunch])
})

it('edits an expense in place', async () => {
  const user = open([lunch, bus])
  await user.click(button('Edit Lunch'))
  const amount = screen.getByLabelText('Amount in ₹')
  expect(amount).toHaveValue('180.00')
  await user.clear(amount)
  await user.type(amount, '200')
  await user.click(button('Save changes'))
  expect(stored()).toEqual([{ ...lunch, amount: 20000 }, bus])
  expect(button('Edit Lunch')).toHaveFocus()
})

it('leaves an expense alone when editing is cancelled', async () => {
  const user = open([lunch])
  await user.click(button('Edit Lunch'))
  await user.type(screen.getByLabelText('Paid for'), ' with Sam{Escape}')
  expect(stored()).toEqual([lunch])
  expect(button('Edit Lunch')).toHaveFocus()
})

it('follows an expense that moves to another month', async () => {
  const user = open([lunch])
  const lastMonth = addMonths(monthOf(today), -1)
  await user.click(button('Edit Lunch'))
  await user.clear(screen.getByLabelText('Date'))
  await user.type(screen.getByLabelText('Date'), `${lastMonth}-05`)
  await user.click(button('Save changes'))
  expect(screen.getByRole('heading', { name: formatMonth(lastMonth) })).toBeInTheDocument()
  expect(summary().getByText(`Spent in ${formatMonth(lastMonth)}`)).toBeInTheDocument()
  expect(screen.getByText('Lunch')).toBeInTheDocument()
})

it('deletes an expense and brings it back with Undo', async () => {
  const user = open([lunch, bus])
  await user.click(button('Delete Lunch'))
  expect(stored()).toEqual([bus])
  expect(button('Undo')).toHaveFocus()
  await user.click(button('Undo'))
  expect(stored()).toEqual([lunch, bus])
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
})

it('filters by category and by month', async () => {
  const user = open([lunch, bus])
  await user.selectOptions(screen.getByLabelText('Show'), 'Transport')
  expect(screen.queryByText('Lunch')).not.toBeInTheDocument()
  expect(screen.getByText('1 expense, ₹540.00')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Show'), 'Health')
  await user.click(button('Show all categories'))
  expect(screen.getByText('2 expenses')).toBeInTheDocument()
  expect(button('Next month')).toBeDisabled()
  await user.click(button('Previous month'))
  expect(screen.getByText(/^No expenses in/)).toBeInTheDocument()
})

it('names the biggest category', () => {
  open([lunch, bus])
  expect(summary().getByText('Most on Transport, 75% of the month')).toBeInTheDocument()
})

it('shows changes made in another tab', () => {
  open([lunch])
  store([lunch, bus])
  fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'changed' }))
  expect(screen.getByText('Bus pass')).toBeInTheDocument()
})

it('opens with a message when saved data is damaged', () => {
  open({ not: 'a list' })
  expect(screen.getByRole('alert')).toHaveTextContent('could not be shown')
  expect(button('Add expense')).toBeEnabled()
})

it('says so when the browser cannot save', async () => {
  const user = open([lunch])
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  await user.click(button('Delete Lunch'))
  expect(screen.getByRole('alert')).toHaveTextContent('did not save')
})
