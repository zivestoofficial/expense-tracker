# Expense tracker

A sample project by Zivesto, built with the help of AI tools. It is not client work, and the first expenses are made up.

**Live demo:** https://zivestoofficial.github.io/expense-tracker/

![A month of expenses with the total and a chart by category](screenshots/desktop.png)

## What it does

- Adds, edits and deletes expenses, with Undo after a delete
- Shows one month at a time, with a category filter
- Shows the month's total, the biggest category and a chart
- Keeps everything in your browser, so it is still there after a refresh
- Works on a phone and with only a keyboard

<img src="screenshots/mobile.png" alt="The same month on a phone" width="300">

## Run it

You need Node.js 22.12 or newer.

```
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` checks the types and writes the site to `docs`.

## Choices, and why

- **Money is stored in whole paise.** ₹12.50 is `1250`. In JavaScript `0.1 + 0.2` is not exactly `0.3`, and small errors like that add up in totals.
- **Damaged data does not break the app.** It shows the expenses it can read, says that some are missing, and keeps a copy of the original data in the browser.
- **Undo instead of "Are you sure?".** Deleting is one click, and one more click brings it back until the next change.
- **The rules are plain functions.** They are in `src/expenses.ts`, away from the screens, so they are easy to test.
- **The chart has no chart library.** A few bars with their amounts do not need one.

## Not included

Sign-in, a server, bank connections and more than one currency. Your expenses stay on one device, and clearing the browser's data deletes them.

Built with React, TypeScript, Vite, Vitest and Testing Library.
