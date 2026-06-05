/* ============================================================
   DukaanTrack — Customers / Credit Screen
   Track credit/udhar per customer, record payments
   ============================================================ */

const Customers = (() => {

  /* ---------- Init ---------- */
  function init() {}

  /* ---------- Show ---------- */
  async function show() {
    await render();
  }

  /* ---------- Render ---------- */
  async function render() {
    const screen = document.getElementById('screen-credit');
    const allCustomers = await DukaanDB.customers.getAll();
    const totalOutstanding = allCustomers.reduce((sum, c) => sum + c.totalCredit, 0);
    const customersWithCredit = allCustomers.filter(c => c.totalCredit > 0).sort((a, b) => b.totalCredit - a.totalCredit);
    const clearedCustomers = allCustomers.filter(c => c.totalCredit <= 0);

    let html = `
      <div class="page-header">
        <div>
          <h1 class="screen-title">📋 Credit / Udhar
            <span class="screen-title__sub">${allCustomers.length} customer${allCustomers.length !== 1 ? 's' : ''}</span>
          </h1>
        </div>
        <div class="page-header__actions">
          <button class="btn btn--sm btn--primary" id="creditAddCustomer">+ Add Customer</button>
        </div>
      </div>

      <!-- Total Outstanding -->
      <div class="stat-card stat-card--danger" style="text-align: center; margin-bottom: var(--space-lg);">
        <div class="stat-card__icon">💸</div>
        <div class="stat-card__value">${DukaanDB.formatCurrency(totalOutstanding)}</div>
        <div class="stat-card__label">Total Outstanding Credit</div>
      </div>
    `;

    // Search
    if (allCustomers.length > 3) {
      html += `
        <div class="search-bar">
          <span class="search-bar__icon">🔍</span>
          <input type="text" class="search-bar__input" id="creditSearch" placeholder="Search customers..." autocomplete="off">
        </div>
      `;
    }

    // Customers with outstanding credit
    if (customersWithCredit.length > 0) {
      html += `
        <div class="report-section">
          <h3 class="report-section__title" style="color: var(--danger);">⏳ Outstanding (${customersWithCredit.length})</h3>
          <div class="customer-list" id="creditCustomerList">
      `;
      customersWithCredit.forEach(customer => {
        html += renderCustomerCard(customer);
      });
      html += '</div></div>';
    }

    // Cleared customers
    if (clearedCustomers.length > 0) {
      html += `
        <div class="report-section">
          <h3 class="report-section__title" style="color: var(--success);">✅ Cleared (${clearedCustomers.length})</h3>
          <div class="customer-list" id="creditClearedList">
      `;
      clearedCustomers.forEach(customer => {
        html += renderCustomerCard(customer, true);
      });
      html += '</div></div>';
    }

    // Empty state
    if (allCustomers.length === 0) {
      html += `
        <div class="empty-state">
          <div class="empty-state__icon">📋</div>
          <div class="empty-state__title">No customers yet</div>
          <div class="empty-state__desc">Customers will appear here when you make credit sales.</div>
        </div>
      `;
    }

    screen.innerHTML = html;
    attachEventListeners();
  }

  /* ---------- Render Customer Card ---------- */
  function renderCustomerCard(customer, cleared = false) {
    const initials = customer.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    return `
      <div class="customer-card" data-customer-id="${customer.id}" id="customer-card-${customer.id}">
        <div class="customer-card__avatar">${initials}</div>
        <div class="customer-card__info">
          <div class="customer-card__name">${customer.name}</div>
          <div class="customer-card__phone">${customer.phone || 'No phone'}</div>
        </div>
        <div class="customer-card__balance ${cleared ? 'customer-card__balance--clear' : ''}">
          ${cleared ? '✅ Clear' : DukaanDB.formatCurrency(customer.totalCredit)}
        </div>
      </div>
    `;
  }

  /* ---------- Attach Events ---------- */
  function attachEventListeners() {
    // Add customer
    document.getElementById('creditAddCustomer')?.addEventListener('click', showAddCustomerModal);

    // Customer cards → details
    document.querySelectorAll('.customer-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = parseInt(card.dataset.customerId);
        showCustomerDetail(id);
      });
    });

    // Search
    document.getElementById('creditSearch')?.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase();
      document.querySelectorAll('.customer-card').forEach(card => {
        const name = card.querySelector('.customer-card__name').textContent.toLowerCase();
        card.style.display = name.includes(query) ? '' : 'none';
      });
    });
  }

  /* ---------- Add Customer Modal ---------- */
  function showAddCustomerModal() {
    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">➕ Add Customer</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Customer Name</label>
        <input type="text" class="form-input" id="addCustName" placeholder="e.g., Sharma ji" autocomplete="off">
      </div>
      <div class="form-group">
        <label class="form-label">Phone (optional)</label>
        <input type="tel" class="form-input" id="addCustPhone" placeholder="e.g., 9876543210" autocomplete="off">
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
        <button class="btn btn--primary" id="addCustConfirm">Add Customer</button>
      </div>
    `);

    setTimeout(() => document.getElementById('addCustName')?.focus(), 100);

    document.getElementById('addCustConfirm').addEventListener('click', async () => {
      const name = document.getElementById('addCustName').value.trim();
      const phone = document.getElementById('addCustPhone').value.trim();
      if (!name) {
        App.showToast('Please enter a name', 'warning');
        return;
      }
      await DukaanDB.customers.add({ name, phone, totalCredit: 0, transactions: [] });
      App.hideModal();
      App.showToast(`${name} added!`, 'success');
      await render();
    });
  }

  /* ---------- Customer Detail ---------- */
  async function showCustomerDetail(customerId) {
    const customer = await DukaanDB.customers.get(customerId);
    if (!customer) return;

    const transactions = (customer.transactions || []).sort((a, b) => b.timestamp - a.timestamp);

    let txHTML = '';
    if (transactions.length > 0) {
      txHTML = `
        <div class="table-wrap" style="margin-top: var(--space-md); max-height: 300px; overflow-y: auto;">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th style="text-align:right">Amount</th>
              </tr>
            </thead>
            <tbody>
      `;
      transactions.forEach(tx => {
        const isCredit = tx.type === 'credit';
        txHTML += `
          <tr>
            <td style="font-size:0.8rem">${tx.date}</td>
            <td>
              <span class="badge ${isCredit ? 'badge--warning' : 'badge--success'}">
                ${isCredit ? 'Credit' : 'Payment'}
              </span>
            </td>
            <td style="text-align:right; font-weight:600; color: ${isCredit ? 'var(--danger)' : 'var(--success)'}">
              ${isCredit ? '+' : '−'}${DukaanDB.formatCurrency(tx.amount)}
            </td>
          </tr>
        `;
      });
      txHTML += '</tbody></table></div>';
    } else {
      txHTML = '<p style="color:var(--text-muted); font-size:0.85rem; margin-top:var(--space-md);">No transactions yet.</p>';
    }

    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">${customer.name}</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--space-md);">
        <div>
          <div style="color:var(--text-muted); font-size:0.75rem;">Outstanding Balance</div>
          <div style="font-size:1.5rem; font-weight:800; color: ${customer.totalCredit > 0 ? 'var(--danger)' : 'var(--success)'}">
            ${DukaanDB.formatCurrency(customer.totalCredit)}
          </div>
        </div>
        ${customer.phone ? `<div style="color:var(--text-muted); font-size:0.85rem;">📞 ${customer.phone}</div>` : ''}
      </div>
      
      ${customer.totalCredit > 0 ? `
        <div class="form-group">
          <label class="form-label">Record Payment</label>
          <div class="form-row">
            <input type="number" class="form-input" id="paymentAmount" 
                   placeholder="Amount" value="${customer.totalCredit}" 
                   min="1" inputmode="numeric">
            <button class="btn btn--primary" id="recordPayment" style="flex:0 0 auto;">
              💵 Receive
            </button>
          </div>
        </div>
      ` : ''}

      <h4 style="font-size:0.85rem; color:var(--text-secondary); margin-top:var(--space-md);">Transaction History</h4>
      ${txHTML}

      <div class="modal__footer">
        <button class="btn btn--danger btn--sm" id="deleteCustomer" style="flex: 0;">🗑️</button>
        <div style="flex:1"></div>
        <button class="btn btn--secondary" onclick="App.hideModal()">Close</button>
      </div>
    `);

    // Record payment
    document.getElementById('recordPayment')?.addEventListener('click', async () => {
      const amount = parseFloat(document.getElementById('paymentAmount').value) || 0;
      if (amount <= 0) {
        App.showToast('Enter a valid amount', 'warning');
        return;
      }
      await DukaanDB.customers.addPayment(customerId, amount);
      App.hideModal();
      App.showToast(`Payment of ${DukaanDB.formatCurrency(amount)} recorded`, 'success');
      await render();
    });

    // Delete customer
    document.getElementById('deleteCustomer')?.addEventListener('click', async () => {
      const confirmed = await App.confirm(
        `Delete ${customer.name}?`,
        'This will remove the customer and all their transaction history.'
      );
      if (confirmed) {
        await DukaanDB.customers.delete(customerId);
        App.showToast(`${customer.name} deleted`, 'info');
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
