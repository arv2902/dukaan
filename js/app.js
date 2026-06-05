/* ============================================================
   DukaanTrack — App Controller
   Navigation, initialization, toasts, modals
   ============================================================ */

const App = (() => {
  let currentScreen = 'pos';

  /* ---------- Initialize ---------- */
  async function init() {
    try {
      await DukaanDB.init();
      console.log('✅ Database initialized');

      // Set up navigation
      setupNavigation();

      // Initialize all screens
      POS.init();
      Inventory.init();
      Reports.init();
      Customers.init();
      Settings.init();

      // Show POS screen by default
      navigate('pos');

      // Update header stats
      updateHeaderStats();

      // Register service worker
      registerSW();

      console.log('✅ DukaanTrack ready!');
    } catch (error) {
      console.error('❌ Init error:', error);
      showToast('Failed to initialize app', 'error');
    }
  }

  /* ---------- Navigation ---------- */
  function setupNavigation() {
    const nav = document.getElementById('bottomNav');
    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('.bottom-nav__item');
      if (!btn) return;
      const screen = btn.dataset.screen;
      if (screen) navigate(screen);
    });
  }

  function navigate(screenName) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

    // Deactivate all nav items
    document.querySelectorAll('.bottom-nav__item').forEach(b => b.classList.remove('active'));

    // Show target screen
    const screen = document.getElementById(`screen-${screenName}`);
    if (screen) {
      screen.classList.add('active');
    }

    // Activate nav item
    const navBtn = document.querySelector(`[data-screen="${screenName}"]`);
    if (navBtn) {
      navBtn.classList.add('active');
    }

    currentScreen = screenName;

    // Trigger screen's show callback
    switch (screenName) {
      case 'pos': POS.show(); break;
      case 'inventory': Inventory.show(); break;
      case 'reports': Reports.show(); break;
      case 'credit': Customers.show(); break;
      case 'settings': Settings.show(); break;
    }
  }

  /* ---------- Header Stats ---------- */
  async function updateHeaderStats() {
    try {
      const total = await DukaanDB.sales.getTodayTotal();
      const count = await DukaanDB.sales.getTodayItemCount();
      document.getElementById('headerTodayTotal').textContent = DukaanDB.formatCurrency(total);
      document.getElementById('headerItemCount').textContent = count;
    } catch (err) {
      console.error('Header stats error:', err);
    }
  }

  /* ---------- Toast ---------- */
  function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toastContainer');
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span class="toast__icon">${icons[type] || icons.info}</span>
      <span class="toast__message">${message}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = `toastOut ${250}ms var(--ease-out) forwards`;
      setTimeout(() => toast.remove(), 250);
    }, duration);
  }

  /* ---------- Modal ---------- */
  function showModal(contentHTML) {
    const overlay = document.getElementById('modalOverlay');
    const modal = document.getElementById('modalContent');
    modal.innerHTML = contentHTML;
    overlay.classList.add('active');

    // Close on overlay click
    overlay.onclick = (e) => {
      if (e.target === overlay) hideModal();
    };

    // Close on Escape
    const escHandler = (e) => {
      if (e.key === 'Escape') {
        hideModal();
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);
  }

  function hideModal() {
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.remove('active');
  }

  /* ---------- Confirmation Dialog ---------- */
  function confirm(message, subMessage = '') {
    return new Promise((resolve) => {
      showModal(`
        <div class="confirm-dialog">
          <div class="confirm-dialog__icon">🤔</div>
          <div class="confirm-dialog__message">${message}</div>
          ${subMessage ? `<div class="confirm-dialog__sub">${subMessage}</div>` : ''}
          <div class="modal__footer" style="justify-content: center;">
            <button class="btn btn--secondary" id="confirmCancel">Cancel</button>
            <button class="btn btn--primary" id="confirmOk">Confirm</button>
          </div>
        </div>
      `);

      document.getElementById('confirmCancel').onclick = () => {
        hideModal();
        resolve(false);
      };
      document.getElementById('confirmOk').onclick = () => {
        hideModal();
        resolve(true);
      };
    });
  }

  /* ---------- Download helper ---------- */
  function downloadFile(content, filename, mimeType = 'text/csv') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ---------- Service Worker ---------- */
  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').then(reg => {
        console.log('✅ Service Worker registered');
      }).catch(err => {
        console.log('SW registration skipped:', err.message);
      });
    }
  }

  /* ---------- Ripple effect ---------- */
  function addRipple(element, event) {
    const rect = element.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple-wave';
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
    element.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  }

  /* ---------- Public API ---------- */
  return {
    init,
    navigate,
    updateHeaderStats,
    showToast,
    showModal,
    hideModal,
    confirm,
    downloadFile,
    addRipple,
    get currentScreen() { return currentScreen; }
  };
})();

// Boot the app
document.addEventListener('DOMContentLoaded', () => App.init());
