import { store } from './store.js';

// --- Utility Functions ---
const formatNumber = (num) => new Intl.NumberFormat('en-US').format(num);
const formatCurrency = (num) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num).replace('$', '$ ');

// --- Chart Instances ---
let combinedChart, badBeatChart, heatmapChart;

// --- Chart Options ---
const commonOptions = {
    chart: {
        background: 'transparent',
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif'
    },
    theme: { mode: 'dark' },
    grid: { borderColor: 'rgba(255,255,255,0.05)' },
    dataLabels: { enabled: false }
};

function initCharts() {
    // 1. Combined Chart
    const combinedOptions = {
        ...commonOptions,
        chart: { ...commonOptions.chart, type: 'line', height: 320 },
        stroke: { width: [3, 2], curve: 'smooth' },
        colors: ['#a855f7', '#10b981'],
        series: [],
        xaxis: { categories: [], type: 'datetime' },
        yaxis: [
            { title: { text: 'Hands' }, labels: { formatter: val => (val/1000).toFixed(1) + 'k' } },
            { opposite: true, title: { text: 'Fee' }, labels: { formatter: val => '$' + val } }
        ]
    };
    combinedChart = new ApexCharts(document.querySelector("#combinedChart"), combinedOptions);
    combinedChart.render();

    // 2. Bad Beat Stacked Bar
    const badBeatOptions = {
        ...commonOptions,
        chart: { ...commonOptions.chart, type: 'bar', stacked: true, height: 320 },
        colors: ['#3b82f6', '#ef4444'],
        plotOptions: { bar: { borderRadius: 4, columnWidth: '50%' } },
        series: [],
        xaxis: { categories: [] },
        legend: { position: 'top' }
    };
    badBeatChart = new ApexCharts(document.querySelector("#badBeatChart"), badBeatOptions);
    badBeatChart.render();

    // 3. Heatmap
    const heatmapOptions = {
        ...commonOptions,
        chart: { ...commonOptions.chart, type: 'heatmap', height: 400 },
        series: [],
        colors: ['#a855f7'],
        plotOptions: {
            heatmap: {
                shadeIntensity: 0.5,
                radius: 4,
                useFillColorAsStroke: false,
                colorScale: {
                    ranges: [
                        { from: 0, to: 100, color: '#1a1b26' },
                        { from: 101, to: 1000, color: '#4c1d95' },
                        { from: 1001, to: 5000, color: '#7c3aed' },
                        { from: 5001, to: 100000, color: '#a855f7' }
                    ]
                }
            }
        },
        tooltip: {
            custom: function({series, seriesIndex, dataPointIndex, w}) {
                const data = w.globals.initialSeries[seriesIndex].data[dataPointIndex];
                return `<div style="padding: 10px; background: rgba(18,19,28,0.9); border: 1px solid rgba(168,85,247,0.3);">
                    <strong>${w.globals.seriesNames[seriesIndex]} - ${data.x}</strong><br/>
                    Hands: ${formatNumber(data.y)}<br/>
                    Players: ${formatNumber(data.active_players)}<br/>
                    Fee: ${formatCurrency(data.total_fee_base)}
                </div>`;
            }
        }
    };
    heatmapChart = new ApexCharts(document.querySelector("#heatmapChart"), heatmapOptions);
    heatmapChart.render();
}

// --- Render UI ---
function renderKPIs(state) {
    const kpis = store.getKPIs();
    const isViewer = state.filters.role === 'Viewer';
    
    document.getElementById('kpiActivePlayers').textContent = formatNumber(kpis.active_players);
    document.getElementById('kpiActivePlayersTrend').querySelector('span').textContent = kpis.active_players_trend + '%';
    
    document.getElementById('kpiTotalHands').textContent = formatNumber(kpis.total_hands);
    
    document.getElementById('kpiTotalFee').textContent = formatCurrency(kpis.total_fee);
    document.getElementById('kpiTotalFeeTrend').querySelector('span').textContent = kpis.total_fee_trend + '%';

    const pnlCard = document.getElementById('cardPnl');
    if (isViewer) {
        pnlCard.classList.add('hidden');
    } else {
        pnlCard.classList.remove('hidden');
        const pnlEl = document.getElementById('kpiPnl');
        pnlEl.textContent = formatCurrency(kpis.pnl);
        pnlEl.className = kpis.pnl >= 0 ? 'val-positive' : 'val-negative';
        document.getElementById('kpiPnlTopClubs').textContent = kpis.top_3_pnl;
    }
}

function updateCharts(state) {
    // 1. Combined Chart
    const dailyData = store.getDailySeries();
    combinedChart.updateSeries([
        { name: 'Total Hands', type: 'column', data: dailyData.hands },
        { name: 'Total Fee', type: 'line', data: dailyData.fee }
    ]);
    combinedChart.updateOptions({ xaxis: { categories: dailyData.dates } });

    // 2. Bad Beat Chart
    const badbeatData = store.getBadBeatData();
    badBeatChart.updateSeries(badbeatData.series);
    badBeatChart.updateOptions({ xaxis: { categories: badbeatData.categories } });

    // 3. Heatmap
    const heatmapData = store.getHeatmapData();
    heatmapChart.updateSeries(heatmapData);
}

function renderTables(state) {
    const isViewer = state.filters.role === 'Viewer';
    
    // Clubs Table
    const tableData = store.getTableData();
    const tbody = document.querySelector('#clubsTable tbody');
    tbody.innerHTML = '';
    
    // Toggle P&L column header visibility
    const pnlHeader = document.querySelector('.pnl-col');
    if (isViewer) pnlHeader.classList.add('hidden');
    else pnlHeader.classList.remove('hidden');

    tableData.forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <div class="club-name-cell">
                    <strong>${row.club_name}</strong>
                    <span class="club-code">${row.club_code}</span>
                </div>
            </td>
            <td>${row.country_region}</td>
            <td class="text-right">${formatNumber(row.active_players)}</td>
            <td class="text-right">${formatNumber(row.total_hands)}</td>
            <td class="text-right">${formatCurrency(row.total_fee)}</td>
            <td class="text-right">${formatCurrency(row.insurance)}</td>
            <td class="text-right">${formatCurrency(row.bb_contrib)}</td>
            <td class="text-right">${formatCurrency(row.bb_payout)}</td>
            ${!isViewer ? `<td class="text-right ${row.pnl >= 0 ? 'val-positive' : 'val-negative'}">${formatCurrency(row.pnl)}</td>` : ''}
        `;
        tbody.appendChild(tr);
    });

    // Events Table
    const eventsData = store.getEvents();
    const eventsTbody = document.querySelector('#eventsTable tbody');
    eventsTbody.innerHTML = '';

    eventsData.forEach(ev => {
        const playerDisplay = isViewer ? ev.payout_recipient_player_id.replace(/(-)(.{4})$/, '-****') : ev.payout_recipient_player_id;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${ev.event_date.split('T')[0]}</td>
            <td>${ev.club_id}</td>
            <td>${playerDisplay}</td>
            <td class="text-right">${formatCurrency(ev.contribution_amount_local)}</td>
            <td class="text-right val-positive">+${formatCurrency(ev.payout_amount_local)}</td>
            <td><span style="font-size: 0.8rem; padding: 2px 6px; background: rgba(255,255,255,0.1); border-radius: 4px;">${ev.notes}</span></td>
        `;
        eventsTbody.appendChild(tr);
    });
}

function renderAlerts(state) {
    const alertsList = document.getElementById('alertsList');
    alertsList.innerHTML = `
        <div class="alert-item warning">
            <div class="alert-icon"><i class="ti ti-alert-triangle"></i></div>
            <div class="alert-content">
                <h4>P&L Discrepancy > 5%</h4>
                <p>Club CODE3 muestra una desviación inusual vs periodo anterior.</p>
            </div>
        </div>
        <div class="alert-item danger">
            <div class="alert-icon"><i class="ti ti-activity"></i></div>
            <div class="alert-content">
                <h4>Caída de Actividad</h4>
                <p>CODE7 registra caída de total_hands > 30% en las últimas 24h.</p>
            </div>
        </div>
    `;

    document.getElementById('metaLastIngest').textContent = new Date().toLocaleString();
}

// --- Main Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
    initCharts();

    // Bind inputs
    document.getElementById('filterPeriod').addEventListener('change', (e) => store.setFilter('periodDays', parseInt(e.target.value)));
    document.getElementById('filterCurrency').addEventListener('change', (e) => store.setFilter('currency', e.target.value));
    document.getElementById('roleSelector').addEventListener('change', (e) => store.setFilter('role', e.target.value));
    
    const searchInput = document.getElementById('searchClub');
    searchInput.addEventListener('input', (e) => {
        // Simple debounce
        clearTimeout(searchInput.timeoutId);
        searchInput.timeoutId = setTimeout(() => {
            store.setFilter('searchClub', e.target.value);
        }, 300);
    });

    // Subscribe to store
    store.subscribe((state) => {
        renderKPIs(state);
        updateCharts(state);
        renderTables(state);
    });

    // Initial load
    await store.init();
    store.notify(); // trigger initial render
    renderAlerts(store.state);
});
