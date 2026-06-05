/* ============================================================
   DukaanTrack — Inventory / Stock Screen
   Opening stock, wastage, remaining stock tracking
   ============================================================ */

const Inventory = (() => {

  /* ---------- Init ---------- */
  function init() {
    // Nothing to init yet
  }

  /* ---------- Show ---------- */
  async function show() {
    await render();
  }

  /* ---------- Render ---------- */
  async function render() {
    const screen = document.getElementById('screen-inventory');
    const today = DukaanDB.getToday();
    const stockRecord = await DukaanDB.dailyStock.getOrCreate(today);
    const allProducts = await DukaanDB.products.getAll();

    // Merge products with stock entries
    const stockItems = allProducts.map(product => {
      const entry = stockRecord.entries.find(e => e.productId === product.id) || {
        openingStock: 0, sold: 0, wasted: 0
      };
      return {
        ...product,
        openingStock: entry.openingStock,
        sold: entry.sold,
        wasted: entry.wasted,
        remaining: entry.openingStock - entry.sold - entry.wasted
      };
    });

    const totalOpening = stockItems.reduce((s, i) => s + i.openingStock, 0);
    const totalSold = stockItems.reduce((s, i) => s + i.sold, 0);
    const totalWasted = stockItems.reduce((s, i) => s + i.wasted, 0);
    const totalRemaining = stockItems.reduce((s, i) => s + Math.max(0, i.remaining), 0);

    let html = `
      <div class="page-header">
        <div>
          <h1 class="screen-title">📦 Inventory
            <span class="screen-title__sub">Set opening stock & track remaining</span>
          </h1>
        </div>
        <div class="page-header__actions">
          <button class="btn btn--sm btn--secondary" id="invSaveAll">💾 Save Stock</button>
        </div>
      </div>

      <!-- Summary Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-card__icon">📥</div>
          <div class="stat-card__value">${totalOpening}</div>
          <div class="stat-card__label">Opening</div>
        </div>
        <div class="stat-card stat-card--success">
          <div class="stat-card__icon">✅</div>
          <div class="stat-card__value">${totalSold}</div>
          <div class="stat-card__label">Sold</div>
        </div>
        <div class="stat-card stat-card--danger">
          <div class="stat-card__icon">🗑️</div>
          <div class="stat-card__value">${totalWasted}</div>
          <div class="stat-card__label">Wasted</div>
        </div>
        <div class="stat-card stat-card--info">
          <div class="stat-card__icon">📊</div>
          <div class="stat-card__value">${totalRemaining}</div>
          <div class="stat-card__label">Remaining</div>
        </div>
      </div>

      <!-- Stock Items -->
      <div id="invStockList">
    `;

    stockItems.forEach(item => {
      const remaining = Math.max(0, item.remaining);
      const isLow = item.openingStock > 0 && remaining <= 3 && remaining > 0;
      const isOut = item.openingStock > 0 && remaining <= 0;

      html += `
        <div class="stock-item ${isOut ? 'product-btn--out-of-stock' : ''}">
          <div class="stock-item__product">
            <span class="stock-item__emoji">${item.icon}</span>
            <div class="stock-item__details">
              <div class="stock-item__name">${item.name}</div>
              <div class="stock-item__unit">${item.unit} · ${DukaanDB.formatCurrency(item.price)}</div>
            </div>
          </div>
          <div class="stock-item__counts">
            <div class="stock-item__count">
              <input type="number" class="stock-input" 
                     value="${item.openingStock}" min="0"
                     data-product-id="${item.id}" data-field="opening"
                     id="inv-opening-${item.id}">
              <span class="stock-item__count-label">Opening</span>
            </div>
            <div class="stock-item__count">
              <span class="stock-item__count-value" style="color: var(--success)">${item.sold}</span>
              <span class="stock-item__count-label">Sold</span>
            </div>
            <div class="stock-item__count">
              <button class="btn btn--sm btn--ghost" data-product-id="${item.id}" data-action="waste"
                      style="font-size: 0.85rem; ${item.wasted > 0 ? 'color: var(--danger);' : ''}"
                      id="inv-waste-btn-${item.id}">
                ${item.wasted > 0 ? item.wasted + ' 🗑️' : '+ Waste'}
              </button>
              <span class="stock-item__count-label">Wasted</span>
            </div>
            <div class="stock-item__count">
              <span class="stock-item__count-value ${isLow ? 'badge badge--warning' : ''} ${isOut ? 'badge badge--danger' : ''}" 
                    style="font-size: 1rem;">
                ${item.openingStock > 0 ? remaining : '—'}
              </span>
              <span class="stock-item__count-label">Left</span>
            </div>
          </div>
        </div>
      `;
    });

    html += '</div>';
    screen.innerHTML = html;
    attachEventListeners();
  }

  /* ---------- Attach Events ---------- */
  function attachEventListeners() {
    // Save all opening stock
    document.getElementById('invSaveAll')?.addEventListener('click', saveAllStock);

    // Wastage buttons
    document.querySelectorAll('[data-action="waste"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const productId = parseInt(btn.dataset.productId);
        promptWastage(productId);
      });
    });
  }

  /* ---------- Save All Stock ---------- */
  async function saveAllStock() {
    const today = DukaanDB.getToday();
    const record = await DukaanDB.dailyStock.getOrCreate(today);

    document.querySelectorAll('[data-field="opening"]').forEach(input => {
      const productId = parseInt(input.dataset.productId);
      const value = parseInt(input.value) || 0;
      const entry = record.entries.find(e => e.productId === productId);
      if (entry) {
        entry.openingStock = value;
      }
    });

    await DukaanDB.dailyStock.set(today, record.entries);
    App.showToast('Opening stock saved!', 'success');
    await render();
  }

  /* ---------- Prompt Wastage ---------- */
  async function promptWastage(productId) {
    const product = await DukaanDB.products.get(productId);
    if (!product) return;

    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">🗑️ Log Wastage</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>
      <p style="color: var(--text-secondary); margin-bottom: var(--space-md);">
        ${product.icon} ${product.name}
      </p>
      <div class="form-group">
        <label class="form-label">Quantity Wasted</label>
        <input type="number" class="form-input" id="wastageQty" min="1" value="1" inputmode="numeric">
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
        <button class="btn btn--danger" id="wastageConfirm">Log Wastage</button>
      </div>
    `);

    setTimeout(() => document.getElementById('wastageQty')?.focus(), 100);

    document.getElementById('wastageConfirm').addEventListener('click', async () => {
      const qty = parseInt(document.getElementById('wastageQty').value) || 0;
      if (qty > 0) {
        await DukaanDB.dailyStock.updateWasted(DukaanDB.getToday(), productId, qty);
        App.hideModal();
        App.showToast(`${qty} × ${product.name} marked as wasted`, 'warning');
        await render();
      }
    });
  }

  /* ---------- Public API ---------- */
  return {
    init,
    show
  };
})();
