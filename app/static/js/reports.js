/**
 * FinTrack — Reports & Analytics Controller (Flask API Integration)
 */

let activePeriod = '12M';
let barChartInstance = null;
let evolutionChartInstance = null;

const fmtBRL = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const categoryColors = [
  '#635BFF',
  '#38BDF8',
  '#FBBF24',
  '#A78BFA',
  '#2DD4BF',
  '#F87171',
  '#34D399'
];

function formatYearMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1)
    .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
    .toUpperCase();
}

function showToast(msg) {
  const stack = document.getElementById('toast-stack');
  const toast = document.createElement('div');
  toast.className = 'toast';

  const span = document.createElement('span');
  span.textContent = msg;
  toast.appendChild(span);

  stack.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}


async function fetchReportsData() {
  const yearVal = document.getElementById('report-year').value;
  const monthVal = document.getElementById('report-month').value;

  const params = new URLSearchParams();

  if (monthVal) {
    const [year, month] = monthVal.split('-');

    params.set('year', year);
    params.set('month', Number(month));

  } else if (yearVal) {
    // Quando um ano é selecionado,
    // o backend apresenta o ano inteiro.
    params.set('year', yearVal);

  } else {
    params.set('period', activePeriod);
  }

  try {
    const response = await fetch(`/reports/data?${params.toString()}`, {
      headers: { 'Content-Type': 'application/json' }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || 'Falha ao carregar dados dos relatórios.'
      );
    }

    syncFilterDropdowns(data.filters);
    renderKPIs(data.summary, data.monthly_series);
    renderComparisonChart(data.monthly_series);
    renderEvolutionChart(data.monthly_series);
    renderCategoryRanking(data.category_ranking);
    renderMonthlyTable(data.monthly_series);

  } catch (err) {
    console.error(err);
    showToast(err.message);
  }
}


function syncFilterDropdowns(filters) {
  const yearSel = document.getElementById('report-year');
  const monthSel = document.getElementById('report-month');

  const currentYear = yearSel.value;
  const currentMonth = monthSel.value;

  yearSel.replaceChildren();
  const allYearOpt = document.createElement('option');
  allYearOpt.value = '';
  allYearOpt.textContent = 'Todos os anos';
  yearSel.appendChild(allYearOpt);

  (filters.available_years || []).forEach(y => {
    const opt = document.createElement('option');
    opt.value = String(y);
    opt.textContent = `Ano ${y}`;
    yearSel.appendChild(opt);
  });
  yearSel.value = currentYear;

  monthSel.replaceChildren();
  const allMonthOpt = document.createElement('option');
  allMonthOpt.value = '';
  allMonthOpt.textContent = 'Todos os meses';
  monthSel.appendChild(allMonthOpt);

  (filters.available_months || []).forEach(ym => {
    const opt = document.createElement('option');
    opt.value = ym;
    opt.textContent = formatYearMonthLabel(ym);
    monthSel.appendChild(opt);
  });
  monthSel.value = currentMonth;
}

function renderKPIs(summary, series) {
  document.getElementById('rep-kpi-income').textContent = fmtBRL(summary.total_income);
  document.getElementById('rep-kpi-income-avg').textContent = `Média mensal: ${fmtBRL(summary.avg_income)}`;

  document.getElementById('rep-kpi-expense').textContent = fmtBRL(summary.total_expense);
  document.getElementById('rep-kpi-expense-avg').textContent = `Média mensal: ${fmtBRL(summary.avg_expense)}`;

  document.getElementById('rep-kpi-net').textContent = fmtBRL(summary.net_result);
  document.getElementById('rep-kpi-margin').textContent = `${Number(summary.margin).toFixed(1)}%`;

  document.getElementById('rep-kpi-cumulative').textContent = fmtBRL(summary.cumulative_balance);

  const badge = document.getElementById('rep-period-badge');
  if (series.length > 0) {
    const first = formatYearMonthLabel(series[0].period);
    const last = formatYearMonthLabel(series[series.length - 1].period);
    badge.textContent = `${first} — ${last} (${series.length} ${series.length === 1 ? 'mês' : 'meses'})`;
    document.getElementById('rep-kpi-range-text').textContent = `Acumulado até ${last}`;
  } else {
    badge.textContent = 'Sem registros no período';
    document.getElementById('rep-kpi-range-text').textContent = 'Nenhum lançamento encontrado';
  }
}

function renderComparisonChart(series) {
  if (barChartInstance) barChartInstance.destroy();
  const ctx = document.getElementById('reportMonthlyBarChart').getContext('2d');

  barChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: series.map(s => formatYearMonthLabel(s.period)),
      datasets: [
        {
          label: 'Receitas',
          data: series.map(s => s.income),
          backgroundColor: '#34D399',
          borderRadius: 2,
          barPercentage: 0.72,
          categoryPercentage: 0.65
        },
        {
          label: 'Despesas',
          data: series.map(s => s.expense),
          backgroundColor: '#F87171',
          borderRadius: 2,
          barPercentage: 0.72,
          categoryPercentage: 0.65
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#525B6E', font: { family: 'JetBrains Mono', size: 10 } }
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
}

function renderEvolutionChart(series) {
  if (evolutionChartInstance) evolutionChartInstance.destroy();
  const ctx = document.getElementById('reportEvolutionChart').getContext('2d');

  evolutionChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: series.map(s => formatYearMonthLabel(s.period)),
      datasets: [
        {
          label: 'Saldo Acumulado',
          data: series.map(s => s.cumulative),
          borderColor: '#635BFF',
          backgroundColor: 'rgba(99, 91, 255, 0.14)',
          borderWidth: 2,
          pointRadius: 3,
          pointBackgroundColor: '#635BFF',
          tension: 0.3,
          fill: true
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { color: '#161B26' },
          ticks: { color: '#525B6E', font: { family: 'JetBrains Mono', size: 10 } }
        },
        y: {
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
}

function renderCategoryRanking(ranking) {
  const container = document.getElementById('rep-category-ranking');
  container.replaceChildren();
  document.getElementById('rep-ranking-count').textContent = `${ranking.length} categorias`;

  if (!ranking.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Nenhuma despesa registrada no período.';
    container.appendChild(empty);
    return;
  }

  const maxSpend = ranking[0].total || 1;

  ranking.forEach((item, index) => {
    const color = categoryColors[index % categoryColors.length];
    const barWidth = (item.total / maxSpend) * 100;

    const wrapper = document.createElement('div');
    wrapper.className = 'ranking-item';

    const top = document.createElement('div');
    top.className = 'ranking-top';

    const left = document.createElement('div');
    left.className = 'ranking-name-group';

    const rankEl = document.createElement('span');
    rankEl.className = 'ranking-rank';
    rankEl.textContent = `#${String(index + 1).padStart(2, '0')}`;

    const dot = document.createElement('span');
    dot.className = 'cat-dot';
    dot.style.backgroundColor = color;

    const nameEl = document.createElement('span');
    nameEl.textContent = item.name;

    left.append(rankEl, dot, nameEl);

    const right = document.createElement('div');
    right.className = 'ranking-metrics';

    const pctEl = document.createElement('span');
    pctEl.className = 'ranking-pct';
    pctEl.textContent = `${Number(item.percentage).toFixed(1)}%`;

    const valEl = document.createElement('span');
    valEl.textContent = fmtBRL(item.total);

    right.append(pctEl, valEl);
    top.append(left, right);

    const track = document.createElement('div');
    track.className = 'ranking-track';

    const fill = document.createElement('div');
    fill.className = 'ranking-fill';
    fill.style.width = `${barWidth}%`;
    fill.style.backgroundColor = color;

    track.appendChild(fill);
    wrapper.append(top, track);
    container.appendChild(wrapper);
  });
}

function renderMonthlyTable(series) {
  const tbody = document.getElementById('rep-monthly-tbody');
  tbody.replaceChildren();

  if (!series.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'empty-state';
    td.textContent = 'Sem dados mensais para o filtro selecionado.';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  [...series].reverse().forEach(item => {
    const tr = document.createElement('tr');

    const tdPeriod = document.createElement('td');
    tdPeriod.className = 'tx-date';
    tdPeriod.textContent = formatYearMonthLabel(item.period);

    const tdInc = document.createElement('td');
    tdInc.className = 'mono-num pos';
    tdInc.textContent = fmtBRL(item.income);

    const tdExp = document.createElement('td');
    tdExp.className = 'mono-num neg';
    tdExp.textContent = fmtBRL(item.expense);

    const tdNet = document.createElement('td');
    tdNet.className = `mono-num ${item.net >= 0 ? 'pos' : 'neg'}`;
    tdNet.textContent = fmtBRL(item.net);

    const tdCum = document.createElement('td');
    tdCum.className = 'mono-num';
    tdCum.style.fontWeight = '600';
    tdCum.textContent = fmtBRL(item.cumulative);

    tr.append(tdPeriod, tdInc, tdExp, tdNet, tdCum);
    tbody.appendChild(tr);
  });
}


function updateActivePeriodButton() {
  document.querySelectorAll('#report-range-group .seg-btn').forEach(btn => {
    btn.classList.toggle(
      'active',
      btn.dataset.range === activePeriod
    );
  });
}


// Filtros de período.
document.querySelectorAll('#report-range-group .seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activePeriod = btn.dataset.range;

    document.getElementById('report-year').value = '';
    document.getElementById('report-month').value = '';

    updateActivePeriodButton();
    fetchReportsData();
  });
});


// Filtro de ano.
document.getElementById('report-year').addEventListener('change', () => {
  document.getElementById('report-month').value = '';

  if (document.getElementById('report-year').value) {
    document.querySelectorAll('#report-range-group .seg-btn').forEach(btn => {
      btn.classList.remove('active');
    });
  } else {
    updateActivePeriodButton();
  }

  fetchReportsData();
});


// Filtro de mês.
document.getElementById('report-month').addEventListener('change', () => {
  const monthValue = document.getElementById('report-month').value;

  if (monthValue) {
    const selectedYear = monthValue.split('-')[0];

    document.getElementById('report-year').value = selectedYear;

    document.querySelectorAll('#report-range-group .seg-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    } else if (document.getElementById('report-year').value) {
    document.querySelectorAll('#report-range-group .seg-btn').forEach(btn => {
      btn.classList.remove('active');
    });
  } else {
    updateActivePeriodButton();
  }

  fetchReportsData();
});


// Carrega os relatórios ao abrir a página.
updateActivePeriodButton();
fetchReportsData();
