/* ============================================================
   DukaanTrack — POS (Point of Sale) Screen
   Main screen for quick-tap sales logging
   ============================================================ */

const POS = (() => {
  let cart = []; // { productId, name, quantity, unitPrice, icon }
  let products = [];

  const CATEGORIES = [
    { key: 'milk', label: 'Milk', icon: '🥛' },
    { key: 'dairy', label: 'Dairy Products', icon: '🧀' },
    { key: 'bakery', label: 'Bakery', icon: '🍞' },
    { key: 'packed', label: 'Packed Items', icon: '📦' },
    { key: 'other', label: 'Other', icon: '🏷️' },
  ];

  /* ---------- Init ---------- */
  function init() {
    BarcodeScanner.init();
  }

  /* ---------- Show ---------- */
  async function show() {
    products = await DukaanDB.products.getQuickButtons();
    render();
  }

  /* ---------- Render ---------- */
  async function render() {
    const screen = document.getElementById('screen-pos');
    const todayStock = await DukaanDB.dailyStock.get(DukaanDB.getToday());

    // Group products by category
    const grouped = {};
    CATEGORIES.forEach(cat => { grouped[cat.key] = []; });
    products.forEach(p => {
      const cat = grouped[p.category] ? p.category : 'other';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(p);
    });

    let html = '';

    // Scan barcode button
    html += `
      <button class="scan-btn ripple" id="posScanBtn">
        <span class="scan-btn__icon">📷</span>
        Scan Barcode
      </button>
    `;

    // Product grids by category
    CATEGORIES.forEach(cat => {
      const items = grouped[cat.key];
      if (!items || items.length === 0) return;

      html += `
        <div class="category-section">
          <div class="category-header">
            <span class="category-header__icon">${cat.icon}</span>
            <span class="category-header__title">${cat.label}</span>
          </div>
          <div class="product-grid">
      `;

      items.forEach(product => {
        const stockInfo = getStockRemaining(todayStock, product.id);
        const isOutOfStock = stockInfo.hasStock && stockInfo.remaining <= 0;
        const isLow = stockInfo.hasStock && stockInfo.remaining > 0 && stockInfo.remaining <= 3;

        html += `
          <button class="product-btn ripple ${isOutOfStock ? 'product-btn--out-of-stock' : ''}" 
                  data-product-id="${product.id}" id="product-btn-${product.id}">
            <span class="product-btn__emoji">${product.icon}</span>
            <span class="product-btn__name">${product.name}</span>
            <span class="product-btn__price">${DukaanDB.formatCurrency(product.price)}</span>
            ${stockInfo.hasStock ? `
              <span class="product-btn__stock ${isLow ? 'product-btn__stock--low' : ''}">
                ${stockInfo.remaining} left
              </span>
            ` : ''}
          </button>
        `;
      });

      html += '</div></div>';
    });

    // Cart section
    html += renderCart();

    screen.innerHTML = html;
    attachEventListeners();
  }

  /* ---------- Get stock remaining ---------- */
  function getStockRemaining(stockRecord, productId) {
    if (!stockRecord || !stockRecord.entries) return { hasStock: false, remaining: 0 };
    const entry = stockRecord.entries.find(e => e.productId === productId);
    if (!entry || entry.openingStock === 0) return { hasStock: false, remaining: 0 };
    return {
      hasStock: true,
      remaining: entry.openingStock - entry.sold - entry.wasted
    };
  }

  /* ---------- Render Cart ---------- */
  function renderCart() {
    const total = cart.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);

    let itemsHTML = '';
    if (cart.length === 0) {
      itemsHTML = '<div class="cart__empty">Tap a product to add it to the sale</div>';
    } else {
      cart.forEach((item, index) => {
        itemsHTML += `
          <div class="cart-item animate-slide-right">
            <div class="cart-item__info">
              <span class="cart-item__name">${item.icon} ${item.name}</span>
            </div>
            <div class="cart-item__qty-controls">
              <button class="cart-item__qty-btn" data-action="decrease" data-index="${index}">−</button>
              <span class="cart-item__qty">${item.quantity}</span>
              <button class="cart-item__qty-btn" data-action="increase" data-index="${index}">+</button>
            </div>
            <span class="cart-item__price">${DukaanDB.formatCurrency(item.unitPrice * item.quantity)}</span>
          </div>
        `;
      });
    }

    return `
      <div class="cart" id="posCart">
        <div class="cart__header">
          <span class="cart__title">Current Sale — ${cart.length} item${cart.length !== 1 ? 's' : ''}</span>
          ${cart.length > 0 ? '<button class="cart__clear" id="cartClear">Clear All</button>' : ''}
        </div>
        <div class="cart__items">${itemsHTML}</div>
        ${cart.length > 0 ? `
          <div class="cart__total-row">
            <span class="cart__total-label">Total</span>
            <span class="cart__total-value" id="cartTotal">${DukaanDB.formatCurrency(total)}</span>
          </div>
          <div class="cart__actions">
            <button class="btn btn--primary" id="cartSellCash">
              💰 Cash Sale
            </button>
            <button class="btn btn--secondary" id="cartSellCredit">
              📝 Credit
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }

  /* ---------- Attach Events ---------- */
  function attachEventListeners() {
    // Product buttons
    document.querySelectorAll('.product-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const productId = parseInt(btn.dataset.productId);
        addToCart(productId);
        App.addRipple(btn, e);
      });
    });

    // Scan barcode
    document.getElementById('posScanBtn')?.addEventListener('click', () => {
      BarcodeScanner.open(handleBarcodeScan);
    });

    // Cart controls
    document.getElementById('cartClear')?.addEventListener('click', () => {
      cart = [];
      updateCartUI();
    });

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index);
        const action = btn.dataset.action;
        if (action === 'increase') {
          cart[index].quantity++;
        } else if (action === 'decrease') {
          cart[index].quantity--;
          if (cart[index].quantity <= 0) cart.splice(index, 1);
        }
        updateCartUI();
      });
    });

    // Sell buttons
    document.getElementById('cartSellCash')?.addEventListener('click', () => completeSale(false));
    document.getElementById('cartSellCredit')?.addEventListener('click', () => promptCreditSale());
  }

  /* ---------- Add to Cart ---------- */
  async function addToCart(productId) {
    const existing = cart.find(item => item.productId === productId);
    if (existing) {
      existing.quantity++;
    } else {
      const product = await DukaanDB.products.get(productId);
      if (product) {
        cart.push({
          productId: product.id,
          name: product.name,
          quantity: 1,
          unitPrice: product.price,
          icon: product.icon
        });
      }
    }
    updateCartUI();
  }

  /* ---------- Handle Barcode Scan ---------- */
  async function handleBarcodeScan(code) {
    const product = await DukaanDB.products.getByBarcode(code);
    if (product) {
      addToCart(product.id);
      App.showToast(`Added ${product.name}`, 'success');
    } else {
      // Prompt to add new product
      App.showModal(`
        <div class="modal__header">
          <h3 class="modal__title">Unknown Barcode</h3>
          <button class="modal__close" onclick="App.hideModal()">✕</button>
        </div>
        <p style="color: var(--text-secondary); margin-bottom: var(--space-md);">
          Barcode <strong>${code}</strong> not found in your catalog.
        </p>
        <div class="modal__footer">
          <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
          <button class="btn btn--primary" onclick="App.hideModal(); App.navigate('settings');">
            Add Product
          </button>
        </div>
      `);
    }
  }

  /* ---------- Update Cart UI ---------- */
  function updateCartUI() {
    const cartContainer = document.getElementById('posCart');
    if (cartContainer) {
      cartContainer.outerHTML = renderCart();
      // Reattach cart event listeners
      attachCartListeners();
    }
    // Animate total
    const totalEl = document.getElementById('cartTotal');
    if (totalEl) totalEl.classList.add('animate-pulse');
  }

  function attachCartListeners() {
    document.getElementById('cartClear')?.addEventListener('click', () => {
      cart = [];
      updateCartUI();
    });

    document.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.dataset.index);
        const action = btn.dataset.action;
        if (action === 'increase') {
          cart[index].quantity++;
        } else if (action === 'decrease') {
          cart[index].quantity--;
          if (cart[index].quantity <= 0) cart.splice(index, 1);
        }
        updateCartUI();
      });
    });

    document.getElementById('cartSellCash')?.addEventListener('click', () => completeSale(false));
    document.getElementById('cartSellCredit')?.addEventListener('click', () => promptCreditSale());
  }

  /* ---------- Complete Sale ---------- */
  async function completeSale(isCredit, customerId = null, customerName = '') {
    if (cart.length === 0) return;

    const items = cart.map(item => ({
      productId: item.productId,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.unitPrice * item.quantity
    }));

    const totalAmount = items.reduce((sum, item) => sum + item.total, 0);
    const today = DukaanDB.getToday();

    const sale = {
      date: today,
      timestamp: Date.now(),
      items,
      totalAmount,
      isCredit,
      customerId,
      customerName,
      notes: ''
    };

    try {
      const saleId = await DukaanDB.sales.add(sale);

      // Update daily stock sold counts
      for (const item of items) {
        await DukaanDB.dailyStock.updateSold(today, item.productId, item.quantity);
      }

      // If credit sale, update customer balance
      if (isCredit && customerId) {
        await DukaanDB.customers.addCredit(customerId, totalAmount, saleId);
      }

      // Clear cart
      cart = [];

      // Update header
      App.updateHeaderStats();

      // Refresh POS
      await show();

      App.showToast(`Sale of ${DukaanDB.formatCurrency(totalAmount)} recorded!`, 'success');
    } catch (err) {
      console.error('Sale error:', err);
      App.showToast('Failed to record sale', 'error');
    }
  }

  /* ---------- Credit Sale Prompt ---------- */
  async function promptCreditSale() {
    const customers = await DukaanDB.customers.getAll();

    let customerListHTML = '';
    if (customers.length > 0) {
      customerListHTML = `
        <div class="form-group">
          <label class="form-label">Select Customer</label>
          <select class="form-select" id="creditCustomerSelect">
            <option value="">-- Choose --</option>
            ${customers.map(c => `<option value="${c.id}">${c.name} (${DukaanDB.formatCurrency(c.totalCredit)} due)</option>`).join('')}
          </select>
        </div>
        <div class="divider" style="text-align:center; position:relative;">
          <span style="background: var(--bg-secondary); padding: 0 var(--space-md); color: var(--text-muted); font-size: 0.75rem; position: relative; top: -2px;">OR</span>
        </div>
      `;
    }

    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">📝 Credit Sale</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>
      ${customerListHTML}
      <div class="form-group">
        <label class="form-label">New Customer Name</label>
        <input type="text" class="form-input" id="creditNewCustomer" placeholder="e.g., Sharma ji" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Phone (optional)</label>
        <input type="tel" class="form-input" id="creditNewPhone" placeholder="e.g., 9876543210" autocomplete="off">
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
        <button class="btn btn--primary" id="creditConfirm">Confirm Credit Sale</button>
      </div>
    `);

    document.getElementById('creditConfirm').addEventListener('click', async () => {
      const selectEl = document.getElementById('creditCustomerSelect');
      const selectedId = selectEl ? parseInt(selectEl.value) : null;
      const newName = document.getElementById('creditNewCustomer').value.trim();
      const newPhone = document.getElementById('creditNewPhone').value.trim();

      if (selectedId) {
        // Existing customer
        const customer = await DukaanDB.customers.get(selectedId);
        App.hideModal();
        completeSale(true, selectedId, customer.name);
      } else if (newName) {
        // New customer
        const customerId = await DukaanDB.customers.add({
          name: newName,
          phone: newPhone,
          totalCredit: 0,
          transactions: []
        });
        App.hideModal();
        completeSale(true, customerId, newName);
      } else {
        App.showToast('Please select or enter a customer name', 'warning');
      }
    });
  }

  /* ---------- Public API ---------- */
  return {
    init,
    show
  };
})();
