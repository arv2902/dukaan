/* ============================================================
   DukaanTrack — IndexedDB Data Layer
   Offline-first persistence with structured stores
   ============================================================ */

const DB_NAME = 'dukaantrack';
const DB_VERSION = 1;

const DukaanDB = (() => {
  let db = null;

  /* ---------- Default Product Catalog ---------- */
  const DEFAULT_PRODUCTS = [
    // Milk
    { name: 'Milk 250ml', category: 'milk', unit: '250ml', price: 15, icon: '🥛', quickButton: true, sortOrder: 1, barcode: '' },
    { name: 'Milk 500ml', category: 'milk', unit: '500ml', price: 28, icon: '🥛', quickButton: true, sortOrder: 2, barcode: '' },
    { name: 'Milk 1L', category: 'milk', unit: '1L', price: 54, icon: '🥛', quickButton: true, sortOrder: 3, barcode: '' },
    { name: 'Milk 2L', category: 'milk', unit: '2L', price: 100, icon: '🥛', quickButton: true, sortOrder: 4, barcode: '' },
    // Dairy
    { name: 'Paneer 250g', category: 'dairy', unit: '250g', price: 80, icon: '🧀', quickButton: true, sortOrder: 10, barcode: '' },
    { name: 'Paneer 500g', category: 'dairy', unit: '500g', price: 150, icon: '🧀', quickButton: true, sortOrder: 11, barcode: '' },
    { name: 'Curd 250g', category: 'dairy', unit: '250g', price: 25, icon: '🥣', quickButton: true, sortOrder: 12, barcode: '' },
    { name: 'Curd 500g', category: 'dairy', unit: '500g', price: 45, icon: '🥣', quickButton: true, sortOrder: 13, barcode: '' },
    { name: 'Curd 1kg', category: 'dairy', unit: '1kg', price: 80, icon: '🥣', quickButton: true, sortOrder: 14, barcode: '' },
    { name: 'Butter 100g', category: 'dairy', unit: '100g', price: 55, icon: '🧈', quickButton: true, sortOrder: 15, barcode: '' },
    { name: 'Ghee 250ml', category: 'dairy', unit: '250ml', price: 180, icon: '🫙', quickButton: true, sortOrder: 16, barcode: '' },
    { name: 'Cream 200ml', category: 'dairy', unit: '200ml', price: 45, icon: '🍦', quickButton: true, sortOrder: 17, barcode: '' },
    // Bakery
    { name: 'Bread', category: 'bakery', unit: 'piece', price: 35, icon: '🍞', quickButton: true, sortOrder: 20, barcode: '' },
    { name: 'Biscuits', category: 'bakery', unit: 'packet', price: 20, icon: '🍪', quickButton: true, sortOrder: 21, barcode: '' },
    { name: 'Cake Slice', category: 'bakery', unit: 'piece', price: 40, icon: '🍰', quickButton: true, sortOrder: 22, barcode: '' },
    { name: 'Rusk', category: 'bakery', unit: 'packet', price: 30, icon: '🥐', quickButton: true, sortOrder: 23, barcode: '' },
  ];

  /* ---------- Open / Init ---------- */
  function init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const database = event.target.result;

        // Products store
        if (!database.objectStoreNames.contains('products')) {
          const store = database.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('barcode', 'barcode', { unique: false });
          store.createIndex('quickButton', 'quickButton', { unique: false });
        }

        // Sales store
        if (!database.objectStoreNames.contains('sales')) {
          const store = database.createObjectStore('sales', { keyPath: 'id', autoIncrement: true });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('customerId', 'customerId', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // Daily Stock store
        if (!database.objectStoreNames.contains('dailyStock')) {
          database.createObjectStore('dailyStock', { keyPath: 'date' });
        }

        // Customers store
        if (!database.objectStoreNames.contains('customers')) {
          const store = database.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
          store.createIndex('name', 'name', { unique: false });
        }

        // Settings store
        if (!database.objectStoreNames.contains('settings')) {
          database.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      request.onsuccess = async (event) => {
        db = event.target.result;
        await seedDefaults();
        resolve(db);
      };

      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  }

  /* ---------- Seed default products (first run only) ---------- */
  async function seedDefaults() {
    const existing = await products.getAll();
    if (existing.length === 0) {
      for (const product of DEFAULT_PRODUCTS) {
        await products.add(product);
      }
    }
  }

  /* ---------- Generic helpers ---------- */
  function getStore(storeName, mode = 'readonly') {
    const tx = db.transaction(storeName, mode);
    return tx.objectStore(storeName);
  }

  function promisifyRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function promisifyTransaction(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /* ---------- Products CRUD ---------- */
  const products = {
    async getAll() {
      const store = getStore('products');
      return promisifyRequest(store.getAll());
    },

    async get(id) {
      const store = getStore('products');
      return promisifyRequest(store.get(id));
    },

    async getByCategory(category) {
      const store = getStore('products');
      const index = store.index('category');
      return promisifyRequest(index.getAll(category));
    },

    async getByBarcode(barcode) {
      if (!barcode) return null;
      const store = getStore('products');
      const index = store.index('barcode');
      const results = await promisifyRequest(index.getAll(barcode));
      return results.length > 0 ? results[0] : null;
    },

    async getQuickButtons() {
      const all = await this.getAll();
      return all.filter(p => p.quickButton).sort((a, b) => a.sortOrder - b.sortOrder);
    },

    async add(product) {
      const store = getStore('products', 'readwrite');
      return promisifyRequest(store.add(product));
    },

    async update(product) {
      const store = getStore('products', 'readwrite');
      return promisifyRequest(store.put(product));
    },

    async delete(id) {
      const store = getStore('products', 'readwrite');
      return promisifyRequest(store.delete(id));
    }
  };

  /* ---------- Sales CRUD ---------- */
  const sales = {
    async getAll() {
      const store = getStore('sales');
      return promisifyRequest(store.getAll());
    },

    async get(id) {
      const store = getStore('sales');
      return promisifyRequest(store.get(id));
    },

    async getByDate(date) {
      const store = getStore('sales');
      const index = store.index('date');
      return promisifyRequest(index.getAll(date));
    },

    async getByDateRange(startDate, endDate) {
      const all = await this.getAll();
      return all.filter(s => s.date >= startDate && s.date <= endDate);
    },

    async add(sale) {
      const store = getStore('sales', 'readwrite');
      return promisifyRequest(store.add(sale));
    },

    async delete(id) {
      const store = getStore('sales', 'readwrite');
      return promisifyRequest(store.delete(id));
    },

    async getTodayTotal() {
      const today = getToday();
      const todaySales = await this.getByDate(today);
      return todaySales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    },

    async getTodayItemCount() {
      const today = getToday();
      const todaySales = await this.getByDate(today);
      return todaySales.reduce((sum, sale) => {
        return sum + sale.items.reduce((s, item) => s + item.quantity, 0);
      }, 0);
    }
  };

  /* ---------- Daily Stock CRUD ---------- */
  const dailyStock = {
    async get(date) {
      const store = getStore('dailyStock');
      return promisifyRequest(store.get(date));
    },

    async set(date, entries) {
      const store = getStore('dailyStock', 'readwrite');
      return promisifyRequest(store.put({ date, entries, updatedAt: Date.now() }));
    },

    async getRange(startDate, endDate) {
      const store = getStore('dailyStock');
      const all = await promisifyRequest(store.getAll());
      return all.filter(s => s.date >= startDate && s.date <= endDate);
    },

    async getOrCreate(date) {
      let record = await this.get(date);
      if (!record) {
        const allProducts = await products.getAll();
        const entries = allProducts.map(p => ({
          productId: p.id,
          productName: p.name,
          openingStock: 0,
          sold: 0,
          wasted: 0,
        }));
        await this.set(date, entries);
        record = await this.get(date);
      }
      return record;
    },

    async updateSold(date, productId, quantitySold) {
      const record = await this.getOrCreate(date);
      const entry = record.entries.find(e => e.productId === productId);
      if (entry) {
        entry.sold += quantitySold;
      } else {
        const product = await products.get(productId);
        record.entries.push({
          productId,
          productName: product ? product.name : 'Unknown',
          openingStock: 0,
          sold: quantitySold,
          wasted: 0,
        });
      }
      await this.set(date, record.entries);
    },

    async updateWasted(date, productId, quantityWasted) {
      const record = await this.getOrCreate(date);
      const entry = record.entries.find(e => e.productId === productId);
      if (entry) {
        entry.wasted += quantityWasted;
      }
      await this.set(date, record.entries);
    }
  };

  /* ---------- Customers CRUD ---------- */
  const customers = {
    async getAll() {
      const store = getStore('customers');
      return promisifyRequest(store.getAll());
    },

    async get(id) {
      const store = getStore('customers');
      return promisifyRequest(store.get(id));
    },

    async search(query) {
      const all = await this.getAll();
      const q = query.toLowerCase();
      return all.filter(c => c.name.toLowerCase().includes(q));
    },

    async add(customer) {
      const store = getStore('customers', 'readwrite');
      return promisifyRequest(store.add({
        ...customer,
        totalCredit: customer.totalCredit || 0,
        transactions: customer.transactions || [],
        createdAt: Date.now()
      }));
    },

    async update(customer) {
      const store = getStore('customers', 'readwrite');
      return promisifyRequest(store.put(customer));
    },

    async delete(id) {
      const store = getStore('customers', 'readwrite');
      return promisifyRequest(store.delete(id));
    },

    async addCredit(customerId, amount, saleId, note = '') {
      const customer = await this.get(customerId);
      if (!customer) return;
      customer.totalCredit += amount;
      customer.transactions.push({
        date: getToday(),
        timestamp: Date.now(),
        saleId,
        amount,
        type: 'credit',
        note
      });
      await this.update(customer);
    },

    async addPayment(customerId, amount, note = '') {
      const customer = await this.get(customerId);
      if (!customer) return;
      customer.totalCredit = Math.max(0, customer.totalCredit - amount);
      customer.transactions.push({
        date: getToday(),
        timestamp: Date.now(),
        saleId: null,
        amount,
        type: 'payment',
        note
      });
      await this.update(customer);
    },

    async getTotalOutstanding() {
      const all = await this.getAll();
      return all.reduce((sum, c) => sum + c.totalCredit, 0);
    }
  };

  /* ---------- Settings ---------- */
  const settings = {
    async get(key) {
      const store = getStore('settings');
      const result = await promisifyRequest(store.get(key));
      return result ? result.value : null;
    },

    async set(key, value) {
      const store = getStore('settings', 'readwrite');
      return promisifyRequest(store.put({ key, value }));
    },

    async getAll() {
      const store = getStore('settings');
      const all = await promisifyRequest(store.getAll());
      const result = {};
      all.forEach(item => { result[item.key] = item.value; });
      return result;
    }
  };

  /* ---------- Export / Import ---------- */
  async function exportAll() {
    const data = {
      version: DB_VERSION,
      exportedAt: new Date().toISOString(),
      products: await products.getAll(),
      sales: await sales.getAll(),
      dailyStock: await getAllFromStore('dailyStock'),
      customers: await customers.getAll(),
      settings: await settings.getAll()
    };
    return JSON.stringify(data, null, 2);
  }

  async function getAllFromStore(storeName) {
    const store = getStore(storeName);
    return promisifyRequest(store.getAll());
  }

  async function importAll(jsonString) {
    const data = JSON.parse(jsonString);

    // Clear all stores
    const storeNames = ['products', 'sales', 'dailyStock', 'customers', 'settings'];
    for (const name of storeNames) {
      const store = getStore(name, 'readwrite');
      await promisifyRequest(store.clear());
    }

    // Import products
    if (data.products) {
      for (const item of data.products) {
        const store = getStore('products', 'readwrite');
        await promisifyRequest(store.add(item));
      }
    }

    // Import sales
    if (data.sales) {
      for (const item of data.sales) {
        const store = getStore('sales', 'readwrite');
        await promisifyRequest(store.add(item));
      }
    }

    // Import dailyStock
    if (data.dailyStock) {
      for (const item of data.dailyStock) {
        const store = getStore('dailyStock', 'readwrite');
        await promisifyRequest(store.put(item));
      }
    }

    // Import customers
    if (data.customers) {
      for (const item of data.customers) {
        const store = getStore('customers', 'readwrite');
        await promisifyRequest(store.add(item));
      }
    }

    // Import settings
    if (data.settings) {
      for (const [key, value] of Object.entries(data.settings)) {
        await settings.set(key, value);
      }
    }
  }

  /* ---------- CSV Export ---------- */
  function salesToCSV(salesData) {
    const rows = [['Date', 'Time', 'Item', 'Quantity', 'Unit Price (₹)', 'Total (₹)', 'Payment', 'Customer']];

    salesData.forEach(sale => {
      sale.items.forEach(item => {
        rows.push([
          sale.date,
          new Date(sale.timestamp).toLocaleTimeString('en-IN'),
          item.name,
          item.quantity,
          item.unitPrice,
          item.total,
          sale.isCredit ? 'Credit' : 'Cash',
          sale.customerName || ''
        ]);
      });
    });

    return rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  function stockToCSV(stockRecord) {
    const rows = [['Product', 'Opening Stock', 'Sold', 'Wasted', 'Remaining']];
    if (stockRecord && stockRecord.entries) {
      stockRecord.entries.forEach(entry => {
        const remaining = entry.openingStock - entry.sold - entry.wasted;
        rows.push([
          entry.productName,
          entry.openingStock,
          entry.sold,
          entry.wasted,
          remaining
        ]);
      });
    }
    return rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  /* ---------- Utility ---------- */
  function getToday() {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount).toLocaleString('en-IN');
  }

  /* ---------- Public API ---------- */
  return {
    init,
    products,
    sales,
    dailyStock,
    customers,
    settings,
    exportAll,
    importAll,
    salesToCSV,
    stockToCSV,
    getToday,
    formatCurrency
  };
})();
