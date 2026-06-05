/* ============================================================
   DukaanTrack — Barcode Scanner Module
   Camera-based barcode scanning using BarcodeDetector API
   ============================================================ */

const BarcodeScanner = (() => {
  let stream = null;
  let detector = null;
  let scanning = false;
  let scanInterval = null;
  let onScanCallback = null;

  /* ---------- Init ---------- */
  function init() {
    document.getElementById('scannerClose').addEventListener('click', close);

    // Check for BarcodeDetector API
    if ('BarcodeDetector' in window) {
      detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'] });
    }
  }

  /* ---------- Open Scanner ---------- */
  async function open(callback) {
    onScanCallback = callback;
    const overlay = document.getElementById('scannerOverlay');
    const video = document.getElementById('scannerVideo');

    if (!detector) {
      App.showToast('Barcode scanning not supported on this device', 'warning');
      // Fallback: manual barcode entry
      promptManualEntry(callback);
      return;
    }

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });

      video.srcObject = stream;
      await video.play();
      overlay.classList.add('active');
      scanning = true;

      // Start scanning loop
      scanInterval = setInterval(() => detectBarcode(video), 300);
    } catch (err) {
      console.error('Camera error:', err);
      App.showToast('Could not access camera. Try manual entry.', 'error');
      promptManualEntry(callback);
    }
  }

  /* ---------- Detect Barcode ---------- */
  async function detectBarcode(video) {
    if (!scanning || !detector) return;

    try {
      const barcodes = await detector.detect(video);
      if (barcodes.length > 0) {
        const code = barcodes[0].rawValue;
        scanning = false;
        close();

        if (onScanCallback) {
          onScanCallback(code);
        }
      }
    } catch (err) {
      // Silently continue scanning
    }
  }

  /* ---------- Close Scanner ---------- */
  function close() {
    scanning = false;

    if (scanInterval) {
      clearInterval(scanInterval);
      scanInterval = null;
    }

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
    }

    const video = document.getElementById('scannerVideo');
    video.srcObject = null;

    const overlay = document.getElementById('scannerOverlay');
    overlay.classList.remove('active');
  }

  /* ---------- Manual Entry Fallback ---------- */
  function promptManualEntry(callback) {
    App.showModal(`
      <div class="modal__header">
        <h3 class="modal__title">Enter Barcode</h3>
        <button class="modal__close" onclick="App.hideModal()">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Barcode Number</label>
        <input type="text" class="form-input" id="manualBarcodeInput" 
               placeholder="e.g., 8901234567890" inputmode="numeric" autocomplete="off">
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" onclick="App.hideModal()">Cancel</button>
        <button class="btn btn--primary" id="manualBarcodeSubmit">Look Up</button>
      </div>
    `);

    setTimeout(() => document.getElementById('manualBarcodeInput')?.focus(), 100);

    document.getElementById('manualBarcodeSubmit').addEventListener('click', () => {
      const code = document.getElementById('manualBarcodeInput').value.trim();
      if (code) {
        App.hideModal();
        if (callback) callback(code);
      }
    });

    // Enter key support
    document.getElementById('manualBarcodeInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        document.getElementById('manualBarcodeSubmit').click();
      }
    });
  }

  /* ---------- Public API ---------- */
  return {
    init,
    open,
    close
  };
})();
