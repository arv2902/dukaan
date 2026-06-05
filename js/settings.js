/* ============================================================
   DukaanTrack — Settings Screen
   Product catalog management, data export/import, app config
   ============================================================ */

const Settings = (() => {

  /* ---------- Init ---------- */
  function init() {}

  /* ---------- Show ---------- */
  async function show() {
    await render();
  }

  /* ---------- Render ---------- */
  async function render() {
    const screen = document.getElementById('screen-settings');
    const products = await DukaanDB.products.getAll();
    const productCount = products.length;

    let html = `
      <h1 class="screen-title">⚙️ Settings
        <span class="screen-title__sub">Manage products, data & preferences</span>
      </h1>

      <!-- Product Catalog -->
      <div class="settings-section">
        <div class="settings-section__title">📦 Product Catalog (${productCount} items)</div>
        
        <button class="btn btn--primary btn--full" id="settingsAddProduct" style="margin-bottom: var(--space-md);">
          ➕ Add New Product
        </button>

        <div id="settingsProductList">
    `;

    // Group by category
    const categories = ['milk', 'dairy', 'bakery', 'packed', 'other'];
    const catLabels = { milk: '🥛 Milk', dairy: '🧀 Dairy', bakery: '🍞 Bakery', packed: '📦 Packed', other: '🏷️ Other' };

    categories.forEach(cat => {
      const catProducts = products.filter(p => p.category === cat);
      if (catProducts.length === 0) return;

      html += `<div class="category-header" style="margin-top: var(--space-md);">
        <span class="category-header__title">${catLabels[cat] || cat}</span>
      </div>`;

      catProducts.sort((a, b) => a.sortOrder - b.sortOrder).forEach(product => {
        html += `
          <div class="stock-item" id="settings-product-${product.id}">
            <div class="stock-item__product">
              <span class="stock-item__emoji">${product.icon}</span>
              <div class="stock-item__details">
                <div class="stock-item__name">${product.name}</div>
                <div class="stock-item__unit">${product.unit} · ${DukaanDB.formatCurrency(product.price)}${product.barcode ? ` · BC: ${product.barcode}` : ''}</div>
              </div>
            </div>
            <div style="display:flex; gap:var(--space-xs);">
              <button class="btn btn--sm btn--ghost" data-edit="${product.id}" title="Edit">✏️</button>
              <button class="btn btn--sm btn--ghost" data-delete="${product.id}" title="Delete" style="color:var(--danger);">🗑️</button>
            </div>
          </div>
        `;
      });
    });

    html += `</div></div>`;

    // Data Management
    html += `
      <div class="settings-section">
        <div class="settings-section__title">💾 Data Management</div>
        
        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Export All Data (JSON)</div>
            <div class="settings-item__desc">Download a full backup of your data</div>
          </div>
          <button class="btn btn--sm btn--secondary" id="settingsExportJSON">📥 Export</button>
        </div>

        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Import Data (JSON)</div>
            <div class="settings-item__desc">Restore from a previously exported backup</div>
          </div>
          <button class="btn btn--sm btn--secondary" id="settingsImportJSON">📤 Import</button>
          <input type="file" id="settingsImportFile" accept=".json" style="display:none;">
        </div>

        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Export Today's Sales (CSV)</div>
            <div class="settings-item__desc">Download today's sales as a spreadsheet</div>
          </div>
          <button class="btn btn--sm btn--secondary" id="settingsExportCSV">📊 CSV</button>
        </div>

        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Export Stock Report (CSV)</div>
            <div class="settings-item__desc">Download today's stock data as a spreadsheet</div>
          </div>
          <button class="btn btn--sm btn--secondary" id="settingsExportStockCSV">📦 CSV</button>
        </div>
      </div>

      <!-- Danger Zone -->
      <div class="settings-section">
        <div class="settings-section__title" style="color: var(--danger);">⚠️ Danger Zone</div>
        
        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Reset Today's Stock</div>
            <div class="settings-item__desc">Clear today's opening stock (sales data is preserved)</div>
          </div>
          <button class="btn btn--sm btn--danger" id="settingsResetStock">Reset</button>
        </div>

        <div class="settings-item">
          <div class="settings-item__info">
            <div class="settings-item__label">Delete All Data</div>
            <div class="settings-item__desc">Permanently delete everything. Cannot be undone!</div>
          </div>
          <button class="btn btn--sm btn--danger" id="settingsDeleteAll">Delete All</button>
        </div>
      </div>

      <!-- About -->
      <div class="settings-section" style="text-align:center; padding: var(--space-xl) 0;">
        <div style="font-size:2rem; margin-bottom:var(--space-sm);">🏪</div>
        <div style="font-weight:700; font-size:1.1rem; background:linear-gradient(135deg, var(--accent-light), var(--accent)); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text;">DukaanTrack</div>
        <div style="font-size:0.75rem; color:var(--text-muted); margin-top:var(--space-xs);">Version 1.0 · Made with ❤️</div>
      </div>
    `;

    screen.innerHTML = html;
    attachEventListeners();
  }

  /* ---------- Attach Events ---------- */
  function attachEventListeners() {
    // Add product
    document.getElementById('settingsAddProduct')?.addEventListener('click', () => showProductModal());

    // Edit product
    document.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.edit);
        showProductModal(id);
      });
    });

    // Delete product
    document.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.delete);
        const product = await DukaanDB.products.get(id);
        const confirmed = await App.confirm(
          `Delete ${product.name}?`,
          'This will remove the product from your catalog.'
        );
        if (confirmed) {
          await DukaanDB.products.delete(id);
          App.showToast(`${product.name} deleted`, 'info');
          await render();
        }
      });
    });

    // Export JSON
    document.getElementById('settingsExportJSON')?.addEventListener('click', async () => {
      const json = await DukaanDB.exportAll();
      App.downloadFile(json, `dukaantrack-backup-${DukaanDB.getToday()}.json`, 'application/json');
      App.showToast('Backup downloaded!', 'success');
    });

    // Import JSON
    document.getElementById('settingsImportJSON')?.addEventListener('click', () => {
      document.getElementById('settingsImportFile').click();
    });

    document.getElementById('settingsImportFile')?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const confirmed = await App.confirm(
        'Import data?',
        'This will REPLACE all current data with the imported data. Make sure you have a backup!'
      );
      if (!confirmed) return;

      try {
        const text = await file.text();
        await DukaanDB.importAll(text);
        App.showToast('Data imported successfully!', 'success');
        App.updateHeaderStats();
        await render();
      } catch (err) {
        App.showToast('Invalid backup file', 'error');
        console.error('Import error:', err);
      }
    });

    // Export CSV
    document.getElementById('settingsExportCSV')?.addEventListener('click', async () => {
      const today = DukaanDB.getToday();
      const sales = await DukaanDB.sales.getByDate(today);
      if (sales.length === 0) {
        App.showToast('No sales today to export', 'warning');
        return;
      }
      const csv = DukaanDB.salesToCSV(sales);
      App.downloadFile(csv, `dukaantrack-sales-${today}.csv`, 'text/csv');
      App.showToast('Sales CSV downloaded!', 'success');
    });

    // Export Stock CSV
    document.getElementById('settingsExportStockCSV')?.addEventListener('click', async () => {
      const today = DukaanDB.getToday();
      const stockRecord = await DukaanDB.dailyStock.get(today);
      if (!stockRecord) {
        App.showToast('No stock data today', 'warning');
        return;
      }
      const csv = DukaanDB.stockToCSV(stockRecord);
      App.downloadFile(csv, `dukaantrack-stock-${today}.csv`, 'text/csv');
      App.showToast('Stock CSV downloaded!', 'success');
    });

    // Reset stock
    document.getElementById('settingsResetStock')?.addEventListener('click', async () => {
      const confirmed = await App.confirm(
        'Reset today\'s stock?',
        'Opening stock will be set to 0 for all products. Sales data is preserved.'
      );
      if (confirmed) {
        const today = DukaanDB.getToday();
        const record = await DukaanDB.dailyStock.getOrCreate(today);
        record.entries.forEach(e => { e.openingStock = 0; });
        await DukaanDB.dailyStock.set(today, record.entries);
        App.showToast('Stock reset!', 'success');
      }
    });

    // Delete all data
    document.getElementById('settingsDeleteAll')?.addEventListener('click', async () => {
      const confirmed = await App.confirm(
        '⚠️ Delete ALL data?',
        'This will permanently delete all products, sales, stock data, and customers. This CANNOT be undone!'
      );
      if (confirmed) {
        indexedDB.deleteDatabase('dukaantrack');
        App.showToast('All data deleted. Reloading...', 'warning');
        setTimeout(() => window.location.reload(), 1500);
      }
    });
  }

  /* ---------- Product Modal (Add / Edit) ---------- */
  async function showProductModal(productId = null) {
    const isEdit = productId !== null;
    let product = {
      name: '', category: 'other', unit: 'piece', price: 0,
      icon: '📦', quickButton: true, sortOrder: 99, barcode: ''
    };

    if (isEdit) {
      product = await DukaanDB.products.get(productId);
    }

    const categoryOptions = ['milk', 'dairy', 'bakery', 'packed', 'other']
      .map(c => `<option value="${c}" ${product.category === c ? 'selected' : ''}>${c.charAt(0).toUpperCase() + c.slice(1)}</option>`)
      .join('');

    const unitOptions = ['250ml', '500ml', '1L', '2L', '100g', '250g', '500g', '1kg', 'piece', 'packet', 'dozen']
      .map(u => `<option value="${u}" ${product.unit === u ? 'selected' : ''}>${u}</option>`)
      .join('');

    const emojiOptions = ['🥛', '🧀', '🥣', '🧈', '🫙', '🍦', '🍞', '🍪', '🍰', '🥐', '📦', '🏷️', '🧃', '🥤', '🍫', '🍬']
      .map(e => `<button type="button" class="btn btn--sm ${product.icon === e ? 'btn--primary' : 'btn--ghost'}" data-emoji="${e}" style="font-size:1.3rem; padding:var(--space-sm);">${e}</button>`)
      .join('');

    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">${isEdit ? '✏️ Edit' : '➕ Add'} Product</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>

      <div class="form-group">
        <label class="form-label">Product Name</label>
        <input type="text" class="form-input" id="prodName" value="${product.name}" placeholder="e.g., Milk 1L" autocomplete="off">
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Category</label>
          <select class="form-select" id="prodCategory">${categoryOptions}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Unit</label>
          <select class="form-select" id="prodUnit">${unitOptions}</select>
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Price (₹)</label>
          <input type="number" class="form-input" id="prodPrice" value="${product.price}" min="0" inputmode="numeric">
        </div>
        <div class="form-group">
          <label class="form-label">Sort Order</label>
          <input type="number" class="form-input" id="prodSort" value="${product.sortOrder}" min="0" inputmode="numeric">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Barcode (optional)</label>
        <input type="text" class="form-input" id="prodBarcode" value="${product.barcode || ''}" placeholder="Scan or type barcode" autocomplete="off">
      </div>

      <div class="form-group">
        <label class="form-label">Icon</label>
        <div style="display:flex; flex-wrap:wrap; gap:var(--space-xs);" id="prodEmojiPicker">
          ${emojiOptions}
        </div>
        <input type="hidden" id="prodIcon" value="${product.icon}">
      </div>

      <div class="settings-item" style="border:none; padding-top:0;">
        <div class="settings-item__info">
          <div class="settings-item__label">Show on POS Screen</div>
          <div class="settings-item__desc">Display as a quick-tap button</div>
        </div>
        <div class="toggle ${product.quickButton ? 'active' : ''}" id="prodQuickToggle"></div>
      </div>

      <div class="modal__footer">
        <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
        <button class="btn btn--primary" id="prodSave">${isEdit ? 'Save Changes' : 'Add Product'}</button>
      </div>
    `);

    // Emoji picker
    document.querySelectorAll('[data-emoji]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-emoji]').forEach(b => b.classList.replace('btn--primary', 'btn--ghost'));
        btn.classList.replace('btn--ghost', 'btn--primary');
        document.getElementById('prodIcon').value = btn.dataset.emoji;
      });
    });

    // Quick button toggle
    let quickButton = product.quickButton;
    document.getElementById('prodQuickToggle')?.addEventListener('click', function () {
      quickButton = !quickButton;
      this.classList.toggle('active', quickButton);
    });

    // Save
    document.getElementById('prodSave').addEventListener('click', async () => {
      const name = document.getElementById('prodName').value.trim();
      if (!name) {
        App.showToast('Product name is required', 'warning');
        return;
      }

      const productData = {
        name,
        category: document.getElementById('prodCategory').value,
        unit: document.getElementById('prodUnit').value,
        price: parseFloat(document.getElementById('prodPrice').value) || 0,
        icon: document.getElementById('prodIcon').value,
        quickButton,
        sortOrder: parseInt(document.getElementById('prodSort').value) || 99,
        barcode: document.getElementById('prodBarcode').value.trim()
      };

      if (isEdit) {
        productData.id = productId;
        await DukaanDB.products.update(productData);
        App.showToast(`${name} updated!`, 'success');
      } else {
        await DukaanDB.products.add(productData);
        App.showToast(`${name} added!`, 'success');
      }

      App.hideModal();
      await render();
    });

    setTimeout(() => document.getElementById('prodName')?.focus(), 100);
  }

  /* ---------- Public API ---------- */
  return {
    init,
    show
  };
})();
