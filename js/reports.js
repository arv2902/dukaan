/* ============================================================
   DukaanTrack — Reports / Summary Screen
   Daily summaries, charts, CSV export
   ============================================================ */

const Reports = (() => {
  let selectedDate = null;

  /* ---------- Init ---------- */
  function init() {
    selectedDate = DukaanDB.getToday();
  }

  /* ---------- Show ---------- */
  async function show() {
    await render();
  }

  /* ---------- Render ---------- */
  async function render() {
    const screen = document.getElementById('screen-reports');
    const date = selectedDate;
    const sales = await DukaanDB.sales.getByDate(date);
    const stockRecord = await DukaanDB.dailyStock.get(date);

    // Calculate stats
    const totalRevenue = sales.reduce((sum, s) => sum + s.totalAmount, 0);
    const cashSales = sales.filter(s => !s.isCredit);
    const creditSales = sales.filter(s => s.isCredit);
    const cashTotal = cashSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const creditTotal = creditSales.reduce((sum, s) => sum + s.totalAmount, 0);
    const totalItems = sales.reduce((sum, s) => s.items.reduce((a, i) => a + i.quantity, 0) + sum, 0);

    // Item-wise breakdown
    const itemBreakdown = {};
    sales.forEach(sale => {
      sale.items.forEach(item => {
        if (!itemBreakdown[item.name]) {
          itemBreakdown[item.name] = { name: item.name, quantity: 0, total: 0 };
        }
        itemBreakdown[item.name].quantity += item.quantity;
        itemBreakdown[item.name].total += item.total;
      });
    });
    const breakdownList = Object.values(itemBreakdown).sort((a, b) => b.total - a.total);

    // Wastage total
    let wasteTotal = 0;
    if (stockRecord && stockRecord.entries) {
      wasteTotal = stockRecord.entries.reduce((sum, e) => sum + e.wasted, 0);
    }

    const isToday = date === DukaanDB.getToday();
    const dateLabel = isToday ? 'Today' : formatDateDisplay(date);

    let html = `
      <div class="page-header">
        <div>
          <h1 class="screen-title">📊 Daily Report
            <span class="screen-title__sub">${dateLabel} — ${formatDateDisplay(date)}</span>
          </h1>
        </div>
        <div class="page-header__actions">
          <button class="btn btn--sm btn--secondary" id="reportExportCSV">📥 CSV</button>
        </div>
      </div>

      <!-- Date Picker -->
      <div class="report-date-picker">
        <button class="btn btn--sm btn--ghost" id="reportPrevDay">◀ Prev</button>
        <input type="date" id="reportDatePicker" value="${date}">
        <button class="btn btn--sm btn--ghost" id="reportNextDay" ${isToday ? 'disabled style="opacity:0.3"' : ''}>Next ▶</button>
        ${!isToday ? '<button class="btn btn--sm btn--secondary" id="reportToday">Today</button>' : ''}
      </div>

      <!-- Summary Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-card__icon">💰</div>
          <div class="stat-card__value">${DukaanDB.formatCurrency(totalRevenue)}</div>
          <div class="stat-card__label">Total Revenue</div>
        </div>
        <div class="stat-card stat-card--success">
          <div class="stat-card__icon">💵</div>
          <div class="stat-card__value">${DukaanDB.formatCurrency(cashTotal)}</div>
          <div class="stat-card__label">Cash</div>
        </div>
        <div class="stat-card stat-card--warning">
          <div class="stat-card__icon">📝</div>
          <div class="stat-card__value">${DukaanDB.formatCurrency(creditTotal)}</div>
          <div class="stat-card__label">Credit</div>
        </div>
        <div class="stat-card stat-card--info">
          <div class="stat-card__icon">📦</div>
          <div class="stat-card__value">${totalItems}</div>
          <div class="stat-card__label">Items Sold</div>
        </div>
      </div>

      ${wasteTotal > 0 ? `
        <div class="stat-card stat-card--danger" style="margin-bottom: var(--space-lg); text-align: center;">
          <div class="stat-card__icon">🗑️</div>
          <div class="stat-card__value">${wasteTotal}</div>
          <div class="stat-card__label">Items Wasted</div>
        </div>
      ` : ''}
    `;

    // Item-wise Breakdown Table
    if (breakdownList.length > 0) {
      html += `
        <div class="report-section">
          <h3 class="report-section__title">🧾 Item-wise Breakdown</h3>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th style="text-align:center">Qty</th>
                  <th style="text-align:right">Revenue</th>
                </tr>
              </thead>
              <tbody>
      `;
      breakdownList.forEach(item => {
        html += `
          <tr>
            <td>${item.name}</td>
            <td style="text-align:center">${item.quantity}</td>
            <td style="text-align:right; color: var(--accent-light); font-weight:600;">${DukaanDB.formatCurrency(item.total)}</td>
          </tr>
        `;
      });
      html += '</tbody></table></div></div>';
    }

    // Sales Log
    if (sales.length > 0) {
      html += `
        <div class="report-section">
          <h3 class="report-section__title">🕐 Sales Log (${sales.length} transactions)</h3>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Items</th>
                  <th style="text-align:right">Amount</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
      `;

      sales.sort((a, b) => b.timestamp - a.timestamp).forEach(sale => {
        const time = new Date(sale.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const itemNames = sale.items.map(i => `${i.name} ×${i.quantity}`).join(', ');
        const typeBadge = sale.isCredit
          ? `<span class="badge badge--warning">Credit</span>`
          : `<span class="badge badge--success">Cash</span>`;

        html += `
          <tr>
            <td style="white-space:nowrap">${time}</td>
            <td style="font-size:0.8rem; max-width:200px; overflow:hidden; text-overflow:ellipsis;">${itemNames}</td>
            <td style="text-align:right; font-weight:600; color:var(--accent-light)">${DukaanDB.formatCurrency(sale.totalAmount)}</td>
            <td>${typeBadge}${sale.customerName ? `<br><span style="font-size:0.7rem;color:var(--text-muted)">${sale.customerName}</span>` : ''}</td>
          </tr>
        `;
      });
      html += '</tbody></table></div></div>';
    }

    // Stock Summary
    if (stockRecord && stockRecord.entries) {
      const activeEntries = stockRecord.entries.filter(e => e.openingStock > 0 || e.sold > 0 || e.wasted > 0);
      if (activeEntries.length > 0) {
        html += `
          <div class="report-section">
            <h3 class="report-section__title">📦 Stock Summary</h3>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th style="text-align:center">Open</th>
                    <th style="text-align:center">Sold</th>
                    <th style="text-align:center">Waste</th>
                    <th style="text-align:center">Left</th>
                  </tr>
                </thead>
                <tbody>
        `;
        activeEntries.forEach(entry => {
          const remaining = entry.openingStock - entry.sold - entry.wasted;
          html += `
            <tr>
              <td>${entry.productName}</td>
              <td style="text-align:center">${entry.openingStock}</td>
              <td style="text-align:center; color:var(--success)">${entry.sold}</td>
              <td style="text-align:center; color:var(--danger)">${entry.wasted}</td>
              <td style="text-align:center; font-weight:700;">${remaining}</td>
            </tr>
          `;
        });
        html += '</tbody></table></div></div>';
      }
    }

    // Empty state
    if (sales.length === 0) {
      html += `
        <div class="empty-state">
          <div class="empty-state__icon">📊</div>
          <div class="empty-state__title">No sales recorded</div>
          <div class="empty-state__desc">Sales made on this day will appear here.</div>
        </div>
      `;
    }

    // Weekly Chart
    html += `
      <div class="report-section">
        <h3 class="report-section__title">📈 Last 7 Days Revenue</h3>
        <div class="chart-container">
          <canvas id="weeklyChart"></canvas>
        </div>
      </div>
    `;

    screen.innerHTML = html;
    attachEventListeners();
    await drawWeeklyChart();
  }

  /* ---------- Attach Events ---------- */
  function attachEventListeners() {
    document.getElementById('reportDatePicker')?.addEventListener('change', (e) => {
      selectedDate = e.target.value;
      render();
    });

    document.getElementById('reportPrevDay')?.addEventListener('click', () => {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() - 1);
      selectedDate = d.toISOString().split('T')[0];
      render();
    });

    document.getElementById('reportNextDay')?.addEventListener('click', () => {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + 1);
      const today = DukaanDB.getToday();
      selectedDate = d.toISOString().split('T')[0];
      if (selectedDate > today) selectedDate = today;
      render();
    });

    document.getElementById('reportToday')?.addEventListener('click', () => {
      selectedDate = DukaanDB.getToday();
      render();
    });

    document.getElementById('reportExportCSV')?.addEventListener('click', exportCSV);
  }

  /* ---------- Export CSV ---------- */
  async function exportCSV() {
    const sales = await DukaanDB.sales.getByDate(selectedDate);
    if (sales.length === 0) {
      App.showToast('No sales data to export', 'warning');
      return;
    }
    const csv = DukaanDB.salesToCSV(sales);
    App.downloadFile(csv, `dukaantrack-sales-${selectedDate}.csv`, 'text/csv');
    App.showToast('CSV downloaded!', 'success');
  }

  /* ---------- Draw Weekly Chart ---------- */
  async function drawWeeklyChart() {
    const canvas = document.getElementById('weeklyChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    // Get last 7 days data
    const days = [];
    const revenues = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      days.push(d.toLocaleDateString('en-IN', { weekday: 'short' }));
      const daySales = await DukaanDB.sales.getByDate(dateStr);
      revenues.push(daySales.reduce((sum, s) => sum + s.totalAmount, 0));
    }

    const maxRevenue = Math.max(...revenues, 100);

    // Canvas sizing
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = 200 * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = '200px';
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = 200;
    const padding = { top: 20, right: 20, bottom: 40, left: 60 };
    const chartW = w - padding.left - padding.right;
    const chartH = h - padding.top - padding.bottom;
    const barW = chartW / days.length * 0.6;
    const gap = chartW / days.length;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(w - padding.right, y);
      ctx.stroke();

      // Grid labels
      ctx.fillStyle = '#5e5e78';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'right';
      const val = Math.round(maxRevenue - (maxRevenue / 4) * i);
      ctx.fillText('₹' + val.toLocaleString('en-IN'), padding.left - 8, y + 4);
    }

    // Bars
    days.forEach((day, i) => {
      const x = padding.left + gap * i + (gap - barW) / 2;
      const barH = (revenues[i] / maxRevenue) * chartH;
      const y = padding.top + chartH - barH;

      // Bar gradient
      const grad = ctx.createLinearGradient(x, y, x, y + barH);
      grad.addColorStop(0, '#ffc947');
      grad.addColorStop(1, '#f0a500');
      ctx.fillStyle = grad;

      // Rounded top
      const radius = 4;
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + barW - radius, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
      ctx.lineTo(x + barW, y + barH);
      ctx.lineTo(x, y + barH);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.fill();

      // Day label
      ctx.fillStyle = i === days.length - 1 ? '#ffc947' : '#9b9bb4';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(day, x + barW / 2, h - padding.bottom + 20);

      // Revenue label on bar
      if (revenues[i] > 0) {
        ctx.fillStyle = '#f0f0f5';
        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillText('₹' + revenues[i].toLocaleString('en-IN'), x + barW / 2, y - 6);
      }
    });
  }

  /* ---------- Helper ---------- */
  function formatDateDisplay(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ---------- Public API ---------- */
  return {
    init,
    show
  };
})();
