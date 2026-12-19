const { useState, useEffect, useMemo, useRef } = React;

/* ---------- Constants ---------- */

const CATEGORIES = {
    income: ['Salary', 'Freelance', 'Investment', 'Bonus', 'Other Income'],
    expense: ['Food', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Healthcare', 'Education', 'Other']
};
const STORAGE_KEY = 'personalFinanceData';
const THEME_KEY = 'personalFinanceTheme';
const DEFAULT_BUDGET = 5000;
const MAX_TITLE = 60;
const MAX_AMOUNT = 1000000000;
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const PIE_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

/* ---------- Helpers ---------- */

const pad = n => String(n).padStart(2, '0');
const round2 = n => Math.round(n * 100) / 100;
const toDateString = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayString = () => toDateString(new Date());

// Parse "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") would be read as UTC and can shift the day)
const parseLocalDate = s => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
};
const isValidDate = s =>
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    toDateString(parseLocalDate(s)) === s;

const monthOf = s => s.slice(0, 7);
const formatMonth = key => {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};
const formatDate = s =>
    parseLocalDate(s).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

const money = n => {
    const sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const emptyForm = () => ({
    title: '',
    amount: '',
    type: 'expense',
    category: CATEGORIES.expense[0],
    date: todayString()
});

// Turn any object into a clean transaction, or null if it is not usable
const normalizeTransaction = raw => {
    if (!raw || typeof raw !== 'object') return null;
    const type = raw.type === 'income' ? 'income' : raw.type === 'expense' ? 'expense' : null;
    const amount = Number(raw.amount);
    const title = String(raw.title == null ? '' : raw.title).trim().slice(0, MAX_TITLE);
    if (!type || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
    if (!title || !isValidDate(raw.date)) return null;
    const list = CATEGORIES[type];
    const category = list.includes(raw.category) ? raw.category : list[list.length - 1];
    return {
        id: raw.id == null ? newId() : raw.id,
        title,
        amount: round2(amount),
        type,
        category,
        date: raw.date
    };
};

const normalizeList = arr => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const out = [];
    arr.forEach(raw => {
        const t = normalizeTransaction(raw);
        if (!t) return;
        if (seen.has(t.id)) t.id = newId();
        seen.add(t.id);
        out.push(t);
    });
    return out;
};

const loadSaved = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { transactions: [], monthlyBudget: DEFAULT_BUDGET };
        const data = JSON.parse(raw);
        const budget = Number(data.monthlyBudget);
        return {
            transactions: normalizeList(data.transactions),
            monthlyBudget: Number.isFinite(budget) && budget >= 0 ? budget : DEFAULT_BUDGET
        };
    } catch (error) {
        console.error('Error loading saved data:', error);
        return { transactions: [], monthlyBudget: DEFAULT_BUDGET };
    }
};

const loadTheme = () => {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        if (saved === 'dark' || saved === 'light') return saved;
    } catch (error) { /* ignore */ }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const downloadFile = (filename, content, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

// Quote a CSV cell and stop spreadsheets from running text that starts with = + - @ as a formula
const csvCell = v => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
};

// Demo data for the last three months, so the charts have something to show
const buildSampleData = () => {
    const now = new Date();
    const factors = [1, 0.92, 1.08];
    const rows = [
        ['income', 'Salary', 'Salary', 3500, 1],
        ['income', 'Freelance project', 'Freelance', 800, 12],
        ['expense', 'Rent', 'Bills', 900, 2],
        ['expense', 'Bus pass', 'Transport', 60, 3],
        ['expense', 'Groceries', 'Food', 320, 5],
        ['expense', 'Internet bill', 'Bills', 45, 8],
        ['expense', 'New shoes', 'Shopping', 140, 10],
        ['expense', 'Restaurant', 'Food', 85, 14],
        ['expense', 'Pharmacy', 'Healthcare', 25, 16],
        ['expense', 'Fuel', 'Transport', 110, 18],
        ['expense', 'Movie night', 'Entertainment', 30, 20]
    ];
    const out = [];
    [0, 1, 2].forEach(offset => {
        const base = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
        const maxDay = offset === 0 ? Math.min(lastDay, now.getDate()) : lastDay;
        rows.forEach(([type, title, category, amount, day]) => {
            if (type === 'income' && title === 'Freelance project' && offset === 2) return;
            const d = new Date(base.getFullYear(), base.getMonth(), Math.min(day, maxDay));
            out.push({
                id: newId(),
                type,
                title,
                category,
                amount: round2(amount * (type === 'income' ? 1 : factors[offset])),
                date: toDateString(d)
            });
        });
    });
    return out;
};

/* ---------- App ---------- */

const FinanceTracker = () => {
    const [transactions, setTransactions] = useState(() => loadSaved().transactions);
    const [monthlyBudget, setMonthlyBudget] = useState(() => loadSaved().monthlyBudget);
    const [theme, setTheme] = useState(loadTheme);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [period, setPeriod] = useState('all');
    const [typeFilter, setTypeFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('newest');
    const [notification, setNotification] = useState(null);

    const incomeRef = useRef(null);
    const expenseRef = useRef(null);
    const budgetRef = useRef(null);
    const categoryRef = useRef(null);
    const charts = useRef({});
    const formRef = useRef(null);
    const titleRef = useRef(null);
    const importRef = useRef(null);
    const notifyTimer = useRef(null);

    const currentMonth = monthOf(todayString());

    /* ----- Persistence and theme ----- */

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ transactions, monthlyBudget }));
        } catch (error) {
            console.error('Could not save data:', error);
        }
    }, [transactions, monthlyBudget]);

    useEffect(() => {
        document.body.classList.toggle('dark', theme === 'dark');
        try { localStorage.setItem(THEME_KEY, theme); } catch (error) { /* ignore */ }
    }, [theme]);

    /* ----- Derived data ----- */

    const stats = useMemo(() => {
        const months = [...new Set(transactions.map(t => monthOf(t.date)))].sort();
        const periodTx = period === 'all' ? transactions : transactions.filter(t => monthOf(t.date) === period);

        let income = 0;
        let expenses = 0;
        let incomeCount = 0;
        let expenseCount = 0;
        let largest = null;
        const byCategory = {};
        periodTx.forEach(t => {
            if (t.type === 'income') {
                income += t.amount;
                incomeCount += 1;
            } else {
                expenses += t.amount;
                expenseCount += 1;
                byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
                if (!largest || t.amount > largest.amount) largest = t;
            }
        });

        // The budget is monthly: compare it with one month of spending, not all-time spending
        const budgetMonth = period === 'all' ? currentMonth : period;
        const budgetSpent = round2(
            transactions
                .filter(t => t.type === 'expense' && monthOf(t.date) === budgetMonth)
                .reduce((sum, t) => sum + t.amount, 0)
        );
        const budgetPct = monthlyBudget > 0 ? (budgetSpent / monthlyBudget) * 100 : (budgetSpent > 0 ? 100 : 0);

        return {
            months,
            periodTx,
            income: round2(income),
            expenses: round2(expenses),
            balance: round2(income - expenses),
            incomeCount,
            expenseCount,
            largest,
            categoryList: Object.entries(byCategory).map(([k, v]) => [k, round2(v)]).sort((a, b) => b[1] - a[1]),
            budgetMonth,
            budgetSpent,
            budgetRemaining: round2(monthlyBudget - budgetSpent),
            budgetPct,
            savingsRate: income > 0 ? ((income - expenses) / income) * 100 : null
        };
    }, [transactions, period, monthlyBudget, currentMonth]);

    // Trend charts always show every month (up to the last 12), in date order
    const trend = useMemo(() => {
        const inc = {};
        const exp = {};
        transactions.forEach(t => {
            const k = monthOf(t.date);
            if (t.type === 'income') inc[k] = (inc[k] || 0) + t.amount;
            else exp[k] = (exp[k] || 0) + t.amount;
        });
        const keys = [...new Set([...Object.keys(inc), ...Object.keys(exp)])].sort().slice(-12);
        return {
            labels: keys.map(formatMonth),
            income: keys.map(k => round2(inc[k] || 0)),
            expense: keys.map(k => round2(exp[k] || 0))
        };
    }, [transactions]);

    const hasIncomeData = trend.income.some(v => v > 0);
    const hasExpenseData = trend.expense.some(v => v > 0);
    const hasBudgetData = monthlyBudget > 0 || stats.budgetSpent > 0;
    const hasCategoryData = stats.categoryList.length > 0;

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        const list = stats.periodTx.filter(t =>
            (typeFilter === 'all' || t.type === typeFilter) &&
            (categoryFilter === 'all' || t.category === categoryFilter) &&
            (!q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
        );
        const sorters = {
            newest: (a, b) => b.date.localeCompare(a.date),
            oldest: (a, b) => a.date.localeCompare(b.date),
            highest: (a, b) => b.amount - a.amount,
            lowest: (a, b) => a.amount - b.amount
        };
        return [...list].sort(sorters[sortBy]);
    }, [stats.periodTx, typeFilter, categoryFilter, search, sortBy]);

    /* ----- Keep the selected month valid ----- */

    useEffect(() => {
        if (period !== 'all' && !stats.months.includes(period)) setPeriod('all');
    }, [stats.months, period]);

    /* ----- Charts ----- */

    useEffect(() => {
        const dark = theme === 'dark';
        Chart.defaults.color = dark ? '#cbd5e1' : '#4b5563';
        Chart.defaults.borderColor = dark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(0, 0, 0, 0.08)';

        const draw = (key, canvas, config) => {
            if (charts.current[key]) {
                charts.current[key].destroy();
                charts.current[key] = null;
            }
            if (canvas && config) charts.current[key] = new Chart(canvas.getContext('2d'), config);
        };
        const moneyAxis = { beginAtZero: true, ticks: { callback: v => '$' + v } };
        const base = { responsive: true, maintainAspectRatio: false };

        draw('income', incomeRef.current, hasIncomeData ? {
            type: 'line',
            data: {
                labels: trend.labels,
                datasets: [{
                    label: 'Income',
                    data: trend.income,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.15)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.35
                }]
            },
            options: {
                ...base,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + money(c.parsed.y) } } },
                scales: { y: moneyAxis }
            }
        } : null);

        draw('expense', expenseRef.current, hasExpenseData ? {
            type: 'bar',
            data: {
                labels: trend.labels,
                datasets: [{
                    label: 'Expenses',
                    data: trend.expense,
                    backgroundColor: 'rgba(239, 68, 68, 0.25)',
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    borderRadius: 6
                }]
            },
            options: {
                ...base,
                plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + money(c.parsed.y) } } },
                scales: { y: moneyAxis }
            }
        } : null);

        draw('budget', budgetRef.current, hasBudgetData ? {
            type: 'doughnut',
            data: {
                labels: ['Spent', 'Remaining'],
                datasets: [{
                    data: [stats.budgetSpent, Math.max(0, monthlyBudget - stats.budgetSpent)],
                    backgroundColor: ['#ef4444', '#10b981'],
                    borderWidth: 2,
                    borderColor: dark ? '#1e293b' : '#ffffff'
                }]
            },
            options: {
                ...base,
                cutout: '65%',
                plugins: {
                    legend: { position: 'bottom' },
                    tooltip: { callbacks: { label: c => ` ${c.label}: ${money(c.parsed)}` } }
                }
            }
        } : null);

        draw('category', categoryRef.current, hasCategoryData ? {
            type: 'pie',
            data: {
                labels: stats.categoryList.map(([name]) => name),
                datasets: [{
                    data: stats.categoryList.map(([, value]) => value),
                    backgroundColor: PIE_COLORS,
                    borderWidth: 2,
                    borderColor: dark ? '#1e293b' : '#ffffff'
                }]
            },
            options: {
                ...base,
                plugins: {
                    legend: { position: 'right' },
                    tooltip: { callbacks: { label: c => ` ${c.label}: ${money(c.parsed)}` } }
                }
            }
        } : null);
    }, [trend, stats, monthlyBudget, theme, hasIncomeData, hasExpenseData, hasBudgetData, hasCategoryData]);

    useEffect(() => () => {
        Object.values(charts.current).forEach(c => c && c.destroy());
    }, []);

    /* ----- Actions ----- */

    const notify = (type, message, undo) => {
        clearTimeout(notifyTimer.current);
        setNotification({ type, message, undo });
        notifyTimer.current = setTimeout(() => setNotification(null), undo ? 6000 : 3000);
    };

    const resetForm = () => {
        setForm(emptyForm());
        setEditingId(null);
    };

    const handleTypeChange = type => {
        setForm(prev => ({ ...prev, type, category: CATEGORIES[type][0] }));
    };

    const handleSubmit = e => {
        e.preventDefault();
        const title = form.title.trim();
        const amount = Number(form.amount);
        if (!title) return notify('error', 'Please enter a title');
        if (!Number.isFinite(amount) || amount <= 0) return notify('error', 'Amount must be greater than 0');
        if (amount > MAX_AMOUNT) return notify('error', 'Amount is too large');
        if (!isValidDate(form.date)) return notify('error', 'Please choose a valid date');

        const transaction = {
            id: editingId == null ? newId() : editingId,
            title: title.slice(0, MAX_TITLE),
            amount: round2(amount),
            type: form.type,
            category: form.category,
            date: form.date
        };

        const outsidePeriod = period !== 'all' && monthOf(transaction.date) !== period;
        const suffix = outsidePeriod ? ` (dated ${formatMonth(monthOf(transaction.date))}, outside the selected month)` : '';

        if (editingId != null) {
            setTransactions(prev => prev.map(t => (t.id === editingId ? transaction : t)));
            notify('success', 'Transaction updated' + suffix);
        } else {
            setTransactions(prev => [transaction, ...prev]);
            notify('success', 'Transaction added' + suffix);
        }
        resetForm();
    };

    const handleEdit = transaction => {
        setForm({
            title: transaction.title,
            amount: String(transaction.amount),
            type: transaction.type,
            category: transaction.category,
            date: transaction.date
        });
        setEditingId(transaction.id);
        if (formRef.current) formRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => titleRef.current && titleRef.current.focus(), 300);
    };

    const handleDelete = transaction => {
        setTransactions(prev => prev.filter(t => t.id !== transaction.id));
        if (editingId === transaction.id) resetForm();
        notify('info', `Deleted "${transaction.title}"`, () => {
            setTransactions(prev => [transaction, ...prev]);
        });
    };

    const handleExportJSON = () => {
        const payload = {
            app: 'personal-finance-tracker',
            exportedAt: new Date().toISOString(),
            monthlyBudget,
            transactions,
            summary: { balance: stats.balance, totalIncome: stats.income, totalExpenses: stats.expenses }
        };
        downloadFile(`finance-data-${todayString()}.json`, JSON.stringify(payload, null, 2), 'application/json');
        notify('success', 'Exported as JSON');
    };

    const handleExportCSV = () => {
        const header = ['Date', 'Title', 'Type', 'Category', 'Amount'].join(',');
        const rows = [...transactions]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(t => [csvCell(t.date), csvCell(t.title), csvCell(t.type), csvCell(t.category), t.amount.toFixed(2)].join(','));
        downloadFile(`finance-data-${todayString()}.csv`, [header, ...rows].join('\n'), 'text/csv;charset=utf-8');
        notify('success', 'Exported as CSV');
    };

    const handleImport = event => {
        const input = event.target;
        const file = input.files && input.files[0];
        if (!file) return;
        if (file.size > MAX_IMPORT_BYTES) {
            notify('error', 'File is too large (2 MB maximum)');
            input.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = e => {
            try {
                const data = JSON.parse(e.target.result);
                const rawList = Array.isArray(data) ? data : data.transactions;
                if (!Array.isArray(rawList)) throw new Error('No transactions found');
                const list = normalizeList(rawList);
                if (rawList.length > 0 && list.length === 0) throw new Error('No valid transactions found');
                const skipped = rawList.length - list.length;
                if (transactions.length > 0 &&
                    !window.confirm(`Replace your ${transactions.length} current transactions with ${list.length} imported ones?`)) {
                    return;
                }
                setTransactions(list);
                const budget = Number(data.monthlyBudget);
                if (!Array.isArray(data) && Number.isFinite(budget) && budget >= 0) setMonthlyBudget(budget);
                resetForm();
                notify('success', `Imported ${list.length} transactions` + (skipped ? ` (${skipped} invalid skipped)` : ''));
            } catch (error) {
                notify('error', 'Invalid file: ' + error.message);
            }
        };
        reader.onerror = () => notify('error', 'Could not read the file');
        reader.readAsText(file);
        input.value = '';
    };

    const handleClearAll = () => {
        if (transactions.length === 0) return;
        if (!window.confirm(`Delete all ${transactions.length} transactions? This cannot be undone. Export first if you want a backup.`)) return;
        setTransactions([]);
        resetForm();
        notify('info', 'All transactions deleted');
    };

    const handleLoadSample = () => {
        setTransactions(buildSampleData());
        setMonthlyBudget(2000);
        notify('success', 'Sample data loaded. Clear all to start fresh.');
    };

    const handleTypeFilter = value => {
        setTypeFilter(value);
        setCategoryFilter('all');
    };

    const clearFilters = () => {
        setTypeFilter('all');
        setCategoryFilter('all');
        setSearch('');
    };

    const filterCategories = typeFilter === 'all'
        ? [...CATEGORIES.expense, ...CATEGORIES.income]
        : CATEGORIES[typeFilter];
    const hasActiveFilters = typeFilter !== 'all' || categoryFilter !== 'all' || search.trim() !== '';

    /* ----- Render ----- */

    const topCategory = stats.categoryList[0];
    const overBudget = stats.budgetPct >= 100;
    const periodLabel = period === 'all' ? '' : ` · ${formatMonth(period)}`;

    let balanceMessage = 'Add a transaction to get started';
    if (stats.periodTx.length > 0) {
        balanceMessage = stats.balance >= 0 ? 'You are in the green' : 'Spending is higher than income';
        if (stats.savingsRate !== null) balanceMessage += ` · Savings rate ${Math.round(stats.savingsRate)}%`;
    }

    return (
        <div className="app">
            {notification && (
                <div className={`notification ${notification.type}`} role="status" aria-live="polite">
                    <span>{notification.message}</span>
                    {notification.undo && (
                        <button
                            type="button"
                            className="notification-action"
                            onClick={() => { notification.undo(); setNotification(null); }}
                        >
                            Undo
                        </button>
                    )}
                </div>
            )}

            <header className="app-header">
                <div>
                    <h1 className="app-title">Personal Finance Tracker</h1>
                    <p className="muted">Track income and expenses, plan a monthly budget, and see where your money goes.</p>
                </div>
                <div className="header-controls">
                    {transactions.length > 0 && (
                        <div>
                            <label htmlFor="period" className="sr-only">Show period</label>
                            <select
                                id="period"
                                className="select-field compact"
                                value={period}
                                onChange={e => setPeriod(e.target.value)}
                            >
                                <option value="all">All time</option>
                                {[...stats.months].reverse().map(m => (
                                    <option key={m} value={m}>{formatMonth(m)}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    {transactions.length === 0 && (
                        <button type="button" className="btn-secondary compact" onClick={handleLoadSample}>
                            <i className="fas fa-database mr-2"></i>Load sample data
                        </button>
                    )}
                    <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                    >
                        <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`}></i>
                    </button>
                </div>
            </header>

            <section className="stats-grid" aria-label="Summary">
                <div className="balance-card stat-card">
                    <div className="stat-top">
                        <div>
                            <p className="stat-label">Current Balance{periodLabel}</p>
                            <p className="stat-value">{money(stats.balance)}</p>
                        </div>
                        <i className="fas fa-wallet stat-icon"></i>
                    </div>
                    <p className="stat-sub">{balanceMessage}</p>
                </div>

                <div className="income-card stat-card">
                    <div className="stat-top">
                        <div>
                            <p className="stat-label">Total Income{periodLabel}</p>
                            <p className="stat-value">{money(stats.income)}</p>
                        </div>
                        <i className="fas fa-arrow-up stat-icon"></i>
                    </div>
                    <p className="stat-sub">{stats.incomeCount} income transaction{stats.incomeCount === 1 ? '' : 's'}</p>
                </div>

                <div className="expense-card stat-card">
                    <div className="stat-top">
                        <div>
                            <p className="stat-label">Total Expenses{periodLabel}</p>
                            <p className="stat-value">{money(stats.expenses)}</p>
                        </div>
                        <i className="fas fa-arrow-down stat-icon"></i>
                    </div>
                    <p className="stat-sub">{stats.expenseCount} expense transaction{stats.expenseCount === 1 ? '' : 's'}</p>
                </div>

                <div className="budget-card stat-card">
                    <div className="stat-top">
                        <div>
                            <label htmlFor="budget" className="stat-label">Monthly Budget</label>
                            <div className="budget-input-wrap">
                                <span>$</span>
                                <input
                                    id="budget"
                                    type="number"
                                    className="budget-input"
                                    value={monthlyBudget}
                                    onChange={e => setMonthlyBudget(Math.max(0, parseFloat(e.target.value) || 0))}
                                    min="0"
                                    step="50"
                                />
                            </div>
                        </div>
                        <i className="fas fa-chart-pie stat-icon"></i>
                    </div>
                    <div className="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.min(100, Math.round(stats.budgetPct))} aria-label="Budget used">
                        <div className={`progress-fill ${overBudget ? 'over' : ''}`} style={{ width: `${Math.min(100, stats.budgetPct)}%` }}></div>
                    </div>
                    <p className="stat-sub">
                        {formatMonth(stats.budgetMonth)}: {stats.budgetRemaining >= 0
                            ? `${money(stats.budgetRemaining)} left`
                            : `over by ${money(Math.abs(stats.budgetRemaining))}`}
                    </p>
                </div>
            </section>

            {monthlyBudget > 0 && stats.budgetPct >= 80 && (
                <div className={`alert-banner ${overBudget ? 'danger' : 'warn'}`} role="alert">
                    <i className="fas fa-triangle-exclamation mr-2"></i>
                    {overBudget
                        ? `You are over your budget for ${formatMonth(stats.budgetMonth)}: ${money(stats.budgetSpent)} spent of ${money(monthlyBudget)}.`
                        : `You have used ${Math.round(stats.budgetPct)}% of your budget for ${formatMonth(stats.budgetMonth)}.`}
                </div>
            )}

            <section className="insights-grid" aria-label="Insights">
                <div className="insight">
                    <p className="insight-label">Top spending category</p>
                    <p className="insight-value">{topCategory ? topCategory[0] : '—'}</p>
                    <p className="insight-sub">
                        {topCategory && stats.expenses > 0
                            ? `${money(topCategory[1])} · ${Math.round((topCategory[1] / stats.expenses) * 100)}% of expenses`
                            : 'No expenses yet'}
                    </p>
                </div>
                <div className="insight">
                    <p className="insight-label">Largest expense</p>
                    <p className="insight-value">{stats.largest ? money(stats.largest.amount) : '—'}</p>
                    <p className="insight-sub">{stats.largest ? `${stats.largest.title} · ${stats.largest.category}` : 'No expenses yet'}</p>
                </div>
                <div className="insight">
                    <p className="insight-label">Average expense</p>
                    <p className="insight-value">{stats.expenseCount > 0 ? money(stats.expenses / stats.expenseCount) : '—'}</p>
                    <p className="insight-sub">{stats.expenseCount > 0 ? `across ${stats.expenseCount} transaction${stats.expenseCount === 1 ? '' : 's'}` : 'No expenses yet'}</p>
                </div>
            </section>

            <section className="charts-grid" aria-label="Charts">
                <div className="chart-container">
                    <h3 className="chart-title"><i className="fas fa-chart-line mr-2 text-blue-600"></i>Income Trend</h3>
                    <div className="chart-box">
                        {hasIncomeData ? <canvas ref={incomeRef} aria-label="Monthly income line chart"></canvas> : <p className="chart-empty">No income recorded yet</p>}
                    </div>
                </div>

                <div className="chart-container">
                    <h3 className="chart-title"><i className="fas fa-chart-bar mr-2 text-red-600"></i>Expense Trend</h3>
                    <div className="chart-box">
                        {hasExpenseData ? <canvas ref={expenseRef} aria-label="Monthly expenses bar chart"></canvas> : <p className="chart-empty">No expenses recorded yet</p>}
                    </div>
                </div>

                <div className="chart-container">
                    <h3 className="chart-title"><i className="fas fa-chart-pie mr-2 text-green-600"></i>Budget Usage · {formatMonth(stats.budgetMonth)}</h3>
                    <div className="chart-box">
                        {hasBudgetData ? <canvas ref={budgetRef} aria-label="Budget usage doughnut chart"></canvas> : <p className="chart-empty">Set a budget to see usage</p>}
                    </div>
                </div>

                <div className="chart-container">
                    <h3 className="chart-title"><i className="fas fa-tags mr-2 text-purple-600"></i>Expense by Category{periodLabel}</h3>
                    <div className="chart-box">
                        {hasCategoryData ? <canvas ref={categoryRef} aria-label="Expenses by category pie chart"></canvas> : <p className="chart-empty">No expenses to break down yet</p>}
                    </div>
                </div>
            </section>

            <section className="transaction-form" ref={formRef}>
                <h3 className="section-title">
                    <i className={`fas ${editingId != null ? 'fa-pen-to-square' : 'fa-plus'} mr-3`}></i>
                    {editingId != null ? 'Edit' : 'Add New'} Transaction
                </h3>

                <form onSubmit={handleSubmit} onKeyDown={e => { if (e.key === 'Escape' && editingId != null) resetForm(); }}>
                    <div className="form-grid">
                        <div>
                            <label htmlFor="title" className="field-label">Title</label>
                            <input
                                id="title"
                                ref={titleRef}
                                type="text"
                                value={form.title}
                                onChange={e => setForm({ ...form, title: e.target.value })}
                                className="input-field"
                                placeholder="e.g., Salary, Groceries..."
                                maxLength={MAX_TITLE}
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="amount" className="field-label">Amount ($)</label>
                            <input
                                id="amount"
                                type="number"
                                value={form.amount}
                                onChange={e => setForm({ ...form, amount: e.target.value })}
                                className="input-field"
                                placeholder="0.00"
                                min="0.01"
                                max={MAX_AMOUNT}
                                step="0.01"
                                required
                            />
                        </div>

                        <div>
                            <label htmlFor="type" className="field-label">Type</label>
                            <select
                                id="type"
                                value={form.type}
                                onChange={e => handleTypeChange(e.target.value)}
                                className="select-field"
                            >
                                <option value="income">Income</option>
                                <option value="expense">Expense</option>
                            </select>
                        </div>

                        <div>
                            <label htmlFor="category" className="field-label">Category</label>
                            <select
                                id="category"
                                value={form.category}
                                onChange={e => setForm({ ...form, category: e.target.value })}
                                className="select-field"
                            >
                                {CATEGORIES[form.type].map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="date" className="field-label">Date</label>
                            <input
                                id="date"
                                type="date"
                                value={form.date}
                                onChange={e => setForm({ ...form, date: e.target.value })}
                                className="input-field"
                                required
                            />
                        </div>
                    </div>

                    <div className="form-actions">
                        <button type="submit" className="btn-primary flex-1">
                            <i className={`fas ${editingId != null ? 'fa-floppy-disk' : 'fa-circle-plus'} mr-2`}></i>
                            {editingId != null ? 'Update Transaction' : 'Add Transaction'}
                        </button>
                        {editingId != null && (
                            <button type="button" onClick={resetForm} className="btn-secondary">
                                <i className="fas fa-xmark mr-2"></i>Cancel Edit
                            </button>
                        )}
                    </div>
                </form>
            </section>

            <section className="panel" aria-label="Transaction history">
                <div className="history-head">
                    <h3 className="section-title"><i className="fas fa-list mr-3"></i>Transaction History</h3>
                    <div className="data-tools">
                        <button type="button" className="btn-secondary compact" onClick={handleExportJSON} disabled={transactions.length === 0}>
                            <i className="fas fa-download mr-2"></i>JSON
                        </button>
                        <button type="button" className="btn-secondary compact" onClick={handleExportCSV} disabled={transactions.length === 0}>
                            <i className="fas fa-file-csv mr-2"></i>CSV
                        </button>
                        <button type="button" className="btn-secondary compact" onClick={() => importRef.current && importRef.current.click()}>
                            <i className="fas fa-upload mr-2"></i>Import
                        </button>
                        <input ref={importRef} type="file" accept=".json,application/json" onChange={handleImport} className="hidden" aria-label="Import JSON file" />
                        <button type="button" className="btn-danger compact" onClick={handleClearAll} disabled={transactions.length === 0}>
                            <i className="fas fa-trash mr-2"></i>Clear all
                        </button>
                    </div>
                </div>

                <div className="toolbar">
                    <div className="search-wrap">
                        <i className="fas fa-magnifying-glass"></i>
                        <input
                            type="search"
                            className="input-field search"
                            placeholder="Search title or category"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            aria-label="Search transactions"
                        />
                    </div>
                    <select className="select-field compact" value={typeFilter} onChange={e => handleTypeFilter(e.target.value)} aria-label="Filter by type">
                        <option value="all">All types</option>
                        <option value="income">Income</option>
                        <option value="expense">Expense</option>
                    </select>
                    <select className="select-field compact" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} aria-label="Filter by category">
                        <option value="all">All categories</option>
                        {filterCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                    <select className="select-field compact" value={sortBy} onChange={e => setSortBy(e.target.value)} aria-label="Sort transactions">
                        <option value="newest">Newest first</option>
                        <option value="oldest">Oldest first</option>
                        <option value="highest">Highest amount</option>
                        <option value="lowest">Lowest amount</option>
                    </select>
                    {hasActiveFilters && (
                        <button type="button" className="btn-link" onClick={clearFilters}>Clear filters</button>
                    )}
                </div>

                <p className="muted result-count">
                    Showing {visible.length} of {stats.periodTx.length} transaction{stats.periodTx.length === 1 ? '' : 's'}{periodLabel}
                </p>

                {visible.length === 0 ? (
                    <div className="empty-state">
                        <i className="fas fa-receipt"></i>
                        {transactions.length === 0 ? (
                            <>
                                <p className="empty-title">No transactions yet</p>
                                <p className="muted">Add your first transaction above, or try the app with demo data.</p>
                                <button type="button" className="btn-secondary compact mt-4" onClick={handleLoadSample}>
                                    <i className="fas fa-database mr-2"></i>Load sample data
                                </button>
                            </>
                        ) : (
                            <>
                                <p className="empty-title">No transactions match</p>
                                <p className="muted">Try a different search, filter or month.</p>
                            </>
                        )}
                    </div>
                ) : (
                    <div className="tx-list">
                        {visible.map(transaction => (
                            <div key={transaction.id} className={`transaction-item ${transaction.type}`}>
                                <div className="tx-main">
                                    <div className="tx-meta">
                                        <span className={`category-badge ${transaction.type}-badge`}>{transaction.category}</span>
                                        <span className={`tx-amount ${transaction.type}`}>
                                            {transaction.type === 'income' ? '+' : '-'}{money(transaction.amount)}
                                        </span>
                                    </div>
                                    <p className="tx-title">{transaction.title}</p>
                                    <p className="muted tx-date">{formatDate(transaction.date)}</p>
                                </div>
                                <div className="tx-actions">
                                    <button type="button" onClick={() => handleEdit(transaction)} className="edit-btn" title="Edit" aria-label={`Edit ${transaction.title}`}>
                                        <i className="fas fa-pen-to-square"></i>
                                    </button>
                                    <button type="button" onClick={() => handleDelete(transaction)} className="delete-btn" title="Delete" aria-label={`Delete ${transaction.title}`}>
                                        <i className="fas fa-trash"></i>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            <footer className="app-footer">
                <p>Built with React, Chart.js and Tailwind CSS. Your data is stored only in this browser.</p>
                <p>Total transactions: {transactions.length}</p>
            </footer>
        </div>
    );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<FinanceTracker />);
