# Personal Finance Tracker

A personal finance app for tracking income and expenses, with a monthly budget, spending insights and interactive charts. It runs entirely in the browser, with no backend and no build step, and saves your data in Local Storage.

**Live demo:** [naughty000.github.io/Personal-Finance-Track](https://naughty000.github.io/Personal-Finance-Track/) (click **Load sample data** to see it with realistic numbers)

**Stack:** React 18 · Chart.js 4 · Tailwind CSS · JavaScript (ES6+) · Font Awesome

## Screenshots

**Dashboard** (shown in dark mode)

<img src="images/dashboard.png" width="700" alt="Dashboard with balance, income, expenses and budget cards, insights, charts, the add form and the history">

**Charts:** budget usage for the month and expenses by category

<img src="images/finance_tracker_chart.png" width="900" alt="Budget usage doughnut chart and expense by category pie chart">

**Transaction history** with export, import, search, filters and sorting

<img src="images/transaction_history.png" width="900" alt="Transaction history list with JSON, CSV, Import and Clear all buttons, a search box and filters">

## Features

**Dashboard**
- Four summary cards: balance, total income, total expenses and monthly budget
- Savings rate and a balance message that follows your numbers
- **Month picker:** view all time or any single month, and every card, chart and list follows it
- **Monthly budget** with a progress bar, the amount left, and a warning at 80% and an alert when you go over
- Insight cards: top spending category, largest expense and average expense

**Transactions**
- Add income and expense transactions with a title, amount, category and date
- Categories change with the type:
  - Income: Salary, Freelance, Investment, Bonus, Other Income
  - Expense: Food, Transport, Shopping, Entertainment, Bills, Healthcare, Education, Other
- Edit a transaction (it loads into the form; press Escape or Cancel Edit to stop) or delete it
- **Undo** a delete for a few seconds
- **Search** by title or category
- **Filter** by type and by any category, and **sort** by newest, oldest, highest or lowest amount
- Input validation with clear messages

**Charts (Chart.js)**
- Income trend: line chart by month, in date order
- Expense trend: bar chart by month
- Budget usage: doughnut chart for the selected month
- Expenses by category: pie chart
- Dollar amounts in the tooltips, and a friendly placeholder when a chart has no data yet

**Data**
- Saves automatically to the browser's Local Storage
- **Export** to JSON (backup) or CSV (opens in Excel or Google Sheets)
- **Import** from JSON with checks: bad rows are skipped, unknown categories fall back to Other, and you confirm before your current data is replaced
- **Load sample data** to try the app, and **Clear all** to start fresh (with a confirmation)
- Dark mode that follows your system setting and remembers your choice
- Responsive layout for desktop, tablet and mobile

## How to use

1. **Try it first:** click **Load sample data** to fill the app with three months of example transactions.
2. **Add a transaction:** enter a title, amount, type, category and date, then click **Add Transaction**.
3. **Set a budget:** change the number on the budget card. It compares against spending in the selected month.
4. **Explore:** pick a month at the top right, search and filter the history, and watch the charts update.
5. **Back up:** use **JSON** or **CSV** to export your data, and **Import** to load a JSON backup.

## Run it locally

You need a local web server, because browsers will not let a page opened by double-clicking `index.html` load its own script. Any server works. With Python installed:

```bash
git clone https://github.com/Naughty000/Personal-Finance-Track.git
cd Personal-Finance-Track
python -m http.server 8000
```

Then open http://localhost:8000. (In VS Code, the Live Server extension does the same job.) React, Chart.js, Tailwind CSS and Font Awesome load from CDNs, so you need an internet connection.

## Project structure

```
Personal-Finance-Track/
├── index.html    Page shell: loads the libraries from CDNs and mounts the app
├── style.css     Custom styles: cards, forms, buttons, dark mode, responsive layout
├── finance.js    The React app: state, transactions, budget, charts, import/export
├── images/       README screenshots
└── README.md
```

## Notes

- Your data is stored only in your own browser. Clearing the site data deletes it, so use **Export** to keep a backup.
- The budget is monthly: it is compared with the spending of one month, not your all-time total.
- React and Babel run in the browser to keep the project to three files. A bigger version would move to Vite.
- Data from an import is checked before it is used: amounts, dates, types and categories are validated, and text is always displayed as plain text.

## What I learned

- Managing app state with React hooks (`useState`, `useEffect`, `useMemo`, `useRef`)
- Deriving values (totals, charts, filtered lists) from one source of truth instead of storing copies
- Drawing, updating and destroying charts with Chart.js
- Validating data from files and from Local Storage before trusting it
- Handling dates safely (local dates, month keys that sort correctly)
- Building a responsive layout with Tailwind CSS and custom CSS, including a dark theme

## Next steps

- [ ] Recurring transactions
- [ ] Per-category budgets
- [ ] Move to Vite and add automated tests

## Author

Arooj Abbas · [GitHub](https://github.com/Naughty000) · [LinkedIn](https://linkedin.com/in/arooj-abbas-80110a3a7)
