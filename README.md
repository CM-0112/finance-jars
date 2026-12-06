# Jars, a jar budgeting app

*Jars is a working name. It will change before the app is published.*

A small, private web app for managing money with jars. Income is split across jars by
percentage; you log expenses against a jar and watch what's left — for the current month,
or across all time. It also tracks a running account balance and what you owe on each
credit card.

**Live:** https://jars-tracker.vercel.app — deployed on Vercel from this repo, so every
commit to the main branch redeploys the site automatically.

## Default jars

| Jar | Type | Suggested split | What it's for |
| --- | --- | --- | --- |
| Necessities | Spending | 55% | Rent, food, bills, transport |
| Financial Freedom | Accumulating | 10% | Investing only, never spent |
| Long-Term Savings | Accumulating | 10% | Big future purchases, reserves |
| Education | Spending | 10% | Courses, books, skills |
| Play | Spending | 10% | Guilt-free fun money |
| Give | Spending | 5% | Charity and causes |

The suggested split is a starting point: change any percentage or add jars in Settings.
**Reset jars** returns to these default jars and this split.

## How income funds your months

Income you earn in a month funds the **following** month's jars — the "live on last
month's income" buffer, for better cashflow. So June's earnings fund July's jars.

What matters is when income was **earned**, not when it landed. Each income entry has a
Received date plus an optional **earned period** (from / to). A paycheck for late-July work
that arrives in early August still funds August, because it was earned in July. If a pay
period straddles two months, the amount is split by days — a Jul 22–Aug 4 paycheck puts its
July days toward August and its August days toward September. Leave the earned period blank
and it falls back to the received date.

On the dashboard, the **Income to allocate** figure for a month is exactly this: last
month's earnings, the money available to spread across the jars now.

## Two views: this month and all time

A month bar lets you move between months or switch to **All time**. It opens on the current
month. Switching scope is only a lens — it never changes your data.

In the **month view**, every jar resets each month:

- **Spending jars** (Necessities, Education, Play) show what's left to spend this month.
- **Accumulating jars** (Financial Freedom, Long-Term Savings, Give) start empty. You fill
  them by logging a **deposit** when you set money aside, and log a **withdrawal** when you
  take money out of savings to spend it. Spending the month's leftover instead is a regular
  expense in a spending jar. The card shows what you saved this month against that month's goal (the
  month's allocation), plus the jar's running balance. A green **goal met** badge appears
  once you reach the goal. Tick **Extra money** on a deposit when the money didn't come from
  your budget (a gift, cash on hand): it fills the jar and raises Account balance, but doesn't
  count toward the month's sweep.

In **All time**, spending jars show lifetime remaining and accumulating jars show their total
balance against the lifetime goal.

**Tap a jar** to filter Recent activity to that jar for the month. While a jar is selected,
the add button opens with it preselected (and reads **Add savings** for accumulating jars).

## The dashboard totals

A strip of stats sits above the tabs, all following the selected scope:

- **Income to allocate** — last month's earnings feeding this month (or total income, in All time).
- **Total spending** — spent across spending jars, for the scope.
- **Account balance** — your received income minus all expenses, carried forward through the
  end of the viewed month. Deposits don't change it (they move money between your own jars);
  withdrawals do (see the caveat below). Turns red if negative.
- **Left to sweep** — the month's budget minus spending-jar spending minus deposits made from
  the budget. Sweep leftovers into your savings jars until it reads **$0.00 ✓** and the month is
  closed. Withdrawals and extra deposits don't affect it.
- **Credit card total** — sum of card spending; tap it to expand a per-card breakdown.

## Why it's built the way it is

**The two jar types behave differently.** Spending jars are meant to be spent down (Play
especially — a full Play jar is a nudge to enjoy it). Accumulating jars are meant to grow;
the month view frames them as monthly savings goals, while All time keeps their cumulative
balance.

**One purchase, one entry — and never log the credit-card bill.** A jar tracks a *budget*,
not the cash in your bank. Every real purchase decrements exactly one jar, once, whether
paid by card or cash — a card is a payment method, not a category. The monthly card bill is
a debt settlement, not an expense; those purchases were already counted. A nice payoff:
because you log purchases and never the bill, **each card's total for a month is your
expected statement for that card.**

**Account balance is a net position, not live bank cash.** Because a card purchase is logged
the day you buy but the bill payment never is, this number drops the moment you charge
something — even though the cash leaves your bank weeks later. So read it as "what I'd have
left if everything I've spent were settled," not the amount in your account today. It uses
your *received* income (real cash in), separate from the "Income to allocate" budget number.

**Refunds are negative expenses.** Logging a refund stores a negative amount against a jar,
so it automatically raises what's left in that jar, lowers total spending, lifts the account
balance, and — if it hit a card — reduces that card's total. No special-casing needed.

**Balances are recomputed from the log.** Every figure is derived fresh from the dated income
and expense lists rather than stored running totals. That's what let the monthly view, the
funding model, and all the totals ship without any data migration.

**The percentages are yours to change**, with a checker that they total 100%, and you can add
or remove jars.

## What's been built

**1. A spreadsheet (`jar_money_tracker.xlsx`) — the "brain."** Built first to settle the math
and data model: configurable jars with a 100% checker, income and expense logs, and a
dashboard that allocates income and shows allocated / spent / remaining per jar.

**2. The web app — the daily tool.** `index.html` holds the page structure, each screen has its
own file in `src/`, and `src/calc.js` holds all the money math. Nothing is loaded from the internet, and data is stored
locally in your browser.

- Three tabs (Jars, Income, Settings) plus an always-on **Add expense** button.
- Each jar is a vessel that fills with its colour; overspent jars turn red.
- Month-by-month and All-time views; the funding model with optional earned periods.
- Add, **edit**, and delete both expenses and income (a pencil icon reopens an entry filled).
- An **Expense / Refund** toggle; refunds are stored negative and shown as green +amounts.
- Payment method per expense (Cash/Debit or a named credit card); free-text card names group
  case-insensitively.
- Dashboard totals: income to allocate, spending, account balance, left to sweep, and a
  credit-card total with an expandable per-card breakdown.
- Recent activity (latest 8, with **Show all**), two-decimal amounts throughout.
- **Export / Import** backups as JSON to move data between browsers — export uses the phone
  share sheet (Save to Files / AirDrop) and a download on desktop.
- Tuned for phone and desktop.

## Using the app

1. Open https://jars-tracker.vercel.app. (Opening `index.html` straight from your computer no
   longer works, because browsers only load the math module from a web address; see below.)
2. **Income** tab: add your take-home pay with its Received date, and optionally the earned
   period so it funds the right month.
3. **Add expense**: choose Expense or Refund, enter the amount, pick a jar and the payment
   method (name the card if you paid by card), save.
4. **Jars** tab: the month bar moves between months or shows All time; the totals strip and
   card breakdown sit above the tabs. **Settings** tunes percentages, renames jars, and holds
   Export / Import / Erase.

On a phone, open the live URL and "Add to Home Screen" for a full-screen app. Every merge to
the main branch republishes the site on Vercel within a minute.

## Project layout and tests

| Path | What it holds |
| --- | --- |
| `index.html` | The page structure only |
| `src/styles.css` | All styles |
| `src/app.js` | Entry point: tab switching and first render |
| `src/store.js` | Saved data in browser storage, plus the shared state every screen reads (data, month in view, All time, jar filter) |
| `src/dashboard.js` | Jars tab: header stats, jar cards, month bar, recent activity |
| `src/expense-sheet.js` | The add and edit sheet for expenses, refunds, deposits and withdrawals |
| `src/income.js` | Income tab |
| `src/settings.js` | Settings tab: jar editor, Reset jars, export, import, erase |
| `src/format.js` | Money and date formatting and small helpers |
| `src/config.js` | The app's working name, the Supabase project address and public key, and the accounts switch |
| `src/accounts.js` | The accounts switch and the Supabase connection |
| `src/auth-screen.js` | Log in, create account, confirm email, forgot and new password |
| `src/cloud.js` | Signed-in data: loads the account's data, saves each change, keeps devices in step, first-sign-in import |
| `src/sync.js` | Converts between app data and database rows and works out what changed (tested in `tests/sync.test.js`) |
| `src/vendor/supabase.js` | The Supabase library, bundled into one file by `npm run vendor` so nothing loads from another server |
| `src/calc.js` | All money math as plain functions: income to allocate, jar balances, left to sweep, account balance, card totals, data migration |
| `supabase/migrations/` | Database setup for accounts (Phase 2): tables, security rules so each account sees only its own rows, and the default jars a new account gets |
| `tests/calc.test.js` | Automated tests for `src/calc.js` |
| `tests/fixtures/sample.json` | Made-up data the tests use. Never put real financial data in this repo; it is public. |

There is no build step: Vercel serves the files as they are.

To run the app locally, serve the folder over HTTP, for example `python3 -m http.server`, then
open http://localhost:8000.

To run the tests, install Node.js 20 or newer, then:

```
npm install
npm test
```

The tests also run automatically on every pull request.

## Accounts (in progress)

Accounts are being built behind a switch, so the live site keeps working as it does today.
Add `?accounts=1` to a preview address to turn accounts on in that browser, and `?accounts=0`
to turn them off. `ACCOUNTS_ON` in `src/config.js` turns them on for everyone once the work
is finished. The Supabase publishable key in `src/config.js` is public by design; the
database's security rules decide what each account can see. The secret key never goes in
this repo.

To rename the app, change `APP_NAME` in `src/config.js`, then the `<title>` and `<h1>` in
`index.html`; a test fails until all three match.

## Known limitations (deliberate, for now)

- **Account balance is a net position, not live bank cash** — because card purchases count
  before the bill clears and bill payments aren't logged.
- **Data lives in one browser** — your phone and laptop keep separate, unsynced data.
  Export/Import moves it between them.
- **Reset only, no carry-over** — unspent money in a spending jar doesn't roll into next
  month in the month view (All time still holds the real lifetime totals).
- **Percentages are global** — a single live setting, so changing one recomputes past months.
- **The first earned month is unfunded** — its income funds the next month, so you need one
  buffer month to start.

## Roadmap

- **Sign-in so data syncs across mobile and desktop** — an account with server-side storage.
  The biggest step: needs a real backend (server, database, auth) and changes the privacy
  model, so it will be opt-in.
- **Per-jar rollover** — an option to carry unspent money forward month to month.
- **Frozen history** — snapshot each income's allocation at entry time so changing
  percentages no longer rewrites past months.

## Privacy

Today there is no server and no account: your income and expenses never leave the browser on
your device. The sign-in feature on the roadmap would trade some of that privacy for
cross-device convenience, so it will be opt-in rather than the default.
