/**
 * FinTrack — Dashboard & Ledger Controller
 * -----------------------------------------
 * Estado inicial populado para demonstração imediata da UI.
 * Para integrar ao Flask + SQLite, substitua `categories` e `transactions`
 * pelos dados renderizados pelo Jinja2 ou via chamadas `fetch('/api/...')`.
 */

let categories = [];
let transactions = [];

let activeTypeFilter = 'all';
let selectedSwatchColor = '#635BFF';
let cashflowChartInstance = null;
let categoryChartInstance = null;
let lastDeletedTx = null;

const fmtBRL = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const generateHash = (id) => {
  const hex = Math.floor(Math.random() * 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  return `FT:${String(id).padStart(4, '0')}:${hex}`;
};

const API_URL = '/transactions';

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || 'Erro ao comunicar com o servidor.');
    }

    return data;
}

const categoryColors = [
    '#635BFF',
    '#38BDF8',
    '#FBBF24',
    '#A78BFA',
    '#2DD4BF',
    '#F87171',
    '#34D399'
];

function normalizeCategory(category, index) {
    return {
        id: Number(category.id),
        name: category.name,
        type: category.type,
        color: categoryColors[index % categoryColors.length]
    };
}

function normalizeTransaction(transaction) {
    return {
        id: Number(transaction.id),
        hash: `FT:${String(transaction.id).padStart(4, '0')}:DB`,
        desc: transaction.title,
        categoryId: Number(transaction.category_id),
        date: transaction.date,
        type: transaction.type,
        amount: Number(transaction.amount),
        description: transaction.description || ''
    };
}

async function loadData() {
    try {
        const [transactionsData, categoriesData] = await Promise.all([
            apiRequest('/'),
            apiRequest('/categories')
        ]);

        transactions = transactionsData.transactions.map(normalizeTransaction);
        categories = categoriesData.categories.map(normalizeCategory);

        refreshApp();
        await updateMonthlySummary();

    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        showToast(error.message);
    }
}

function getFilteredTransactions() {
  const month = document.getElementById('filter-month').value;
  const catId = document.getElementById('filter-category').value;
  const query = document.getElementById('filter-search').value.trim().toLowerCase();

  return transactions
    .filter(tx => {
      if (month !== 'all' && !tx.date.startsWith(month)) return false;
      if (catId !== 'all' && String(tx.categoryId) !== catId) return false;
      if (activeTypeFilter !== 'all' && tx.type !== activeTypeFilter) return false;
      if (query && !tx.desc.toLowerCase().includes(query) && !tx.hash.toLowerCase().includes(query)) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

function populateCategorySelects() {
    const filterSel = document.getElementById('filter-category');

    const currentFilter = filterSel.value;

    filterSel.replaceChildren();

    const allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = 'Todas categorias';
    filterSel.appendChild(allOption);

    categories.forEach(category => {
        const option = document.createElement('option');

        option.value = category.id;
        option.textContent = category.name;

        filterSel.appendChild(option);
    });

    filterSel.value = currentFilter || 'all';

    updateTransactionCategorySelect();
}


function populateMonthSelect() {
    const monthSelect = document.getElementById('filter-month');

    const currentFilter = monthSelect.value;

    // Mantém a opção de visualizar todos os meses
    monthSelect.replaceChildren();

    const allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = 'Todos os meses';
    monthSelect.appendChild(allOption);

    // Descobre os meses que possuem transações
    const months = [...new Set(
        transactions.map(t => t.date.slice(0, 7))
    )].sort().reverse();

    // Cria uma opção para cada mês encontrado
    months.forEach(month => {
        const [year, monthNumber] = month.split('-').map(Number);

        const date = new Date(year, monthNumber - 1);

        const option = document.createElement('option');
        option.value = month;

        option.textContent = date.toLocaleDateString('pt-BR', {
            month: 'long',
            year: 'numeric'
        });

        monthSelect.appendChild(option);
    });

    // Mantém o mês selecionado, se ainda existir
    if (months.includes(currentFilter)) {
        monthSelect.value = currentFilter;
    } else {
        monthSelect.value = 'all';
    }
}


function updateTransactionCategorySelect(selectedCategoryId = null) {
    const modalSel = document.getElementById('tx-category');
    const transactionType = document.getElementById('tx-type').value;

    const compatibleCategories = categories.filter(category =>
        category.type === transactionType
    );

    modalSel.replaceChildren();

    compatibleCategories.forEach(category => {
        const option = document.createElement('option');

        option.value = category.id;
        option.textContent = category.name;

        modalSel.appendChild(option);
    });

    if (selectedCategoryId !== null) {
        modalSel.value = String(selectedCategoryId);
    }
}


    async function updateMonthlySummary() {
        const selectedMonth = document.getElementById('filter-month').value;

        // Define se o resumo será geral ou mensal.
    const isAllMonths = selectedMonth === 'all';

    let period = null;
    let year = null;
    let month = null;

    if (!isAllMonths) {
        [year, month] = selectedMonth.split('-');
        period = selectedMonth;
    }

    try {
        const summary = isAllMonths
        ? await apiRequest('/summary')
        : await apiRequest(
            `/monthly-summary?month=${month}&year=${year}`
        );

        const totalIncome = Number(summary.total_income);
        const totalExpense = Number(summary.total_expense);
        const balance = Number(summary.balance);

        // Calcula a taxa de retenção
        const savingsRate = totalIncome > 0
            ? (balance / totalIncome) * 100
            : 0;

        // Conta os lançamentos do mês, sem interferência
        // dos filtros de categoria, pesquisa ou tipo.
        const monthlyTransactions = isAllMonths
        ? transactions
        : transactions.filter(tx => tx.date.startsWith(period));

        const incomeCount = monthlyTransactions.filter(
            tx => tx.type === 'income'
        ).length;

        const expenseCount = monthlyTransactions.filter(
            tx => tx.type === 'expense'
        ).length;

        document.getElementById('kpi-balance').textContent =
            fmtBRL(balance);

        document.getElementById('kpi-balance-sub').textContent =
            `${monthlyTransactions.length} lançamentos no mês`;

        document.getElementById('kpi-income').textContent =
            fmtBRL(totalIncome);

        document.getElementById('kpi-income-count').textContent =
            `${incomeCount} entradas`;

        document.getElementById('kpi-expense').textContent =
            fmtBRL(totalExpense);

        document.getElementById('kpi-expense-count').textContent =
            `${expenseCount} saídas`;

        document.getElementById('kpi-savings').textContent =
            `${savingsRate.toFixed(1)}%`;

        // Exibe a comparação mensal somente quando existe um mês específico.
    const badge = document.getElementById('kpi-balance-badge');

    if (isAllMonths) {
        badge.textContent = 'GERAL';
        badge.className = 'kpi-badge neutral';
    } else if (summary.balance_change === null) {
        badge.textContent = 'SEM BASE';
        badge.className = 'kpi-badge neutral';
    } else {
        const change = Number(summary.balance_change);

        badge.textContent =
            `${change > 0 ? '+' : ''}${change.toFixed(1)}%`;

        badge.className = change > 0
            ? 'kpi-badge up'
            : change < 0
                ? 'kpi-badge down'
                : 'kpi-badge neutral';
    }

    } catch (error) {
        console.error('Erro ao carregar resumo mensal:', error);
        showToast(error.message);
    }
}


function renderLedger(list) {
    const createRows = () => {
        if (!list.length) {
            const row = document.createElement('tr');
            const cell = document.createElement('td');

            cell.colSpan = 7;
            cell.className = 'empty-state';
            cell.textContent = 'Nenhum lançamento encontrado para os filtros aplicados.';

            row.appendChild(cell);
            return [row];
        }

        return list.map(tx => {
            const cat = categories.find(c => c.id === tx.categoryId) ||
                { name: 'Geral', color: '#8A94A6' };

            const sign = tx.type === 'income' ? '+' : '-';

            const row = document.createElement('tr');

            const hashCell = document.createElement('td');
            hashCell.className = 'tx-hash';
            hashCell.textContent = tx.hash;

            const descCell = document.createElement('td');
            descCell.className = 'tx-desc';
            descCell.textContent = tx.desc;

            const categoryCell = document.createElement('td');

            const badge = document.createElement('span');
            badge.className = 'cat-badge';

            const dot = document.createElement('span');
            dot.className = 'cat-dot';
            dot.style.backgroundColor = cat.color;

            badge.append(dot, document.createTextNode(cat.name));
            categoryCell.appendChild(badge);

            const dateCell = document.createElement('td');
            dateCell.className = 'tx-date';
            dateCell.textContent = tx.date;

            const typeCell = document.createElement('td');

            const status = document.createElement('span');
            status.className = `status-tag ${tx.type}`;
            status.textContent = tx.type === 'income' ? 'RECEITA' : 'DESPESA';

            typeCell.appendChild(status);

            const amountCell = document.createElement('td');
            amountCell.className = `tx-amount ${tx.type}`;
            amountCell.textContent = `${sign} ${fmtBRL(tx.amount)}`;

            const actionsCell = document.createElement('td');

            const actions = document.createElement('div');
            actions.className = 'row-actions';

            const editButton = document.createElement('button');
            editButton.className = 'icon-btn';
            editButton.title = 'Editar lançamento';
            editButton.type = 'button';
            editButton.addEventListener('click', () => {
                window.openEditModal(tx.id);
            });

            editButton.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
            `;

            const deleteButton = document.createElement('button');
            deleteButton.className = 'icon-btn danger';
            deleteButton.title = 'Excluir lançamento';
            deleteButton.type = 'button';
            deleteButton.addEventListener('click', () => {
                window.deleteTransaction(tx.id);
            });

            deleteButton.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
            `;

            actions.append(editButton, deleteButton);
            actionsCell.appendChild(actions);

            row.append(
                hashCell,
                descCell,
                categoryCell,
                dateCell,
                typeCell,
                amountCell,
                actionsCell
            );

            return row;
        });
    };

    const rows = createRows();

    document.getElementById('ledger-tbody').replaceChildren(
        ...rows.map(row => row.cloneNode(true))
    );

    document.getElementById('ledger-full-tbody').replaceChildren(
        ...rows
    );

    document.getElementById('ledger-count').textContent =
        `${list.length} registros`;

    document.getElementById('ledger-full-count').textContent =
        `${list.length} registros`;
}


function updateCharts() {
    // Obtém o mês selecionado no filtro
    const selectedMonth = document.getElementById('filter-month').value;

    let monthlyTransactions = transactions;
    let daysInMonth = 31;

    // Se um mês específico estiver selecionado
    if (selectedMonth !== 'all') {
        const [year, month] = selectedMonth.split('-').map(Number);

        // Descobre quantos dias existem no mês
        daysInMonth = new Date(year, month, 0).getDate();

        // Mantém somente as transações daquele mês
        monthlyTransactions = transactions.filter(t =>
            t.date.startsWith(selectedMonth)
        );
    }

    // Cria os dias do gráfico
    const days = Array.from(
        { length: daysInMonth },
        (_, index) => String(index + 1).padStart(2, '0')
    );

    // Agrupa receitas por dia
    const incomeSeries = days.map(day => {
        return monthlyTransactions
            .filter(t =>
                t.type === 'income' &&
                t.date.slice(8, 10) === day
            )
            .reduce((sum, t) => sum + t.amount, 0);
    });

    // Agrupa despesas por dia
    const expenseSeries = days.map(day => {
        return monthlyTransactions
            .filter(t =>
                t.type === 'expense' &&
                t.date.slice(8, 10) === day
            )
            .reduce((sum, t) => sum + t.amount, 0);
    });

    // Atualiza o gráfico de fluxo de caixa
    if (cashflowChartInstance) cashflowChartInstance.destroy();

    const ctxLine = document.getElementById('cashflowChart').getContext('2d');

    cashflowChartInstance = new Chart(ctxLine, {
        type: 'line',
        data: {
            labels: days.map(day => `Dia ${day}`),
            datasets: [
                {
                    label: 'Receitas',
                    data: incomeSeries,
                    borderColor: '#635BFF',
                    backgroundColor: 'rgba(99, 91, 255, 0.12)',
                    borderWidth: 2,
                    pointRadius: 2,
                    pointBackgroundColor: '#635BFF',
                    tension: 0.35,
                    fill: true
                },
                {
                    label: 'Despesas',
                    data: expenseSeries,
                    borderColor: '#F87171',
                    backgroundColor: 'rgba(248, 113, 113, 0.06)',
                    borderWidth: 1.75,
                    pointRadius: 2,
                    pointBackgroundColor: '#F87171',
                    tension: 0.35,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { color: '#161B26' },
                    ticks: {
                        color: '#525B6E',
                        font: { family: 'JetBrains Mono', size: 10 },
                        autoSkip: true,
                        maxTicksLimit: 10
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: '#161B26' },
                    ticks: {
                        color: '#525B6E',
                        font: { family: 'JetBrains Mono', size: 10 },
                        callback: v => 'R$ ' + v
                    }
                }
            }
        }
    });

    // Agrupa despesas por categoria
    const expenseTotals = {};

    monthlyTransactions
        .filter(t => t.type === 'expense')
        .forEach(t => {
            expenseTotals[t.categoryId] =
                (expenseTotals[t.categoryId] || 0) + t.amount;
        });

    const entries = Object.entries(expenseTotals)
        .map(([catId, total]) => {
            const cat = categories.find(c => c.id === Number(catId)) ||
                { name: 'Outros', color: '#8A94A6' };

            return {
                name: cat.name,
                color: cat.color,
                total
            };
        })
        .sort((a, b) => b.total - a.total);

    // Atualiza o gráfico de categorias
    if (categoryChartInstance) categoryChartInstance.destroy();

    const ctxDonut = document.getElementById('categoryChart').getContext('2d');

    categoryChartInstance = new Chart(ctxDonut, {
        type: 'doughnut',
        data: {
            labels: entries.length
                ? entries.map(e => e.name)
                : ['Sem despesas'],
            datasets: [{
                data: entries.length
                    ? entries.map(e => e.total)
                    : [1],
                backgroundColor: entries.length
                    ? entries.map(e => e.color)
                    : ['#161B26'],
                borderColor: '#040507',
                borderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '72%',
            plugins: {
                legend: { display: false }
            }
        }
    });

    // Atualiza a lista de despesas por categoria
    const breakdownEl = document.getElementById('category-breakdown');
    breakdownEl.replaceChildren();

    if (entries.length) {
        entries.slice(0, 4).forEach(entry => {
            const row = document.createElement('div');
            row.className = 'breakdown-row';

            const left = document.createElement('div');
            left.className = 'breakdown-left';

            const dot = document.createElement('span');
            dot.className = 'breakdown-dot';
            dot.style.backgroundColor = entry.color;

            const name = document.createElement('span');
            name.textContent = entry.name;

            const value = document.createElement('span');
            value.className = 'breakdown-val';
            value.textContent = fmtBRL(entry.total);

            left.append(dot, name);
            row.append(left, value);

            breakdownEl.appendChild(row);
        });
    } else {
        const empty = document.createElement('div');
        empty.className = 'panel-subtitle';
        empty.textContent = 'Nenhuma despesa no período selecionado.';

        breakdownEl.appendChild(empty);
    }
}


function renderCategoriesView() {
    document.getElementById('cat-total-pill').textContent =
        `${categories.length} ativas`;

    const grid = document.getElementById('categories-grid');
    grid.replaceChildren();

    categories.forEach(cat => {
        const card = document.createElement('div');
        card.className = 'cat-card';

        const info = document.createElement('div');
        info.className = 'cat-card-info';

        const dot = document.createElement('span');
        dot.className = 'cat-dot';
        dot.style.backgroundColor = cat.color;
        dot.style.width = '10px';
        dot.style.height = '10px';

        const details = document.createElement('div');

        const name = document.createElement('div');
        name.style.fontWeight = '500';
        name.style.fontSize = '13px';
        name.textContent = cat.name;

        const meta = document.createElement('div');
        meta.className = 'cat-card-meta';
        meta.textContent =
            cat.type === 'income' ? 'Receita' :
            cat.type === 'expense' ? 'Despesa' : 'Ambos';

        details.append(name, meta);
        info.append(dot, details);

        const button = document.createElement('button');
        button.className = 'icon-btn danger';
        button.title = 'Remover categoria';
        button.type = 'button';

        button.addEventListener('click', () => {
            window.deleteCategory(cat.id);
        });

        button.innerHTML = `
            <svg viewBox="0 0 24 24">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
        `;

        card.append(info, button);
        grid.appendChild(card);
    });
}

function refreshApp() {
    populateCategorySelects();
    populateMonthSelect();

    const filtered = getFilteredTransactions();

    renderLedger(filtered);
    updateCharts(filtered);
    renderCategoriesView();
}

// =========================================================
// MODAL & CRUD ACTIONS
// =========================================================
const modal = document.getElementById('tx-modal');

function setModalType(type, selectedCategoryId = null) {
    document.getElementById('tx-type').value = type;

    const optExp = document.getElementById('opt-expense');
    const optInc = document.getElementById('opt-income');

    optExp.className = 'type-option' +
        (type === 'expense' ? ' active-expense' : '');

    optInc.className = 'type-option' +
        (type === 'income' ? ' active-income' : '');

    updateTransactionCategorySelect(selectedCategoryId);
}

document.getElementById('opt-expense').addEventListener('click', () => setModalType('expense'));
document.getElementById('opt-income').addEventListener('click', () => setModalType('income'));

document.getElementById('btn-open-modal').addEventListener('click', () => {
  document.getElementById('modal-title').textContent = 'Novo Lançamento';
  document.getElementById('tx-id').value = '';
  document.getElementById('tx-desc').value = '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-date').value = new Date().toISOString().slice(0, 10);
  setModalType('expense');
  modal.classList.add('open');
});

window.openEditModal = function(id) {
    const tx = transactions.find(t => t.id === id);

    if (!tx) return;

    document.getElementById('modal-title').textContent = `Editar ${tx.hash}`;
    document.getElementById('tx-id').value = tx.id;
    document.getElementById('tx-desc').value = tx.desc;
    document.getElementById('tx-amount').value = tx.amount;
    document.getElementById('tx-date').value = tx.date;
    setModalType(tx.type, tx.categoryId);

    modal.classList.add('open');
};

const closeModal = () => modal.classList.remove('open');
document.getElementById('btn-close-modal').addEventListener('click', closeModal);
document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);

document.getElementById('tx-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const idVal = document.getElementById('tx-id').value;

    const payload = {
        title: document.getElementById('tx-desc').value.trim(),
        amount: parseFloat(document.getElementById('tx-amount').value),
        date: document.getElementById('tx-date').value,
        category_id: Number(document.getElementById('tx-category').value),
        type: document.getElementById('tx-type').value
    };

    try {
        if (idVal) {
            await apiRequest(`/${idVal}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });

            showToast('Lançamento atualizado com sucesso.');

        } else {
            await apiRequest('/', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            showToast('Novo lançamento registrado com sucesso.');
        }

        closeModal();

        await loadData();

    } catch (error) {
        console.error(error);
        showToast(error.message);
    }
});

window.deleteTransaction = async function(id) {
    const confirmed = confirm('Deseja realmente excluir este lançamento?');

    if (!confirmed) return;

    try {
        await apiRequest(`/${id}`, {
            method: 'DELETE'
        });

        showToast('Lançamento excluído com sucesso.');

        await loadData();

    } catch (error) {
        console.error(error);
        showToast(error.message);
    }
};

window.deleteCategory = async function(id) {
    const confirmed = confirm('Deseja realmente excluir esta categoria?');

    if (!confirmed) return;

    try {
        await apiRequest(`/categories/${id}`, {
            method: 'DELETE'
        });

        showToast('Categoria removida com sucesso.');

        await loadData();

    } catch (error) {
        console.error(error);
        showToast(error.message);
    }
};

document.getElementById('category-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('cat-name').value.trim();
    const type = document.getElementById('cat-type').value;

    if (!name) return;

    try {
        await apiRequest('/categories', {
            method: 'POST',
            body: JSON.stringify({
                name: name,
                type: type
            })
        });

        document.getElementById('cat-name').value = '';

        showToast(`Categoria "${name}" criada.`);

        await loadData();

    } catch (error) {
        console.error(error);
        showToast(error.message);
    }
});

document.querySelectorAll('.swatch-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.swatch-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectedSwatchColor = btn.dataset.color;
  });
});

// =========================================================
// NAVEGAÇÃO & FILTROS
// =========================================================
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const view = btn.dataset.view;
    document.getElementById('crumb-title').textContent = view;
    document.getElementById('view-overview').style.display = view === 'overview' ? 'block' : 'none';
    document.getElementById('view-ledger').style.display = view === 'ledger' ? 'block' : 'none';
    document.getElementById('view-categories').style.display = view === 'categories' ? 'block' : 'none';
  });
});

document.querySelectorAll('.seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeTypeFilter = btn.dataset.type;
    document.querySelectorAll('.seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.type === activeTypeFilter);
    });
    refreshApp();
  });
});

document.getElementById('filter-month').addEventListener('change', async () => {
    refreshApp();
    await updateMonthlySummary();
});

document.getElementById('filter-category').addEventListener('change', refreshApp);
document.getElementById('filter-search').addEventListener('input', refreshApp);

// =========================================================
// TOAST FEEDBACK + UNDO
// =========================================================
function showToast(msg, allowUndo = false) {
    const stack = document.getElementById('toast-stack');

    const toast = document.createElement('div');
    toast.className = 'toast';

    const message = document.createElement('span');
    message.textContent = msg;

    toast.appendChild(message);

    if (allowUndo && lastDeletedTx) {
        const undoBtn = document.createElement('button');

        undoBtn.className = 'toast-undo';
        undoBtn.textContent = 'UNDO';

        undoBtn.addEventListener('click', () => {
            transactions.push(lastDeletedTx);
            lastDeletedTx = null;
            toast.remove();
            refreshApp();
        });

        toast.appendChild(undoBtn);
    }

    stack.appendChild(toast);

    setTimeout(() => toast.remove(), 4000);
}

// Inicialização
loadData();